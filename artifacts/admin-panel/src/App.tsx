import { Switch, Route, Router as WouterRouter, Link, useLocation } from "wouter";
import { QueryClient, QueryClientProvider, useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { api, type User, type Post, type Report } from "@/lib/api";

const queryClient = new QueryClient();

function StatCard({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div className={`rounded-xl border border-white/10 bg-card p-5 flex flex-col gap-1`}>
      <span className="text-xs text-muted-foreground uppercase tracking-widest">{label}</span>
      <span className={`text-3xl font-bold ${color}`}>{value.toLocaleString()}</span>
    </div>
  );
}

function Dashboard() {
  const { data, isLoading } = useQuery({ queryKey: ["stats"], queryFn: api.getStats, refetchInterval: 30000 });

  if (isLoading) return <div className="text-muted-foreground animate-pulse">Loading stats...</div>;
  if (!data) return null;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Dashboard</h1>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard label="Total Users" value={data.totalUsers} color="text-primary" />
        <StatCard label="Total Posts" value={data.totalPosts} color="text-chart-2" />
        <StatCard label="Total Responses" value={data.totalResponses} color="text-chart-3" />
        <StatCard label="Pending Reports" value={data.pendingReports} color="text-destructive" />
        <StatCard label="Premium Users" value={data.premiumUsers} color="text-chart-4" />
        <StatCard label="Banned Users" value={data.bannedUsers} color="text-destructive" />
        <StatCard label="Hidden Posts" value={data.hiddenPosts} color="text-chart-3" />
      </div>

      <BroadcastBox />
    </div>
  );
}

