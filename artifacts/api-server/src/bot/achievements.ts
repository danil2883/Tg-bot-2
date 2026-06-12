import { db, achievementsTable, userAchievementsTable, usersTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { logger } from "../lib/logger";

// Achievements that grant free premium (30 days) when unlocked
export const PREMIUM_GRANT_CODES = new Set([
  "master_helper",
  "rating_legend",
  "top_creator",
]);

export const ACHIEVEMENT_DEFINITIONS = [
  // Standard achievements
  { code: "first_post", name: "First Steps", nameRu: "Первые шаги", description: "Published your first request", descriptionRu: "Опубликовали первый запрос", emoji: "🌱" },
  { code: "five_posts", name: "Regular", nameRu: "Постоянный", description: "Published 5 requests", descriptionRu: "Опубликовали 5 запросов", emoji: "📢" },
  { code: "twenty_posts", name: "Prolific", nameRu: "Активный", description: "Published 20 requests", descriptionRu: "Опубликовали 20 запросов", emoji: "🔥" },
  { code: "first_answer", name: "Helper", nameRu: "Помощник", description: "Answered your first request", descriptionRu: "Ответили на первый запрос", emoji: "💬" },
  { code: "ten_answers", name: "Expert", nameRu: "Эксперт", description: "Answered 10 requests", descriptionRu: "Ответили на 10 запросов", emoji: "🎓" },
  { code: "fifty_answers", name: "Guru", nameRu: "Гуру", description: "Answered 50 requests", descriptionRu: "Ответили на 50 запросов", emoji: "🧠" },
  { code: "ten_likes", name: "Liked", nameRu: "Популярный", description: "Received 10 likes", descriptionRu: "Получили 10 лайков", emoji: "👍" },
  { code: "fifty_likes", name: "Star", nameRu: "Звезда", description: "Received 50 likes", descriptionRu: "Получили 50 лайков", emoji: "⭐" },
  { code: "hundred_likes", name: "Legend", nameRu: "Легенда", description: "Received 100 likes", descriptionRu: "Получили 100 лайков", emoji: "🏆" },
  { code: "rating_ten", name: "Rising", nameRu: "Восходящий", description: "Reached rating 10", descriptionRu: "Достигли рейтинга 10", emoji: "📈" },
  { code: "rating_fifty", name: "Top Member", nameRu: "Топ участник", description: "Reached rating 50", descriptionRu: "Достигли рейтинга 50", emoji: "💎" },
  { code: "premium", name: "Supporter", nameRu: "Поддержка", description: "Got Premium subscription", descriptionRu: "Получили Premium подписку", emoji: "👑" },

  // ★ HARD PREMIUM-GRANTING ACHIEVEMENTS (difficult but achievable)
  {
    code: "master_helper",
    name: "Master Helper",
    nameRu: "Мастер помощи",
    description: "Answered 100 requests AND received 30 likes — earns 30 days FREE Premium!",
    descriptionRu: "Ответили на 100 запросов И получили 30 лайков — даёт 30 дней БЕСПЛАТНОГО Premium!",
    emoji: "🥇",
  },
  {
    code: "rating_legend",
    name: "Rating Legend",
    nameRu: "Легенда рейтинга",
    description: "Reached rating 100 — earns 30 days FREE Premium!",
    descriptionRu: "Достигли рейтинга 100 — даёт 30 дней БЕСПЛАТНОГО Premium!",
    emoji: "🌟",
  },
  {
    code: "top_creator",
    name: "Top Creator",
    nameRu: "Топ создатель",
    description: "Published 25 requests AND received 50 likes — earns 30 days FREE Premium!",
    descriptionRu: "Опубликовали 25 запросов И получили 50 лайков — даёт 30 дней БЕСПЛАТНОГО Premium!",
    emoji: "🎖️",
  },
] as const;

export async function seedAchievements(): Promise<void> {
  for (const def of ACHIEVEMENT_DEFINITIONS) {
    const existing = await db.select().from(achievementsTable).where(eq(achievementsTable.code, def.code));
    if (existing.length === 0) {
      await db.insert(achievementsTable).values(def);
    }
  }
}

export async function checkAndAwardAchievements(userId: number): Promise<Array<{ emoji: string; name: string; nameRu: string; grantsPremium: boolean }>> {
  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, userId));
  if (!user) return [];

  const earned = await db.select().from(userAchievementsTable).where(eq(userAchievementsTable.userId, userId));
  const earnedCodes = new Set<string>();
  const earnedIds = new Set(earned.map(e => e.achievementId));

  // Get codes of already earned
  const allAchievements = await db.select().from(achievementsTable);
  for (const a of allAchievements) {
    if (earnedIds.has(a.id)) earnedCodes.add(a.code);
  }

  const newlyEarned: Array<{ emoji: string; name: string; nameRu: string; grantsPremium: boolean }> = [];

  for (const achievement of allAchievements) {
    if (earnedIds.has(achievement.id)) continue;

    let shouldAward = false;
    switch (achievement.code) {
      case "first_post": shouldAward = user.requestCount >= 1; break;
      case "five_posts": shouldAward = user.requestCount >= 5; break;
      case "twenty_posts": shouldAward = user.requestCount >= 20; break;
      case "first_answer": shouldAward = user.answerCount >= 1; break;
      case "ten_answers": shouldAward = user.answerCount >= 10; break;
      case "fifty_answers": shouldAward = user.answerCount >= 50; break;
      case "ten_likes": shouldAward = user.likeCount >= 10; break;
      case "fifty_likes": shouldAward = user.likeCount >= 50; break;
      case "hundred_likes": shouldAward = user.likeCount >= 100; break;
      case "rating_ten": shouldAward = user.rating >= 10; break;
      case "rating_fifty": shouldAward = user.rating >= 50; break;
      case "premium": shouldAward = user.isPremium; break;
      // Hard premium-granting achievements
      case "master_helper": shouldAward = user.answerCount >= 100 && user.likeCount >= 30; break;
      case "rating_legend": shouldAward = user.rating >= 100; break;
      case "top_creator": shouldAward = user.requestCount >= 25 && user.likeCount >= 50; break;
    }

    if (shouldAward) {
      try {
        await db.insert(userAchievementsTable).values({ userId, achievementId: achievement.id });
        const grantsPremium = PREMIUM_GRANT_CODES.has(achievement.code);

        // Auto-grant 30 days of premium for premium-unlocking achievements
        if (grantsPremium && !user.isPremium) {
          const premiumUntil = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
          await db.update(usersTable)
            .set({ isPremium: true, premiumExpiresAt: premiumUntil })
            .where(eq(usersTable.id, userId));
        }

        newlyEarned.push({ emoji: achievement.emoji, name: achievement.name, nameRu: achievement.nameRu, grantsPremium });
      } catch (e) {
        logger.warn({ err: e }, "Achievement insert conflict (already exists)");
      }
    }
  }

  return newlyEarned;
}
