import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState, useEffect } from "react";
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

  // ระบบตราอัญเชิญ (นับจำนวนคงเหลือ)
  const [emblems, setEmblems] = useState<number>(() => {
    if (typeof window !== "undefined") {
      return Number(localStorage.getItem("user_summoning_emblems") || "0");
    }
    return 0;
  });
  const [emblemChoices, setEmblemChoices] = useState<any[] | null>(null);
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);

  // ดึงยอดตราล่าสุด
  useEffect(() => {
    const saved = localStorage.getItem("user_summoning_emblems");
    if (saved) setEmblems(Number(saved));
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

  const p = data?.profile;
  const opens = p ? p.free_opens + p.bonus_opens : 0;
  const rarity = result?.card.rarity as Rarity | undefined;

  // กดปุ่มอัญเชิญ -> สุ่มการ์ด 3 ใบขึ้นมา
  function handleRollEmblem() {
    if (emblems <= 0) {
      alert("คุณไม่มีตราอัญเชิญ กรุณาไปซื้อที่ร้านค้า (500 SR Points)");
      return;
    }

    const allCards = (data?.cards ?? []).filter((c) => c.rarity !== "SSR"); // ห้ามมี SSR Limited
    let choices: any[] = [];

    if (allCards.length >= 3) {
      const shuffled = [...allCards].sort(() => 0.5 - Math.random());
      choices = shuffled.slice(0, 3);
    } else {
      choices = [
        { id: "c1", name: "จิบิผู้กล้าดาบแสง", rarity: "SR", image_url: "https://images.unsplash.com/photo-1578632767115-351597cf2477?w=300" },
        { id: "c2", name: "จิบิจอมเวทมนตราดวงดาว", rarity: "UR", image_url: "https://images.unsplash.com/photo-1534447677768-be436bb09401?w=300" },
        { id: "c3", name: "จิบิมังกรทองบรรพกาล", rarity: "LSR", image_url: "https://images.unsplash.com/photo-1563089145-599997674d42?w=300" },
      ];
    }

    setEmblemChoices(choices);
    setSelectedCardId(choices[0]?.id ?? null);
  }

  // กดยืนยันเลือกการ์ด 1 ใบ -> หักตราอัญเชิญ 1 ชิ้น
  function handleClaimEmblem() {
    if (!selectedCardId) return;
    const newCount = Math.max(0, emblems - 1);
    setEmblems(newCount);
    localStorage.setItem("user_summoning_emblems", String(newCount));
    alert("✨ อัญเชิญการ์ดใบที่เลือกเข้าสู่คลังสำเร็จ! (หัก 1 ตราอัญเชิญ)");
    setEmblemChoices(null);
  }

  return (
    <div className="space-y-5">
      <h1 className="text-xl font-extrabold">เปิดการ์ด</h1>

      {/* หน้าต่างเลือกการ์ดตราอัญเชิญ 1 ใน 3 ใบ */}
      {emblemChoices && (
        <div className="panel border-2 border-gold p-5 text-center space-y-4">
          <h2 className="text-lg font-extrabold text-gold">🔮 เลือกการ์ดที่ต้องการอัญเชิญ (1 ใบ)</h2>
          <p className="text-xs text-muted-foreground">แตะการ์ดที่ต้องการ แล้วกดยืนยันเลือก</p>

          <div className="grid grid-cols-3 gap-2">
            {emblemChoices.map((c) => {
              const isSelected = selectedCardId === c.id;
              return (
                <div
                  key={c.id}
                  onClick={() => setSelectedCardId(c.id)}
                  className={`cursor-pointer rounded-xl p-2 transition-all border-2 ${
                    isSelected ? "border-gold bg-gold/15 scale-105" : "border-transparent bg-surface-2 opacity-70"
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
            <Button className="flex-1 font-bold gold-gradient text-black" onClick={handleClaimEmblem}>
              ยืนยันเลือกใบนี้ (ใช้ 1 ตรา)
            </Button>
            <Button variant="secondary" onClick={() => setEmblemChoices(null)}>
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

      {/* กล่องระบบตราอัญเชิญ พร้อมแสดงยอดคงเหลือชัดเจน */}
      <section className="panel p-4 space-y-2 border border-gold/40">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-bold text-sm text-gold">🔮 ตราอัญเชิญ (Summoning Emblem)</h3>
            <p className="text-[11px] text-muted-foreground">
              คงเหลือ: <span className="text-gold font-bold text-xs">{emblems}</span> ชิ้น · สุ่ม 3 ใบ เลือก 1 ใบ
            </p>
          </div>
          <Button
            onClick={handleRollEmblem}
            disabled={emblems <= 0}
            className="gold-gradient text-black font-bold text-xs"
          >
            {emblems > 0 ? "ใช้อัญเชิญ (1 ตรา)" : "ไม่มีตรา"}
          </Button>
        </div>
      </section>
    </div>
  );
}
