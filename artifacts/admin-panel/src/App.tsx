import { Switch, Route, Router as WouterRouter, Link, useLocation } from "wouter";
import { QueryClient, QueryClientProvider, useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { useState, useRef } from "react";
import { api, type User, type Post, type Report } from "@/lib/api";

const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: 30000 } } });

// ─── Primitive components ─────────────────────────────────────────────────────

function Chip({ children, color }: { children: React.ReactNode; color: string }) {
  const map: Record<string, string> = {
    amber: "bg-amber-400/10 text-amber-300 ring-amber-400/20",
    red: "bg-red-400/10 text-red-300 ring-red-400/20",
    emerald: "bg-emerald-400/10 text-emerald-300 ring-emerald-400/20",
    blue: "bg-blue-400/10 text-blue-300 ring-blue-400/20",
    purple: "bg-purple-400/10 text-purple-300 ring-purple-400/20",
    zinc: "bg-zinc-400/10 text-zinc-400 ring-zinc-400/20",
    orange: "bg-orange-400/10 text-orange-300 ring-orange-400/20",
  };
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium ring-1 ring-inset ${map[color] ?? map.zinc}`}>
      {children}
    </span>
  );
}

function Avatar({ name, size = "sm" }: { name: string; size?: "sm" | "md" }) {
  const initials = name.split(" ").map(p => p[0]).join("").toUpperCase().slice(0, 2) || "?";
  const colors = ["bg-violet-600", "bg-blue-600", "bg-emerald-600", "bg-amber-600", "bg-rose-600"];
  const color = colors[name.charCodeAt(0) % colors.length];
  const sz = size === "md" ? "w-10 h-10 text-sm" : "w-8 h-8 text-xs";
  return (
    <div className={`${sz} ${color} rounded-full flex items-center justify-center font-bold text-white shrink-0`}>
      {initials}
    </div>
  );
}

function StatCard({ label, value, icon, trend, sub }: { label: string; value: number | string; icon: string; trend?: "up" | "down" | "neutral"; sub?: string }) {
  return (
    <div className="group relative overflow-hidden rounded-2xl bg-white/4 ring-1 ring-white/10 p-5 hover:bg-white/6 transition-colors">
      <div className="flex items-start justify-between">
        <div>
          <div className="text-xs font-medium text-zinc-500 uppercase tracking-widest">{label}</div>
          <div className="text-3xl font-bold mt-2 tabular-nums">{typeof value === "number" ? value.toLocaleString("ru-RU") : value}</div>
          {sub && <div className="text-xs text-zinc-500 mt-1">{sub}</div>}
        </div>
        <div className="text-2xl opacity-60">{icon}</div>
      </div>
    </div>
  );
}

function Input({ label, value, onChange, type = "text", placeholder }: { label?: string; value: string; onChange: (v: string) => void; type?: string; placeholder?: string }) {
  return (
    <div className="space-y-1.5">
      {label && <label className="block text-xs font-medium text-zinc-400">{label}</label>}
      <input
        type={type}
        value={value}
        onChange={e => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full px-3 py-2 rounded-xl bg-white/5 ring-1 ring-white/10 text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:ring-1 focus:ring-blue-500/60"
      />
    </div>
  );
}

function Btn({ children, onClick, variant = "primary", disabled, size = "md", full }: {
  children: React.ReactNode; onClick?: () => void; variant?: "primary" | "ghost" | "danger" | "amber" | "orange" | "emerald"; disabled?: boolean; size?: "sm" | "md"; full?: boolean;
}) {
  const v = {
    primary: "bg-blue-600 hover:bg-blue-500 text-white",
    ghost: "bg-white/6 hover:bg-white/10 text-zinc-300 ring-1 ring-white/10",
    danger: "bg-red-500/15 hover:bg-red-500/25 text-red-400 ring-1 ring-red-500/20",
    amber: "bg-amber-500/15 hover:bg-amber-500/25 text-amber-400 ring-1 ring-amber-500/20",
    orange: "bg-orange-500/15 hover:bg-orange-500/25 text-orange-400 ring-1 ring-orange-500/20",
    emerald: "bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-400 ring-1 ring-emerald-500/20",
  }[variant];
  const sz = size === "sm" ? "px-3 py-1.5 text-xs" : "px-4 py-2 text-sm";
  return (
    <button onClick={onClick} disabled={disabled}
      className={`${v} ${sz} ${full ? "w-full" : ""} rounded-xl font-medium transition-colors disabled:opacity-40 disabled:cursor-not-allowed`}>
      {children}
    </button>
  );
}

function isMutedNow(u: User) { return !!(u.mutedUntil && new Date(u.mutedUntil) > new Date()); }

// ─── Dashboard ────────────────────────────────────────────────────────────────

function Dashboard() {
  const { data, isLoading } = useQuery({ queryKey: ["stats"], queryFn: api.getStats, refetchInterval: 30000 });
  const [msg, setMsg] = useState("");
  const [result, setResult] = useState<{ sent: number; failed: number; total: number } | null>(null);
  const [sending, setSending] = useState(false);

  async function broadcast() {
    if (!msg.trim()) return;
    setSending(true);
    try { const r = await api.broadcast(msg); setResult(r); setMsg(""); }
    catch { alert("Ошибка рассылки"); }
    finally { setSending(false); }
  }

  const pct = data && data.totalUsers > 0 ? Math.round(data.premiumUsers / data.totalUsers * 100) : 0;

  return (
    <div className="space-y-8 max-w-5xl">
      <div>
        <h1 className="text-xl font-semibold">Панель управления</h1>
        <p className="text-sm text-zinc-500 mt-0.5">Обновляется каждые 30 сек</p>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[...Array(7)].map((_, i) => <div key={i} className="rounded-2xl bg-white/4 h-24 animate-pulse" />)}
        </div>
      ) : data && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <StatCard label="Пользователей" value={data.totalUsers} icon="👥" sub={`${pct}% premium`} />
          <StatCard label="Постов" value={data.totalPosts} icon="📢" />
          <StatCard label="Ответов" value={data.totalResponses} icon="💬" />
          <StatCard label="Жалоб" value={data.pendingReports} icon="🚩" sub={data.pendingReports > 0 ? "Требуют проверки" : "Всё чисто"} />
          <StatCard label="Premium" value={data.premiumUsers} icon="💎" />
          <StatCard label="Заблокировано" value={data.bannedUsers} icon="🚫" />
          <StatCard label="Скрыто" value={data.hiddenPosts} icon="👁" />
        </div>
      )}

      <div className="rounded-2xl bg-white/4 ring-1 ring-white/10 p-6 max-w-2xl space-y-4">
        <div>
          <h2 className="font-semibold">Рассылка</h2>
          <p className="text-xs text-zinc-500 mt-0.5">Сообщение всем пользователям через бот</p>
        </div>
        <textarea
          className="w-full rounded-xl bg-white/5 ring-1 ring-white/10 p-3 text-sm resize-none h-24 focus:outline-none focus:ring-1 focus:ring-blue-500/60 placeholder:text-zinc-600"
          placeholder="Текст сообщения..."
          value={msg} onChange={e => setMsg(e.target.value)}
        />
        <div className="flex items-center gap-4">
          <Btn onClick={broadcast} disabled={sending || !msg.trim()}>
            {sending ? "Отправка..." : "Разослать всем"}
          </Btn>
          {result && <span className="text-sm text-emerald-400">✅ {result.sent}/{result.total} · {result.failed} ошибок</span>}
        </div>
      </div>
    </div>
  );
}

// ─── Users ────────────────────────────────────────────────────────────────────

function UserPanel({ user, onClose, onRefresh }: { user: User; onClose: () => void; onRefresh: () => void }) {
  const [premiumDays, setPremiumDays] = useState("30");
  const [muteHours, setMuteHours] = useState("24");
  const [msgText, setMsgText] = useState("");
  const [loading, setLoading] = useState<string | null>(null);

  async function run(key: string, fn: () => Promise<any>) {
    setLoading(key);
    try { await fn(); onRefresh(); } catch (e) { alert("Ошибка операции"); }
    finally { setLoading(null); }
  }

  const muted = isMutedNow(user);

  return (
    <div className="w-72 shrink-0 self-start sticky top-0 rounded-2xl bg-white/4 ring-1 ring-white/10 p-5 space-y-5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Avatar name={user.firstName} size="md" />
          <div>
            <div className="font-semibold text-sm">{user.firstName} {user.lastName ?? ""}</div>
            <div className="text-zinc-500 text-xs">{user.username ? `@${user.username}` : `ID ${user.telegramId}`}</div>
          </div>
        </div>
        <button onClick={onClose} className="text-zinc-600 hover:text-zinc-300 text-lg leading-none">×</button>
      </div>

      <div className="grid grid-cols-2 gap-2">
        {[["Рейтинг", user.rating, "⭐"], ["Постов", user.requestCount, "📢"], ["Ответов", user.answerCount, "💬"], ["Лайков", user.likeCount, "👍"]].map(([l, v, ic]) => (
          <div key={l as string} className="rounded-xl bg-white/3 ring-1 ring-white/8 p-3">
            <div className="text-xs text-zinc-500">{ic} {l}</div>
            <div className="text-lg font-bold mt-0.5">{v}</div>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap gap-1.5">
        {user.isPremium && <Chip color="amber">💎 Premium</Chip>}
        {user.isBanned && <Chip color="red">🚫 Бан</Chip>}
        {muted && <Chip color="orange">🔇 Мут</Chip>}
        {!user.isPremium && !user.isBanned && !muted && <Chip color="zinc">Обычный</Chip>}
      </div>

      <hr className="border-white/8" />

      {/* Premium */}
      <div className="space-y-2">
        <div className="text-xs font-semibold text-zinc-500 uppercase tracking-widest">Premium</div>
        {user.isPremium ? (
          <>
            {user.premiumExpiresAt && <p className="text-xs text-zinc-400">До: {new Date(user.premiumExpiresAt).toLocaleDateString("ru-RU")}</p>}
            <Btn variant="amber" full onClick={() => run("revoke", () => api.revokePremium(user.id))} disabled={loading === "revoke"}>Снять Premium</Btn>
          </>
        ) : (
          <div className="flex gap-2">
            <input type="number" value={premiumDays} onChange={e => setPremiumDays(e.target.value)}
              className="w-16 rounded-lg bg-white/5 ring-1 ring-white/10 p-2 text-sm text-center focus:outline-none" />
            <Btn variant="amber" full onClick={() => run("premium", () => api.grantPremium(user.id, parseInt(premiumDays)))} disabled={loading === "premium"}>
              +{premiumDays} дн.
            </Btn>
          </div>
        )}
      </div>

      {/* Mute */}
      <div className="space-y-2">
        <div className="text-xs font-semibold text-zinc-500 uppercase tracking-widest">Мут</div>
        {muted ? (
          <>
            <p className="text-xs text-orange-400">До: {new Date(user.mutedUntil!).toLocaleString("ru-RU")}</p>
            <Btn variant="orange" full onClick={() => run("unmute", () => api.unmuteUser(user.id))} disabled={loading === "unmute"}>Снять мут</Btn>
          </>
        ) : (
          <div className="flex gap-2">
            <input type="number" value={muteHours} onChange={e => setMuteHours(e.target.value)}
              className="w-16 rounded-lg bg-white/5 ring-1 ring-white/10 p-2 text-sm text-center focus:outline-none" />
            <Btn variant="orange" full onClick={() => run("mute", () => api.muteUser(user.id, parseInt(muteHours)))} disabled={loading === "mute"}>
              {muteHours}ч
            </Btn>
          </div>
        )}
      </div>

      {/* Message */}
      <div className="space-y-2">
        <div className="text-xs font-semibold text-zinc-500 uppercase tracking-widest">Сообщение</div>
        <textarea value={msgText} onChange={e => setMsgText(e.target.value)}
          className="w-full rounded-xl bg-white/5 ring-1 ring-white/10 p-3 text-xs resize-none h-16 focus:outline-none placeholder:text-zinc-600"
          placeholder="Текст сообщения..." />
        <Btn variant="primary" full disabled={!msgText.trim() || loading === "msg"} onClick={() => run("msg", async () => { await api.messageUser(user.id, msgText); setMsgText(""); })}>
          Отправить в бот
        </Btn>
      </div>

      {/* Ban */}
      <div className="space-y-2">
        <div className="text-xs font-semibold text-zinc-500 uppercase tracking-widest">Блокировка</div>
        {user.isBanned ? (
          <>
            {user.bannedReason && <p className="text-xs text-red-400">Причина: {user.bannedReason}</p>}
            <Btn variant="emerald" full onClick={() => run("unban", () => api.unbanUser(user.id))} disabled={loading === "unban"}>Разблокировать</Btn>
          </>
        ) : (
          <Btn variant="danger" full onClick={async () => {
            const reason = prompt("Причина бана:", "Нарушение правил");
            if (reason) run("ban", () => api.banUser(user.id, reason));
          }} disabled={loading === "ban"}>Заблокировать</Btn>
        )}
      </div>
    </div>
  );
}

function UsersPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<User | null>(null);
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({ queryKey: ["users", page], queryFn: () => api.getUsers(page) });

  const filtered = data?.users.filter(u =>
    !search ||
    u.firstName.toLowerCase().includes(search.toLowerCase()) ||
    u.username?.toLowerCase().includes(search.toLowerCase()) ||
    String(u.telegramId).includes(search)
  ) ?? [];

  const totalPages = Math.ceil((data?.total ?? 0) / 20);

  function refresh() {
    qc.invalidateQueries({ queryKey: ["users"] });
    qc.invalidateQueries({ queryKey: ["stats"] });
    setSelected(null);
  }

  return (
    <div className="space-y-5 max-w-6xl">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold">Пользователи</h1>
          <p className="text-sm text-zinc-500 mt-0.5">{data?.total ?? 0} всего</p>
        </div>
      </div>

      <div className="relative max-w-sm">
        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500 text-sm">🔍</span>
        <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Поиск по имени, юзернейму, ID..."
          className="w-full pl-9 pr-4 py-2 rounded-xl bg-white/5 ring-1 ring-white/10 text-sm focus:outline-none focus:ring-1 focus:ring-blue-500/60 placeholder:text-zinc-600" />
      </div>

      <div className="flex gap-5 items-start">
        <div className="flex-1 rounded-2xl bg-white/4 ring-1 ring-white/10 overflow-hidden min-w-0">
          {isLoading ? <div className="p-8 text-center text-zinc-500 text-sm animate-pulse">Загрузка...</div> : (
            <>
              <table className="w-full text-sm">
                <thead className="border-b border-white/8">
                  <tr>
                    {["Пользователь", "Активность", "Статус", "Дата"].map(h => (
                      <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-zinc-500 uppercase tracking-widest">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {filtered.map(u => (
                    <tr key={u.id} onClick={() => setSelected(u)}
                      className={`cursor-pointer transition-colors hover:bg-white/3 ${selected?.id === u.id ? "bg-white/5" : ""}`}>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <Avatar name={u.firstName} />
                          <div>
                            <div className="font-medium text-sm flex items-center gap-1">
                              {u.firstName} {u.lastName ?? ""}
                              {u.isPremium && <span className="text-amber-400 text-xs">💎</span>}
                            </div>
                            <div className="text-zinc-500 text-xs">{u.username ? `@${u.username}` : `#${u.telegramId}`}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-zinc-400">
                        <div>⭐ {u.rating}</div>
                        <div className="text-zinc-600">📢 {u.requestCount} · 💬 {u.answerCount}</div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-col gap-1">
                          {u.isPremium && <Chip color="amber">💎</Chip>}
                          {u.isBanned && <Chip color="red">Бан</Chip>}
                          {isMutedNow(u) && <Chip color="orange">Мут</Chip>}
                          {!u.isPremium && !u.isBanned && !isMutedNow(u) && <Chip color="zinc">—</Chip>}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-zinc-500">{new Date(u.createdAt).toLocaleDateString("ru-RU")}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="flex items-center justify-between px-4 py-3 border-t border-white/8">
                <Btn variant="ghost" size="sm" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}>← Назад</Btn>
                <span className="text-xs text-zinc-500">{page} / {totalPages || 1}</span>
                <Btn variant="ghost" size="sm" onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page >= totalPages}>Вперёд →</Btn>
              </div>
            </>
          )}
        </div>

        {selected && <UserPanel user={selected} onClose={() => setSelected(null)} onRefresh={refresh} />}
      </div>
    </div>
  );
}

