import { db, achievementsTable, userAchievementsTable, usersTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { logger } from "../lib/logger";

export const ACHIEVEMENT_DEFINITIONS = [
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
] as const;

export async function seedAchievements(): Promise<void> {
  for (const def of ACHIEVEMENT_DEFINITIONS) {
    const existing = await db.select().from(achievementsTable).where(eq(achievementsTable.code, def.code));
    if (existing.length === 0) {
      await db.insert(achievementsTable).values(def);
    }
  }
}

export async function checkAndAwardAchievements(userId: number): Promise<Array<{ emoji: string; name: string; nameRu: string }>> {
  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, userId));
  if (!user) return [];

  const earned = await db.select().from(userAchievementsTable).where(eq(userAchievementsTable.userId, userId));
  const earnedIds = new Set(earned.map(e => e.achievementId));

  const allAchievements = await db.select().from(achievementsTable);
  const newlyEarned: Array<{ emoji: string; name: string; nameRu: string }> = [];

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
    }

    if (shouldAward) {
      try {
        await db.insert(userAchievementsTable).values({ userId, achievementId: achievement.id });
        newlyEarned.push({ emoji: achievement.emoji, name: achievement.name, nameRu: achievement.nameRu });
      } catch (e) {
        logger.warn({ err: e }, "Achievement insert conflict (already exists)");
      }
    }
  }

  return newlyEarned;
}
