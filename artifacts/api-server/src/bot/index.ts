import { Telegraf, Markup } from "telegraf";
import { db, usersTable, postsTable, CATEGORIES } from "@workspace/db";
import { eq, sql, desc, and, gte } from "drizzle-orm";
import { t, formatTimeAgo, type Lang } from "./i18n";
import { moderateContent, checkContentQuality } from "./moderation";
import {
  getOrCreateUser, getSession, setSession, clearSession,
  getFeedPost, getTotalFeedCount, getUserById,
  getUserByTelegramId, getLeaderboard, getUserAchievements,
  getUserSavedPosts, getUserPosts, savePost, voteOnPost,
  addResponse, addReport, getUnreadNotifications, markNotificationsRead,
  createNotification, getTrendingPosts, deletePost,
} from "./db-helpers";
import { checkAndAwardAchievements, seedAchievements } from "./achievements";
import { logger } from "../lib/logger";

if (!process.env.TELEGRAM_BOT_TOKEN) {
  throw new Error("TELEGRAM_BOT_TOKEN must be set");
}

export const bot = new Telegraf(process.env.TELEGRAM_BOT_TOKEN);

// Seed achievements on startup
seedAchievements().catch(err => logger.error({ err }, "Failed to seed achievements"));

const TRIBUTE_LINK = "https://tribute.tg/needitbot";

// Free tier: 3 posts per day
const FREE_DAILY_POST_LIMIT = 3;
// Premium posts live 30 days, free posts live 7 days
const FREE_POST_DAYS = 7;
const PREMIUM_POST_DAYS = 30;

function getCategoryLabel(category: string, lang: Lang): string {
  const cats = t(lang).categories as Record<string, string>;
  return cats[category] ?? category;
}

async function getTodayPostCount(userId: number): Promise<number> {
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);
  const rows = await db
    .select({ count: sql<number>`count(*)` })
    .from(postsTable)
    .where(and(eq(postsTable.authorId, userId), gte(postsTable.createdAt, startOfDay)));
  return Number(rows[0]?.count ?? 0);
}

async function sendMainMenu(ctx: any, userId: number): Promise<void> {
  const user = await getUserByTelegramId(userId);
  const lang = (user?.language ?? "en") as Lang;
  const tr = t(lang);
  const unread = await getUnreadNotifications(user?.id ?? 0);

  await ctx.reply(tr.mainMenu, {
    parse_mode: "Markdown",
    ...Markup.keyboard([
      [tr.feedBtn, tr.createBtn],
      [tr.trendingBtn, tr.savedBtn],
      [tr.notificationsBtn + (unread.length > 0 ? ` (${unread.length})` : ""), tr.profileBtn],
      [tr.leaderboardBtn, tr.settingsBtn],
    ]).resize(),
  });
}

// /start
bot.start(async (ctx) => {
  const tgUser = ctx.from;
  const user = await getOrCreateUser(tgUser.id, tgUser.first_name, tgUser.last_name, tgUser.username);
  const lang = (user.language ?? "en") as Lang;
  const tr = t(lang);

  if (user.isBanned) {
    await ctx.reply(tr.banned + (user.bannedReason ?? ""), { parse_mode: "Markdown" });
    return;
  }

  await ctx.reply(tr.welcome, { parse_mode: "Markdown" });
  await sendMainMenu(ctx, tgUser.id);
});

