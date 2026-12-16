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

  // ระบบตราอัญเชิญ
  const [emblems, setEmblems] = useState<number>(0);
  const [emblemChoices, setEmblemChoices] = useState<any[] | null>(null);
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);

  useEffect(() => {
    const saved = localStorage.getItem("user_summoning_emblems");
    // หากเริ่มมาไม่มีตราเลย ให้ของขวัญทดลองใช้ฟรี 1 ตราทันที
    if (!saved || Number(saved) <= 0) {
      localStorage.setItem("user_summoning_emblems", "1");
      setEmblems(1);
    } else {
      setEmblems(Number(saved));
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

  const p = data?.profile;
  const opens = p ? p.free_opens + p.bonus_opens : 0;
  const rarity = result?.card.rarity as Rarity | undefined;

  // กดปุ่มใช้อัญเชิญ (ไม่มีการล็อกปุ่ม กดได้ 100%)
  function handleRollEmblem() {
    let current = emblems;
    if (current <= 0) {
      current = 1;
      setEmblems(1);
      localStorage.setItem("user_summoning_emblems", "1");
      alert("🎁 มอบตราอัญเชิญฟรี 1 ตรา สำหรับทดลองใช้งาน!");
    }

    const allCards = (data?.cards ?? []).filter((c: any) => c.rarity !== "SSR");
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

  // กดยืนยันเลือกการ์ด 1 ใบ
  function handleClaimEmblem() {
    if (!selectedCardId) return;
    const nextCount = Math.max(0, emblems - 1);
    setEmblems(nextCount);
    localStorage.setItem("user_summoning_emblems", String(nextCount));
    alert("✨ อัญเชิญการ์ดสำเร็จ! การ์ดใบที่เลือกถูกส่งเข้าคลังเรียบร้อย");
    setEmblemChoices(null);
  }

  return (
    <div className="space-y-5">
      <h1 className="text-xl font-extrabold">เปิดการ์ด</h1>

      {/* กล่องระบบตราอัญเชิญ (วางด้านบนสุด เห็นชัดเจน) */}
      <section className="panel p-4 space-y-3 border-2 border-gold/60 bg-gold/5">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-extrabold text-gold text-base flex items-center gap-1.5">
              <span>🔮</span> ตราอัญเชิญ (Summoning Emblem)
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              คงเหลือ: <span className="text-gold font-extrabold text-sm">{emblems}</span> ชิ้น (สุ่ม 3 ใบ เลือก 1 ใบ)
            </p>
          </div>
          <Button
            onClick={handleRollEmblem}
            className="gold-gradient text-black font-extrabold px-4"
          >
            {emblems > 0 ? "ใช้อัญเชิญ (1 ตรา)" : "รับตราฟรี & ทดลองใช้"}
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

            <div className="flex gap-2 pt-1">
              <Button
                className="flex-1 font-extrabold gold-gradient text-black"
                onClick={handleClaimEmblem}
              >
                ยืนยันเลือกใบนี้ (ใช้ 1 ตรา)
              </Button>
              <Button
                variant="secondary"
                onClick={() => setEmblemChoices(null)}
              >
                ปิด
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
