import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { useGame, useAction } from "@/hooks/useGame";
import { openCard } from "@/lib/game.functions";
import { RARITY_LABEL, RARITY_STYLE, type Rarity } from "@/lib/game-data";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/open")({
  head: () => ({
    meta: [
      { title: "เปิดการ์ด — SR Card Collection" },
      { name: "description", content: "สุ่มเปิดการ์ดจิบิใหม่ ลุ้นระดับ MSR ในตำนาน" },
      { property: "og:title", content: "เปิดการ์ด — SR Card Collection" },
      { property: "og:description", content: "สุ่มเปิดการ์ดจิบิ ลุ้น MSR" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Open,
});

type Result = Awaited<ReturnType<typeof openCard>>;

function Open() {
  const { data } = useGame();
  const fn = useServerFn(openCard);
  const [result, setResult] = useState<Result | null>(null);
  const [spinning, setSpinning] = useState(false);

  const action = useAction(fn, {
    onDone: (r) => {
      setSpinning(true);
      setTimeout(() => {
        setResult(r);
        setSpinning(false);
      }, 900);
    },
  });

  const p = data?.profile;
  const opens = p ? p.free_opens + p.bonus_opens : 0;
  const rarity = result?.card.rarity as Rarity | undefined;

  return (
    <div className="space-y-5">
      <h1 className="text-xl font-extrabold">เปิดการ์ด</h1>

      <div className="panel flex min-h-[340px] flex-col items-center justify-center p-6 text-center">
        {spinning || action.isPending ? (
          <>
            <div className="animate-spin-slow text-6xl">🎴</div>
            <p className="mt-4 animate-pulse text-sm text-gold">กำลังสุ่มการ์ด…</p>
          </>
        ) : result && rarity ? (
          <div className="animate-pop w-full">
            <div
              className={`mx-auto w-44 overflow-hidden rounded-xl ring-2 ${RARITY_STYLE[rarity].ring} ${RARITY_STYLE[rarity].glow}`}
            >
              <img src={result.card.image_url} alt={result.card.name} className="w-full" />
            </div>
            <p className={`mt-3 text-xs font-bold ${RARITY_STYLE[rarity].text}`}>
              {rarity} · {RARITY_LABEL[rarity]}
            </p>
            <h2 className="text-lg font-extrabold">
              #{String(result.card.card_no).padStart(2, "0")} {result.card.name}
            </h2>
            <p className="mt-1 text-sm">
              {result.isNew ? (
                <span className="text-gold">✨ การ์ดใหม่! +{result.pointsGained} SR Point</span>
              ) : (
                <span className="text-ssr">🧩 การ์ดซ้ำ → +{result.fragmentsGained} Fragment</span>
              )}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">สะสมแล้ว {result.uniqueTotal}/80 ใบ</p>
          </div>
        ) : (
          <>
            <div className="animate-float text-6xl">🎁</div>
            <p className="mt-4 text-sm text-muted-foreground">กดปุ่มด้านล่างเพื่อเปิดการ์ด</p>
          </>
        )}
      </div>

      <div className="space-y-2">
        <Button
          className="h-14 w-full text-base font-extrabold"
          disabled={action.isPending || spinning || opens <= 0}
          onClick={() => action.mutate({ source: "free" })}
        >
          เปิดการ์ด (คงเหลือ {opens} ครั้ง)
        </Button>
        <Button
          variant="secondary"
          className="h-12 w-full font-bold"
          disabled={action.isPending || spinning || (p?.msr_tickets ?? 0) <= 0}
          onClick={() => action.mutate({ source: "msr" })}
        >
          🎁 MSR Special Pack ({p?.msr_tickets ?? 0}) — ได้ LSR หรือ MSR แน่นอน
        </Button>
        <p className="text-center text-[11px] text-muted-foreground">
          รับฟรี 3 ครั้งตอนเที่ยงคืน · +2 ตอนเที่ยง · +1 ตอน 18:00 (เวลาไทย)
        </p>
      </div>

      <section className="panel p-4">
        <h2 className="text-sm font-bold">อัตราการออกการ์ด</h2>
        <div className="mt-2 grid grid-cols-3 gap-2 text-center text-[11px]">
          {(data?.rates ?? []).map((r) => (
            <div key={r.rarity} className="rounded-lg bg-background/50 py-2">
              <p className={`font-bold ${RARITY_STYLE[r.rarity as Rarity].text}`}>{r.rarity}</p>
              <p>{Number(r.rate)}%</p>
              <p className="text-muted-foreground">🧩 {r.fragment_value}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
