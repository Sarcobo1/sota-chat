import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { usersTable, postsTable, repostsTable } from "@workspace/db";
import { eq, desc, and } from "drizzle-orm";

const router: IRouter = Router();

router.get("/users", async (req, res) => {
  try {
    const limit = Math.min(Number(req.query.limit) || 5, 20);
    
    const users = await db
      .select()
      .from(usersTable)
      .orderBy(desc(usersTable.followersCount))
      .limit(limit);

    res.json({ items: users });
  } catch (err) {
    req.log.error({ err }, "Failed to get users suggestions");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/users/:username", async (req, res) => {
  try {
    const [user] = await db
      .select()
      .from(usersTable)
      .where(eq(usersTable.username, req.params.username))
      .limit(1);

    if (!user) {
      res.status(404).json({ error: "User not found" });
      return;
    }

    res.json(user);
  } catch (err) {
    req.log.error({ err }, "Failed to get user profile");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/users/:username/posts", async (req, res) => {
  try {
    const [user] = await db
      .select({ id: usersTable.id })
      .from(usersTable)
      .where(eq(usersTable.username, req.params.username))
      .limit(1);

    if (!user) {
      res.status(404).json({ error: "User not found" });
      return;
    }

    const posts = await db
      .select()
      .from(postsTable)
        .where(eq(postsTable.authorId, user.id))
        .orderBy(desc(postsTable.createdAt))
        .limit(20);

      // Also include reposts made by the user
      const repostRows = await db
        .select({
          repostId: repostsTable.id,
          repostedAt: repostsTable.createdAt,
          postId: postsTable.id,
          postAuthorId: postsTable.authorId,
          postContent: postsTable.content,
          postMediaUrls: postsTable.mediaUrls,
          postPostType: postsTable.postType,
          postLikesCount: postsTable.likesCount,
          postCommentsCount: postsTable.commentsCount,
          postRepostsCount: postsTable.repostsCount,
          postViewsCount: postsTable.viewsCount,
          postCreatedAt: postsTable.createdAt,
        })
        .from(repostsTable)
        .innerJoin(postsTable, eq(repostsTable.postId, postsTable.id))
        .where(eq(repostsTable.userId, user.id))
        .orderBy(desc(repostsTable.createdAt))
        .limit(50);

      // Map reposts into post-like objects
      const repostItems = await Promise.all(repostRows.map(async (r) => {
        const [author] = await db.select({ id: usersTable.id, username: usersTable.username, displayName: usersTable.displayName, avatarUrl: usersTable.avatarUrl }).from(usersTable).where(eq(usersTable.id, r.postAuthorId)).limit(1);
        return {
          id: String(r.postId),
          authorId: String(r.postAuthorId),
          author: author ? { id: String(author.id), username: author.username, displayName: author.displayName, avatarUrl: author.avatarUrl ?? null } : undefined,
          postType: r.postPostType,
          content: r.postContent,
          imageUrl: (r.postMediaUrls as string[])?.[0] ?? null,
          likeCount: r.postLikesCount,
          commentCount: r.postCommentsCount,
          repostsCount: r.postRepostsCount,
          viewCount: r.postViewsCount,
          isRepost: true,
          repostedAt: r.repostedAt?.toISOString?.() ?? null,
          createdAt: r.postCreatedAt?.toISOString?.(),
        };
      }));

      // Combine authored posts and reposts, sort by created/repost time
      const authored = posts.map(p => ({ ...p, isRepost: false, repostedAt: null as string | null }));
      const combined = [...authored, ...repostItems].sort((a: any, b: any) => {
        const ta = a.repostedAt ? Date.parse(a.repostedAt) : new Date(a.createdAt).getTime();
        const tb = b.repostedAt ? Date.parse(b.repostedAt) : new Date(b.createdAt).getTime();
        return tb - ta;
      }).slice(0, 50);

      res.json({ posts: combined, nextCursor: null });
      return;

    res.json({ posts, nextCursor: null });
  } catch (err) {
    req.log.error({ err }, "Failed to get user posts");
    res.status(500).json({ error: "Internal server error" });
  }
});

// Get user reposts
router.get("/users/:username/reposts", async (req, res) => {
  try {
    const [user] = await db
      .select({ id: usersTable.id })
      .from(usersTable)
      .where(eq(usersTable.username, req.params.username))
      .limit(1);

    if (!user) {
      res.status(404).json({ error: "User not found" });
      return;
    }

    // Get reposts with author data in a single query using leftJoin
    const repostRows = await db
      .select({
        repostId: repostsTable.id,
        repostedAt: repostsTable.createdAt,
        postId: postsTable.id,
        postAuthorId: postsTable.authorId,
        postContent: postsTable.content,
        postMediaUrls: postsTable.mediaUrls,
        postPostType: postsTable.postType,
        postLikesCount: postsTable.likesCount,
        postCommentsCount: postsTable.commentsCount,
        postRepostsCount: postsTable.repostsCount,
        postViewsCount: postsTable.viewsCount,
        postCreatedAt: postsTable.createdAt,
        authorId: usersTable.id,
        authorUsername: usersTable.username,
        authorDisplayName: usersTable.displayName,
        authorAvatarUrl: usersTable.avatarUrl,
      })
      .from(repostsTable)
      .innerJoin(postsTable, eq(repostsTable.postId, postsTable.id))
      .leftJoin(usersTable, eq(postsTable.authorId, usersTable.id))
      .where(eq(repostsTable.userId, user.id))
      .orderBy(desc(repostsTable.createdAt))
      .limit(50);

    // Map reposts into post-like objects (no more N+1 queries!)
    const reposts = repostRows.map((r) => ({
      id: String(r.postId),
      authorId: String(r.postAuthorId),
      author: r.authorId ? { 
        id: String(r.authorId), 
        username: r.authorUsername, 
        displayName: r.authorDisplayName, 
        avatarUrl: r.authorAvatarUrl ?? null 
      } : undefined,
      postType: r.postPostType,
      content: r.postContent,
      imageUrl: (r.postMediaUrls as string[])?.[0] ?? null,
      likeCount: r.postLikesCount,
      commentCount: r.postCommentsCount,
      repostsCount: r.postRepostsCount,
      viewCount: r.postViewsCount,
      isRepost: true,
      repostedAt: r.repostedAt?.toISOString?.() ?? null,
      createdAt: r.postCreatedAt?.toISOString?.(),
    }));

    res.json({ posts: reposts, nextCursor: null });
  } catch (err) {
    req.log.error({ err }, "Failed to get user reposts");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.put("/users/:username", async (req, res) => {
  try {
    const { displayName, bio, avatarUrl, bannerUrl, githubUrl, huggingfaceUrl, websiteUrl } = req.body;

    const [updated] = await db
      .update(usersTable)
      .set({ displayName, bio, avatarUrl, bannerUrl, githubUrl, huggingfaceUrl, websiteUrl, updatedAt: new Date() })
      .where(eq(usersTable.username, req.params.username))
      .returning();

    if (!updated) {
      res.status(404).json({ error: "User not found" });
      return;
    }

    res.json(updated);
  } catch (err) {
    req.log.error({ err }, "Failed to update user profile");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.patch("/users/me/profile", async (req, res) => {
  try {
    const currentUserId = (req as any).currentUserId as number ?? 1;
    const { displayName, bio, avatarUrl, coverUrl, specialization, githubUrl, hfUsername, huggingfaceUrl, huggingfaceApiKey, websiteUrl, hasCompletedOnboarding, statusEmoji, statusText } = req.body;
    
    const updateData: any = { updatedAt: new Date() };
    if (displayName !== undefined) updateData.displayName = displayName;
    if (bio !== undefined) updateData.bio = bio;
    if (avatarUrl !== undefined) updateData.avatarUrl = avatarUrl;
    if (coverUrl !== undefined) updateData.bannerUrl = coverUrl;
    if (specialization !== undefined) updateData.specialization = specialization;
    if (githubUrl !== undefined) updateData.githubUrl = githubUrl;
    // Handle both hfUsername (legacy) and huggingfaceUrl (current)
    if (hfUsername !== undefined) updateData.huggingfaceUrl = hfUsername;
    if (huggingfaceUrl !== undefined) updateData.huggingfaceUrl = huggingfaceUrl;
    if (huggingfaceApiKey !== undefined) updateData.huggingfaceApiKey = huggingfaceApiKey;
    if (websiteUrl !== undefined) updateData.websiteUrl = websiteUrl;
    if (hasCompletedOnboarding !== undefined) updateData.hasCompletedOnboarding = hasCompletedOnboarding;
    if (statusEmoji !== undefined) updateData.statusEmoji = statusEmoji;
    if (statusText !== undefined) updateData.statusText = statusText;

    const [updated] = await db
      .update(usersTable)
      .set(updateData)
      .where(eq(usersTable.id, currentUserId))
      .returning();

    if (!updated) {
      res.status(404).json({ error: "User not found" });
      return;
    }

    res.json(updated);
  } catch (err) {
    req.log.error({ err }, "Failed to update profile");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
