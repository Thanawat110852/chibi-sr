import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { useGame, useAction } from "@/hooks/useGame";
import { openCard, rollEmblem, claimEmblem } from "@/lib/game.functions";
import { RARITY_LABEL, RARITY_STYLE, type Rarity, type Card } from "@/lib/game-data";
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
  const { data, refetch } = useGame();
  const fn = useServerFn(openCard);
  const fnRoll = useServerFn(rollEmblem);
  const fnClaim = useServerFn(claimEmblem);

  const [result, setResult] = useState<Result | null>(null);
  const [spinning, setSpinning] = useState(false);

  // ข้อมูลสำหรับตราอัญเชิญ
  const [emblemChoices, setEmblemChoices] = useState<Card[] | null>(null);
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);
  const [loadingEmblem, setLoadingEmblem] = useState(false);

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
  const emblems = (p as any)?.summoning_emblems ?? 0;

  // กดเปิดตราอัญเชิญ (สุ่ม 3 ใบ)
  async function handleRollEmblem() {
    try {
      setLoadingEmblem(true);
      const res = await fnRoll();
      setEmblemChoices(res.choices as Card[]);
      setSelectedCardId(res.choices[0]?.id ?? null);
    } catch (err: any) {
      alert(err.message || "เกิดข้อผิดพลาด");
    } finally {
      setLoadingEmblem(false);
    }
  }

  // กดยืนยันเลือกการ์ด 1 ใบ
  async function handleClaimEmblem() {
    if (!selectedCardId) return;
    try {
      setLoadingEmblem(true);
      await fnClaim({ data: { cardId: selectedCardId } });
      alert("อัญเชิญการ์ดเข้าคลังสำเร็จ!");
      setEmblemChoices(null);
      setSelectedCardId(null);
      refetch();
    } catch (err: any) {
      alert(err.message || "เกิดข้อผิดพลาด");
    } finally {
      setLoadingEmblem(false);
    }
  }

  return (
    <div className="space-y-5">
      <h1 className="text-xl font-extrabold">เปิดการ์ด</h1>

      {/* หน้าต่างเลือกการ์ดตราอัญเชิญ 1 ใน 3 ใบ */}
      {emblemChoices && (
        <div className="panel border-2 border-gold p-5 text-center space-y-4 animate-pop">
          <h2 className="text-lg font-extrabold text-gold">🔮 เลือกการ์ดที่ต้องการอัญเชิญ (1 ใบ)</h2>
          <p className="text-xs text-muted-foreground">แตะการ์ดที่ต้องการ แล้วกดยืนยันการเลือก</p>
          
          <div className="grid grid-cols-3 gap-2">
            {emblemChoices.map((c) => {
              const isSelected = selectedCardId === c.id;
              return (
                <div
                  key={c.id}
                  onClick={() => setSelectedCardId(c.id)}
                  className={`cursor-pointer rounded-xl p-2 transition-all border-2 ${
                    isSelected ? "border-gold bg-gold/10 scale-105" : "border-transparent bg-surface-2 opacity-70"
                  }`}
                >
                  <img src={c.image_url} alt={c.name} className="w-full rounded-lg" />
                  <p className="mt-1 text-[10px] font-bold truncate">{c.name}</p>
                  <span className="text-[9px] font-semibold text-gold">{c.rarity}</span>
                </div>
              );
            })}
          </div>

          <div className="flex gap-2">
            <Button
              className="flex-1 font-bold gold-gradient text-black"
              disabled={loadingEmblem || !selectedCardId}
              onClick={handleClaimEmblem}
            >
              {loadingEmblem ? "กำลังบันทึก..." : "ยืนยันเลือกใบนี้"}
            </Button>
            <Button variant="secondary" onClick={() => setEmblemChoices(null)} disabled={loadingEmblem}>
              ยกเลิก
            </Button>
          </div>
        </div>
      )}

      {/* กล่องเปิดการ์ดปกติ */}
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
                <span className="text-muted-foreground">
                  การ์ดซ้ำ (ชิ้นส่วน +{result.card.fragment_value} Fragment)
                </span>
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

      {/* กล่องระบบตราอัญเชิญ */}
      <div className="panel p-4 text-center space-y-2 border border-gold/30">
        <div className="flex items-center justify-between">
          <div className="text-left">
            <h3 className="font-bold text-sm text-gold">🔮 ตราอัญเชิญ (เลือก 1 จาก 3 ใบ)</h3>
            <p className="text-[11px] text-muted-foreground">ตราที่มี: {emblems} ชิ้น (โอกาสใบใหม่ 60%)</p>
          </div>
          <Button
            size="sm"
            disabled={emblems < 1 || loadingEmblem}
            onClick={handleRollEmblem}
            className="gold-gradient text-black font-bold"
          >
            ใช้ 1 ตรา
          </Button>
        </div>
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