// ─── Posts ────────────────────────────────────────────────────────────────────

function PostsPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({ queryKey: ["posts", page], queryFn: () => api.getPosts(page) });

  const filtered = data?.posts.filter(p =>
    !search || p.title.toLowerCase().includes(search.toLowerCase()) || p.category.includes(search.toLowerCase())
  ) ?? [];

  const totalPages = Math.ceil((data?.total ?? 0) / 20);

  async function hide(p: Post) {
    const reason = prompt("Причина скрытия:", "Нарушение правил") ?? "";
    if (!reason) return;
    await api.hidePost(p.id, reason); qc.invalidateQueries({ queryKey: ["posts", "stats"] });
  }
  async function unhide(p: Post) { await api.unhidePost(p.id); qc.invalidateQueries({ queryKey: ["posts"] }); }
  async function pin(p: Post) { await api.pinPost(p.id, !p.isPinned); qc.invalidateQueries({ queryKey: ["posts"] }); }

  return (
    <div className="space-y-5 max-w-5xl">
      <div>
        <h1 className="text-xl font-semibold">Посты</h1>
        <p className="text-sm text-zinc-500 mt-0.5">{data?.total ?? 0} всего</p>
      </div>

      <div className="relative max-w-sm">
        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500 text-sm">🔍</span>
        <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Поиск по заголовку или категории..."
          className="w-full pl-9 pr-4 py-2 rounded-xl bg-white/5 ring-1 ring-white/10 text-sm focus:outline-none focus:ring-1 focus:ring-blue-500/60 placeholder:text-zinc-600" />
      </div>

      <div className="rounded-2xl bg-white/4 ring-1 ring-white/10 overflow-hidden">
        {isLoading ? <div className="p-8 text-center text-zinc-500 text-sm animate-pulse">Загрузка...</div> : !filtered.length ? (
          <div className="p-12 text-center text-zinc-500 text-sm">Постов не найдено</div>
        ) : (
          <>
            <table className="w-full text-sm">
              <thead className="border-b border-white/8">
                <tr>
                  {["Пост", "Статистика", "Статус", "Дата", "Действия"].map(h => (
                    <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-zinc-500 uppercase tracking-widest">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {filtered.map(p => (
                  <tr key={p.id} className="hover:bg-white/3 transition-colors">
                    <td className="px-4 py-3 max-w-xs">
                      <div className="font-medium truncate text-sm">{p.title}</div>
                      <div className="text-zinc-500 text-xs truncate mt-0.5">{p.description.slice(0, 70)}…</div>
                      <Chip color="blue">{p.category}</Chip>
                    </td>
                    <td className="px-4 py-3 text-xs text-zinc-400 whitespace-nowrap">
                      <div>👁 {p.viewCount} · 💬 {p.answerCount}</div>
                      <div className="text-zinc-600">👍 {p.likeCount}{p.reportCount > 0 ? ` · 🚩 ${p.reportCount}` : ""}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-col gap-1">
                        {p.isHidden && <Chip color="red">Скрыт</Chip>}
                        {p.isPinned && <Chip color="blue">Закреплён</Chip>}
                        {p.isPromoted && <Chip color="purple">Продвигается</Chip>}
                        {!p.isHidden && !p.isPinned && !p.isPromoted && <Chip color="emerald">{p.status}</Chip>}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs text-zinc-500">{new Date(p.createdAt).toLocaleDateString("ru-RU")}</td>
                    <td className="px-4 py-3">
                      <div className="flex gap-2">
                        <Btn variant="ghost" size="sm" onClick={() => pin(p)}>{p.isPinned ? "Открепить" : "Закрепить"}</Btn>
                        {p.isHidden
                          ? <Btn variant="emerald" size="sm" onClick={() => unhide(p)}>Показать</Btn>
                          : <Btn variant="danger" size="sm" onClick={() => hide(p)}>Скрыть</Btn>}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="flex items-center justify-between px-4 py-3 border-t border-white/8">
              <Btn variant="ghost" size="sm" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}>← Назад</Btn>
              <span className="text-xs text-zinc-500">{page} / {totalPages || 1}</span>
              <Btn variant="ghost" size="sm" onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page >= totalPages}>Вперёд →</Btn>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

// ─── Reports ──────────────────────────────────────────────────────────────────

function ReportsPage() {
  const [page, setPage] = useState(1);
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({ queryKey: ["reports", page], queryFn: () => api.getReports(page) });
  const totalPages = Math.ceil((data?.total ?? 0) / 20);

  async function review(r: Report, action: "actioned" | "dismissed") {
    const note = action === "actioned" ? (prompt("Комментарий:", "Контент удалён") ?? "") : "Отклонено";
    await api.reviewReport(r.id, action, note);
    qc.invalidateQueries({ queryKey: ["reports", "stats"] });
  }

  return (
    <div className="space-y-5 max-w-4xl">
      <div>
        <h1 className="text-xl font-semibold flex items-center gap-3">
          Жалобы
          {(data?.total ?? 0) > 0 && <Chip color="red">{data?.total} ожидают</Chip>}
        </h1>
        <p className="text-sm text-zinc-500 mt-0.5">Проверьте жалобы пользователей</p>
      </div>

      <div className="rounded-2xl bg-white/4 ring-1 ring-white/10 overflow-hidden">
        {isLoading ? <div className="p-8 text-center text-zinc-500 text-sm animate-pulse">Загрузка...</div>
          : !data?.reports.length ? (
            <div className="p-16 text-center">
              <div className="text-4xl mb-3">✅</div>
              <div className="text-zinc-400 font-medium">Жалоб нет</div>
              <div className="text-zinc-600 text-sm mt-1">Всё чисто!</div>
            </div>
          ) : (
            <>
              <table className="w-full text-sm">
                <thead className="border-b border-white/8">
                  <tr>
                    {["Отправитель", "Цель", "Причина", "Дата", "Действия"].map(h => (
                      <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-zinc-500 uppercase tracking-widest">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {data.reports.map(r => (
                    <tr key={r.id} className="hover:bg-white/3 transition-colors">
                      <td className="px-4 py-3 text-xs text-zinc-400">Пользователь #{r.reporterId}</td>
                      <td className="px-4 py-3 text-xs"><Chip color="zinc">{r.targetType} #{r.targetId}</Chip></td>
                      <td className="px-4 py-3"><Chip color="red">{r.reason}</Chip></td>
                      <td className="px-4 py-3 text-xs text-zinc-500">{new Date(r.createdAt).toLocaleDateString("ru-RU")}</td>
                      <td className="px-4 py-3">
                        <div className="flex gap-2">
                          <Btn variant="danger" size="sm" onClick={() => review(r, "actioned")}>Принять меры</Btn>
                          <Btn variant="ghost" size="sm" onClick={() => review(r, "dismissed")}>Отклонить</Btn>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {totalPages > 1 && (
                <div className="flex items-center justify-between px-4 py-3 border-t border-white/8">
                  <Btn variant="ghost" size="sm" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}>← Назад</Btn>
                  <span className="text-xs text-zinc-500">{page} / {totalPages}</span>
                  <Btn variant="ghost" size="sm" onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page >= totalPages}>Вперёд →</Btn>
                </div>
              )}
            </>
          )}
      </div>
    </div>
  );
}

// ─── Layout / nav ─────────────────────────────────────────────────────────────

function NavLink({ href, icon, label, badge }: { href: string; icon: string; label: string; badge?: number }) {
  const [loc] = useLocation();
  const active = loc === href;
  return (
    <Link href={href}
      className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${active ? "bg-white/10 text-white" : "text-zinc-400 hover:text-white hover:bg-white/5"}`}>
      <span className="text-base w-5 text-center">{icon}</span>
      <span className="flex-1">{label}</span>
      {badge !== undefined && badge > 0 && (
        <span className="px-1.5 py-0.5 rounded-full bg-red-500/20 text-red-400 text-xs font-semibold ring-1 ring-red-500/30">{badge}</span>
      )}
    </Link>
  );
}

function Sidebar() {
  const { data } = useQuery({ queryKey: ["stats"], queryFn: api.getStats, refetchInterval: 60000 });
  return (
    <aside className="w-56 min-h-screen flex flex-col bg-[#0a0a0a] border-r border-white/8">
      <div className="px-4 py-5 border-b border-white/8">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-blue-600 grid place-items-center text-sm font-black">N</div>
          <div>
            <div className="text-sm font-semibold leading-tight">NeedIt</div>
            <div className="text-[11px] text-zinc-500">Панель управления</div>
          </div>
        </div>
      </div>

      <nav className="flex-1 p-2.5 space-y-0.5">
        <NavLink href="/" icon="📊" label="Обзор" />
        <NavLink href="/users" icon="👥" label="Пользователи" />
        <NavLink href="/posts" icon="📢" label="Посты" />
        <NavLink href="/reports" icon="🚩" label="Жалобы" badge={data?.pendingReports} />
      </nav>

      <div className="p-4 border-t border-white/8 text-xs text-zinc-600">v1.0 · NeedIt Bot</div>
    </aside>
  );
}

function Layout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen bg-[#0c0c0c] text-white">
      <Sidebar />
      <main className="flex-1 p-7 overflow-auto">{children}</main>
    </div>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
        <Layout>
          <Switch>
            <Route path="/" component={Dashboard} />
            <Route path="/users" component={UsersPage} />
            <Route path="/posts" component={PostsPage} />
            <Route path="/reports" component={ReportsPage} />
            <Route><div className="text-zinc-500 p-8">Страница не найдена</div></Route>
          </Switch>
        </Layout>
      </WouterRouter>
    </QueryClientProvider>
  );
}
