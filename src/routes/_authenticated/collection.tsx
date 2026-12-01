import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { useGame, useAction } from "@/hooks/useGame";
import { exchangeFragment } from "@/lib/game.functions";
import { CardTile } from "@/components/CardTile";
import { RARITIES, type Rarity } from "@/lib/game-data";
import { getOwnedLimitedCards } from "@/lib/season.functions";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/collection")({
  head: () => ({
    meta: [
      { title: "คลังการ์ด — SR Card Collection" },
      { name: "description", content: "ดูการ์ดที่สะสม การ์ด SSR Limited จากซีซัน และแลก Fragment เป็นการ์ดที่ยังไม่มี" },
      { property: "og:title", content: "คลังการ์ด — SR Card Collection" },
      { property: "og:description", content: "รวมการ์ดปกติและ SSR Limited ที่คุณได้รับ พร้อมระบบแลก Fragment" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Collection,
});

function Collection() {
  const { data } = useGame();
  const limitedFn = useServerFn(getOwnedLimitedCards);
  const { data: limitedCards, isLoading: limitedLoading, isError: limitedError } = useQuery({
    queryKey: ["ownedLimitedCards"],
    queryFn: () => limitedFn(),
  });
  const exchange = useAction(useServerFn(exchangeFragment), {
    success: (r) => `แลกสำเร็จ: ${r.name}`,
    onDone: () => setSelected(null),
  });
  const [filter, setFilter] = useState<"ALL" | "LIMITED" | Rarity>("ALL");
  const [selected, setSelected] = useState<string | null>(null);

  if (!data) return <p className="py-20 text-center text-muted-foreground">กำลังโหลด…</p>;
  const ownedMap = new Map(data.owned.map((o) => [o.card_id, o.copies]));
  const cards = filter === "LIMITED" ? [] : data.cards.filter((c) => filter === "ALL" || c.rarity === filter);
  const card = data.cards.find((c) => c.id === selected);
  const rate = data.rates.find((r) => r.rarity === card?.rarity);

  return (
    <div className="space-y-4">
      <div className="flex items-end justify-between">
        <h1 className="text-xl font-extrabold">คลังการ์ด</h1>
        <p className="text-xs text-muted-foreground">
          {data.owned.length}/{data.cards.length} ใบ · 🧩 {data.profile.fragments}
        </p>
      </div>

      <div className="flex gap-1.5 overflow-x-auto pb-1 text-[11px] font-bold">
        {(["ALL", ...RARITIES, "LIMITED"] as const).map((r) => (
          <Button
            key={r}
            type="button"
            onClick={() => setFilter(r)}
            variant={filter === r ? "default" : "secondary"}
            size="sm"
            className="shrink-0 rounded-full"
          >
            {r === "ALL" ? "ทั้งหมด" : r === "LIMITED" ? `🌟 LIMITED${limitedCards ? ` ${limitedCards.length}` : ""}` : r}
          </Button>
        ))}
      </div>

      {filter === "LIMITED" ? (
        limitedLoading ? (
          <p className="py-10 text-center text-sm text-muted-foreground">กำลังโหลดการ์ด Limited…</p>
        ) : limitedError ? (
          <p className="panel p-5 text-center text-sm text-muted-foreground">โหลดรายการ Limited ไม่สำเร็จ กรุณาลองใหม่อีกครั้ง</p>
        ) : (limitedCards ?? []).length > 0 ? (
          <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4">
            {limitedCards?.map((limited) => (
              <article key={limited.id} className="overflow-hidden rounded-lg border border-gold/40 bg-gold/5">
                <div className="relative aspect-3/4 overflow-hidden bg-surface-2">
                  {limited.image_url ? (
                    <img src={limited.image_url} alt={limited.card_name || limited.character_name || "การ์ด Limited"} loading="lazy" className="h-full w-full object-cover" />
                  ) : (
                    <div className="flex h-full items-center justify-center text-4xl" aria-label="ยังไม่มีรูปการ์ด">🃏</div>
                  )}
                  <span className="absolute top-1 left-1 rounded bg-background/85 px-1.5 py-0.5 text-[9px] font-extrabold text-gold">LIMITED</span>
                </div>
                <div className="p-2">
                  <p className="truncate text-[11px] font-bold">{limited.card_name || limited.character_name || `ใบที่ ${limited.slot}`}</p>
                  <p className="truncate text-[10px] text-muted-foreground">{limited.season_name}</p>
                  <p className="mt-1 text-[9px] text-gold">
                    ได้รับ {limited.claimed_at ? new Date(limited.claimed_at).toLocaleDateString("th-TH") : "แล้ว"}
                  </p>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <p className="panel p-5 text-center text-sm text-muted-foreground">ยังไม่มีการ์ด Limited ในคลัง</p>
        )
      ) : (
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
      )}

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
