import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useGame, useAction } from "@/hooks/useGame";
import {
  claimEmblem,
  getPendingEmblemChoices,
  openCard,
  rollDiamondGacha,
  rollEmblemChoices,
} from "@/lib/game.functions";
import { RARITY_LABEL, RARITY_STYLE, type Rarity } from "@/lib/game-data";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/open")({
  head: () => ({
    meta: [{ title: "เปิดการ์ด — SR Card Collection" }],
  }),
  component: Open,
});

type Result = Awaited<ReturnType<typeof openCard>>;
type DiamondResult = Awaited<ReturnType<typeof rollDiamondGacha>>;
type EmblemCard = Awaited<ReturnType<typeof rollEmblemChoices>>["choices"][number];

function Open() {
  const { data } = useGame();
  const [activeTab, setActiveTab] = useState<"normal" | "diamond" | "emblem">("normal");

  const fn = useServerFn(openCard);
  const [result, setResult] = useState<Result | null>(null);
  const [spinning, setSpinning] = useState(false);

  const diamondFn = useServerFn(rollDiamondGacha);
  const [diamondResult, setDiamondResult] = useState<DiamondResult | null>(null);
  const [diamondSpinning, setDiamondSpinning] = useState(false);

  const pendingChoicesFn = useServerFn(getPendingEmblemChoices);
  const { data: pendingChoices } = useQuery({
    queryKey: ["emblem-choices"],
    queryFn: () => pendingChoicesFn(),
  });
  const emblemChoices = pendingChoices?.choices ?? null;
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);

  useEffect(() => {
    if (!emblemChoices) {
      setSelectedCardId(null);
      return;
    }
    if (!emblemChoices.some((card) => card.id === selectedCardId)) {
      setSelectedCardId(emblemChoices[0]?.id ?? null);
    }
  }, [emblemChoices, selectedCardId]);

  const action = useAction(fn, {
    onDone: (r) => {
      setSpinning(true);
      setTimeout(() => {
        setResult(r);
        setSpinning(false);
      }, 800);
    },
  });

  const diamondAction = useAction(diamondFn, {
    onDone: (r) => {
      setDiamondSpinning(true);
      setTimeout(() => {
        setDiamondResult(r);
        setDiamondSpinning(false);
      }, 900);
    },
  });

  const rollEmblemAction = useAction(useServerFn(rollEmblemChoices), {
    onDone: (r) => setSelectedCardId(r.choices[0]?.id ?? null),
  });

  const claimAction = useAction(useServerFn(claimEmblem), {
    success: (r) =>
      r.isNew
        ? `✨ ได้รับการ์ดใหม่! #${r.card.card_no} ${r.card.name} (+${r.pointsGained} SR Point)`
        : `✨ ได้รับการ์ดซ้ำ #${r.card.card_no} ${r.card.name} (แปลงเป็น +${r.fragmentsGained} Fragment)`,
  });

  const p = data?.profile;
  const opens = p ? p.free_opens + p.bonus_opens : 0;
  const diamonds = p?.diamonds ?? 0;
  const emblems = p?.summoning_emblems ?? 0;
  const rarity = result?.card.rarity as Rarity | undefined;

  return (
    <div className="space-y-4">
      <div className="flex gap-1 rounded-xl bg-surface-2 p-1 text-xs font-bold">
        <button
          onClick={() => setActiveTab("normal")}
          className={`flex-1 rounded-lg py-2 transition-all ${
            activeTab === "normal"
              ? "gold-gradient text-black font-extrabold shadow"
              : "text-muted-foreground"
          }`}
        >
          🎴 ตู้ทั่วไป
        </button>
        <button
          onClick={() => setActiveTab("diamond")}
          className={`flex flex-1 items-center justify-center gap-1 rounded-lg py-2 transition-all ${
            activeTab === "diamond"
              ? "bg-gradient-to-r from-cyan-400 via-indigo-400 to-purple-500 text-black font-extrabold shadow"
              : "text-muted-foreground"
          }`}
        >
          💎 ตู้พรีเมี่ยม ({diamonds})
        </button>
        <button
          onClick={() => setActiveTab("emblem")}
          className={`flex-1 rounded-lg py-2 transition-all ${
            activeTab === "emblem"
              ? "bg-purple-600 text-white font-extrabold shadow"
              : "text-muted-foreground"
          }`}
        >
          🔮 ตราอัญเชิญ ({emblems})
        </button>
      </div>

      {activeTab === "diamond" && (
        <div className="space-y-4 animate-pop">
          <div className="panel space-y-4 border-2 border-cyan-400/40 bg-gradient-to-b from-indigo-950/40 to-background p-5 text-center">
            <div className="flex items-center justify-between border-b border-cyan-400/20 pb-3">
              <span className="text-xs font-bold text-cyan-300">ตู้สุ่มระดับตำนาน</span>
              <span className="rounded-full border border-cyan-400/40 bg-cyan-950/80 px-3 py-1 text-xs font-extrabold text-cyan-300">
                💎 เพชรของคุณ: {diamonds} เม็ด
              </span>
            </div>

            {diamondSpinning || diamondAction.isPending ? (
              <div className="space-y-3 py-12">
                <div className="animate-bounce text-6xl">💎</div>
                <p className="animate-pulse text-sm font-extrabold text-cyan-300">
                  กำลังปลดผนึกพลังแห่งเพชร...
                </p>
              </div>
            ) : diamondResult ? (
              <div className="space-y-3 py-4 animate-pop">
                <span className="text-xs font-bold uppercase tracking-wider text-cyan-400">
                  {diamondResult.title}
                </span>

                {diamondResult.type === "card" && diamondResult.card ? (
                  <div className="space-y-2">
                    <div
                      className={`mx-auto w-40 overflow-hidden rounded-xl ring-2 ${
                        RARITY_STYLE[diamondResult.card.rarity]?.ring ?? "ring-gold"
                      }`}
                    >
                      <img
                        src={diamondResult.card.image_url}
                        alt={diamondResult.card.name}
                        className="w-full"
                      />
                    </div>
                    <p className="text-xs font-extrabold text-cyan-300">
                      {diamondResult.card.rarity}
                    </p>
                    <h3 className="text-base font-extrabold">
                      #{diamondResult.card.card_no} {diamondResult.card.name}
                    </h3>
                    <p className="text-xs text-muted-foreground">
                      {diamondResult.isNew ? "✨ การ์ดใหม่!" : "การ์ดซ้ำ"}
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2 py-6">
                    <div className="text-5xl">{diamondResult.rewardIcon ?? "🎁"}</div>
                    <p className="text-base font-extrabold text-gold">{diamondResult.message}</p>
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-2 py-8">
                <div className="text-5xl">👑</div>
                <h2 className="text-lg font-black text-cyan-200">PREMIUM DIAMOND GACHA</h2>
                <p className="mx-auto max-w-xs text-xs text-muted-foreground">
                  การ์ด 70% (เมื่อได้การ์ด: UR 40%, LSR 30%, MSR 20%, TSR 7%, OSR 3%), MSR Pack 15% หรือ
                  50 Fragments 15%
                </p>
              </div>
            )}

            <Button
              onClick={() => diamondAction.mutate(undefined as never)}
              disabled={diamondSpinning || diamondAction.isPending || diamonds < 1}
              className={`h-14 w-full text-base font-black transition-all ${
                diamonds >= 1
                  ? "bg-gradient-to-r from-cyan-400 via-indigo-300 to-purple-400 text-black shadow-lg shadow-cyan-500/20 hover:opacity-90"
                  : "cursor-not-allowed bg-surface-2 text-muted-foreground"
              }`}
            >
              {diamonds >= 1 ? "💎 สุ่มพรีเมี่ยม (ใช้ 1 เพชร)" : "เพชรไม่พอ (หาได้จาก Season Pass / DB)"}
            </Button>
          </div>
        </div>
      )}

      {activeTab === "normal" && (
        <div className="space-y-4 animate-pop">
          <div className="panel flex min-h-[300px] flex-col items-center justify-center p-6 text-center">
            {spinning || action.isPending ? (
              <>
                <div className="animate-spin-slow text-6xl">🎴</div>
                <p className="mt-4 animate-pulse text-sm text-gold">กำลังสุ่มการ์ด…</p>
              </>
            ) : result && rarity ? (
              <div className="w-full animate-pop">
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
              className="gold-gradient h-14 w-full text-base font-extrabold text-black"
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
      )}

      {activeTab === "emblem" && (
        <div className="space-y-4 animate-pop">
          <section className="panel space-y-3 border-2 border-gold/60 bg-gold/5 p-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="flex items-center gap-1.5 text-base font-extrabold text-gold">
                  <span>🔮</span> ตราอัญเชิญ (Summoning Emblem)
                </h2>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  คงเหลือ: <span className="text-sm font-extrabold text-gold">{emblems}</span> ชิ้น
                </p>
              </div>
              <Button
                onClick={() => rollEmblemAction.mutate(undefined as never)}
                disabled={emblems <= 0 || Boolean(emblemChoices) || rollEmblemAction.isPending}
                className={
                  emblems > 0 && !emblemChoices
                    ? "gold-gradient px-4 font-extrabold text-black"
                    : "cursor-not-allowed bg-surface-2 px-4 font-semibold text-muted-foreground"
                }
              >
                {rollEmblemAction.isPending
                  ? "กำลังสุ่ม..."
                  : emblemChoices
                    ? "กำลังเลือกการ์ด..."
                    : emblems > 0
                      ? "ใช้อัญเชิญ (1 ตรา)"
                      : "ไม่มีตราอัญเชิญ"}
              </Button>
            </div>

            {emblemChoices && (
              <div className="mt-3 space-y-3 border-t border-gold/30 pt-3 animate-pop">
                <p className="text-center text-xs font-bold text-gold">
                  แตะเลือกการ์ดที่ชอบ 1 ใบ จาก 3 ใบด้านล่าง:
                </p>
                <div className="grid grid-cols-3 gap-2">
                  {emblemChoices.map((card: EmblemCard) => {
                    const isSelected = selectedCardId === card.id;
                    return (
                      <button
                        key={card.id}
                        type="button"
                        onClick={() => setSelectedCardId(card.id)}
                        aria-pressed={isSelected}
                        className={`cursor-pointer rounded-xl border-2 p-2 text-center transition-all ${
                          isSelected
                            ? "scale-105 border-gold bg-gold/20 shadow-lg"
                            : "border-transparent bg-surface-2 opacity-75"
                        }`}
                      >
                        <img
                          src={card.image_url}
                          alt={card.name}
                          className="aspect-[3/4] w-full rounded-lg object-cover"
                        />
                        <p className="mt-1 truncate text-[10px] font-bold">{card.name}</p>
                        <span className="text-[9px] font-extrabold text-gold">{card.rarity}</span>
                      </button>
                    );
                  })}
                </div>
                <div className="pt-1">
                  <Button
                    className="gold-gradient w-full font-extrabold text-black"
                    disabled={claimAction.isPending || !selectedCardId}
                    onClick={() => selectedCardId && claimAction.mutate({ cardId: selectedCardId })}
                  >
                    {claimAction.isPending ? "กำลังส่งการ์ดเข้าคลัง..." : "ยืนยันเลือกใบนี้ (รับเข้าคลัง)"}
                  </Button>
                </div>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
