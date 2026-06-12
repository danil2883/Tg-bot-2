import { Switch, Route, Router as WouterRouter, Link, useLocation } from "wouter";
import { QueryClient, QueryClientProvider, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { api, type User, type Post, type Report } from "@/lib/api";

const queryClient = new QueryClient();

function Badge({ children, variant }: { children: React.ReactNode; variant: "premium" | "banned" | "free" | "hidden" | "pinned" | "promoted" | "active" | "danger" | "muted" }) {
  const styles: Record<string, string> = {
    premium: "bg-amber-500/15 text-amber-400 border border-amber-500/30",
    banned: "bg-red-500/15 text-red-400 border border-red-500/30",
    free: "bg-zinc-700/50 text-zinc-400 border border-zinc-600/30",
    hidden: "bg-red-500/15 text-red-400 border border-red-500/30",
    pinned: "bg-blue-500/15 text-blue-400 border border-blue-500/30",
    promoted: "bg-purple-500/15 text-purple-400 border border-purple-500/30",
    active: "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30",
    danger: "bg-red-500/15 text-red-400 border border-red-500/30",
    muted: "bg-orange-500/15 text-orange-400 border border-orange-500/30",
  };
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${styles[variant]}`}>
      {children}
    </span>
  );
}

function StatCard({ label, value, icon, sub }: { label: string; value: number | string; icon: string; sub?: string }) {
  return (
    <div className="rounded-2xl border border-white/8 bg-[#141414] p-5 flex gap-4 items-start">
      <div className="text-2xl mt-0.5">{icon}</div>
      <div>
        <div className="text-2xl font-bold tracking-tight">{typeof value === "number" ? value.toLocaleString() : value}</div>
        <div className="text-sm text-zinc-400 mt-0.5">{label}</div>
        {sub && <div className="text-xs text-zinc-600 mt-1">{sub}</div>}
      </div>
    </div>
  );
}

function Dashboard() {
  const { data, isLoading } = useQuery({ queryKey: ["stats"], queryFn: api.getStats, refetchInterval: 30000 });
  const [msg, setMsg] = useState("");
  const [result, setResult] = useState<{ sent: number; failed: number; total: number } | null>(null);
  const [loading, setLoading] = useState(false);

  async function send() {
    if (!msg.trim()) return;
    setLoading(true);
    try { const r = await api.broadcast(msg); setResult(r); setMsg(""); }
    catch { alert("Ошибка рассылки"); }
    finally { setLoading(false); }
  }

  const healthPct = data && data.totalUsers > 0 ? Math.round((data.premiumUsers / data.totalUsers) * 100) : 0;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Панель управления</h1>
        <p className="text-sm text-zinc-500 mt-1">Актуальные данные — обновление каждые 30 сек</p>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 animate-pulse">
          {[...Array(7)].map((_, i) => <div key={i} className="rounded-2xl border border-white/8 bg-[#141414] h-24" />)}
        </div>
      ) : data && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <StatCard label="Пользователей" value={data.totalUsers} icon="👥" sub={`${healthPct}% premium`} />
          <StatCard label="Постов" value={data.totalPosts} icon="📢" />
          <StatCard label="Ответов" value={data.totalResponses} icon="💬" />
          <StatCard label="Жалоб" value={data.pendingReports} icon="🚩" sub={data.pendingReports > 0 ? "Требуют проверки" : "Всё чисто"} />
          <StatCard label="Premium" value={data.premiumUsers} icon="💎" />
          <StatCard label="Забанено" value={data.bannedUsers} icon="🚫" />
          <StatCard label="Скрыто постов" value={data.hiddenPosts} icon="👁" />
        </div>
      )}

      <div className="rounded-2xl border border-white/8 bg-[#141414] p-6 space-y-4">
        <div>
          <h2 className="font-semibold text-base">Рассылка</h2>
          <p className="text-xs text-zinc-500 mt-0.5">Отправить сообщение всем пользователям через бота</p>
        </div>
        <textarea
          className="w-full rounded-xl bg-[#1c1c1c] border border-white/8 p-3 text-sm resize-none h-24 focus:outline-none focus:ring-1 focus:ring-blue-500/50 placeholder:text-zinc-600"
          placeholder="Текст сообщения..."
          value={msg}
          onChange={e => setMsg(e.target.value)}
        />
        <div className="flex items-center gap-4">
          <button onClick={send} disabled={loading || !msg.trim()} className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium disabled:opacity-40 transition-colors">
            {loading ? "Отправка..." : "Разослать всем"}
          </button>
          {result && <span className="text-sm text-emerald-400">Отправлено {result.sent}/{result.total} · Ошибок: {result.failed}</span>}
        </div>
      </div>
    </div>
  );
}

function SearchInput({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <div className="relative">
      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500 text-sm">🔍</span>
      <input type="text" value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder}
        className="w-full pl-9 pr-4 py-2 rounded-xl bg-[#1c1c1c] border border-white/8 text-sm focus:outline-none focus:ring-1 focus:ring-blue-500/50 placeholder:text-zinc-600" />
    </div>
  );
}

function UserAvatar({ name }: { name: string }) {
  const initials = name.split(" ").map(p => p[0]).join("").toUpperCase().slice(0, 2);
  const colors = ["bg-blue-600", "bg-purple-600", "bg-amber-600", "bg-emerald-600", "bg-red-600"];
  const color = colors[name.charCodeAt(0) % colors.length];
  return (
    <div className={`w-8 h-8 rounded-full ${color} flex items-center justify-center text-xs font-bold text-white flex-shrink-0`}>
      {initials || "?"}
    </div>
  );
}

function isMutedNow(user: User): boolean {
  if (!user.mutedUntil) return false;
  return new Date(user.mutedUntil) > new Date();
}

function UsersPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<User | null>(null);
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({ queryKey: ["users", page], queryFn: () => api.getUsers(page) });
  const [msgText, setMsgText] = useState("");
  const [premiumDays, setPremiumDays] = useState("30");
  const [muteHours, setMuteHours] = useState("24");

  const filtered = data?.users.filter(u =>
    !search || u.firstName.toLowerCase().includes(search.toLowerCase()) ||
    u.username?.toLowerCase().includes(search.toLowerCase()) ||
    String(u.telegramId).includes(search)
  ) ?? [];

  async function ban(user: User) {
    const reason = prompt("Причина бана:", "Нарушение правил") ?? "";
    if (!reason) return;
    await api.banUser(user.id, reason);
    qc.invalidateQueries({ queryKey: ["users"] });
    setSelected(null);
  }

  async function unban(user: User) {
    await api.unbanUser(user.id);
    qc.invalidateQueries({ queryKey: ["users"] });
    setSelected(s => s?.id === user.id ? { ...s, isBanned: false } : s);
  }

  async function grantPremium(user: User) {
    await api.grantPremium(user.id, parseInt(premiumDays, 10));
    qc.invalidateQueries({ queryKey: ["users"] });
    setSelected(s => s?.id === user.id ? { ...s, isPremium: true } : s);
  }

  async function revokePremium(user: User) {
    await api.revokePremium(user.id);
    qc.invalidateQueries({ queryKey: ["users"] });
    setSelected(s => s?.id === user.id ? { ...s, isPremium: false } : s);
  }

  async function muteUser(user: User) {
    await api.muteUser(user.id, parseInt(muteHours, 10));
    qc.invalidateQueries({ queryKey: ["users"] });
    const until = new Date(Date.now() + parseInt(muteHours, 10) * 3600000).toISOString();
    setSelected(s => s?.id === user.id ? { ...s, mutedUntil: until } : s);
  }

  async function unmuteUser(user: User) {
    await api.unmuteUser(user.id);
    qc.invalidateQueries({ queryKey: ["users"] });
    setSelected(s => s?.id === user.id ? { ...s, mutedUntil: null } : s);
  }

  async function sendMsg(user: User) {
    if (!msgText.trim()) return;
    await api.messageUser(user.id, msgText);
    setMsgText("");
    alert("Сообщение отправлено!");
  }

  const totalPages = Math.ceil((data?.total ?? 0) / 20);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Пользователи</h1>
        <p className="text-sm text-zinc-500 mt-0.5">{data?.total ?? 0} всего</p>
      </div>
      <SearchInput value={search} onChange={setSearch} placeholder="Поиск по имени, username или Telegram ID..." />

      <div className="flex gap-4">
        <div className="flex-1 rounded-2xl border border-white/8 bg-[#141414] overflow-hidden min-w-0">
          {isLoading ? (
            <div className="p-8 text-center text-zinc-500 text-sm animate-pulse">Загрузка...</div>
          ) : (
            <>
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-white/8">
                    <th className="text-left px-4 py-3 font-medium text-zinc-500 text-xs uppercase tracking-wider">Пользователь</th>
                    <th className="text-left px-4 py-3 font-medium text-zinc-500 text-xs uppercase tracking-wider">Активность</th>
                    <th className="text-left px-4 py-3 font-medium text-zinc-500 text-xs uppercase tracking-wider">Статус</th>
                    <th className="text-left px-4 py-3 font-medium text-zinc-500 text-xs uppercase tracking-wider">Дата</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {filtered.map(user => (
                    <tr key={user.id} className={`cursor-pointer hover:bg-white/3 transition-colors ${selected?.id === user.id ? "bg-white/5" : ""}`} onClick={() => setSelected(user)}>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <UserAvatar name={user.firstName} />
                          <div>
                            <div className="font-medium text-sm flex items-center gap-1.5">
                              {user.firstName} {user.lastName ?? ""}
                              {user.isPremium && <span className="text-amber-400 text-xs">💎</span>}
                            </div>
                            <div className="text-zinc-500 text-xs">{user.username ? `@${user.username}` : `ID: ${user.telegramId}`}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-zinc-400">
                        <div>⭐ {user.rating} очков</div>
                        <div className="text-zinc-600">📢 {user.requestCount} · 💬 {user.answerCount}</div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex gap-1 flex-wrap">
                          {user.isPremium && <Badge variant="premium">💎 Premium</Badge>}
                          {user.isBanned && <Badge variant="banned">Бан</Badge>}
                          {isMutedNow(user) && <Badge variant="muted">🔇 Мут</Badge>}
                          {!user.isPremium && !user.isBanned && !isMutedNow(user) && <Badge variant="free">Обычный</Badge>}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-zinc-500">{new Date(user.createdAt).toLocaleDateString("ru-RU")}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="flex items-center justify-between px-4 py-3 border-t border-white/8">
                <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1} className="px-3 py-1.5 rounded-lg bg-[#1c1c1c] border border-white/8 text-sm disabled:opacity-40 hover:bg-white/5 transition-colors">Назад</button>
                <span className="text-sm text-zinc-500">Страница {page} из {totalPages || 1}</span>
                <button onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page >= totalPages} className="px-3 py-1.5 rounded-lg bg-[#1c1c1c] border border-white/8 text-sm disabled:opacity-40 hover:bg-white/5 transition-colors">Вперёд</button>
              </div>
            </>
          )}
        </div>

        {selected && (
          <div className="w-72 rounded-2xl border border-white/8 bg-[#141414] p-5 space-y-5 shrink-0 self-start">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <UserAvatar name={selected.firstName} />
                <div>
                  <div className="font-semibold text-sm">{selected.firstName} {selected.lastName ?? ""}</div>
                  <div className="text-zinc-500 text-xs">{selected.username ? `@${selected.username}` : `#${selected.telegramId}`}</div>
                </div>
              </div>
              <button onClick={() => setSelected(null)} className="text-zinc-600 hover:text-zinc-300 text-xl leading-none transition-colors">×</button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {[{ label: "Рейтинг", value: selected.rating, accent: true }, { label: "Постов", value: selected.requestCount }, { label: "Ответов", value: selected.answerCount }, { label: "Лайков", value: selected.likeCount }].map(s => (
                <div key={s.label} className="rounded-xl bg-[#1c1c1c] border border-white/5 p-3">
                  <div className="text-xs text-zinc-500">{s.label}</div>
                  <div className={`text-lg font-bold mt-0.5 ${s.accent ? "text-blue-400" : ""}`}>{s.value}</div>
                </div>
              ))}
            </div>

            <div className="space-y-2">
              <div className="text-xs font-medium text-zinc-500 uppercase tracking-wider">Premium</div>
              {selected.isPremium ? (
                <>
                  {selected.premiumExpiresAt && <div className="text-xs text-zinc-400">До: {new Date(selected.premiumExpiresAt).toLocaleDateString("ru-RU")}</div>}
                  <button onClick={() => revokePremium(selected)} className="w-full py-2 rounded-xl bg-amber-500/10 text-amber-400 text-sm hover:bg-amber-500/20 transition-colors border border-amber-500/20">Снять Premium</button>
                </>
              ) : (
                <div className="flex gap-2">
                  <input type="number" value={premiumDays} onChange={e => setPremiumDays(e.target.value)} className="w-16 rounded-lg bg-[#1c1c1c] border border-white/8 p-2 text-sm text-center focus:outline-none" />
                  <button onClick={() => grantPremium(selected)} className="flex-1 py-2 rounded-xl bg-amber-500/10 text-amber-400 text-sm hover:bg-amber-500/20 transition-colors border border-amber-500/20">Выдать {premiumDays}д</button>
                </div>
              )}
            </div>

            <div className="space-y-2">
              <div className="text-xs font-medium text-zinc-500 uppercase tracking-wider">Мут</div>
              {isMutedNow(selected) ? (
                <>
                  <div className="text-xs text-orange-400">Мут до: {new Date(selected.mutedUntil!).toLocaleString("ru-RU")}</div>
                  <button onClick={() => unmuteUser(selected)} className="w-full py-2 rounded-xl bg-orange-500/10 text-orange-400 text-sm hover:bg-orange-500/20 transition-colors border border-orange-500/20">Снять мут</button>
                </>
              ) : (
                <div className="flex gap-2">
                  <input type="number" value={muteHours} onChange={e => setMuteHours(e.target.value)} className="w-16 rounded-lg bg-[#1c1c1c] border border-white/8 p-2 text-sm text-center focus:outline-none" />
                  <button onClick={() => muteUser(selected)} className="flex-1 py-2 rounded-xl bg-orange-500/10 text-orange-400 text-sm hover:bg-orange-500/20 transition-colors border border-orange-500/20">Мут {muteHours}ч</button>
                </div>
              )}
            </div>

            <div className="space-y-2">
              <div className="text-xs font-medium text-zinc-500 uppercase tracking-wider">Сообщение</div>
              <textarea value={msgText} onChange={e => setMsgText(e.target.value)} className="w-full rounded-xl bg-[#1c1c1c] border border-white/8 p-3 text-xs resize-none h-16 focus:outline-none placeholder:text-zinc-600" placeholder="Текст сообщения..." />
              <button onClick={() => sendMsg(selected)} disabled={!msgText.trim()} className="w-full py-2 rounded-xl bg-blue-600/20 text-blue-400 text-sm disabled:opacity-40 hover:bg-blue-600/30 transition-colors border border-blue-500/20">Отправить через бота</button>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-medium text-zinc-500 uppercase tracking-wider">Модерация</div>
              {selected.isBanned ? (
                <button onClick={() => unban(selected)} className="w-full py-2 rounded-xl bg-emerald-500/10 text-emerald-400 text-sm hover:bg-emerald-500/20 transition-colors border border-emerald-500/20">Разбанить</button>
              ) : (
                <button onClick={() => ban(selected)} className="w-full py-2 rounded-xl bg-red-500/10 text-red-400 text-sm hover:bg-red-500/20 transition-colors border border-red-500/20">Забанить</button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function PostsPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({ queryKey: ["posts", page], queryFn: () => api.getPosts(page) });
  const filtered = data?.posts.filter(p => !search || p.title.toLowerCase().includes(search.toLowerCase()) || p.category.toLowerCase().includes(search.toLowerCase())) ?? [];

  async function hide(post: Post) {
    const reason = prompt("Причина скрытия:", "Нарушение правил") ?? "";
    if (!reason) return;
    await api.hidePost(post.id, reason);
    qc.invalidateQueries({ queryKey: ["posts"] });
  }
  async function unhide(post: Post) { await api.unhidePost(post.id); qc.invalidateQueries({ queryKey: ["posts"] }); }
  async function pin(post: Post) { await api.pinPost(post.id, !post.isPinned); qc.invalidateQueries({ queryKey: ["posts"] }); }

  const totalPages = Math.ceil((data?.total ?? 0) / 20);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Посты</h1>
        <p className="text-sm text-zinc-500 mt-0.5">{data?.total ?? 0} всего</p>
      </div>
      <SearchInput value={search} onChange={setSearch} placeholder="Поиск по заголовку или категории..." />

      <div className="rounded-2xl border border-white/8 bg-[#141414] overflow-hidden">
        {isLoading ? <div className="p-8 text-center text-zinc-500 text-sm animate-pulse">Загрузка...</div> : (
          <>
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-white/8">
                  <th className="text-left px-4 py-3 font-medium text-zinc-500 text-xs uppercase tracking-wider">Пост</th>
                  <th className="text-left px-4 py-3 font-medium text-zinc-500 text-xs uppercase tracking-wider">Статистика</th>
                  <th className="text-left px-4 py-3 font-medium text-zinc-500 text-xs uppercase tracking-wider">Статус</th>
                  <th className="text-left px-4 py-3 font-medium text-zinc-500 text-xs uppercase tracking-wider">Дата</th>
                  <th className="text-left px-4 py-3 font-medium text-zinc-500 text-xs uppercase tracking-wider">Действия</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {filtered.map(post => (
                  <tr key={post.id} className="hover:bg-white/3 transition-colors">
                    <td className="px-4 py-3 max-w-xs">
                      <div className="font-medium truncate text-sm">{post.title}</div>
                      <div className="text-zinc-500 text-xs truncate mt-0.5">{post.description.substring(0, 80)}</div>
                      <span className="inline-block mt-1 text-xs text-blue-400 bg-blue-500/10 px-1.5 py-0.5 rounded">{post.category}</span>
                    </td>
                    <td className="px-4 py-3 text-xs text-zinc-400 whitespace-nowrap">
                      <div>👁 {post.viewCount}</div>
                      <div className="text-zinc-600">💬 {post.answerCount} · 👍 {post.likeCount}</div>
                      {post.reportCount > 0 && <div className="text-red-400">🚩 {post.reportCount}</div>}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-col gap-1">
                        {post.isHidden && <Badge variant="hidden">Скрыт</Badge>}
                        {post.isPinned && <Badge variant="pinned">Закреплён</Badge>}
                        {post.isPromoted && <Badge variant="promoted">Продвигается</Badge>}
                        {!post.isHidden && !post.isPinned && !post.isPromoted && <Badge variant="active">{post.status}</Badge>}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs text-zinc-500">{new Date(post.createdAt).toLocaleDateString("ru-RU")}</td>
                    <td className="px-4 py-3">
                      <div className="flex gap-1.5">
                        <button onClick={() => pin(post)} className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${post.isPinned ? "bg-blue-500/20 text-blue-400 border border-blue-500/20" : "bg-[#1c1c1c] border border-white/8 hover:bg-white/5"}`}>
                          {post.isPinned ? "Открепить" : "Закрепить"}
                        </button>
                        {post.isHidden
                          ? <button onClick={() => unhide(post)} className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 transition-colors">Показать</button>
                          : <button onClick={() => hide(post)} className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-red-500/10 text-red-400 border border-red-500/20 transition-colors">Скрыть</button>
                        }
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="flex items-center justify-between px-4 py-3 border-t border-white/8">
              <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1} className="px-3 py-1.5 rounded-lg bg-[#1c1c1c] border border-white/8 text-sm disabled:opacity-40 hover:bg-white/5 transition-colors">Назад</button>
              <span className="text-sm text-zinc-500">Страница {page} из {totalPages || 1}</span>
              <button onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page >= totalPages} className="px-3 py-1.5 rounded-lg bg-[#1c1c1c] border border-white/8 text-sm disabled:opacity-40 hover:bg-white/5 transition-colors">Вперёд</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function ReportsPage() {
  const [page, setPage] = useState(1);
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({ queryKey: ["reports", page], queryFn: () => api.getReports(page) });

  async function review(report: Report, action: "actioned" | "dismissed") {
    const note = action === "actioned" ? prompt("Действие:", "Контент удалён") ?? "" : "Отклонено";
    await api.reviewReport(report.id, action, note);
    qc.invalidateQueries({ queryKey: ["reports"] });
  }

  const totalPages = Math.ceil((data?.total ?? 0) / 20);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          Жалобы
          {(data?.total ?? 0) > 0 && (
            <span className="ml-3 px-2 py-0.5 rounded-full bg-red-500/15 text-red-400 text-sm font-normal border border-red-500/30">{data?.total} ожидают</span>
          )}
        </h1>
        <p className="text-sm text-zinc-500 mt-0.5">Проверьте жалобы пользователей</p>
      </div>

      <div className="rounded-2xl border border-white/8 bg-[#141414] overflow-hidden">
        {isLoading ? <div className="p-8 text-center text-zinc-500 text-sm animate-pulse">Загрузка...</div>
          : !data?.reports.length ? (
            <div className="p-12 text-center">
              <div className="text-3xl mb-3">✅</div>
              <div className="text-zinc-400 font-medium">Жалоб нет</div>
              <div className="text-zinc-600 text-sm mt-1">Всё чисто!</div>
            </div>
          ) : (
            <>
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-white/8">
                    <th className="text-left px-4 py-3 font-medium text-zinc-500 text-xs uppercase tracking-wider">От кого</th>
                    <th className="text-left px-4 py-3 font-medium text-zinc-500 text-xs uppercase tracking-wider">Цель</th>
                    <th className="text-left px-4 py-3 font-medium text-zinc-500 text-xs uppercase tracking-wider">Причина</th>
                    <th className="text-left px-4 py-3 font-medium text-zinc-500 text-xs uppercase tracking-wider">Дата</th>
                    <th className="text-left px-4 py-3 font-medium text-zinc-500 text-xs uppercase tracking-wider">Действия</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {data.reports.map(report => (
                    <tr key={report.id} className="hover:bg-white/3 transition-colors">
                      <td className="px-4 py-3 text-xs text-zinc-400">Пользователь #{report.reporterId}</td>
                      <td className="px-4 py-3 text-xs">
                        <span className="px-2 py-0.5 rounded bg-[#1c1c1c] border border-white/8 text-zinc-400">{report.targetType}</span>
                        <span className="ml-1.5 text-zinc-600">#{report.targetId}</span>
                      </td>
                      <td className="px-4 py-3"><Badge variant="danger">{report.reason}</Badge></td>
                      <td className="px-4 py-3 text-xs text-zinc-500">{new Date(report.createdAt).toLocaleDateString("ru-RU")}</td>
                      <td className="px-4 py-3">
                        <div className="flex gap-1.5">
                          <button onClick={() => review(report, "actioned")} className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-red-500/10 text-red-400 hover:bg-red-500/20 border border-red-500/20 transition-colors">Принять меры</button>
                          <button onClick={() => review(report, "dismissed")} className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-[#1c1c1c] border border-white/8 hover:bg-white/5 transition-colors">Отклонить</button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {totalPages > 1 && (
                <div className="flex items-center justify-between px-4 py-3 border-t border-white/8">
                  <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1} className="px-3 py-1.5 rounded-lg bg-[#1c1c1c] border border-white/8 text-sm disabled:opacity-40 hover:bg-white/5 transition-colors">Назад</button>
                  <span className="text-sm text-zinc-500">Страница {page} из {totalPages}</span>
                  <button onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page >= totalPages} className="px-3 py-1.5 rounded-lg bg-[#1c1c1c] border border-white/8 text-sm disabled:opacity-40 hover:bg-white/5 transition-colors">Вперёд</button>
                </div>
              )}
            </>
          )}
      </div>
    </div>
  );
}

function NavItem({ href, label, icon, badge }: { href: string; label: string; icon: string; badge?: number }) {
  const [location] = useLocation();
  return (
    <Link href={href} className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${location === href ? "bg-white/10 text-white" : "text-zinc-400 hover:text-zinc-200 hover:bg-white/5"}`}>
      <span className="text-base">{icon}</span>
      <span className="flex-1">{label}</span>
      {badge !== undefined && badge > 0 && (
        <span className="px-1.5 py-0.5 rounded-full bg-red-500/20 text-red-400 text-xs font-medium border border-red-500/20">{badge}</span>
      )}
    </Link>
  );
}

function Sidebar() {
  const { data } = useQuery({ queryKey: ["stats"], queryFn: api.getStats, refetchInterval: 60000 });
  return (
    <aside className="w-60 min-h-screen bg-[#0a0a0a] border-r border-white/8 flex flex-col">
      <div className="p-5 border-b border-white/8">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center text-sm font-bold text-white">N</div>
          <div>
            <div className="text-sm font-semibold">NeedIt</div>
            <div className="text-xs text-zinc-500">Панель управления</div>
          </div>
        </div>
      </div>
      <nav className="flex-1 p-3 space-y-0.5">
        <NavItem href="/" icon="📊" label="Обзор" />
        <NavItem href="/users" icon="👥" label="Пользователи" />
        <NavItem href="/posts" icon="📢" label="Посты" />
        <NavItem href="/reports" icon="🚩" label="Жалобы" badge={data?.pendingReports} />
      </nav>
      <div className="p-4 border-t border-white/8">
        <div className="text-xs text-zinc-600">v1.0 · NeedIt Bot</div>
      </div>
    </aside>
  );
}

function Layout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen bg-[#0d0d0d]">
      <Sidebar />
      <main className="flex-1 p-8 overflow-auto">{children}</main>
    </div>
  );
}

function Router() {
  return (
    <Layout>
      <Switch>
        <Route path="/" component={Dashboard} />
        <Route path="/users" component={UsersPage} />
        <Route path="/posts" component={PostsPage} />
        <Route path="/reports" component={ReportsPage} />
        <Route><div className="text-zinc-500">Страница не найдена</div></Route>
      </Switch>
    </Layout>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
        <Router />
      </WouterRouter>
    </QueryClientProvider>
  );
}
