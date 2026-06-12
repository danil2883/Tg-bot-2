import {
  db, usersTable, postsTable, responsesTable, votesTable,
  savedPostsTable, reportsTable, notificationsTable, userSessionsTable,
  achievementsTable, userAchievementsTable
} from "@workspace/db";
import { eq, desc, and, ne, sql, gt } from "drizzle-orm";

export async function getOrCreateUser(telegramId: number, firstName: string, lastName?: string, username?: string) {
  const existing = await db.select().from(usersTable).where(eq(usersTable.telegramId, telegramId));
  if (existing.length > 0) {
    await db.update(usersTable)
      .set({ firstName, lastName: lastName ?? null, username: username ?? null })
      .where(eq(usersTable.telegramId, telegramId));
    return existing[0];
  }
  const [user] = await db.insert(usersTable).values({
    telegramId, firstName, lastName: lastName ?? null, username: username ?? null,
    language: "en", rating: 0, requestCount: 0, answerCount: 0, likeCount: 0,
    reportCount: 0, isBanned: false, notificationsEnabled: true, isAnonymous: false,
  }).returning();
  return user;
}

export async function getSession(telegramId: number): Promise<{ state: string; data: Record<string, unknown> }> {
  const rows = await db.select().from(userSessionsTable).where(eq(userSessionsTable.telegramId, telegramId));
  if (rows.length === 0) return { state: "idle", data: {} };
  return { state: rows[0].state, data: JSON.parse(rows[0].data) };
}

export async function setSession(telegramId: number, state: string, data: Record<string, unknown> = {}) {
  const existing = await db.select().from(userSessionsTable).where(eq(userSessionsTable.telegramId, telegramId));
  if (existing.length > 0) {
    await db.update(userSessionsTable)
      .set({ state, data: JSON.stringify(data) })
      .where(eq(userSessionsTable.telegramId, telegramId));
  } else {
    await db.insert(userSessionsTable).values({ telegramId, state, data: JSON.stringify(data) });
  }
}

export async function clearSession(telegramId: number) {
  await setSession(telegramId, "idle", {});
}

export async function getFeedPost(userId: number, position: number, categoryFilter?: string, trending = false) {
  let query = db.select().from(postsTable)
    .where(
      and(
        eq(postsTable.status, "active"),
        eq(postsTable.isHidden, false),
        ne(postsTable.authorId, userId),
      )
    );

  const posts = await db.select().from(postsTable)
    .where(
      and(
        eq(postsTable.status, "active"),
        eq(postsTable.isHidden, false),
        ne(postsTable.authorId, userId),
        ...(categoryFilter ? [eq(postsTable.category, categoryFilter)] : [])
      )
    )
    .orderBy(
      ...(trending
        ? [desc(postsTable.likeCount), desc(postsTable.answerCount)]
        : [desc(postsTable.isPinned), desc(postsTable.isPromoted), desc(postsTable.createdAt)])
    )
    .limit(1)
    .offset(position);

  return posts[0] ?? null;
}

export async function getTotalFeedCount(userId: number, categoryFilter?: string) {
  const result = await db.select({ count: sql<number>`count(*)` }).from(postsTable)
    .where(
      and(
        eq(postsTable.status, "active"),
        eq(postsTable.isHidden, false),
        ne(postsTable.authorId, userId),
        ...(categoryFilter ? [eq(postsTable.category, categoryFilter)] : [])
      )
    );
  return Number(result[0]?.count ?? 0);
}

export async function getPostResponses(postId: number) {
  return db.select().from(responsesTable)
    .where(and(eq(responsesTable.postId, postId), eq(responsesTable.isHidden, false)))
    .orderBy(desc(responsesTable.likeCount), desc(responsesTable.createdAt))
    .limit(5);
}

export async function getUserById(id: number) {
  const rows = await db.select().from(usersTable).where(eq(usersTable.id, id));
  return rows[0] ?? null;
}

export async function getUserByTelegramId(telegramId: number) {
  const rows = await db.select().from(usersTable).where(eq(usersTable.telegramId, telegramId));
  return rows[0] ?? null;
}

export async function getLeaderboard() {
  return db.select().from(usersTable)
    .where(eq(usersTable.isBanned, false))
    .orderBy(desc(usersTable.rating))
    .limit(10);
}

export async function getUserAchievements(userId: number) {
  return db.select({ ua: userAchievementsTable, a: achievementsTable })
    .from(userAchievementsTable)
    .innerJoin(achievementsTable, eq(userAchievementsTable.achievementId, achievementsTable.id))
    .where(eq(userAchievementsTable.userId, userId));
}