// Handle all text messages
bot.on("text", async (ctx) => {
  const tgUser = ctx.from;
  const user = await getOrCreateUser(tgUser.id, tgUser.first_name, tgUser.last_name, tgUser.username);
  const lang = (user.language ?? "en") as Lang;
  const tr = t(lang);

  if (user.isBanned) {
    await ctx.reply(tr.banned + (user.bannedReason ?? ""), { parse_mode: "Markdown" });
    return;
  }

  const session = await getSession(tgUser.id);
  const text = ctx.message.text.trim();

  // ======= CREATION FLOW =======
  if (text === tr.createBtn || text === "➕ Create Request" || text === "➕ Создать запрос") {
    await clearSession(tgUser.id);
    await setSession(tgUser.id, "create_category", {});
    const buttons = CATEGORIES.map(cat => [Markup.button.callback(getCategoryLabel(cat, lang), `cat_${cat}`)]);
    await ctx.reply(tr.chooseCategory, {
      parse_mode: "Markdown",
      ...Markup.inlineKeyboard([...buttons, [Markup.button.callback(tr.cancelBtn, "cancel")]]),
    });
    return;
  }

  // ======= FEED =======
  if (text === tr.feedBtn || text === "📢 Request Feed" || text === "📢 Лента запросов") {
    await clearSession(tgUser.id);
    await db.update(usersTable).set({ feedPosition: 0 }).where(eq(usersTable.telegramId, tgUser.id));
    await showFeedPost(ctx, user.id, tgUser.id, 0, lang);
    return;
  }

  // ======= TRENDING =======
  if (text === tr.trendingBtn || text === "🔥 Trending" || text === "🔥 Популярное") {
    await clearSession(tgUser.id);
    const trending = await getTrendingPosts(user.id, 5);
    if (trending.length === 0) {
      await ctx.reply("📊 No trending posts in the last 24h yet.", { parse_mode: "Markdown" });
      return;
    }
    let msg = lang === "ru" ? "🔥 *Популярные запросы за 24 часа:*\n\n" : "🔥 *Trending requests (last 24h):*\n\n";
    for (const post of trending) {
      const author = await getUserById(post.authorId);
      const isPrem = author?.isPremium ?? false;
      const authorName = post.isAnonymous ? "Anonymous" : (author?.username ? `@${author.username}` : author?.firstName ?? "User");
      msg += `📌 ${isPrem ? "💎 " : ""}*${post.title}*\n${getCategoryLabel(post.category, lang)} · 👍${post.likeCount} 💬${post.answerCount}\n👤 ${authorName}\n\n`;
    }
    await ctx.reply(msg, { parse_mode: "Markdown" });
    return;
  }

  // ======= NOTIFICATIONS =======
  if (text === tr.notificationsBtn || text.startsWith("🔔") && text.includes("Notification") || text.startsWith("🔔") && text.includes("Уведомлен")) {
    const notifs = await getUnreadNotifications(user.id);
    if (notifs.length === 0) {
      await ctx.reply(tr.noNotifications, { parse_mode: "Markdown" });
    } else {
      let msg = tr.notifications;
      for (const n of notifs) {
        msg += `*${n.title}*\n${n.message}\n\n`;
      }
      await ctx.reply(msg, { parse_mode: "Markdown" });
      await markNotificationsRead(user.id);
    }
    return;
  }

  // ======= PROFILE =======
  if (text === tr.profileBtn || text === "👤 My Profile" || text === "👤 Мой профиль") {
    const freshUser = await getUserByTelegramId(tgUser.id);
    if (!freshUser) return;
    const profileText = tr.profile(freshUser as any);
    const buttons = [
      [Markup.button.callback(tr.myPostsBtn, "my_posts"), Markup.button.callback(tr.achievementsBtn, "my_achievements")],
    ];
    if (!freshUser.isPremium) {
      buttons.push([Markup.button.callback(tr.premiumBtn, "get_premium")]);
    }
    await ctx.reply(profileText, {
      parse_mode: "Markdown",
      ...Markup.inlineKeyboard(buttons),
    });
    return;
  }

  // ======= LEADERBOARD =======
  if (text === tr.leaderboardBtn || text === "⭐ Leaderboard" || text === "⭐ Рейтинг") {
    const leaders = await getLeaderboard();
    const mapped = leaders.map((u, i) => ({ ...u, rank: i + 1, isPremium: u.isPremium ?? false }));
    await ctx.reply(tr.leaderboard(mapped as any), { parse_mode: "Markdown" });
    return;
  }

  // ======= SAVED =======
  if (text === tr.savedBtn || text === "🔖 Saved" || text === "🔖 Сохранённые") {
    const saved = await getUserSavedPosts(user.id);
    if (saved.length === 0) {
      await ctx.reply(tr.noSavedPosts, { parse_mode: "Markdown" });
      return;
    }
    let msg = tr.savedPosts;
    for (const { p } of saved) {
      msg += `📌 *${p.title}*\n${getCategoryLabel(p.category, lang)} · 💬${p.answerCount}\n\n`;
    }
    await ctx.reply(msg, { parse_mode: "Markdown" });
    return;
  }

  // ======= SETTINGS =======
  if (text === tr.settingsBtn || text === "⚙️ Settings" || text === "⚙️ Настройки") {
    const freshUser = await getUserByTelegramId(tgUser.id);
    const notifLabel = freshUser?.notificationsEnabled ? tr.notifToggleOn : tr.notifToggleOff;
    const anonLabel = freshUser?.isAnonymous ? tr.anonymousModeOn : tr.anonymousModeOff;
    await ctx.reply(tr.settings, {
      parse_mode: "Markdown",
      ...Markup.inlineKeyboard([
        [Markup.button.callback(tr.languageBtn, "toggle_language")],
        [Markup.button.callback(notifLabel, "toggle_notif")],
        [Markup.button.callback(anonLabel, "toggle_anon")],
      ]),
    });
    return;
  }

  // ======= STATE: AWAITING TITLE =======
  if (session.state === "create_title") {
    if (text === tr.cancelBtn) {
      await clearSession(tgUser.id);
      await sendMainMenu(ctx, tgUser.id);
      return;
    }
    if (text.length < 5) { await ctx.reply(tr.titleTooShort); return; }
    if (text.length > 100) { await ctx.reply(tr.titleTooLong); return; }
    const mod = moderateContent(text);
    if (!mod.allowed) { await ctx.reply(tr.contentBlocked, { parse_mode: "Markdown" }); return; }
    const quality = checkContentQuality(text);
    if (!quality.ok) { await ctx.reply(tr.qualityError, { parse_mode: "Markdown" }); return; }
    const data = { ...session.data, title: text };
    await setSession(tgUser.id, "create_description", data);
    await ctx.reply(tr.enterDescription, {
      parse_mode: "Markdown",
      ...Markup.keyboard([[tr.cancelBtn]]).resize(),
    });
    return;
  }

  // ======= STATE: AWAITING DESCRIPTION =======
  if (session.state === "create_description") {
    if (text === tr.cancelBtn) {
      await clearSession(tgUser.id);
      await sendMainMenu(ctx, tgUser.id);
      return;
    }
    if (text.length < 10) { await ctx.reply(tr.descTooShort); return; }
    if (text.length > 500) { await ctx.reply(tr.descTooLong); return; }
    const mod = moderateContent(text);
    if (!mod.allowed) { await ctx.reply(tr.contentBlocked, { parse_mode: "Markdown" }); return; }
    const quality = checkContentQuality(text);
    if (!quality.ok) { await ctx.reply(tr.qualityError, { parse_mode: "Markdown" }); return; }
    const data = { ...session.data, description: text };
    await setSession(tgUser.id, "create_budget_pick", data);
    // Show currency selection via inline keyboard
    await ctx.reply(tr.chooseBudgetCurrency, {
      parse_mode: "Markdown",
      ...Markup.inlineKeyboard([
        [
          Markup.button.callback(tr.budgetRub, "budget_currency_rub"),
          Markup.button.callback(tr.budgetUsd, "budget_currency_usd"),
        ],
        [Markup.button.callback(tr.budgetNone, "budget_currency_none")],
        [Markup.button.callback(tr.cancelBtn, "cancel")],
      ]),
    });
    return;
  }

  // ======= STATE: AWAITING BUDGET AMOUNT =======
  if (session.state === "create_budget_amount") {
    if (text === tr.cancelBtn) {
      await clearSession(tgUser.id);
      await sendMainMenu(ctx, tgUser.id);
      return;
    }
    const isSkip = text === tr.skipBtn || text === "⏭️ Skip" || text === "⏭️ Пропустить";
    const currency = session.data.budgetCurrency as string;
    const budget = isSkip ? null : `${text} ${currency}`.trim();
    const data = { ...session.data, budget };
    const catLabel = getCategoryLabel(data.category as string, lang);
    await setSession(tgUser.id, "create_confirm", data);
    await ctx.reply(tr.confirmPost(data.title as string, data.description as string, catLabel, budget), {
      parse_mode: "Markdown",
      ...Markup.inlineKeyboard([
        [Markup.button.callback(tr.publishBtn, "publish_post")],
        [Markup.button.callback(tr.cancelBtn, "cancel")],
      ]),
    });
    return;
  }

  // ======= STATE: AWAITING REPLY =======
  if (session.state === "awaiting_reply") {
    if (text === tr.cancelBtn) {
      await clearSession(tgUser.id);
      await sendMainMenu(ctx, tgUser.id);
      return;
    }
    if (text.length < 2) return;
    const mod = moderateContent(text);
    if (!mod.allowed) { await ctx.reply(tr.contentBlocked, { parse_mode: "Markdown" }); return; }
    const quality = checkContentQuality(text);
    if (!quality.ok) { await ctx.reply(tr.qualityError, { parse_mode: "Markdown" }); return; }

    const postId = session.data.postId as number;
    await addResponse(postId, user.id, text, user.isAnonymous);

    const [post] = await db.select().from(postsTable).where(eq(postsTable.id, postId));
    if (post) {
      const postAuthor = await getUserById(post.authorId);
      if (postAuthor && postAuthor.notificationsEnabled && postAuthor.id !== user.id) {
        const responderName = user.isAnonymous ? "Anonymous" : (user.username ? `@${user.username}` : user.firstName);
        await createNotification(postAuthor.id, "new_response", "New Reply!", tr.replyReceived(post.title, responderName, text.substring(0, 100)), post.id, "post");
        try {
          await bot.telegram.sendMessage(postAuthor.telegramId, tr.replyReceived(post.title, responderName, text), { parse_mode: "Markdown" });
        } catch (_) {}
      }
    }

    await ctx.reply(tr.replySent, { parse_mode: "Markdown" });

    const newAchievements = await checkAndAwardAchievements(user.id);
    for (const ach of newAchievements) {
      await ctx.reply(`🏆 *Achievement Unlocked!*\n${ach.emoji} ${lang === "ru" ? ach.nameRu : ach.name}`, { parse_mode: "Markdown" });
    }

    await clearSession(tgUser.id);
    await sendMainMenu(ctx, tgUser.id);
    return;
  }

  // Default — show main menu
  await sendMainMenu(ctx, tgUser.id);
});

