import { Router, type IRouter } from "express";
import { db, usersTable, postsTable, responsesTable, reportsTable, adminUsersTable } from "@workspace/db";
import { eq, desc, sql, count } from "drizzle-orm";
import { bot } from "../bot/index";

const router: IRouter = Router();

const ADMIN_SECRET = process.env.ADMIN_SECRET ?? "needit-admin-secret";

function requireAdmin(req: any, res: any, next: any): void {
  const auth = req.headers["x-admin-secret"];
  if (auth !== ADMIN_SECRET) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  next();
}

// Stats overview
router.get("/admin/stats", requireAdmin, async (_req, res): Promise<void> => {
  const [totalUsers] = await db.select({ count: count() }).from(usersTable);
  const [totalPosts] = await db.select({ count: count() }).from(postsTable);
  const [totalResponses] = await db.select({ count: count() }).from(responsesTable);
  const [pendingReports] = await db.select({ count: count() }).from(reportsTable).where(eq(reportsTable.status, "pending"));
  const [premiumUsers] = await db.select({ count: count() }).from(usersTable).where(eq(usersTable.isPremium, true));
  const [bannedUsers] = await db.select({ count: count() }).from(usersTable).where(eq(usersTable.isBanned, true));
  const [hiddenPosts] = await db.select({ count: count() }).from(postsTable).where(eq(postsTable.isHidden, true));

  res.json({
    totalUsers: Number(totalUsers.count),
    totalPosts: Number(totalPosts.count),
    totalResponses: Number(totalResponses.count),
    pendingReports: Number(pendingReports.count),
    premiumUsers: Number(premiumUsers.count),
    bannedUsers: Number(bannedUsers.count),
    hiddenPosts: Number(hiddenPosts.count),
  });
});

// Users list
router.get("/admin/users", requireAdmin, async (req, res): Promise<void> => {
  const page = parseInt(req.query.page as string || "1", 10);
  const limit = 20;
  const offset = (page - 1) * limit;
  const [total] = await db.select({ count: count() }).from(usersTable);
  const users = await db.select().from(usersTable).orderBy(desc(usersTable.createdAt)).limit(limit).offset(offset);
  res.json({ users, total: Number(total.count), page, limit });
});

// User detail
router.get("/admin/users/:id", requireAdmin, async (req, res): Promise<void> => {
  const rawId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(rawId, 10);
  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, id));
  if (!user) { res.status(404).json({ error: "User not found" }); return; }
  const posts = await db.select().from(postsTable).where(eq(postsTable.authorId, id)).orderBy(desc(postsTable.createdAt)).limit(10);
  res.json({ user, posts });
});

// Ban user
router.post("/admin/users/:id/ban", requireAdmin, async (req, res): Promise<void> => {
  const rawId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(rawId, 10);
  const { reason } = req.body;
  const [user] = await db.update(usersTable)
    .set({ isBanned: true, bannedReason: reason || "Banned by admin", bannedAt: new Date() })
    .where(eq(usersTable.id, id)).returning();
  if (!user) { res.status(404).json({ error: "User not found" }); return; }
  try {
    await bot.telegram.sendMessage(user.telegramId, `🚫 *You have been banned.*\n\nReason: ${reason || "Violation of community guidelines"}`, { parse_mode: "Markdown" });
  } catch (_) {}
  res.json({ success: true, user });
});

// Unban user
router.post("/admin/users/:id/unban", requireAdmin, async (req, res): Promise<void> => {
  const rawId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(rawId, 10);
  const [user] = await db.update(usersTable)
    .set({ isBanned: false, bannedReason: null, bannedAt: null })
    .where(eq(usersTable.id, id)).returning();
  if (!user) { res.status(404).json({ error: "User not found" }); return; }
  try {
    await bot.telegram.sendMessage(user.telegramId, "✅ *Your ban has been lifted.* You can now use NeedIt Bot again.", { parse_mode: "Markdown" });
  } catch (_) {}
  res.json({ success: true, user });
});

// Grant premium
router.post("/admin/users/:id/premium", requireAdmin, async (req, res): Promise<void> => {
  const rawId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(rawId, 10);
  const days = parseInt(req.body.days || "30", 10);
  const expiresAt = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
  const [user] = await db.update(usersTable)
    .set({ isPremium: true, premiumExpiresAt: expiresAt })
    .where(eq(usersTable.id, id)).returning();
  if (!user) { res.status(404).json({ error: "User not found" }); return; }
  try {
    await bot.telegram.sendMessage(user.telegramId, `💎 *Congratulations! You now have NeedIt Premium*\n\nYour subscription is active for ${days} days.`, { parse_mode: "Markdown" });
  } catch (_) {}
  res.json({ success: true, user });
});

// Mute user
router.post("/admin/users/:id/mute", requireAdmin, async (req, res): Promise<void> => {
  const rawId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(rawId, 10);
  const hours = parseInt(req.body.hours || "24", 10);
  const mutedUntil = new Date(Date.now() + hours * 60 * 60 * 1000);
  const [user] = await db.update(usersTable).set({ mutedUntil }).where(eq(usersTable.id, id)).returning();
  if (!user) { res.status(404).json({ error: "User not found" }); return; }
  try {
    await bot.telegram.sendMessage(user.telegramId, `🔇 Вы получили мут на ${hours} ч. Публикации и ответы временно недоступны.`);
  } catch (_) {}
  res.json({ success: true, user });
});

