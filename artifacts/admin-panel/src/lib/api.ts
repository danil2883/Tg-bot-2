const BASE = "/api";
const SECRET = "needit-admin-2026";

function headers() {
  return { "Content-Type": "application/json", "x-admin-secret": SECRET };
}

async function get<T>(path: string): Promise<T> {
  const res = await fetch(`${BASE}${path}`, { headers: headers() });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

async function post<T>(path: string, body?: unknown): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    method: "POST",
    headers: headers(),
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

export interface Stats {
  totalUsers: number;
  totalPosts: number;
  totalResponses: number;
  pendingReports: number;
  premiumUsers: number;
  bannedUsers: number;
  hiddenPosts: number;
}

export interface User {
  id: number;
  telegramId: number;
  username: string | null;
  firstName: string;
  lastName: string | null;
  language: string;
  isPremium: boolean;
  premiumExpiresAt: string | null;
  rating: number;
  requestCount: number;
  answerCount: number;
  likeCount: number;
  reportCount: number;
  isBanned: boolean;
  bannedReason: string | null;
  mutedUntil: string | null;
  createdAt: string;
}

export interface Post {
  id: number;
  authorId: number;
  title: string;
  description: string;
  category: string;
  budget: string | null;
  status: string;
  isPromoted: boolean;
  isPinned: boolean;
  isAnonymous: boolean;
  viewCount: number;
  answerCount: number;
  likeCount: number;
  dislikeCount: number;
  reportCount: number;
  isHidden: boolean;
  hiddenReason: string | null;
  createdAt: string;
}

export interface Report {
  id: number;
  reporterId: number;
  targetId: number;
  targetType: string;
  reason: string;
  comment: string | null;
  status: string;
  createdAt: string;
}

export const api = {
  getStats: () => get<Stats>("/admin/stats"),

  getUsers: (page = 1) => get<{ users: User[]; total: number; page: number }>(`/admin/users?page=${page}`),
  getUser: (id: number) => get<{ user: User; posts: Post[] }>(`/admin/users/${id}`),
  banUser: (id: number, reason: string) => post(`/admin/users/${id}/ban`, { reason }),
  unbanUser: (id: number) => post(`/admin/users/${id}/unban`),
  grantPremium: (id: number, days: number) => post(`/admin/users/${id}/premium`, { days }),
  revokePremium: (id: number) => post(`/admin/users/${id}/revoke-premium`),
  muteUser: (id: number, hours: number) => post(`/admin/users/${id}/mute`, { hours }),
  unmuteUser: (id: number) => post(`/admin/users/${id}/unmute`),
  messageUser: (id: number, message: string) => post(`/admin/users/${id}/message`, { message }),

  getPosts: (page = 1) => get<{ posts: Post[]; total: number }>(`/admin/posts?page=${page}`),
  hidePost: (id: number, reason: string) => post(`/admin/posts/${id}/hide`, { reason }),
  unhidePost: (id: number) => post(`/admin/posts/${id}/unhide`),
  pinPost: (id: number, pinned: boolean) => post(`/admin/posts/${id}/pin`, { pinned }),

  getReports: (page = 1) => get<{ reports: Report[]; total: number }>(`/admin/reports?page=${page}`),
  reviewReport: (id: number, action: string, note?: string) => post(`/admin/reports/${id}/review`, { action, note }),

  broadcast: (message: string) => post<{ sent: number; failed: number; total: number }>("/admin/broadcast", { message }),
};