// ======= CALLBACK QUERIES =======
bot.on("callback_query", async (ctx) => {
  const tgUser = ctx.from;
  const user = await getOrCreateUser(tgUser.id, tgUser.first_name, tgUser.last_name, tgUser.username);
  const lang = (user.language ?? "en") as Lang;
  const tr = t(lang);
  const data = (ctx.callbackQuery as any).data as string;

  await ctx.answerCbQuery().catch(() => {});

  // Category selection
  if (data.startsWith("cat_")) {
    const category = data.replace("cat_", "");
    await setSession(tgUser.id, "create_title", { category });
    await ctx.reply(tr.enterTitle, {
      parse_mode: "Markdown",
      ...Markup.keyboard([[tr.cancelBtn]]).resize(),
    });
    return;
  }

  // Budget currency selection
  if (data === "budget_currency_rub" || data === "budget_currency_usd") {
    const session = await getSession(tgUser.id);
    if (session.state !== "create_budget_pick") return;
    const currency = data === "budget_currency_rub" ? "₽" : "$";
    await setSession(tgUser.id, "create_budget_amount", { ...session.data, budgetCurrency: currency });
    await ctx.reply(tr.enterBudgetAmount(currency), {
      parse_mode: "Markdown",
      ...Markup.keyboard([[tr.skipBtn, tr.cancelBtn]]).resize(),
    });
    return;
  }

  if (data === "budget_currency_none") {
    const session = await getSession(tgUser.id);
    if (session.state !== "create_budget_pick") return;
    const sessionData = { ...session.data, budget: null };
    const catLabel = getCategoryLabel(sessionData.category as string, lang);
    await setSession(tgUser.id, "create_confirm", sessionData);
    await ctx.reply(tr.confirmPost(sessionData.title as string, sessionData.description as string, catLabel, null), {
      parse_mode: "Markdown",
      ...Markup.inlineKeyboard([
        [Markup.button.callback(tr.publishBtn, "publish_post")],
        [Markup.button.callback(tr.cancelBtn, "cancel")],
      ]),
    });
    return;
  }

  // Publish post
  if (data === "publish_post") {
    const session = await getSession(tgUser.id);
    if (session.state !== "create_confirm") return;
    const { title, description, category, budget } = session.data as Record<string, string | null>;

    // Daily limit check for free users
    if (!user.isPremium) {
      const todayCount = await getTodayPostCount(user.id);
      if (todayCount >= FREE_DAILY_POST_LIMIT) {
        await ctx.reply(tr.postLimitReached, {
          parse_mode: "Markdown",
          ...Markup.inlineKeyboard([[Markup.button.url(tr.getPremiumBtn, TRIBUTE_LINK)]]),
        });
        await clearSession(tgUser.id);
        await sendMainMenu(ctx, tgUser.id);
        return;
      }
    }

    const daysActive = user.isPremium ? PREMIUM_POST_DAYS : FREE_POST_DAYS;
    const expiresAt = new Date(Date.now() + daysActive * 24 * 60 * 60 * 1000);

    await db.insert(postsTable).values({
      authorId: user.id,
      title: title!,
      description: description!,
      category: category!,
      budget: budget ?? null,
      status: "active",
      isAnonymous: user.isAnonymous,
      // Premium users get their posts promoted by default
      isPromoted: user.isPremium,
      expiresAt,
    });

    await db.update(usersTable)
      .set({ requestCount: sql`${usersTable.requestCount} + 1` })
      .where(eq(usersTable.id, user.id));

    await clearSession(tgUser.id);
    await ctx.reply(tr.postPublished, { parse_mode: "Markdown" });

    const freshUser = await getUserByTelegramId(tgUser.id);
    if (freshUser) {
      const newAchievements = await checkAndAwardAchievements(freshUser.id);
      for (const ach of newAchievements) {
        await ctx.reply(`🏆 *Achievement Unlocked!*\n${ach.emoji} ${lang === "ru" ? ach.nameRu : ach.name}`, { parse_mode: "Markdown" });
      }
    }
    await sendMainMenu(ctx, tgUser.id);
    return;
  }

  // Cancel
  if (data === "cancel") {
    await clearSession(tgUser.id);
    await sendMainMenu(ctx, tgUser.id);
    return;
  }

  // Feed navigation
  if (data.startsWith("feed_next_") || data.startsWith("feed_prev_")) {
    const parts = data.split("_");
    const dir = parts[1];
    const pos = parseInt(parts[2], 10);
    const cat = parts[3] !== "none" ? parts[3] : undefined;
    const trending = parts[4] === "trending";
    const newPos = dir === "next" ? pos + 1 : Math.max(0, pos - 1);
    await db.update(usersTable).set({ feedPosition: newPos }).where(eq(usersTable.telegramId, tgUser.id));
    await showFeedPost(ctx, user.id, tgUser.id, newPos, lang, cat, trending, true);
    return;
  }

  // Like post
  if (data.startsWith("vote_like_") || data.startsWith("vote_dislike_")) {
    const parts = data.split("_");
    const voteType = parts[1] as "like" | "dislike";
    const postId = parseInt(parts[2], 10);
    const result = await voteOnPost(user.id, postId, voteType);
    if (result === "own") { await ctx.answerCbQuery(tr.cantVoteOwn); return; }
    if (result === "already") { await ctx.answerCbQuery("Already voted!"); return; }
    await ctx.answerCbQuery(voteType === "like" ? tr.likeThanks : tr.dislikeDone);
    const newAchievements = await checkAndAwardAchievements(user.id);
    for (const ach of newAchievements) {
      await bot.telegram.sendMessage(tgUser.id, `🏆 *Achievement Unlocked!*\n${ach.emoji} ${lang === "ru" ? ach.nameRu : ach.name}`, { parse_mode: "Markdown" });
    }
    return;
  }

  // Reply to post
  if (data.startsWith("reply_")) {
    const postId = parseInt(data.replace("reply_", ""), 10);
    await setSession(tgUser.id, "awaiting_reply", { postId });
    await ctx.reply(tr.enterReply, {
      parse_mode: "Markdown",
      ...Markup.keyboard([[tr.cancelBtn]]).resize(),
    });
    return;
  }

  // Save post
  if (data.startsWith("save_")) {
    const postId = parseInt(data.replace("save_", ""), 10);
    const saved = await savePost(user.id, postId);
    await ctx.answerCbQuery(saved ? tr.savedPost : tr.alreadySaved);
    return;
  }

  // Report post
  if (data.startsWith("report_post_")) {
    const postId = parseInt(data.replace("report_post_", ""), 10);
    await ctx.reply(tr.reportReasons, {
      parse_mode: "Markdown",
      ...Markup.inlineKeyboard([
        [Markup.button.callback(tr.reportReasonSpam, `do_report_${postId}_spam`)],
        [Markup.button.callback(tr.reportReasonOffensive, `do_report_${postId}_offensive`)],
        [Markup.button.callback(tr.reportReasonFraud, `do_report_${postId}_fraud`)],
        [Markup.button.callback(tr.reportReasonInappropriate, `do_report_${postId}_inappropriate`)],
        [Markup.button.callback(tr.reportReasonFake, `do_report_${postId}_fake`)],
        [Markup.button.callback(tr.reportReasonOther, `do_report_${postId}_other`)],
      ]),
    });
    return;
  }

  if (data.startsWith("do_report_")) {
    const parts = data.replace("do_report_", "").split("_");
    const postId = parseInt(parts[0], 10);
    const reason = parts.slice(1).join("_");
    await addReport(user.id, postId, "post", reason);
    await ctx.answerCbQuery(tr.reportSent);
    return;
  }

  // Delete post
  if (data.startsWith("delete_post_confirm_")) {
    const postId = parseInt(data.replace("delete_post_confirm_", ""), 10);
    await ctx.reply(tr.confirmDelete, {
      ...Markup.inlineKeyboard([
        [Markup.button.callback(tr.yesBtn, `delete_post_yes_${postId}`)],
        [Markup.button.callback(tr.noBtn, "cancel")],
      ]),
    });
    return;
  }

  if (data.startsWith("delete_post_yes_")) {
    const postId = parseInt(data.replace("delete_post_yes_", ""), 10);
    const deleted = await deletePost(postId, user.id);
    if (deleted) await ctx.reply(tr.postDeleted, { parse_mode: "Markdown" });
    await sendMainMenu(ctx, tgUser.id);
    return;
  }

  // My posts
  if (data === "my_posts") {
    const posts = await getUserPosts(user.id);
    if (posts.length === 0) {
      await ctx.reply(tr.noMyPosts, { parse_mode: "Markdown" });
      return;
    }
    let msg = tr.myPosts;
    const buttons = [];
    for (const p of posts) {
      msg += `📌 *${p.title}*\n${getCategoryLabel(p.category, lang)} · 💬${p.answerCount} 👍${p.likeCount}\n\n`;
      buttons.push([Markup.button.callback(`🗑️ "${p.title.substring(0, 20)}"`, `delete_post_confirm_${p.id}`)]);
    }
    await ctx.reply(msg, { parse_mode: "Markdown", ...Markup.inlineKeyboard(buttons) });
    return;
  }

  // My achievements
  if (data === "my_achievements") {
    const achievements = await getUserAchievements(user.id);
    if (achievements.length === 0) {
      await ctx.reply(tr.noAchievements, { parse_mode: "Markdown" });
      return;
    }
    let msg = tr.achievements;
    for (const { a } of achievements) {
      msg += `${a.emoji} *${lang === "ru" ? a.nameRu : a.name}*\n${lang === "ru" ? a.descriptionRu : a.description}\n\n`;
    }
    await ctx.reply(msg, { parse_mode: "Markdown" });
    return;
  }

  // Get premium
  if (data === "get_premium") {
    await ctx.reply(tr.premiumInfo, {
      parse_mode: "Markdown",
      ...Markup.inlineKeyboard([[Markup.button.url(tr.getPremiumBtn, TRIBUTE_LINK)]]),
    });
    return;
  }

  // Toggle language
  if (data === "toggle_language") {
    const newLang = lang === "en" ? "ru" : "en";
    await db.update(usersTable).set({ language: newLang }).where(eq(usersTable.telegramId, tgUser.id));
    const newTr = t(newLang as Lang);
    await ctx.reply(newTr.languageChanged, { parse_mode: "Markdown" });
    await sendMainMenu(ctx, tgUser.id);
    return;
  }

  // Toggle notifications
  if (data === "toggle_notif") {
    const freshUser = await getUserByTelegramId(tgUser.id);
    const newVal = !freshUser?.notificationsEnabled;
    await db.update(usersTable).set({ notificationsEnabled: newVal }).where(eq(usersTable.telegramId, tgUser.id));
    await ctx.reply(newVal ? tr.notifEnabled : tr.notifDisabled, { parse_mode: "Markdown" });
    return;
  }

  // Toggle anonymous mode
  if (data === "toggle_anon") {
    const freshUser = await getUserByTelegramId(tgUser.id);
    const newVal = !freshUser?.isAnonymous;
    await db.update(usersTable).set({ isAnonymous: newVal }).where(eq(usersTable.telegramId, tgUser.id));
    await ctx.reply(newVal ? tr.anonEnabled : tr.anonDisabled, { parse_mode: "Markdown" });
    return;
  }
});