// Unmute user
router.post("/admin/users/:id/unmute", requireAdmin, async (req, res): Promise<void> => {
  const rawId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(rawId, 10);
  const [user] = await db.update(usersTable).set({ mutedUntil: null }).where(eq(usersTable.id, id)).returning();
  if (!user) { res.status(404).json({ error: "User not found" }); return; }
  try {
    await bot.telegram.sendMessage(user.telegramId, "🔊 Ваш мут снят. Снова можете публиковать и отвечать.");
  } catch (_) {}
  res.json({ success: true, user });
});

// Revoke premium
router.post("/admin/users/:id/revoke-premium", requireAdmin, async (req, res): Promise<void> => {
  const rawId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(rawId, 10);
  const [user] = await db.update(usersTable)
    .set({ isPremium: false, premiumExpiresAt: null })
    .where(eq(usersTable.id, id)).returning();
  if (!user) { res.status(404).json({ error: "User not found" }); return; }
  try {
    await bot.telegram.sendMessage(user.telegramId, "ℹ️ Your NeedIt Premium subscription has ended.", { parse_mode: "Markdown" });
  } catch (_) {}
  res.json({ success: true, user });
});

// Posts list
router.get("/admin/posts", requireAdmin, async (req, res): Promise<void> => {
  const page = parseInt(req.query.page as string || "1", 10);
  const limit = 20;
  const offset = (page - 1) * limit;
  const [total] = await db.select({ count: count() }).from(postsTable);
  const posts = await db.select().from(postsTable).orderBy(desc(postsTable.createdAt)).limit(limit).offset(offset);
  res.json({ posts, total: Number(total.count), page, limit });
});

// Hide post
router.post("/admin/posts/:id/hide", requireAdmin, async (req, res): Promise<void> => {
  const rawId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(rawId, 10);
  const { reason } = req.body;
  const [post] = await db.update(postsTable)
    .set({ isHidden: true, hiddenReason: reason || "Hidden by admin" })
    .where(eq(postsTable.id, id)).returning();
  if (!post) { res.status(404).json({ error: "Post not found" }); return; }
  res.json({ success: true, post });
});

// Unhide post
router.post("/admin/posts/:id/unhide", requireAdmin, async (req, res): Promise<void> => {
  const rawId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(rawId, 10);
  const [post] = await db.update(postsTable)
    .set({ isHidden: false, hiddenReason: null })
    .where(eq(postsTable.id, id)).returning();
  if (!post) { res.status(404).json({ error: "Post not found" }); return; }
  res.json({ success: true, post });
});

// Pin/unpin post
router.post("/admin/posts/:id/pin", requireAdmin, async (req, res): Promise<void> => {
  const rawId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(rawId, 10);
  const { pinned } = req.body;
  const [post] = await db.update(postsTable)
    .set({ isPinned: !!pinned, pinnedAt: pinned ? new Date() : null })
    .where(eq(postsTable.id, id)).returning();
  if (!post) { res.status(404).json({ error: "Post not found" }); return; }
  res.json({ success: true, post });
});

// Reports list
router.get("/admin/reports", requireAdmin, async (req, res): Promise<void> => {
  const page = parseInt(req.query.page as string || "1", 10);
  const limit = 20;
  const offset = (page - 1) * limit;
  const [total] = await db.select({ count: count() }).from(reportsTable).where(eq(reportsTable.status, "pending"));
  const reports = await db.select().from(reportsTable)
    .where(eq(reportsTable.status, "pending"))
    .orderBy(desc(reportsTable.createdAt)).limit(limit).offset(offset);
  res.json({ reports, total: Number(total.count), page, limit });
});

// Review report
router.post("/admin/reports/:id/review", requireAdmin, async (req, res): Promise<void> => {
  const rawId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(rawId, 10);
  const { action, note } = req.body; // action: "actioned" | "dismissed"
  const [report] = await db.update(reportsTable)
    .set({ status: action, reviewedAt: new Date(), reviewNote: note })
    .where(eq(reportsTable.id, id)).returning();
  if (!report) { res.status(404).json({ error: "Report not found" }); return; }
  res.json({ success: true, report });
});

// Broadcast message
router.post("/admin/broadcast", requireAdmin, async (req, res): Promise<void> => {
  const { message } = req.body;
  if (!message) { res.status(400).json({ error: "Message required" }); return; }
  const users = await db.select({ telegramId: usersTable.telegramId })
    .from(usersTable)
    .where(eq(usersTable.isBanned, false));
  let sent = 0;
  let failed = 0;
  for (const user of users) {
    try {
      await bot.telegram.sendMessage(user.telegramId, `📢 *NeedIt Bot Announcement*\n\n${message}`, { parse_mode: "Markdown" });
      sent++;
      await new Promise(r => setTimeout(r, 50)); // Rate limit
    } catch (_) { failed++; }
  }
  res.json({ success: true, sent, failed, total: users.length });
});

// Send message to specific user
router.post("/admin/users/:id/message", requireAdmin, async (req, res): Promise<void> => {
  const rawId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(rawId, 10);
  const { message } = req.body;
  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, id));
  if (!user) { res.status(404).json({ error: "User not found" }); return; }
  try {
    await bot.telegram.sendMessage(user.telegramId, `📩 *Message from NeedIt Admin:*\n\n${message}`, { parse_mode: "Markdown" });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: "Failed to send message" });
  }
});

export default router;
