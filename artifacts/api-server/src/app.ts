import express, { type Express } from "express";
import cors from "cors";
import pinoHttp from "pino-http";
import router from "./routes";
import { logger } from "./lib/logger";
import { db } from "@workspace/db";
import { usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";

const app: Express = express();

app.use(
  pinoHttp({
    logger,
    serializers: {
      req(req) {
        return {
          id: req.id,
          method: req.method,
          url: req.url?.split("?")[0],
        };
      },
      res(res) {
        return {
          statusCode: res.statusCode,
        };
      },
    },
  }),
);
app.use(cors());



app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use(async (req, _res, next) => {
  const authHeader = req.headers.authorization;
  let userId: number | null = null;

  if (authHeader?.startsWith("Bearer ")) {
    const token = authHeader.slice(7);
    try {
      // For Supabase JWT verification - in production you'd verify the token
      // For now, we'll decode it to get the user info
      const parts = token.split('.');
      if (parts.length === 3) {
        const payload = JSON.parse(Buffer.from(parts[1], 'base64').toString());
        // Supabase JWT has user_id or sub field
        const supabaseUserId = payload.user_id || payload.sub;
        req.log?.debug({ supabaseUserId, payload }, "Token payload decoded");
        if (supabaseUserId) {
          // Find user by Supabase ID in our database
          const [user] = await db.select()
            .from(usersTable)
            .where(eq(usersTable.supabaseId, supabaseUserId))
            .limit(1);
          if (user) {
            userId = user.id;
            req.log?.debug({ userId, supabaseUserId }, "User found in database");
          } else {
            req.log?.debug({ supabaseUserId }, "No user found in database for this supabaseId");
          }
        }
      } else {
        req.log?.debug({ tokenParts: parts.length }, "Invalid token format");
      }
    } catch (err) {
      // Invalid token, user will be unauthenticated
      req.log?.error({ err }, "Token verification failed");
    }
  } else {
    req.log?.debug({ authHeader }, "No Bearer token in request");
  }

  // Set user ID (null if unauthenticated)
  (req as any).currentUserId = userId;
  
  try {
    if (authHeader?.startsWith("Bearer ")) {
      const token = authHeader.slice(7);
      try {
        const parts = token.split('.');
        if (parts.length === 3 && !userId) {
          // Token is valid but user not in DB - auto-create user
          const payload = JSON.parse(Buffer.from(parts[1], 'base64').toString());
          const supabaseUserId = payload.user_id || payload.sub;
          const email = payload.email;
          
          if (supabaseUserId && email) {
            // Create user with auto-generated username from email
            const username = email.split('@')[0].toLowerCase() + '_' + Math.random().toString(36).slice(2, 8);
            try {
              const [newUser] = await db
                .insert(usersTable)
                .values({
                  supabaseId: supabaseUserId,
                  username,
                  displayName: email.split('@')[0],
                })
                .returning();
              if (newUser) {
                userId = newUser.id;
                (req as any).currentUserId = userId;
                req.log?.info({ userId, supabaseUserId, email }, "Auto-created user record");
              }
            } catch (createErr) {
              req.log?.error({ createErr }, "Failed to auto-create user");
            }
          }
        }
      } catch (parseErr) {
        // Ignore parse errors
      }
    }
    
    if (userId) {
      const [user] = await db.select()
        .from(usersTable)
        .where(eq(usersTable.id, userId))
        .limit(1);
      (req as any).user = user || null;
    }
  } catch (err) {
    // User lookup failed
    req.log?.error({ err }, "User lookup failed");
  }
  next();
});

import meRouter from "./routes/me";
import usersRouter from "./routes/users";
import feedRouter from "./routes/feed";
import newsRouter from "./routes/news";

app.use("/api/auth", meRouter);
app.use("/api", usersRouter);
app.use("/api", feedRouter);
app.use("/api", newsRouter);
app.use("/api", router); // Fallback for other routes

export default app;
