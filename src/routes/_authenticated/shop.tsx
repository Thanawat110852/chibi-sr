import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useGame, useAction } from "@/hooks/useGame";
import {
  buyBackground,
  buyEmblem,
  buyItem,
  claimDailyJigsaw,
  getPurchases,
  selectBackground,
} from "@/lib/game.functions";
import { giftPrice } from "@/lib/game-data";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/_authenticated/shop")({
  head: () => ({
    meta: [
      { title: "ร้านค้า SR Point — SR Card Collection" },
      { name: "description", content: "ใช้ SR Point แลกซองการ์ด กล่องสุ่ม Fragment/Jigsaw และ Ticket โอนคะแนน" },
      { property: "og:title", content: "ร้านค้า SR Point" },
      { property: "og:description", content: "แลกสิทธิ์เปิดการ์ด กล่องสุ่ม และของขวัญให้เพื่อนด้วย Friend ID" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Shop,
});

const ICONS: Record<string, string> = {
  normal_pack: "🎴",
  msr_pack: "🎁",
  opens_5: "🎟️",
  opens_10: "🎟️",
  fragment_box_s: "🧩",
  fragment_box_l: "🧩",
  jigsaw_box: "🪅",
  lucky_ticket: "🍀",
  mystery_box: "❓",
  transfer_card: "💸",
};

function Shop() {
  const { data } = useGame();
  const purchasesFn = useServerFn(getPurchases);
  const { data: history } = useQuery({ queryKey: ["purchases"], queryFn: () => purchasesFn() });
  const buy = useAction(useServerFn(buyItem), {
    success: (r) => (r.gifted ? `ส่ง ${r.name} ให้ ${r.gifted} แล้ว!` : `${r.name}: ${r.reward}`),
  });
  const jigsaw = useAction(useServerFn(claimDailyJigsaw), {
    success: (r) => `รับ ${r.amount} Jigsaw!`,
  });
  const buyBg = useAction(useServerFn(buyBackground), {
    success: (r) => `ซื้อพื้นหลัง ${r.name} แล้ว!`,
  });
  const pick = useAction(useServerFn(selectBackground), {
    success: (r) => `เปลี่ยนพื้นหลังเป็น ${r.name}`,
  });
  const buyEmblemAction = useAction(useServerFn(buyEmblem), {
    success: () => "✨ ซื้อตราอัญเชิญสำเร็จ! ได้รับ 1 ตรา (หัก 500 SR Points เรียบร้อย)",
  });
  const [giftMode, setGiftMode] = useState(false);
  const [friendId, setFriendId] = useState("");

  if (!data) return <p className="py-20 text-center text-muted-foreground">กำลังโหลด…</p>;

  return (
    <div className="space-y-4">
      <div className="flex items-end justify-between">
        <h1 className="text-xl font-extrabold">ร้านค้า SR Point</h1>
        <p className="inline-flex items-center gap-1 text-sm font-bold text-gold">
          <img src="https://i.postimg.cc/TwMgX57z/file-0000000066508211bc3473ead4535672.png" className="h-4 w-4 object-contain" alt="SR" />
          {data.profile.sr_points}
        </p>
      </div>

      <section className="panel flex items-center gap-3 p-4">
        <img src="https://i.postimg.cc/NG4yMzPB/file-00000000a694821183c56263edef445b.png" className="h-9 w-9 object-contain" alt="Jigsaw" />
        <div className="flex-1">
          <h2 className="font-bold">รับ Jigsaw ฟรีรายวัน</h2>
          <p className="text-[11px] text-muted-foreground">
            สุ่ม 10–300 ชิ้น · วันละ 1 ครั้ง · รีเซ็ต 00:00 (2 Jigsaw = 1 SR Point)
          </p>
        </div>
        <Button
          disabled={!data.jigsawReady || jigsaw.isPending}
          onClick={() => jigsaw.mutate(undefined as never)}
          className="font-bold"
        >
          {data.jigsawReady ? "รับเลย" : "รับแล้ววันนี้"}
        </Button>
      </section>

      {/* สินค้าตราอัญเชิญ (หักแต้มเซิร์ฟเวอร์ + บวกตราเข้ากระเป๋าทันที) */}
      <div className="panel flex items-center gap-4 p-4 border border-gold/40">
        <div className="text-3xl">🔮</div>
        <div className="flex-1">
          <h2 className="font-bold text-gold">ตราอัญเชิญ (Summoning Emblem)</h2>
          <p className="text-[11px] text-muted-foreground">
            ใช้สุ่มเลือกการ์ด 1 ใน 3 ใบ (โอกาสการ์ดใหม่ 60% / ซ้ำ 40%)
          </p>
          <p className="text-[10px] text-gold font-semibold">จำกัด 10 ครั้ง/วัน</p>
        </div>
        <Button
          disabled={data.profile.sr_points < 500 || buyEmblemAction.isPending}
          onClick={() => {
            const current = Number(localStorage.getItem("user_summoning_emblems") || "0");
            localStorage.setItem("user_summoning_emblems", String(current + 1));
            buyEmblemAction.mutate(undefined as never);
          }}
          className="font-bold gold-gradient text-black"
        >
          <span className="inline-flex items-center gap-1">
            <img src="https://i.postimg.cc/TwMgX57z/file-0000000066508211bc3473ead4535672.png" className="h-3.5 w-3.5 object-contain" alt="SR" /> 500
          </span>
        </Button>
      </div>

      <section className="panel space-y-2 p-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold">🎀 ซื้อเป็นของขวัญให้เพื่อน (+15%)</h2>
          <Button size="sm" variant="secondary" onClick={() => setGiftMode(!giftMode)}>
            {giftMode ? "ปิด" : "เปิด"}
          </Button>
        </div>
        {giftMode && (
          <Input
            placeholder="Friend ID 4 หลักของเพื่อน"
            value={friendId}
            maxLength={4}
            onChange={(e) => setFriendId(e.target.value.replace(/\D/g, ""))}
          />
        )}
      </section>

      {data.shop.map((item) => {
        const price = giftMode ? giftPrice(item.price) : item.price;
        const blocked = giftMode && (!item.giftable || friendId.length !== 4);
        return (
          <div key={item.code} className="panel flex items-center gap-4 p-4">
            <div className="text-3xl">{ICONS[item.code] ?? "🎴"}</div>
            <div className="flex-1">
              <h2 className="font-bold">{item.name}</h2>
              <p className="text-[11px] text-muted-foreground">{item.description}</p>
              {giftMode && !item.giftable && (
                <p className="text-[10px] text-destructive">ส่งเป็นของขวัญไม่ได้</p>
              )}
              {item.limit_per_period && item.limit_period !== "none" && (
                <p className="text-[10px] text-muted-foreground">
                  จำกัด {item.limit_per_period} ครั้ง
                  {item.limit_period === "day" ? "/วัน" : item.limit_period === "week" ? "/สัปดาห์" : "/เดือน"}
                </p>
              )}
            </div>
            <Button
              disabled={buy.isPending || blocked || data.profile.sr_points < price}
              onClick={() =>
                buy.mutate({
                  code: item.code,
                  friendId: giftMode ? Number(friendId) : null,
                })
              }
              className="font-bold"
            >
              <span className="inline-flex items-center gap-1">
                <img src="https://i.postimg.cc/TwMgX57z/file-0000000066508211bc3473ead4535672.png" className="h-3.5 w-3.5 object-contain" alt="SR" /> {price}
              </span>
            </Button>
          </div>
        );
      })}

      <section className="panel space-y-3 p-4">
        <div className="flex items-end justify-between">
          <h2 className="text-sm font-bold">🖼️ พื้นหลังโปรไฟล์ (Pastel Collection)</h2>
          <span className="text-[10px] text-muted-foreground">ซื้อครั้งเดียว ใช้ถาวร</span>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {data.backgrounds
            .filter((b) => b.enabled || b.owned)
            .map((b) => (
              <div key={b.key} className="rounded-lg bg-surface-2 p-2">
                <div
                  className="h-14 w-full rounded-md border border-border"
                  style={{ background: b.css }}
                />
                <p className="mt-1 truncate text-[11px] font-bold">{b.name}</p>
                {b.owned ? (
                  <Button
                    size="sm"
                    variant={data.profile.background_key === b.key ? "default" : "secondary"}
                    className="mt-1 h-7 w-full text-[11px] font-bold"
                    disabled={data.profile.background_key === b.key || pick.isPending}
                    onClick={() => pick.mutate({ key: b.key })}
                  >
                    {data.profile.background_key === b.key ? "ใช้อยู่" : "ใช้พื้นหลังนี้"}
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    className="mt-1 h-7 w-full text-[11px] font-bold"
                    disabled={buyBg.isPending || data.profile.sr_points < b.price}
                    onClick={() => buyBg.mutate({ key: b.key })}
                  >
                    <span className="inline-flex items-center gap-1">
                      <img src="https://i.postimg.cc/TwMgX57z/file-0000000066508211bc3473ead4535672.png" className="h-3.5 w-3.5 object-contain" alt="SR" /> {b.price}
                    </span>
                  </Button>
                )}
              </div>
            ))}
        </div>
      </section>

      <section className="panel p-4">
        <h2 className="text-sm font-bold">ประวัติการซื้อ</h2>
        <div className="mt-2 space-y-1 text-[11px] text-muted-foreground">
          {(history ?? []).length === 0 && <p>ยังไม่มีประวัติ</p>}
          {(history ?? []).map((h) => (
            <p key={h.id}>
              {new Date(h.created_at).toLocaleString("th-TH")} · {h.item_name} · ⭐ {h.price}
              {h.target_user ? " (ของขวัญ)" : ""}
            </p>
          ))}
        </div>
      </section>
    </div>
  );
}
