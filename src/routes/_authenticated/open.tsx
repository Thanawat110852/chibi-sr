import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { useGame, useAction } from "@/hooks/useGame";
import { openCard } from "@/lib/game.functions";
import { RARITY_LABEL, RARITY_STYLE, type Rarity } from "@/lib/game-data";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/open")({
  head: () => ({
    meta: [{ title: "เปิดการ์ด — SR Card Collection" }],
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
                <span className="text-muted-foreground">การ์ดซ้ำ</span>
              )}
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            <div className="text-6xl">🎴</div>
            <p className="text-sm font-semibold">แตะปุ่มด้านล่างเพื่อสุ่มการ์ด</p>
          </div>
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
      </div>
    </div>
  );
}
