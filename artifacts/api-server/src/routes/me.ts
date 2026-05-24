import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { Pool } from "pg";

// Direct pg pool for auth schema operations (Drizzle doesn't handle cross-schema raw SQL well)
const pgPool = new Pool({ connectionString: process.env.DATABASE_URL });

const router: IRouter = Router();

router.get("/me", async (req, res) => {
  try {
    const currentUserId = (req as any).currentUserId as number | null;
    
    // If no auth, return demo user for development
    if (!currentUserId) {
      res.json({
        id: "1",
        username: "demo_user",
        displayName: "Demo User",
        avatarUrl: null,
        bannerUrl: null,
        bio: "Welcome to SOTA Chat",
        githubUrl: null,
        huggingfaceUrl: null,
        websiteUrl: null,
        isVerified: false,
        followerCount: 0,
        followingCount: 0,
        postCount: 0,
        modelCount: 0,
        createdAt: new Date().toISOString(),
        hasCompletedOnboarding: true,
        statusEmoji: "🚀",
        statusText: "Building with AI",
      });
      return;
    }

    const [user] = await db
      .select({
        id: usersTable.id,
        username: usersTable.username,
        displayName: usersTable.displayName,
        avatarUrl: usersTable.avatarUrl,
        bannerUrl: usersTable.bannerUrl,
        bio: usersTable.bio,
        githubUrl: usersTable.githubUrl,
        huggingfaceUrl: usersTable.huggingfaceUrl,
        websiteUrl: usersTable.websiteUrl,
        isVerified: usersTable.isVerified,
        followersCount: usersTable.followersCount,
        followingCount: usersTable.followingCount,
        postsCount: usersTable.postsCount,
        modelsCount: usersTable.modelsCount,
        createdAt: usersTable.createdAt,
        hasCompletedOnboarding: usersTable.hasCompletedOnboarding,
        statusEmoji: usersTable.statusEmoji,
        statusText: usersTable.statusText,
      })
      .from(usersTable)
      .where(eq(usersTable.id, currentUserId))
      .limit(1);

    if (!user) {
      res.status(404).json({ error: "User not found. Run the seed script first." });
      return;
    }

    res.json({
      id: String(user.id),
      username: user.username,
      displayName: user.displayName,
      avatarUrl: user.avatarUrl ?? null,
      bannerUrl: user.bannerUrl ?? null,
      bio: user.bio ?? null,
      githubUrl: user.githubUrl ?? null,
      huggingfaceUrl: user.huggingfaceUrl ?? null,
      websiteUrl: user.websiteUrl ?? null,
      isVerified: user.isVerified ?? false,
      followerCount: user.followersCount,
      followingCount: user.followingCount,
      postCount: user.postsCount,
      modelCount: user.modelsCount,
      createdAt: user.createdAt.toISOString(),
      hasCompletedOnboarding: user.hasCompletedOnboarding,
      statusEmoji: user.statusEmoji ?? null,
      statusText: user.statusText ?? null,
    });
  } catch (err) {
    req.log.error({ err }, "Failed to get current user");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/register", async (req, res) => {
  try {
    const { supabaseId, username, displayName, email } = req.body;

    if (!supabaseId || !username || !displayName) {
      res.status(400).json({ error: "Missing required fields: supabaseId, username, displayName" });
      return;
    }

    // Check if user already exists by supabaseId
    const [existingUser] = await db
      .select()
      .from(usersTable)
      .where(eq(usersTable.supabaseId, supabaseId))
      .limit(1);

    if (existingUser) {
      res.status(200).json({ id: existingUser.id, username: existingUser.username });
      return;
    }

    // Check if username is already taken
    const [userWithUsername] = await db
      .select()
      .from(usersTable)
      .where(eq(usersTable.username, username.toLowerCase()))
      .limit(1);

    if (userWithUsername) {
      res.status(400).json({ error: "Username is already taken" });
      return;
    }

    // Create new user
    const [newUser] = await db
      .insert(usersTable)
      .values({
        supabaseId,
        username: username.toLowerCase(),
        displayName,
      })
      .returning();

    if (!newUser) {
      res.status(500).json({ error: "Failed to create user record" });
      return;
    }

    // Auto-confirm the email in Supabase auth so the user can sign in immediately
    try {
      await pgPool.query(
        "UPDATE auth.users SET email_confirmed_at = now(), updated_at = now() WHERE id = $1::uuid AND email_confirmed_at IS NULL",
        [supabaseId]
      );
    } catch (confirmErr) {
      req.log.warn({ confirmErr }, "Could not auto-confirm email");
    }

    res.status(201).json({
      id: newUser.id,
      username: newUser.username,
      displayName: newUser.displayName,
    });
  } catch (err) {
    req.log.error({ err }, "Failed to register user");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
