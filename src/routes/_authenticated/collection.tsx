import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { useGame, useAction } from "@/hooks/useGame";
import { exchangeFragment } from "@/lib/game.functions";
import { CardTile } from "@/components/CardTile";
import { RARITIES, type Rarity } from "@/lib/game-data";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/collection")({
  head: () => ({
    meta: [
      { title: "คลังการ์ด — SR Card Collection" },
      { name: "description", content: "ดูการ์ดจิบิทั้ง 67 ใบ และแลก Fragment เป็นการ์ดที่ยังไม่มี" },
      { property: "og:title", content: "คลังการ์ด — SR Card Collection" },
      { property: "og:description", content: "การ์ดจิบิ 67 ใบและระบบแลก Fragment" },
    ],
  }),
  component: Collection,
});

function Collection() {
  const { data } = useGame();
  const exchange = useAction(useServerFn(exchangeFragment), {
    success: (r) => `แลกสำเร็จ: ${r.name}`,
    onDone: () => setSelected(null),
  });
  const [filter, setFilter] = useState<"ALL" | Rarity>("ALL");
  const [selected, setSelected] = useState<string | null>(null);

  if (!data) return <p className="py-20 text-center text-muted-foreground">กำลังโหลด…</p>;
  const ownedMap = new Map(data.owned.map((o) => [o.card_id, o.copies]));
  const cards = data.cards.filter((c) => filter === "ALL" || c.rarity === filter);
  const card = data.cards.find((c) => c.id === selected);
  const rate = data.rates.find((r) => r.rarity === card?.rarity);

  return (
    <div className="space-y-4">
      <div className="flex items-end justify-between">
        <h1 className="text-xl font-extrabold">คลังการ์ด</h1>
        <p className="text-xs text-muted-foreground">
          {data.owned.length}/67 ใบ · 🧩 {data.profile.fragments}
        </p>
      </div>

      <div className="flex gap-1.5 overflow-x-auto pb-1 text-[11px] font-bold">
        {(["ALL", ...RARITIES] as const).map((r) => (
          <button
            key={r}
            onClick={() => setFilter(r)}
            className={`rounded-full px-3 py-1.5 ${
              filter === r ? "bg-primary text-primary-foreground" : "bg-surface-2 text-muted-foreground"
            }`}
          >
            {r === "ALL" ? "ทั้งหมด" : r}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4">
        {cards.map((c) => (
          <CardTile
            key={c.id}
            card={c}
            owned={ownedMap.has(c.id)}
            copies={ownedMap.get(c.id)}
            onClick={() => setSelected(c.id)}
          />
        ))}
      </div>

      {card && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-background/80 p-6 backdrop-blur-sm"
          onClick={() => setSelected(null)}
        >
          <div className="panel animate-pop w-full max-w-xs p-4 text-center" onClick={(e) => e.stopPropagation()}>
            <img
              src={card.image_url}
              alt={card.name}
              className={`mx-auto w-40 rounded-xl ${ownedMap.has(card.id) ? "" : "grayscale brightness-50"}`}
            />
            <h2 className="mt-3 font-extrabold">
              #{String(card.card_no).padStart(2, "0")}{" "}
              {ownedMap.has(card.id) ? card.name : "ยังไม่ค้นพบ"}
            </h2>
            <p className="text-xs text-muted-foreground">
              {card.rarity} · {card.points} SR Point
            </p>
            {ownedMap.has(card.id) ? (
              <p className="mt-2 text-xs text-gold">มีอยู่ {ownedMap.get(card.id)} ใบ</p>
            ) : (
              <Button
                className="mt-3 w-full font-bold"
                disabled={exchange.isPending || data.profile.fragments < (rate?.exchange_cost ?? 0)}
                onClick={() => exchange.mutate({ cardId: card.id })}
              >
                แลกด้วย 🧩 {rate?.exchange_cost} Fragment
              </Button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