export async function getUserSavedPosts(userId: number) {
  return db.select({ sp: savedPostsTable, p: postsTable })
    .from(savedPostsTable)
    .innerJoin(postsTable, eq(savedPostsTable.postId, postsTable.id))
    .where(eq(savedPostsTable.userId, userId))
    .orderBy(desc(savedPostsTable.createdAt))
    .limit(10);
}

export async function getUserPosts(userId: number) {
  return db.select().from(postsTable)
    .where(and(eq(postsTable.authorId, userId), eq(postsTable.isHidden, false)))
    .orderBy(desc(postsTable.createdAt))
    .limit(10);
}

export async function savePost(userId: number, postId: number): Promise<boolean> {
  const existing = await db.select().from(savedPostsTable)
    .where(and(eq(savedPostsTable.userId, userId), eq(savedPostsTable.postId, postId)));
  if (existing.length > 0) return false;
  await db.insert(savedPostsTable).values({ userId, postId });
  return true;
}

export async function voteOnPost(userId: number, postId: number, voteType: "like" | "dislike"): Promise<"voted" | "already" | "own"> {
  const [post] = await db.select().from(postsTable).where(eq(postsTable.id, postId));
  if (!post) return "already";
  if (post.authorId === userId) return "own";

  const existing = await db.select().from(votesTable)
    .where(and(eq(votesTable.userId, userId), eq(votesTable.targetId, postId), eq(votesTable.targetType, "post")));
  if (existing.length > 0) return "already";

  await db.insert(votesTable).values({ userId, targetId: postId, targetType: "post", voteType });

  if (voteType === "like") {
    await db.update(postsTable).set({ likeCount: sql`${postsTable.likeCount} + 1` }).where(eq(postsTable.id, postId));
    // Award rating to post author
    await db.update(usersTable).set({ rating: sql`${usersTable.rating} + 1`, likeCount: sql`${usersTable.likeCount} + 1` }).where(eq(usersTable.id, post.authorId));
  } else {
    await db.update(postsTable).set({ dislikeCount: sql`${postsTable.dislikeCount} + 1` }).where(eq(postsTable.id, postId));
  }
  return "voted";
}

export async function addResponse(postId: number, authorId: number, content: string, isAnonymous: boolean) {
  const [response] = await db.insert(responsesTable).values({ postId, authorId, content, isAnonymous }).returning();

  await db.update(postsTable).set({ answerCount: sql`${postsTable.answerCount} + 1` }).where(eq(postsTable.id, postId));
  await db.update(usersTable).set({ answerCount: sql`${usersTable.answerCount} + 1`, rating: sql`${usersTable.rating} + 1` }).where(eq(usersTable.id, authorId));

  return response;
}

export async function addReport(reporterId: number, targetId: number, targetType: string, reason: string) {
  await db.insert(reportsTable).values({ reporterId, targetId, targetType, reason });

  if (targetType === "post") {
    await db.update(postsTable).set({ reportCount: sql`${postsTable.reportCount} + 1` }).where(eq(postsTable.id, targetId));
    // Auto-hide after 5 reports
    const [post] = await db.select().from(postsTable).where(eq(postsTable.id, targetId));
    if (post && post.reportCount >= 5) {
      await db.update(postsTable).set({ isHidden: true, hiddenReason: "auto-hidden: multiple reports" }).where(eq(postsTable.id, targetId));
    }
  }
}

export async function getUnreadNotifications(userId: number) {
  return db.select().from(notificationsTable)
    .where(and(eq(notificationsTable.userId, userId), eq(notificationsTable.isRead, false)))
    .orderBy(desc(notificationsTable.createdAt))
    .limit(10);
}

export async function markNotificationsRead(userId: number) {
  await db.update(notificationsTable).set({ isRead: true }).where(eq(notificationsTable.userId, userId));
}

export async function createNotification(userId: number, type: string, title: string, message: string, relatedId?: number, relatedType?: string) {
  await db.insert(notificationsTable).values({ userId, type, title, message, relatedId, relatedType });
}

export async function getTrendingPosts(userId: number, limit = 5) {
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
  return db.select().from(postsTable)
    .where(
      and(
        eq(postsTable.status, "active"),
        eq(postsTable.isHidden, false),
        ne(postsTable.authorId, userId),
        gt(postsTable.createdAt, since)
      )
    )
    .orderBy(desc(postsTable.likeCount), desc(postsTable.answerCount))
    .limit(limit);
}

export async function deletePost(postId: number, userId: number): Promise<boolean> {
  const [post] = await db.select().from(postsTable)
    .where(and(eq(postsTable.id, postId), eq(postsTable.authorId, userId)));
  if (!post) return false;
  await db.update(postsTable).set({ status: "deleted", isHidden: true }).where(eq(postsTable.id, postId));
  await db.update(usersTable).set({ requestCount: sql`${usersTable.requestCount} - 1` }).where(eq(usersTable.id, userId));
  return true;
}