function BroadcastBox() {
  const [msg, setMsg] = useState("");
  const [result, setResult] = useState<{ sent: number; failed: number; total: number } | null>(null);
  const [loading, setLoading] = useState(false);

  async function send() {
    if (!msg.trim()) return;
    setLoading(true);
    try {
      const r = await api.broadcast(msg);
      setResult(r);
      setMsg("");
    } catch (e) {
      alert("Broadcast failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="rounded-xl border border-white/10 bg-card p-5 space-y-3">
      <h2 className="font-semibold text-lg">📢 Broadcast Message</h2>
      <textarea
        className="w-full rounded-lg bg-secondary border border-border p-3 text-sm resize-none h-24 focus:outline-none focus:ring-1 focus:ring-primary"
        placeholder="Send a message to all users..."
        value={msg}
        onChange={e => setMsg(e.target.value)}
      />
      <div className="flex items-center gap-3">
        <button
          onClick={send}
          disabled={loading || !msg.trim()}
          className="px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium disabled:opacity-50 hover:opacity-90 transition"
        >
          {loading ? "Sending..." : "Send to All"}
        </button>
        {result && (
          <span className="text-sm text-chart-2">
            Sent: {result.sent}/{result.total} · Failed: {result.failed}
          </span>
        )}
      </div>
    </div>
  );
}

function UsersPage() {
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<User | null>(null);
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({ queryKey: ["users", page], queryFn: () => api.getUsers(page) });

  const [banReason, setBanReason] = useState("");
  const [msgText, setMsgText] = useState("");
  const [premiumDays, setPremiumDays] = useState("30");

  async function ban(user: User) {
    const reason = prompt("Ban reason:", "Violation of community guidelines") ?? "";
    if (!reason) return;
    await api.banUser(user.id, reason);
    qc.invalidateQueries({ queryKey: ["users"] });
    setSelected(null);
  }

  async function unban(user: User) {
    await api.unbanUser(user.id);
    qc.invalidateQueries({ queryKey: ["users"] });
    setSelected(null);
  }

  async function grantPremium(user: User) {
    const days = parseInt(premiumDays, 10);
    await api.grantPremium(user.id, days);
    qc.invalidateQueries({ queryKey: ["users"] });
    alert(`Premium granted for ${days} days`);
  }

  async function sendMsg(user: User) {
    if (!msgText.trim()) return;
    await api.messageUser(user.id, msgText);
    setMsgText("");
    alert("Message sent!");
  }

  if (isLoading) return <div className="text-muted-foreground animate-pulse">Loading users...</div>;

  const totalPages = Math.ceil((data?.total ?? 0) / 20);

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Users <span className="text-muted-foreground text-base font-normal">({data?.total ?? 0} total)</span></h1>

      <div className="flex gap-4">
        <div className="flex-1 rounded-xl border border-white/10 bg-card overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-secondary/50">
                <th className="text-left p-3 font-medium text-muted-foreground">User</th>
                <th className="text-left p-3 font-medium text-muted-foreground">Stats</th>
                <th className="text-left p-3 font-medium text-muted-foreground">Status</th>
                <th className="text-left p-3 font-medium text-muted-foreground">Joined</th>
              </tr>
            </thead>
            <tbody>
              {data?.users.map(user => (
                <tr
                  key={user.id}
                  className={`border-b border-border/50 cursor-pointer hover:bg-secondary/30 transition ${selected?.id === user.id ? "bg-secondary/50" : ""}`}
                  onClick={() => setSelected(user)}
                >
                  <td className="p-3">
                    <div className="font-medium">{user.firstName} {user.lastName ?? ""}</div>
                    <div className="text-muted-foreground text-xs">{user.username ? `@${user.username}` : `ID: ${user.telegramId}`}</div>
                  </td>
                  <td className="p-3 text-xs text-muted-foreground">
                    ⭐{user.rating} · 📢{user.requestCount} · 💬{user.answerCount}
                  </td>
                  <td className="p-3">
                    <div className="flex gap-1 flex-wrap">
                      {user.isPremium && <span className="px-1.5 py-0.5 rounded text-xs bg-chart-4/20 text-chart-4">💎 Premium</span>}
                      {user.isBanned && <span className="px-1.5 py-0.5 rounded text-xs bg-destructive/20 text-destructive">🚫 Banned</span>}
                      {!user.isPremium && !user.isBanned && <span className="px-1.5 py-0.5 rounded text-xs bg-muted text-muted-foreground">Free</span>}
                    </div>
                  </td>
                  <td className="p-3 text-xs text-muted-foreground">{new Date(user.createdAt).toLocaleDateString()}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="flex items-center justify-between p-3 border-t border-border">
            <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1} className="px-3 py-1 rounded bg-secondary text-sm disabled:opacity-40">Prev</button>
            <span className="text-sm text-muted-foreground">Page {page}/{totalPages}</span>
            <button onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page >= totalPages} className="px-3 py-1 rounded bg-secondary text-sm disabled:opacity-40">Next</button>
          </div>
        </div>

        {selected && (
          <div className="w-72 rounded-xl border border-white/10 bg-card p-4 space-y-4 shrink-0">
            <div className="flex items-start justify-between">
              <div>
                <div className="font-semibold">{selected.firstName}</div>
                <div className="text-xs text-muted-foreground">{selected.username ? `@${selected.username}` : `ID: ${selected.telegramId}`}</div>
              </div>
              <button onClick={() => setSelected(null)} className="text-muted-foreground hover:text-foreground text-lg">×</button>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="bg-secondary rounded p-2"><div className="text-muted-foreground">Rating</div><div className="font-bold text-primary">{selected.rating}</div></div>
              <div className="bg-secondary rounded p-2"><div className="text-muted-foreground">Posts</div><div className="font-bold">{selected.requestCount}</div></div>
              <div className="bg-secondary rounded p-2"><div className="text-muted-foreground">Answers</div><div className="font-bold">{selected.answerCount}</div></div>
              <div className="bg-secondary rounded p-2"><div className="text-muted-foreground">Likes</div><div className="font-bold">{selected.likeCount}</div></div>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Premium</div>
              <div className="flex gap-2">
                <input type="number" value={premiumDays} onChange={e => setPremiumDays(e.target.value)} className="w-16 rounded bg-secondary border border-border p-1 text-sm text-center" />
                <button onClick={() => grantPremium(selected)} className="flex-1 px-2 py-1 rounded bg-chart-4/20 text-chart-4 text-xs hover:bg-chart-4/30 transition">Grant {premiumDays}d</button>
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Message</div>
              <textarea value={msgText} onChange={e => setMsgText(e.target.value)} className="w-full rounded bg-secondary border border-border p-2 text-xs resize-none h-16" placeholder="Message text..." />
              <button onClick={() => sendMsg(selected)} disabled={!msgText.trim()} className="w-full px-2 py-1.5 rounded bg-primary/20 text-primary text-xs disabled:opacity-40 hover:bg-primary/30 transition">Send Message</button>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Moderation</div>
              {selected.isBanned ? (
                <button onClick={() => unban(selected)} className="w-full px-2 py-1.5 rounded bg-chart-2/20 text-chart-2 text-xs hover:bg-chart-2/30 transition">✅ Unban User</button>
              ) : (
                <button onClick={() => ban(selected)} className="w-full px-2 py-1.5 rounded bg-destructive/20 text-destructive text-xs hover:bg-destructive/30 transition">🚫 Ban User</button>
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
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({ queryKey: ["posts", page], queryFn: () => api.getPosts(page) });

  async function hide(post: Post) {
    const reason = prompt("Hide reason:", "Content violation") ?? "";
    if (!reason) return;
    await api.hidePost(post.id, reason);
    qc.invalidateQueries({ queryKey: ["posts"] });
  }

  async function unhide(post: Post) {
    await api.unhidePost(post.id);
    qc.invalidateQueries({ queryKey: ["posts"] });
  }

  async function pin(post: Post) {
    await api.pinPost(post.id, !post.isPinned);
    qc.invalidateQueries({ queryKey: ["posts"] });
  }

  if (isLoading) return <div className="text-muted-foreground animate-pulse">Loading posts...</div>;
  const totalPages = Math.ceil((data?.total ?? 0) / 20);

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Posts <span className="text-muted-foreground text-base font-normal">({data?.total ?? 0} total)</span></h1>

      <div className="rounded-xl border border-white/10 bg-card overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border bg-secondary/50">
              <th className="text-left p-3 font-medium text-muted-foreground">Post</th>
              <th className="text-left p-3 font-medium text-muted-foreground">Stats</th>
              <th className="text-left p-3 font-medium text-muted-foreground">Status</th>
              <th className="text-left p-3 font-medium text-muted-foreground">Date</th>
              <th className="text-left p-3 font-medium text-muted-foreground">Actions</th>
            </tr>
          </thead>
          <tbody>
            {data?.posts.map(post => (
              <tr key={post.id} className="border-b border-border/50">
                <td className="p-3 max-w-xs">
                  <div className="font-medium truncate">{post.title}</div>
                  <div className="text-muted-foreground text-xs truncate">{post.description.substring(0, 80)}</div>
                  <div className="text-xs text-primary mt-0.5">{post.category}</div>
                </td>
                <td className="p-3 text-xs text-muted-foreground">
                  👁{post.viewCount} · 💬{post.answerCount} · 👍{post.likeCount} · 🚩{post.reportCount}
                </td>
                <td className="p-3">
                  <div className="flex gap-1 flex-wrap">
                    {post.isHidden && <span className="px-1.5 py-0.5 rounded text-xs bg-destructive/20 text-destructive">Hidden</span>}
                    {post.isPinned && <span className="px-1.5 py-0.5 rounded text-xs bg-chart-3/20 text-chart-3">📌 Pinned</span>}
                    {post.isPromoted && <span className="px-1.5 py-0.5 rounded text-xs bg-primary/20 text-primary">🚀 Promoted</span>}
                    {!post.isHidden && !post.isPinned && !post.isPromoted && <span className="px-1.5 py-0.5 rounded text-xs bg-muted text-muted-foreground">{post.status}</span>}
                  </div>
                </td>
                <td className="p-3 text-xs text-muted-foreground">{new Date(post.createdAt).toLocaleDateString()}</td>
                <td className="p-3">
                  <div className="flex gap-1">
                    <button onClick={() => pin(post)} className={`px-2 py-1 rounded text-xs transition ${post.isPinned ? "bg-chart-3/30 text-chart-3" : "bg-secondary hover:bg-secondary/80"}`}>
                      {post.isPinned ? "Unpin" : "📌 Pin"}
                    </button>
                    {post.isHidden ? (
                      <button onClick={() => unhide(post)} className="px-2 py-1 rounded text-xs bg-chart-2/20 text-chart-2 hover:bg-chart-2/30 transition">Show</button>
                    ) : (
                      <button onClick={() => hide(post)} className="px-2 py-1 rounded text-xs bg-destructive/20 text-destructive hover:bg-destructive/30 transition">Hide</button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="flex items-center justify-between p-3 border-t border-border">
          <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1} className="px-3 py-1 rounded bg-secondary text-sm disabled:opacity-40">Prev</button>
          <span className="text-sm text-muted-foreground">Page {page}/{totalPages}</span>
          <button onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page >= totalPages} className="px-3 py-1 rounded bg-secondary text-sm disabled:opacity-40">Next</button>
        </div>
      </div>
    </div>
  );
}

function ReportsPage() {
  const [page, setPage] = useState(1);
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({ queryKey: ["reports", page], queryFn: () => api.getReports(page) });

  async function review(report: Report, action: "actioned" | "dismissed") {
    const note = action === "actioned" ? prompt("Action note:", "Content removed") ?? "" : "Dismissed";
    await api.reviewReport(report.id, action, note);
    qc.invalidateQueries({ queryKey: ["reports"] });
  }

  if (isLoading) return <div className="text-muted-foreground animate-pulse">Loading reports...</div>;
  const totalPages = Math.ceil((data?.total ?? 0) / 20);

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">
        Reports
        <span className="ml-2 px-2 py-0.5 rounded-full bg-destructive/20 text-destructive text-sm font-normal">{data?.total ?? 0} pending</span>
      </h1>

      <div className="rounded-xl border border-white/10 bg-card overflow-hidden">
        {!data?.reports.length ? (
          <div className="p-8 text-center text-muted-foreground">✅ No pending reports</div>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-secondary/50">
                <th className="text-left p-3 font-medium text-muted-foreground">Report</th>
                <th className="text-left p-3 font-medium text-muted-foreground">Target</th>
                <th className="text-left p-3 font-medium text-muted-foreground">Reason</th>
                <th className="text-left p-3 font-medium text-muted-foreground">Date</th>
                <th className="text-left p-3 font-medium text-muted-foreground">Actions</th>
              </tr>
            </thead>
            <tbody>
              {data.reports.map(report => (
                <tr key={report.id} className="border-b border-border/50">
                  <td className="p-3 text-xs text-muted-foreground">From user #{report.reporterId}</td>
                  <td className="p-3 text-xs">
                    <span className="px-1.5 py-0.5 rounded bg-secondary">{report.targetType}</span>
                    <span className="ml-1 text-muted-foreground">#{report.targetId}</span>
                  </td>
                  <td className="p-3">
                    <span className="px-1.5 py-0.5 rounded bg-destructive/10 text-destructive text-xs">{report.reason}</span>
                  </td>
                  <td className="p-3 text-xs text-muted-foreground">{new Date(report.createdAt).toLocaleDateString()}</td>
                  <td className="p-3">
                    <div className="flex gap-1">
                      <button onClick={() => review(report, "actioned")} className="px-2 py-1 rounded text-xs bg-destructive/20 text-destructive hover:bg-destructive/30 transition">Action</button>
                      <button onClick={() => review(report, "dismissed")} className="px-2 py-1 rounded text-xs bg-secondary hover:bg-secondary/80 transition">Dismiss</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {totalPages > 1 && (
          <div className="flex items-center justify-between p-3 border-t border-border">
            <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1} className="px-3 py-1 rounded bg-secondary text-sm disabled:opacity-40">Prev</button>
            <span className="text-sm text-muted-foreground">Page {page}/{totalPages}</span>
            <button onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page >= totalPages} className="px-3 py-1 rounded bg-secondary text-sm disabled:opacity-40">Next</button>
          </div>
        )}
      </div>
    </div>
  );
}

function Sidebar() {
  const [location] = useLocation();
  const base = import.meta.env.BASE_URL.replace(/\/$/, "");

  const items = [
    { href: "/", label: "Dashboard", icon: "📊" },
    { href: "/users", label: "Users", icon: "👥" },
    { href: "/posts", label: "Posts", icon: "📢" },
    { href: "/reports", label: "Reports", icon: "🚩" },
  ];

  return (
    <aside className="w-56 min-h-screen bg-sidebar border-r border-sidebar-border flex flex-col">
      <div className="p-4 border-b border-sidebar-border">
        <div className="text-lg font-bold text-primary">NeedIt</div>
        <div className="text-xs text-muted-foreground">Admin Panel</div>
      </div>
      <nav className="flex-1 p-3 space-y-1">
        {items.map(item => (
          <Link
            key={item.href}
            href={item.href}
            className={`flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors ${
              location === item.href
                ? "bg-primary/20 text-primary font-medium"
                : "text-sidebar-foreground hover:bg-sidebar-accent"
            }`}
          >
            <span>{item.icon}</span>
            {item.label}
          </Link>
        ))}
      </nav>
      <div className="p-4 border-t border-sidebar-border text-xs text-muted-foreground">
        NeedIt Bot v1.0
      </div>
    </aside>
  );
}

function Layout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen">
      <Sidebar />
      <main className="flex-1 p-6 overflow-auto">{children}</main>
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
        <Route>
          <div className="text-muted-foreground">Page not found</div>
        </Route>
      </Switch>
    </Layout>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
        <Router />
      </WouterRouter>
    </QueryClientProvider>
  );
}

export default App;
