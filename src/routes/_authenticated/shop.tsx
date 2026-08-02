import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useGame, useAction } from "@/hooks/useGame";
import { buyItem } from "@/lib/game.functions";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/shop")({
  head: () => ({
    meta: [
      { title: "ร้านค้า SR Point — SR Card Collection" },
      { name: "description", content: "ใช้ SR Point แลกสิทธิ์เปิดการ์ด MSR Pack และ Transfer Card" },
      { property: "og:title", content: "ร้านค้า SR Point" },
      { property: "og:description", content: "แลกสิทธิ์เปิดการ์ดและไอเทมด้วย SR Point" },
    ],
  }),
  component: Shop,
});

function Shop() {
  const { data } = useGame();
  const buy = useAction(useServerFn(buyItem), { success: (r) => `ซื้อ ${r.name} สำเร็จ!` });
  if (!data) return <p className="py-20 text-center text-muted-foreground">กำลังโหลด…</p>;

  return (
    <div className="space-y-4">
      <div className="flex items-end justify-between">
        <h1 className="text-xl font-extrabold">ร้านค้า SR Point</h1>
        <p className="text-sm font-bold text-gold">⭐ {data.profile.sr_points}</p>
      </div>
      {data.shop.map((item) => (
        <div key={item.code} className="panel flex items-center gap-4 p-4">
          <div className="text-3xl">{item.code === "msr_pack" ? "🎁" : item.code === "transfer_card" ? "💸" : "🎴"}</div>
          <div className="flex-1">
            <h2 className="font-bold">{item.name}</h2>
            <p className="text-[11px] text-muted-foreground">{item.description}</p>
          </div>
          <Button
            disabled={buy.isPending || data.profile.sr_points < item.price}
            onClick={() => buy.mutate({ code: item.code })}
            className="font-bold"
          >
            ⭐ {item.price}
          </Button>
        </div>
      ))}
    </div>
  );
}
