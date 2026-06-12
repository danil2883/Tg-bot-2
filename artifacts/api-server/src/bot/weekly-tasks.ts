import { db, usersTable, weeklyTaskProgressTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { sql } from "drizzle-orm";
import { getUserById } from "./db-helpers";
import { logger } from "../lib/logger";

export interface WeeklyTask {
  code: string;
  titleRu: string;
  titleEn: string;
  descRu: string;
  descEn: string;
  target: number;
  points: number;
  type: "answers" | "posts" | "votes" | "saves" | "likes";
  emoji: string;
}

// 3 rotating pools — determined by weekNumber % 3
export const WEEKLY_TASK_POOLS: WeeklyTask[][] = [
  [
    { code: "wk_answer_3", titleRu: "Помощник", titleEn: "Helper", descRu: "Ответьте на 3 запроса", descEn: "Answer 3 requests", target: 3, points: 2, type: "answers", emoji: "💬" },
    { code: "wk_get_5_likes", titleRu: "Популярный", titleEn: "Popular", descRu: "Получите 5 лайков", descEn: "Get 5 likes on your content", target: 5, points: 2, type: "likes", emoji: "👍" },
    { code: "wk_save_3", titleRu: "Коллекционер", titleEn: "Collector", descRu: "Сохраните 3 запроса", descEn: "Save 3 requests", target: 3, points: 1, type: "saves", emoji: "🔖" },
  ],
  [
    { code: "wk_post_1", titleRu: "Автор", titleEn: "Author", descRu: "Опубликуйте запрос", descEn: "Post a request", target: 1, points: 2, type: "posts", emoji: "📢" },
    { code: "wk_vote_10", titleRu: "Судья", titleEn: "Judge", descRu: "Проголосуйте за 10 постов", descEn: "Vote on 10 posts", target: 10, points: 2, type: "votes", emoji: "⚡" },
    { code: "wk_answer_5", titleRu: "Эксперт недели", titleEn: "Expert", descRu: "Ответьте на 5 запросов", descEn: "Answer 5 requests", target: 5, points: 3, type: "answers", emoji: "🎓" },
  ],
  [
    { code: "wk_post_2", titleRu: "Продуктивный", titleEn: "Productive", descRu: "Опубликуйте 2 запроса", descEn: "Post 2 requests", target: 2, points: 2, type: "posts", emoji: "🚀" },
    { code: "wk_get_10_likes", titleRu: "Звезда недели", titleEn: "Star", descRu: "Получите 10 лайков", descEn: "Get 10 likes", target: 10, points: 3, type: "likes", emoji: "⭐" },
    { code: "wk_answer_4", titleRu: "Активный помощник", titleEn: "Active Helper", descRu: "Ответьте на 4 запроса", descEn: "Answer 4 requests", target: 4, points: 2, type: "answers", emoji: "🏃" },
  ],
];

const POINTS_FOR_PREMIUM = 10;
const PREMIUM_DAYS_FOR_TASKS = 7;

export function getWeekInfo(): { year: number; week: number } {
  const now = new Date();
  const d = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return {
    year: d.getUTCFullYear(),
    week: Math.ceil((((d.getTime() - yearStart.getTime()) / 86400000) + 1) / 7),
  };
}

export function getCurrentWeekTasks(): WeeklyTask[] {
  const { week } = getWeekInfo();
  return WEEKLY_TASK_POOLS[week % 3];
}

export async function getWeeklyProgress(userId: number) {
  const { year, week } = getWeekInfo();
  const tasks = getCurrentWeekTasks();
  const rows = await db.select().from(weeklyTaskProgressTable)
    .where(and(
      eq(weeklyTaskProgressTable.userId, userId),
      eq(weeklyTaskProgressTable.year, year),
      eq(weeklyTaskProgressTable.weekNumber, week),
    ));

  return tasks.map(task => {
    const row = rows.find(r => r.taskCode === task.code);
    return {
      task,
      progress: row?.progress ?? 0,
      completed: row?.completed ?? false,
    };
  });
}

export async function trackWeeklyTask(
  userId: number,
  type: WeeklyTask["type"],
  increment = 1,
): Promise<{ taskCompleted: WeeklyTask | null; premiumGranted: boolean }> {
  const { year, week } = getWeekInfo();
  const tasks = getCurrentWeekTasks().filter(t => t.type === type);

  let firstCompleted: WeeklyTask | null = null;
  let premiumGranted = false;

  for (const task of tasks) {
    const [existing] = await db.select().from(weeklyTaskProgressTable)
      .where(and(
        eq(weeklyTaskProgressTable.userId, userId),
        eq(weeklyTaskProgressTable.year, year),
        eq(weeklyTaskProgressTable.weekNumber, week),
        eq(weeklyTaskProgressTable.taskCode, task.code),
      ));

    if (existing?.completed) continue;

    const prevProgress = existing?.progress ?? 0;
    const newProgress = prevProgress + increment;
    const justCompleted = !existing?.completed && newProgress >= task.target;

    if (existing) {
      await db.update(weeklyTaskProgressTable)
        .set({ progress: Math.min(newProgress, task.target), completed: justCompleted, completedAt: justCompleted ? new Date() : null })
        .where(eq(weeklyTaskProgressTable.id, existing.id));
    } else {
      await db.insert(weeklyTaskProgressTable).values({
        userId, year, weekNumber: week, taskCode: task.code,
        progress: Math.min(newProgress, task.target),
        completed: justCompleted, completedAt: justCompleted ? new Date() : null,
      });
    }

    if (justCompleted) {
      firstCompleted = task;
      // Award points
      await db.update(usersTable)
        .set({ taskPoints: sql`${usersTable.taskPoints} + ${task.points}` })
        .where(eq(usersTable.id, userId));

      const freshUser = await getUserById(userId);
      const newTotal = (freshUser?.taskPoints ?? 0) + task.points;
      if (newTotal >= POINTS_FOR_PREMIUM) {
        const premiumUntil = new Date(Date.now() + PREMIUM_DAYS_FOR_TASKS * 24 * 60 * 60 * 1000);
        await db.update(usersTable)
          .set({ isPremium: true, premiumExpiresAt: premiumUntil, taskPoints: 0 })
          .where(eq(usersTable.id, userId));
        premiumGranted = true;
      }
    }
  }

  return { taskCompleted: firstCompleted, premiumGranted };
}
