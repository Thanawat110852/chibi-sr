import { createFileRoute, Outlet, redirect, Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { useGame } from "@/hooks/useGame";
import { OnlineReward } from "@/components/OnlineReward";
import { heartbeatOnline } from "@/lib/game.functions";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) throw redirect({ to: "/" });
    return { user: data.user };
  },
  component: Shell,
});

const NAV = [
  { to: "/home", label: "หน้าหลัก", icon: "🏠" },
  { to: "/open", label: "เปิดการ์ด", icon: "✨" },
  { to: "/collection", label: "คลัง", icon: "🗂️" },
  { to: "/dimension", label: "DB", icon: "🌌" },
  { to: "/trade", label: "ซื้อขาย", icon: "🤝" },
  { to: "/shop", label: "ร้านค้า", icon: "🛒" },
  { to: "/profile", label: "โปรไฟล์", icon: "👤" },
] as const;

function Shell() {
  const { data } = useGame();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const heartbeat = useServerFn(heartbeatOnline);
  const p = data?.profile;

  const theme = p?.app_theme ?? "classic";
  useEffect(() => {
    document.documentElement.setAttribute("data-app-theme", theme);
    return () => document.documentElement.removeAttribute("data-app-theme");
  }, [theme]);

  useEffect(() => {
    const ping = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const result = await heartbeat();
        qc.setQueryData<typeof data>(["state"], (current) =>
          current
            ? {
                ...current,
                profile: {
                  ...current.profile,
                  online_seconds: result.online_seconds,
                  online_seconds_today: result.online_seconds_today,
                },
              }
            : current,
        );
      } catch (error) {
        console.error("Online time heartbeat failed", error);
      }
    };
    void ping();
    const timer = setInterval(() => void ping(), 30_000);
    document.addEventListener("visibilitychange", ping);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", ping);
    };
  }, [heartbeat, qc]);

  async function signOut() {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    navigate({ to: "/", replace: true });
  }

  return (
    <div className="min-h-screen pb-24">
      <header className="sticky top-0 z-30 border-b border-gold/15 bg-background/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-3xl items-center gap-3 px-4 py-3">
          <Link to="/home" className="gold-text text-sm font-extrabold tracking-wide">
            SR CARD
          </Link>
          <div className="ml-auto flex items-center gap-2 [11px] font-semibold">
            <span className="inline-flex items-center gap-1 rounded-full bg-surface-2 px-2.5 py-1 text-gold">
              <img src="https://i.postimg.cc/TwMgX57z/file-0000000066508211bc3473ead4535672.png" className="h-3.5 w-3.5 object-contain" alt="SR" />
              {p?.sr_points ?? 0}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-surface-2 px-2.5 py-1 text-ssr">
              <img src="https://i.postimg.cc/c1mKHb51/file-0000000009708211bae867c48c739ac8.png" className="h-3.5 w-3.5 object-contain" alt="Fragment" />
              {p?.fragments ?? 0}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-surface-2 px-2.5 py-1 text-msr">
              <img src="https://i.postimg.cc/BZg86VwQ/file-00000000d708821184e661d6bcfc9fba.png" className="h-3.5 w-3.5 object-contain" alt="Opens" />
              {p ? p.free_opens + p.bonus_opens : 0}
            </span>
            <OnlineReward />
            <Link to="/chat" className="rounded-full bg-surface-2 px-2 py-1">
  💬
</Link>
            <Link to="/mail" className="relative rounded-full bg-surface-2 px-2 py-1">
              ✉️
              {(data?.unreadMail ?? 0) > 0 && (
                <span className="absolute -top-1 -right-1 rounded-full bg-destructive px-1 text-[9px] font-bold">
                  {data?.unreadMail}
                </span>
              )}
            </Link>
            <button onClick={signOut} className="rounded-full bg-surface-2 px-2 py-1">
              ⏏
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-5">
        {data?.ban ? (
          <div className="panel border-destructive/50 p-6 text-center">
            <h1 className="text-lg font-bold text-destructive">บัญชีถูกระงับการใช้งาน</h1>
            <p className="mt-2 text-sm text-muted-foreground">เหตุผล: {data.ban.reason}</p>
            <p className="text-sm text-muted-foreground">
              ถึง: {data.ban.end_at ? new Date(data.ban.end_at).toLocaleString("th-TH") : "ถาวร"}
            </p>
          </div>
        ) : (
          <Outlet />
        )}
      </main>

      <nav className="fixed bottom-0 left-0 right-0 z-30 border-t border-gold/15 bg-background/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-3xl">
          {NAV.map((n) => (
            <Link
              key={n.to}
              to={n.to}
              activeProps={{ className: "text-gold" }}
              inactiveProps={{ className: "text-muted-foreground" }}
              className="flex flex-1 flex-col items-center gap-0.5 py-2.5 text-[10px] font-semibold"
            >
              <span className="text-lg leading-none">{n.icon}</span>
              {n.label}
            </Link>
          ))}
        </div>
      </nav>
    </div>
  );
}