async function showFeedPost(
  ctx: any,
  userId: number,
  telegramId: number,
  position: number,
  lang: Lang,
  categoryFilter?: string,
  trending = false,
  edit = false,
): Promise<void> {
  const tr = t(lang);
  const post = await getFeedPost(userId, position, categoryFilter, trending);
  const total = await getTotalFeedCount(userId, categoryFilter);

  if (!post) {
    await ctx.reply(tr.noMorePosts, { parse_mode: "Markdown" });
    await sendMainMenu(ctx, telegramId);
    return;
  }

  const author = await getUserById(post.authorId);
  const isPremiumAuthor = author?.isPremium ?? false;
  const authorName = post.isAnonymous ? (lang === "ru" ? "Аноним" : "Anonymous") : (author?.username ? `@${author.username}` : author?.firstName ?? "User");
  const catLabel = getCategoryLabel(post.category, lang);
  const timeStr = formatTimeAgo(post.createdAt, lang);

  const text = tr.postCard(post.title, post.description, catLabel, post.budget, authorName, isPremiumAuthor, post.answerCount, post.likeCount, timeStr);

  const catKey = categoryFilter ?? "none";
  const trendKey = trending ? "trending" : "normal";

  const keyboard = Markup.inlineKeyboard([
    [
      Markup.button.callback(tr.likeBtn, `vote_like_${post.id}`),
      Markup.button.callback(tr.dislikeBtn, `vote_dislike_${post.id}`),
    ],
    [
      Markup.button.callback(tr.replyBtn, `reply_${post.id}`),
      Markup.button.callback(tr.saveBtn, `save_${post.id}`),
    ],
    [
      Markup.button.callback(tr.reportBtn, `report_post_${post.id}`),
    ],
    [
      ...(position > 0 ? [Markup.button.callback(tr.prevBtn, `feed_prev_${position}_${catKey}_${trendKey}`)] : []),
      Markup.button.callback(`${tr.nextBtn} (${position + 1}/${total})`, `feed_next_${position}_${catKey}_${trendKey}`),
    ],
  ]);

  // Increment view count
  await db.update(postsTable).set({ viewCount: sql`${postsTable.viewCount} + 1` }).where(eq(postsTable.id, post.id));

  try {
    await ctx.reply(text, { parse_mode: "Markdown", ...keyboard });
  } catch (_) {
    await ctx.reply(post.title + "\n\n" + post.description, keyboard);
  }
}

// Error handler
bot.catch((err: any, ctx: any) => {
  logger.error({ err, update: ctx?.update }, "Telegraf error");
});
