import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { useAction } from "@/hooks/useGame";
import { getTradeState, lookupFriend, offerTrade, answerTrade } from "@/lib/trade.functions";
import { RARITY_STYLE, TRADE_STATUS_LABEL, type Rarity } from "@/lib/game-data";
import { Avatar } from "@/components/Avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/_authenticated/trade")({
  head: () => ({
    meta: [
      { title: "ซื้อขายการ์ด — SR Card Collection" },
      {
        name: "description",
        content: "เสนอขายการ์ดซ้ำให้เพื่อนผ่าน Friend ID ด้วยราคาตลาดกลาง และดูประวัติการซื้อขายทั้งหมด",
      },
      { property: "og:title", content: "ซื้อขายการ์ด — SR Card Collection" },
      { property: "og:description", content: "ซื้อขายการ์ดระหว่างผู้เล่นด้วย SR Point ผ่าน Friend ID" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Trade,
});

type Found = { id: string; display_name: string; avatar_url: string | null; friend_id: number | null };

function timeLeft(iso: string) {
  const ms = new Date(iso).getTime() - Date.now();
  if (ms <= 0) return "หมดอายุ";
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  return h > 0 ? `เหลือ ${h} ชม. ${m} น.` : `เหลือ ${m} นาที`;
}

function Trade() {
  const fn = useServerFn(getTradeState);
  const { data } = useQuery({ queryKey: ["trade"], queryFn: () => fn() });
  const [tab, setTab] = useState<"sell" | "history">("sell");
  const [selected, setSelected] = useState<string | null>(null);
  const [friendId, setFriendId] = useState("");
  const [found, setFound] = useState<Found | null>(null);

  const lookup = useAction(useServerFn(lookupFriend), { onDone: (r) => setFound(r as Found) });
  const offer = useAction(useServerFn(offerTrade), {
    success: (r) => r.text,
    onDone: () => {
      setSelected(null);
      setFound(null);
      setFriendId("");
    },
  });
  const answer = useAction(useServerFn(answerTrade), { success: (r) => r.text });

  if (!data) return <p className="py-20 text-center text-muted-foreground">กำลังโหลด…</p>;

  const sellable = data.cards.filter((c) => c.copies > 1);
  const single = data.cards.filter((c) => c.copies <= 1);
  const card = data.cards.find((c) => c.id === selected) ?? null;
  const s = data.settings;

  return (
    <div className="space-y-4">
      <div className="flex items-end justify-between">
        <h1 className="text-xl font-extrabold">🤝 ซื้อขายการ์ด</h1>
        <p className="text-[11px] text-muted-foreground">
                    <img src="https://i.postimg.cc/TwMgX57z/file-0000000066508211bc3473ead4535672.png" className="inline-block h-3.5 w-3.5 object-contain align-middle mr-1" alt="SR" />{data.srPoints} · ID {data.friendId ?? "—"}          
        </p>
      </div>

      {!s.enabled && (
        <p className="panel border-destructive/40 p-3 text-center text-xs text-destructive">
          ระบบซื้อขายปิดใช้งานชั่วคราว
        </p>
      )}

      <div className="flex gap-1.5 text-[11px] font-bold">
        {(
          [
            ["sell", "เสนอขายการ์ด"],
            ["history", "ประวัติการซื้อขาย"],
          ] as const
        ).map(([k, l]) => (
          <button
            key={k}
            onClick={() => setTab(k)}
            className={`rounded-full px-3 py-1.5 ${
              tab === k ? "bg-primary text-primary-foreground" : "bg-surface-2 text-muted-foreground"
            }`}
          >
            {l}
          </button>
        ))}
      </div>

      {data.incoming.length > 0 && (
        <section className="panel space-y-2 p-4">
          <h2 className="text-sm font-bold">📥 คำขอซื้อขายที่รอคุณตอบ</h2>
          {data.incoming.map((t) => (
            <div key={t.id} className="rounded-lg bg-background/40 p-2 text-[11px]">
              <p className="font-bold">
                <span className="inline-flex items-center gap-1">{t.card_name} · {t.rarity} · {t.price} <img src="https://i.postimg.cc/TwMgX57z/file-0000000066508211bc3473ead4535672.png" className="h-3 w-3 object-contain" alt="SR" /></span>
              </p>
              <p className="text-muted-foreground">
                ผู้ขาย {t.seller_name} (ID {t.seller_friend_id ?? "—"}) · {timeLeft(t.expires_at)}
              </p>
              <div className="mt-1.5 flex gap-1.5">
                <Button
                  size="sm"
                  className="h-7 font-bold"
                  disabled={answer.isPending || data.srPoints < t.price}
                  onClick={() => answer.mutate({ tradeId: t.id, accept: true })}
                >
                  ✅ ตกลงซื้อ
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  className="h-7"
                  disabled={answer.isPending}
                  onClick={() => answer.mutate({ tradeId: t.id, accept: false })}
                >
                  ❌ ปฏิเสธ
                </Button>
              </div>
            </div>
          ))}
        </section>
      )}

      {tab === "sell" ? (
        <>
          <p className="text-[11px] text-muted-foreground">
            ขายได้เฉพาะการ์ดที่มีมากกว่า 1 ใบ · วันนี้ส่งคำขอแล้ว {data.used.sell}/
            {s.daily_sell_limit} ครั้ง · ซื้อแล้ว {data.used.buy}/{s.daily_buy_limit} ครั้ง
          </p>

          <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4">
            {[...sellable, ...single].map((c) => {
              const st = RARITY_STYLE[c.rarity as Rarity];
              const can = c.sellable > 0;
              return (
                <button
                  key={c.id}
                  disabled={!can}
                  onClick={() => setSelected(c.id)}
                  className={`overflow-hidden rounded-xl border text-left ${
                    selected === c.id ? `ring-2 ${st.ring}` : "border-border/60"
                  } ${can ? "" : "opacity-50"}`}
                >
                  <div className="relative aspect-3/4 w-full bg-surface-2">
                    <img src={c.image_url} alt={c.name} loading="lazy" className="h-full w-full object-cover" />
                    <span
                      className={`absolute top-1 left-1 rounded-full px-1.5 py-0.5 text-[10px] font-bold ${st.bg} ${st.text}`}
                    >
                      {c.rarity}
                    </span>
                    <span className="absolute top-1 right-1 rounded-full bg-background/80 px-1.5 py-0.5 text-[10px] font-bold text-gold">
                      x{c.copies}
                    </span>
                  </div>
                  <div className="bg-surface/90 px-2 py-1.5">
                    <p className="truncate text-[11px] font-semibold">{c.name}</p>
                    <p className="text-[10px] text-muted-foreground">
                      {can ? <span className="inline-flex items-center gap-1">ขายได้ {c.sellable} ใบ · {c.price} <img src="https://i.postimg.cc/TwMgX57z/file-0000000066508211bc3473ead4535672.png" className="h-2.5 w-2.5 object-contain" alt="SR" /></span> : c.locked > 0 ? "🔒 ถูกล็อก" : "ขายไม่ได้"}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          {card && (
            <section className="panel space-y-2 p-4">
              <h2 className="text-sm font-bold">
                #{String(card.card_no).padStart(2, "0")} {card.name}
              </h2>
              <p className="text-[11px] text-muted-foreground">
                ระดับ {card.rarity} · ถือครอง {card.copies} ใบ · ขายได้ {card.sellable} ใบ · ราคาตลาด{" "}
                {card.price} SR Point
              </p>
              <div className="flex gap-2">
                <Input
                  placeholder="Friend ID ผู้ซื้อ (4 หลัก)"
                  inputMode="numeric"
                  value={friendId}
                  onChange={(e) => {
                    setFriendId(e.target.value);
                    setFound(null);
                  }}
                />
                <Button
                  variant="secondary"
                  className="font-bold"
                  disabled={friendId.length < 4 || lookup.isPending}
                  onClick={() => lookup.mutate({ friendId: Number(friendId) })}
                >
                  ค้นหา
                </Button>
              </div>
              {found && (
                <div className="flex items-center gap-2 rounded-lg bg-background/40 p-2">
                  <Avatar url={found.avatar_url} name={found.display_name} size={36} />
                  <div className="text-[11px]">
                    <p className="font-bold">{found.display_name}</p>
                    <p className="text-muted-foreground">Friend ID {found.friend_id}</p>
                  </div>
                </div>
              )}
              <Button
                className="w-full font-bold"
                disabled={!found || offer.isPending || card.sellable < 1 || !s.enabled}
                onClick={() => offer.mutate({ cardId: card.id, friendId: Number(friendId) })}
              >
                <span className="inline-flex items-center gap-1">ส่งคำขอซื้อขาย ({card.price} <img src="https://i.postimg.cc/TwMgX57z/file-0000000066508211bc3473ead4535672.png" className="h-3.5 w-3.5 object-contain" alt="SR" />)</span>
              </Button>
            </section>
          )}

          {data.outgoing.length > 0 && (
            <section className="panel space-y-1.5 p-4">
              <h2 className="text-sm font-bold">🔒 การ์ดที่ถูกล็อกรอคำตอบ</h2>
              {data.outgoing.map((t) => (
                <p key={t.id} className="text-[11px] text-muted-foreground">
                  {t.card_name} ({t.rarity}) → {t.buyer_name} · {t.price} ⭐ · {timeLeft(t.expires_at)}
                </p>
              ))}
            </section>
          )}
        </>
      ) : (
        <section className="panel space-y-1.5 p-4">
          <h2 className="text-sm font-bold">📜 ประวัติการซื้อขาย</h2>
          {data.history.length === 0 && (
            <p className="text-[11px] text-muted-foreground">ยังไม่มีประวัติการซื้อขาย</p>
          )}
          {data.history.map((t) => (
            <div key={t.id} className="rounded-lg bg-background/40 p-2 text-[11px]">
              <p className="font-bold">
                {t.card_name} · {t.rarity} · {t.price} ⭐
              </p>
              <p className="text-muted-foreground">
                {new Date(t.created_at).toLocaleString("th-TH")} · ผู้ขาย {t.seller_name} → ผู้ซื้อ{" "}
                {t.buyer_name}
              </p>
              <p className="font-bold text-gold">{TRADE_STATUS_LABEL[t.status] ?? t.status}</p>
            </div>
          ))}
        </section>
      )}
    </div>
  );
}
