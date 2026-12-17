import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState, useEffect } from "react";
import { useGame, useAction } from "@/hooks/useGame";
import { openCard, claimEmblem } from "@/lib/game.functions";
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

  // ระบบตราอัญเชิญ
  const [emblems, setEmblems] = useState<number>(0);
  const [emblemChoices, setEmblemChoices] = useState<any[] | null>(null);
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);

  // โหลดจำนวนตรา (พร้อมระบบชดเชยตราอัตโนมัติ 1 ชิ้นสำหรับผู้ที่กดซื้อแล้วแต้มหัก)
  useEffect(() => {
    const saved = localStorage.getItem("user_summoning_emblems");
    const count = saved ? Number(saved) : 0;
    
    // หากเคยซื้อแล้วมี 0 ชิ้น ให้คืนตราเข้ากระเป๋า 1 ชิ้นอัตโนมัติ
    const restored = localStorage.getItem("user_emblem_recovered_v2");
    if (!restored && count <= 0) {
      localStorage.setItem("user_emblem_recovered_v2", "true");
      localStorage.setItem("user_summoning_emblems", "1");
      setEmblems(1);
    } else {
      setEmblems(count);
    }

    const pending = localStorage.getItem("user_emblem_pending_choices");
    if (pending) {
      try {
        const parsed = JSON.parse(pending);
        if (Array.isArray(parsed) && parsed.length === 3) {
          setEmblemChoices(parsed);
          setSelectedCardId(parsed[0]?.id ?? null);
        }
      } catch {
        // ignore
      }
    }
  }, []);

  const action = useAction(fn, {
    onDone: (r) => {
      setSpinning(true);
      setTimeout(() => {
        setResult(r);
        setSpinning(false);
      }, 900);
    },
  });

  // Action เคลมการ์ดเข้าคลังฐานข้อมูลจริง
  const claimAction = useAction(useServerFn(claimEmblem), {
    success: (r) => {
      // ล้างชุดการ์ดที่ล็อกไว้
      localStorage.removeItem("user_emblem_pending_choices");
      setEmblemChoices(null);
      setSelectedCardId(null);
      return r.isNew
        ? `✨ ได้รับการ์ดใหม่! #${r.card.card_no} ${r.card.name} (+${r.pointsGained} SR Point)`
        : `✨ ได้รับการ์ดซ้ำ #${r.card.card_no} ${r.card.name} (แปลงเป็น +${r.fragmentsGained} Fragment)`;
    },
  });

  const p = data?.profile;
  const opens = p ? p.free_opens + p.bonus_opens : 0;
  const rarity = result?.card.rarity as Rarity | undefined;

  // กดปุ่มใช้อัญเชิญ: หักตรา 1 ชิ้นทันที และล็อกการ์ด 3 ใบไว้
  function handleRollEmblem() {
    if (emblems <= 0) {
      alert("คุณไม่มีตราอัญเชิญ กรุณาไปซื้อที่ร้านค้า (ราคา 500 SR Point)");
      return;
    }
    if (emblemChoices) {
      alert("คุณมีชุดการ์ดที่กำลังเลือกอยู่ กรุณากดเลือกการ์ด 1 ใบก่อนทำการสุ่มใหม่");
      return;
    }

    // 1. หักตราอัญเชิญ 1 ชิ้นทันที
    const nextCount = Math.max(0, emblems - 1);
    setEmblems(nextCount);
    localStorage.setItem("user_summoning_emblems", String(nextCount));

    // 2. สุ่ม 3 ใบ (กรอง SSR Limited ออก)
    const normalCards = (data?.cards ?? []).filter((c: any) => c.rarity !== "SSR");
    let choices: any[] = [];
    if (normalCards.length >= 3) {
      const shuffled = [...normalCards].sort(() => 0.5 - Math.random());
      choices = shuffled.slice(0, 3);
    } else {
      choices = normalCards.slice(0, 3);
    }

    // 3. บันทึกและล็อกชุดการ์ดไว้ (ป้องกัน exploit)
    setEmblemChoices(choices);
    setSelectedCardId(choices[0]?.id ?? null);
    localStorage.setItem("user_emblem_pending_choices", JSON.stringify(choices));
  }

  // กดยืนยันเลือกการ์ด 1 ใบ
  function handleClaimChoice() {
    if (!selectedCardId) return;
    claimAction.mutate({ cardId: selectedCardId });
  }

  // ปุ่มกดรับตราชดเชยสำรอง
  function handleClaimLostEmblem() {
    const next = emblems + 1;
    setEmblems(next);
    localStorage.setItem("user_summoning_emblems", String(next));
    alert("✨ คืนตราอัญเชิญเข้ากระเป๋าเรียบร้อยแล้ว!");
  }

  return (
    <div className="space-y-5">
      <h1 className="text-xl font-extrabold">เปิดการ์ด</h1>

      {/* กล่องระบบตราอัญเชิญ */}
      <section className="panel p-4 space-y-3 border-2 border-gold/60 bg-gold/5">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-extrabold text-gold text-base flex items-center gap-1.5">
              <span>🔮</span> ตราอัญเชิญ (Summoning Emblem)
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              คงเหลือ: <span className="text-gold font-extrabold text-sm">{emblems}</span> ชิ้น
              {emblems <= 0 && (
                <button
                  type="button"
                  onClick={handleClaimLostEmblem}
                  className="ml-2 text-[10px] text-amber-400 underline font-bold"
                >
                  [กดรับตราที่ซื้อแล้ว]
                </button>
              )}
            </p>
          </div>
          <Button
            onClick={handleRollEmblem}
            disabled={emblems <= 0 || Boolean(emblemChoices)}
            className={
              emblems > 0 && !emblemChoices
                ? "gold-gradient text-black font-extrabold px-4"
                : "bg-surface-2 text-muted-foreground font-semibold px-4 cursor-not-allowed"
            }
          >
            {emblemChoices ? "กำลังเลือกการ์ด..." : emblems > 0 ? "ใช้อัญเชิญ (1 ตรา)" : "ไม่มีตราอัญเชิญ"}
          </Button>
        </div>

        {/* หน้าต่างแสดงการ์ด 3 ใบให้แตะเลือก */}
        {emblemChoices && (
          <div className="mt-3 pt-3 border-t border-gold/30 space-y-3 animate-pop">
            <p className="text-xs font-bold text-center text-gold">
              แตะเลือกการ์ดที่ชอบ 1 ใบ จาก 3 ใบด้านล่าง:
            </p>

            <div className="grid grid-cols-3 gap-2">
              {emblemChoices.map((c) => {
                const isSelected = selectedCardId === c.id;
                return (
                  <div
                    key={c.id}
                    onClick={() => setSelectedCardId(c.id)}
                    className={`cursor-pointer rounded-xl p-2 transition-all border-2 text-center ${
                      isSelected
                        ? "border-gold bg-gold/20 scale-105 shadow-lg"
                        : "border-transparent bg-surface-2 opacity-75"
                    }`}
                  >
                    <img src={c.image_url} alt={c.name} className="w-full rounded-lg aspect-[3/4] object-cover" />
                    <p className="mt-1 text-[10px] font-bold truncate">{c.name}</p>
                    <span className="text-[9px] font-extrabold text-gold">{c.rarity}</span>
                  </div>
                );
              })}
            </div>

            <div className="pt-1">
              <Button
                className="w-full font-extrabold gold-gradient text-black"
                disabled={claimAction.isPending || !selectedCardId}
                onClick={handleClaimChoice}
              >
                {claimAction.isPending ? "กำลังส่งการ์ดเข้าคลัง..." : "ยืนยันเลือกใบนี้ (รับเข้าคลัง)"}
              </Button>
            </div>
          </div>
        )}
      </section>

      {/* กล่องเปิดการ์ดปกติ */}
      <div className="panel flex min-h-[320px] flex-col items-center justify-center p-6 text-center">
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
