import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { useAction } from "@/hooks/useGame";
import { getDbState, spinRoyale } from "@/lib/royale.functions";
import { DB_TIERS, DB_TOTAL, dbTierStyle } from "@/lib/game-data";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/dimension")({
  head: () => ({
    meta: [
      { title: "Dimension Breaker — SR Card Collection" },
      {
        name: "description",
        content: "คลังการ์ด Dimension Breaker 100 ใบ และ Lucky Royale สุ่มพิเศษลุ้นรับการ์ด DB",
      },
      { property: "og:title", content: "Dimension Breaker — SR Card Collection" },
      { property: "og:description", content: "การ์ด DB 100 ใบ 5 ระดับ และระบบ Lucky Royale" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Dimension,
});

type Result = Awaited<ReturnType<typeof spinRoyale>>;

function Dimension() {
  const fn = useServerFn(getDbState);
  const { data } = useQuery({ queryKey: ["db-state"], queryFn: () => fn() });
  const [result, setResult] = useState<Result | null>(null);
  const [spinning, setSpinning] = useState(false);
  const [tier, setTier] = useState<0 | 1 | 2 | 3 | 4 | 5>(0);

  const spin = useAction(useServerFn(spinRoyale), {
    onDone: (r) => {
      setSpinning(true);
      setTimeout(() => {
        setResult(r);
        setSpinning(false);
      }, 900);
    },
  });

  if (!data) return <p className="py-20 text-center text-muted-foreground">กำลังโหลด…</p>;

  const ownedMap = new Map(data.owned.map((o) => [o.db_card_id, o.copies]));
  const cards = data.cards.filter((c) => tier === 0 || c.tier === tier);
  const price = data.settings.price;

  return (
    <div className="space-y-5">
      <div className="flex items-end justify-between">
        <h1 className="text-xl font-extrabold">🌌 Dimension Breaker</h1>
        <p className="text-xs text-muted-foreground">
          {ownedMap.size}/{DB_TOTAL} ใบ
        </p>
      </div>

      <section className="panel p-4 text-center">
        <h2 className="gold-text text-base font-extrabold">🎰 Lucky Royale</h2>
        <p className="mt-1 text-[11px] text-muted-foreground">
          {price} SR Point / ครั้ง · ลุ้นรับการ์ด Dimension Breaker
        </p>

        <div className="mt-3 flex min-h-[190px] items-center justify-center">
          {spinning || spin.isPending ? (
            <div className="text-center">
              <div className="animate-spin-slow text-6xl">🌌</div>
              <p className="mt-3 animate-pulse text-sm text-gold">กำลังเปิดมิติ…</p>
            </div>
          ) : result ? (
            <div className="animate-pop w-full">
              {result.dbCard ? (
                <div
                  className={`mx-auto w-36 overflow-hidden rounded-xl ring-2 ${dbTierStyle(result.dbCard.tier).ring} ${dbTierStyle(result.dbCard.tier).glow}`}
                >
                  <img
                    src={result.dbCard.image_url}
                    alt={result.dbCard.name}
                    loading="lazy"
                    className="w-full"
                  />
                </div>
              ) : (
                <div className="text-5xl">🎁</div>
              )}
              <p className="mt-3 text-sm font-extrabold">{result.text}</p>
              {result.dbCard && (
                <p className="text-[11px] text-muted-foreground">
                  DB-{result.dbCard.tier} · {result.dbCard.anime}
                </p>
              )}
            </div>
          ) : (
            <div className="text-center">
              <div className="animate-float text-6xl">🎰</div>
              <p className="mt-3 text-sm text-muted-foreground">กดหมุนเพื่อลุ้นการ์ด DB</p>
            </div>
          )}
        </div>

        <Button
          className="mt-2 h-13 w-full text-base font-extrabold"
          disabled={
            spin.isPending || spinning || !data.settings.enabled || data.srPoints < price
          }
          onClick={() => spin.mutate(undefined as never)}
        >
          <span className="inline-flex items-center gap-1">หมุน Lucky Royale ({price} <img src="https://i.postimg.cc/TwMgX57z/file-0000000066508211bc3473ead4535672.png" className="h-4 w-4 object-contain" alt="SR" />)</span>
        </Button>
                <p className="mt-1 inline-flex items-center gap-1 text-[11px] text-muted-foreground">
          คงเหลือ <img src="https://i.postimg.cc/TwMgX57z/file-0000000066508211bc3473ead4535672.png" className="h-3 w-3 object-contain" alt="SR" /> {data.srPoints}
        </p>
        
        <div className="mt-3 grid grid-cols-2 gap-1.5 text-[11px]">
          {data.rates.map((r) => (
            <div key={r.key} className="flex justify-between rounded-lg bg-background/50 px-2 py-1.5">
              <span className="truncate">{r.label}</span>
              <span className="font-bold text-gold">{Number(r.weight)}%</span>
            </div>
          ))}
        </div>
      </section>

      <div className="flex gap-1.5 overflow-x-auto pb-1 text-[11px] font-bold">
        {[{ tier: 0, name: "ทั้งหมด" }, ...DB_TIERS].map((t) => (
          <button
            key={t.tier}
            onClick={() => setTier(t.tier as 0 | 1 | 2 | 3 | 4 | 5)}
            className={`shrink-0 rounded-full px-3 py-1.5 ${
              tier === t.tier
                ? "bg-primary text-primary-foreground"
                : "bg-surface-2 text-muted-foreground"
            }`}
          >
            {t.name}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4">
        {cards.map((c) => {
          const owned = ownedMap.has(c.id);
          const s = dbTierStyle(c.tier);
          return (
            <div
              key={c.id}
              className={`overflow-hidden rounded-xl border ${
                owned ? `${s.glow} border-transparent ring-1 ${s.ring}` : "border-border/60 opacity-70"
              }`}
            >
              <div className="relative aspect-3/4 w-full bg-surface-2">
                <img
                  src={c.image_url}
                  alt={c.name}
                  loading="lazy"
                  className={`h-full w-full object-cover ${owned ? "" : "grayscale brightness-[0.35]"}`}
                />
                {!owned && (
                  <div className="absolute inset-0 flex items-center justify-center text-3xl">🔒</div>
                )}
                <span
                  className={`absolute top-1 left-1 rounded-full px-1.5 py-0.5 text-[10px] font-bold ${s.bg} ${s.text} ring-1 ${s.ring}`}
                >
                  DB-{c.tier}
                </span>
                {owned && (ownedMap.get(c.id) ?? 1) > 1 && (
                  <span className="absolute top-1 right-1 rounded-full bg-background/80 px-1.5 py-0.5 text-[10px] font-bold text-gold">
                    x{ownedMap.get(c.id)}
                  </span>
                )}
              </div>
              <div className="bg-surface/90 px-2 py-1.5">
                <p className="truncate text-[11px] font-semibold">
                  DB{String(c.card_no).padStart(3, "0")} {owned ? c.name : "???"}
                </p>
                <p className="truncate text-[10px] text-muted-foreground">
                  {owned ? c.anime : "ยังไม่ค้นพบ"}
                </p>
              </div>
            </div>
          );
        })}
      </div>

      <section className="panel p-4">
        <h2 className="text-sm font-bold">ประวัติ Lucky Royale</h2>
        <div className="mt-2 max-h-56 space-y-1 overflow-y-auto text-[11px] text-muted-foreground">
          {data.history.length === 0 && <p>ยังไม่มีประวัติการหมุน</p>}
          {data.history.map((h) => (
            <p key={h.id}>
              {new Date(h.created_at).toLocaleString("th-TH")} · {h.prize_text}
            </p>
          ))}
        </div>
      </section>
    </div>
  );
}
