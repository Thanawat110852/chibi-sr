import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useAction } from "@/hooks/useGame";
import {
  claimMission,
  claimReward,
  buySpecialPass,
  getPage,
} from "@/lib/season.functions";
import {
  REWARD_TYPE_ICON,
  REWARD_TYPE_LABEL,
  SEASON_EXP_PER_TIER,
  SEASON_TIER_COUNT,
  type SeasonRewardType,
} from "@/lib/season-data";

export const Route = createFileRoute("/_authenticated/season-pass")({
  head: () => ({
    meta: [
      { title: "Season Pass — SR Card Collection" },
      { name: "description", content: "ซีซัน 10 วัน รับรางวัลทั้งหมด 60 ขั้น จากภารกิจรายวัน" },
      { property: "og:title", content: "Season Pass — SR Card Collection" },
      { property: "og:description", content: "สะสม Season EXP รับรางวัล FREE และ SPECIAL PASS รวม 60 ขั้น" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: SeasonPass,
});

type PageState = {
  active: boolean;
} & (
  | { active: true; season: never; progress: never; fragments: number; rewards: never[]; limitedCards: never[]; claims: never[]; missions: never[]; tier: number }
  | { active: false }
);

function timeLeft(endsAt: string) {
  const ms = new Date(endsAt).getTime() - Date.now();
  if (ms <= 0) return "หมดเวลาแล้ว";
  const d = Math.floor(ms / 86400000);
  const h = Math.floor((ms % 86400000) / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  return `${d} วัน ${h} ชั่วโมง ${m} นาที`;
}

function SeasonPass() {
  const fn = useServerFn(getPage);
  const { data, refetch, isLoading } = useQuery({ queryKey: ["seasonPage"], queryFn: () => fn() });
  const [track, setTrack] = useState<"free" | "special">("free");
  const [, tick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => tick((x) => x + 1), 60000);
    return () => clearInterval(t);
  }, []);

  const doClaim = useAction(useServerFn(claimReward), {
    success: (r: { rewardText: string; tier: number }) => `🎉 รับรางวัลขั้น ${r.tier}: ${r.rewardText}`,
  });
  const doMission = useAction(useServerFn(claimMission), {
    success: (r: { exp: number }) => `✅ รับ Season EXP +${r.exp}`,
  });
  const doBuy = useAction(useServerFn(buySpecialPass), {
    success: () => "👑 ปลดล็อก Special Pass แล้ว! รับรางวัลย้อนหลังได้ทันที",
  });

  if (isLoading) return <p className="py-20 text-center text-muted-foreground">กำลังโหลด…</p>;
  const d = data as PageState | null;
  if (!d?.active)
    return (
      <div className="panel p-8 text-center">
        <p className="text-3xl">🎟️</p>
        <h1 className="mt-2 text-lg font-bold">ยังไม่มีซีซันที่กำลังดำเนินอยู่</h1>
        <p className="mt-1 text-sm text-muted-foreground">รอซีซันถัดไปเปิดตัวเร็ว ๆ นี้</p>
      </div>
    );

  const s = d.season as { id: string; name: string; ends_at: string; pass_price: number; description: string };
  const progress = d.progress as { exp: number; has_special_pass: boolean };
  const rewards = d.rewards as { track: string; tier: number; reward_type: string; reward_amount: number }[];
  const cards = d.limitedCards as { id: string; slot: number; card_name: string; character_name: string; description: string; image_url: string; owned: boolean }[];
  const claims = new Set(d.claims as string[]);
  const missions = d.missions as { key: string; icon: string; label: string; exp: number; need: number; progress: number; done: boolean; claimed: boolean }[];
  const exp = progress.exp;
  const tier = Math.floor(exp / SEASON_EXP_PER_TIER);
  const tierPct = ((exp % SEASON_EXP_PER_TIER) / SEASON_EXP_PER_TIER) * 100;
  const hasPass = progress.has_special_pass;
  const claimableCount = rewards.filter(
    (r) =>
      r.tier <= tier &&
      !claims.has(`${r.track}:${r.tier}`) &&
      (r.track === "free" || hasPass),
  ).length;
  const missionClaimable = missions.filter((m) => m.done && !m.claimed).length;

  return (
    <div className="space-y-5">
      {/* หัวซีซัน */}
      <section className="panel relative overflow-hidden p-5">
        <div className="absolute -top-8 -right-8 h-28 w-28 rounded-full bg-gold/20 blur-2xl" />
        <p className="text-[11px] font-semibold tracking-[0.25em] text-gold/80">SEASON PASS</p>
        <h1 className="mt-1 text-2xl font-extrabold gold-text">{s.name}</h1>
        {s.description && <p className="mt-1 text-xs text-muted-foreground">{s.description}</p>}
        <p className="mt-1 text-xs font-semibold text-gold">⏳ เวลาคงเหลือ {timeLeft(s.ends_at)}</p>

        <div className="mt-4">
          <div className="flex justify-between text-xs">
            <span className="font-bold text-foreground">ขั้นที่ {Math.min(tier, SEASON_TIER_COUNT)}/{SEASON_TIER_COUNT}</span>
            <span className="text-muted-foreground">
              {exp} EXP · อีก {Math.max(0, (tier + 1) * SEASON_EXP_PER_TIER - exp)} ถึงขั้นถัดไป
            </span>
          </div>
          <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-background/60">
            <div className="h-full rounded-full bg-gradient-to-r from-primary to-gold transition-all" style={{ width: `${Math.min(100, (exp / (SEASON_TIER_COUNT * SEASON_EXP_PER_TIER)) * 100)}%` }} />
          </div>
          <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-background/40">
            <div className="h-full rounded-full bg-gold/70" style={{ width: `${tierPct}%` }} />
          </div>
        </div>
      </section>

      {/* พาสพรีเมี่ยม */}
      <section className={`panel p-4 ${hasPass ? "border-gold/40" : ""}`}>
        {hasPass ? (
          <div className="flex items-center gap-3">
            <span className="text-2xl">👑</span>
            <div>
              <p className="text-sm font-bold text-gold">Special Pass เปิดใช้งานแล้ว</p>
              <p className="text-[11px] text-muted-foreground">รับรางวัล SPECIAL ครบ 30 ขั้น รวมการ์ด SSR Limited 3 ใบ</p>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-3">
            <span className="text-2xl">🔒</span>
            <div className="flex-1">
              <p className="text-sm font-bold">SPECIAL PASS</p>
              <p className="text-[11px] text-muted-foreground">รางวัลพรีเมี่ยมครบ 30 ขั้น + SSR Limited 3 ใบ · รับย้อนหลังขั้นที่ปลดล็อกแล้วได้</p>
            </div>
            <button
              disabled={d.fragments < s.pass_price || doBuy.isPending}
              onClick={() => doBuy.mutate(undefined as never)}
              className="rounded-lg bg-gold/90 px-3 py-2 text-xs font-bold text-background disabled:opacity-40"
            >
              🧩 {s.pass_price}
            </button>
          </div>
        )}
      </section>

      {/* แท็บเส้นทางรางวัล */}
      <div className="grid grid-cols-2 gap-2">
        {(["free", "special"] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTrack(t)}
            className={`rounded-xl py-2.5 text-sm font-bold transition-all ${track === t ? "panel border-gold/50 text-gold" : "panel opacity-60"}`}
          >
            {t === "free" ? "🆓 FREE PASS" : "👑 SPECIAL PASS"}
          </button>
        ))}
      </div>

      <section className="panel p-4">
        {track === "special" && !hasPass && (
          <p className="mb-3 rounded-lg bg-surface-2 p-2.5 text-center text-[11px] text-muted-foreground">
            ซื้อ Special Pass ก่อนจึงจะรับรางวัลเส้นทางนี้ได้ — ขั้นที่ปลดล็อกแล้วรับย้อนหลังได้ทั้งหมด
          </p>
        )}
        <div className="grid grid-cols-5 gap-2">
          {Array.from({ length: SEASON_TIER_COUNT }, (_, i) => i + 1).map((tno) => {
            const rw = rewards.find((r) => r.track === track && r.tier === tno);
            const type = (rw?.reward_type ?? "points") as SeasonRewardType;
            const claimed = claims.has(`${track}:${tno}`);
            const claimable = !claimed && tno <= tier && (track === "free" || hasPass);
            const locked = tno > tier;
            return (
              <button
                key={tno}
                disabled={!claimable || doClaim.isPending}
                onClick={() => doClaim.mutate({ track, tier: tno })}
                className={`flex flex-col items-center gap-0.5 rounded-lg border py-2 text-center transition-all ${
                  claimed
                    ? "border-transparent bg-background/40 opacity-45"
                    : claimable
                      ? "animate-glow border-gold/70 bg-gold/10"
                      : "border-gold/10 bg-background/40 opacity-60"
                }`}
              >
                <span className="text-[9px] font-bold text-muted-foreground">#{tno}</span>
                <span className="text-base">{REWARD_TYPE_ICON[type] ?? "⭐"}</span>
                <span className="text-[9px] font-semibold">
                  {type === "ssr_card" ? "SSR" : `×${rw?.reward_amount ?? 0}`}
                </span>
                <span className="text-[9px] text-gold">{claimed ? "✓" : claimable ? "รับ" : ""}</span>
              </button>
            );
          })}
        </div>
        {claimableCount > 0 && (
          <p className="mt-3 rounded-lg bg-gold/10 p-2 text-center text-[11px] font-bold text-gold">
            มีรางวัลรับได้ {claimableCount} รายการ — กดช่องที่ไฮไลต์เพื่อรับเลย
          </p>
        )}
      </section>

      {/* การ์ด SSR Limited */}
      <section className="panel p-4">
        <h2 className="text-sm font-bold">🃏 การ์ด SSR Limited ประจำซีซัน (ขั้น Special 10 / 20 / 30)</h2>
        <div className="mt-3 grid grid-cols-3 gap-2">
          {cards.map((c) => (
            <div key={c.id} className={`rounded-xl border p-2 text-center ${c.owned ? "border-gold/60 bg-gold/5" : "border-gold/15 bg-background/40"}`}>
              <div className="mx-auto flex h-20 items-center justify-center overflow-hidden rounded-lg bg-surface-2 text-2xl">
                {c.image_url ? <img src={c.image_url} alt={c.card_name} className="h-full w-full object-cover" /> : "🃏"}
              </div>
              <p className="mt-1 truncate text-[10px] font-bold">{c.card_name || `ใบที่ ${c.slot}`}</p>
              <p className="truncate text-[9px] text-muted-foreground">{c.character_name || "—"}</p>
              <p className="mt-0.5 text-[9px] font-bold text-gold">{c.owned ? "ได้รับแล้ว ✓" : "ยังไม่ได้รับ"}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ภารกิจรายวัน 12 ข้อ */}
      <section className="panel p-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold">🎯 ภารกิจรายวัน ({missions.length})</h2>
          {missionClaimable > 0 && (
            <span className="rounded-full bg-gold/15 px-2 py-0.5 text-[10px] font-bold text-gold">
              รับได้ {missionClaimable}
            </span>
          )}
        </div>
        <p className="mt-0.5 text-[11px] text-muted-foreground">ทำครบรับ Season EXP — รายการสุ่มใหม่ทุกวัน</p>
        <div className="mt-3 space-y-2">
          {missions.map((m) => (
            <div key={m.key} className="flex items-center gap-2.5 rounded-lg bg-background/40 p-2.5">
              <span className="text-lg">{m.icon}</span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold">{m.label}</p>
                <div className="mt-1 flex items-center gap-1.5">
                  <div className="h-1 flex-1 overflow-hidden rounded-full bg-background/70">
                    <div className="h-full rounded-full bg-primary" style={{ width: `${(m.progress / m.need) * 100}%` }} />
                  </div>
                  <span className="text-[9px] text-muted-foreground">{m.progress}/{m.need}</span>
                </div>
              </div>
              {m.claimed ? (
                <span className="rounded-md bg-background/60 px-2 py-1 text-[10px] font-bold text-muted-foreground">✓ +{m.exp}</span>
              ) : m.done ? (
                <button
                  disabled={doMission.isPending}
                  onClick={() => doMission.mutate({ key: m.key })}
                  className="rounded-md bg-gold/90 px-2.5 py-1 text-[10px] font-bold text-background"
                >
                  +{m.exp} EXP
                </button>
              ) : (
                <span className="rounded-md bg-surface-2 px-2 py-1 text-[10px] text-muted-foreground">+{m.exp}</span>
              )}
            </div>
          ))}
        </div>
      </section>

      <p className="pb-2 text-center text-[10px] text-muted-foreground">
        รางวัลทั้งหมดบันทึกถาวรในคลังของคุณ · ตรวจสอบโดยระบบหลังบ้านทุกครั้ง · <Link to="/home" className="underline">กลับหน้าหลัก</Link>
      </p>
    </div>
  );
}
