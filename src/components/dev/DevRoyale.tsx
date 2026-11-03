import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useAction } from "@/hooks/useGame";
import {
  devRoyaleOverview,
  devSetRoyaleSettings,
  devSetRoyaleRate,
  devDeleteRoyaleRate,
  devSetDbCard,
  devDeleteDbCard,
} from "@/lib/royale.functions";
import { devSetCard } from "@/lib/dev.functions";
import { DB_TIERS, type Rarity } from "@/lib/game-data";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function DevRoyale() {
  const fn = useServerFn(devRoyaleOverview);
  const { data } = useQuery({ queryKey: ["dev-royale"], queryFn: () => fn(), retry: false });
  const setSettings = useAction(useServerFn(devSetRoyaleSettings), {
    success: () => "บันทึกการตั้งค่า Lucky Royale แล้ว",
  });
  const setRate = useAction(useServerFn(devSetRoyaleRate), { success: () => "บันทึกอัตราแล้ว" });
  const delRate = useAction(useServerFn(devDeleteRoyaleRate), { success: () => "ลบรางวัลแล้ว" });
  const setCard = useAction(useServerFn(devSetDbCard), { success: () => "บันทึกการ์ด DB แล้ว" });
  const delCard = useAction(useServerFn(devDeleteDbCard), { success: () => "ลบการ์ด DB แล้ว" });

  const [price, setPrice] = useState<number | null>(null);
  const [dailyLimit, setDailyLimit] = useState<number | null>(null);
  const [pityThreshold, setPityThreshold] = useState<number | null>(null);
  const [newRate, setNewRate] = useState({ key: "", label: "", weight: 5 });
  const [newCard, setNewCard] = useState({ card_no: 101, name: "", tier: 1, anime: "" });
  const [tier, setTier] = useState(1);

  if (!data) return null;
  const cards = data.cards.filter((c) => c.tier === tier);

  return (
    <section className="panel space-y-3 p-4">
      <h2 className="text-sm font-bold">🌌 Dimension Breaker / Lucky Royale</h2>

      <div className="flex items-center gap-2 text-xs">
        <span className="flex-1">ราคาต่อการหมุน (SR Point)</span>
        <Input
          type="number"
          className="h-8 w-24"
          value={price ?? data.settings.price}
          onChange={(e) => setPrice(Number(e.target.value))}
        />
      </div>

      <div className="flex items-center gap-2 text-xs">
        <span className="flex-1">โควตาสุ่มสูงสุดต่อวัน (ครั้ง)</span>
        <Input
          type="number"
          className="h-8 w-24"
          value={dailyLimit ?? data.settings.daily_limit}
          onChange={(e) => setDailyLimit(Number(e.target.value))}
        />
      </div>

      <div className="flex items-center gap-2 text-xs">
        <span className="flex-1">จำนวนสุ่มเพื่อรับการันตี (ครั้ง)</span>
        <Input
          type="number"
          className="h-8 w-24"
          value={pityThreshold ?? data.settings.pity_threshold}
          onChange={(e) => setPityThreshold(Number(e.target.value))}
        />
      </div>

      <div className="flex items-center gap-2 text-xs">
        <span className="flex-1">
          การันตีการ์ด DB ทุก {data.settings.pity_threshold} ครั้ง
        </span>
        <Button
          size="sm"
          variant="secondary"
          onClick={() =>
            setSettings.mutate({
              price: price ?? data.settings.price,
              enabled: data.settings.enabled,
              dup_fragments: data.settings.dup_fragments,
              daily_limit: dailyLimit ?? data.settings.daily_limit,
              pity_threshold: pityThreshold ?? data.settings.pity_threshold,
              pity_enabled: !data.settings.pity_enabled,
            })
          }
        >
          {data.settings.pity_enabled ? "เปิด" : "ปิด"}
        </Button>
      </div>

      <div className="flex items-center gap-2 text-xs">
        <Button
          size="sm"
          onClick={() =>
            setSettings.mutate({
              price: price ?? data.settings.price,
              enabled: data.settings.enabled,
              dup_fragments: data.settings.dup_fragments,
              daily_limit: dailyLimit ?? data.settings.daily_limit,
              pity_threshold: pityThreshold ?? data.settings.pity_threshold,
              pity_enabled: data.settings.pity_enabled,
            })
          }
        >
          บันทึก
        </Button>
        <Button
          size="sm"
          variant="secondary"
          onClick={() =>
            setSettings.mutate({
              price: price ?? data.settings.price,
              enabled: !data.settings.enabled,
              dup_fragments: data.settings.dup_fragments,
              daily_limit: dailyLimit ?? data.settings.daily_limit,
              pity_threshold: pityThreshold ?? data.settings.pity_threshold,
              pity_enabled: data.settings.pity_enabled,
            })
          }
        >
          {data.settings.enabled ? "เปิด" : "ปิด"}
        </Button>
      </div>

      <div className="space-y-1.5">
        <p className="text-xs font-bold">อัตราของรางวัล (%)</p>
        {data.rates.map((r) => (
          <RateRow
            key={r.key}
            row={r}
            onSave={(weight, enabled) =>
              setRate.mutate({ key: r.key, label: r.label, weight, enabled })
            }
            onDelete={() => delRate.mutate({ key: r.key })}
          />
        ))}
        <div className="grid grid-cols-4 gap-1.5">
          <Input
            className="h-8"
            placeholder="key"
            value={newRate.key}
            onChange={(e) => setNewRate({ ...newRate, key: e.target.value })}
          />
          <Input
            className="col-span-2 h-8"
            placeholder="ชื่อรางวัล"
            value={newRate.label}
            onChange={(e) => setNewRate({ ...newRate, label: e.target.value })}
          />
          <Input
            className="h-8"
            type="number"
            value={newRate.weight}
            onChange={(e) => setNewRate({ ...newRate, weight: Number(e.target.value) })}
          />
        </div>
        <Button
          size="sm"
          className="w-full"
          onClick={() => setRate.mutate({ ...newRate, enabled: true })}
        >
          เพิ่มรางวัล (key: frag100 / jigsaw20 / point100 / main_card / db_card)
        </Button>
      </div>

      <div className="space-y-1.5">
        <p className="text-xs font-bold">การ์ด Dimension Breaker</p>
        <div className="flex gap-1.5 text-[11px] font-bold">
          {DB_TIERS.map((t) => (
            <button
              key={t.tier}
              onClick={() => setTier(t.tier)}
              className={`rounded-full px-2.5 py-1 ${
                tier === t.tier
                  ? "bg-primary text-primary-foreground"
                  : "bg-surface-2 text-muted-foreground"
              }`}
            >
              DB-{t.tier}
            </button>
          ))}
        </div>
        <div className="max-h-64 space-y-1 overflow-y-auto text-[11px]">
          {cards.map((c) => (
            <div key={c.id} className="flex items-center gap-2 rounded bg-background/40 px-2 py-1">
              <span className="flex-1 truncate">
                DB{String(c.card_no).padStart(3, "0")} {c.name}
              </span>
              <span className="text-muted-foreground">🧩 {c.fragment_value}</span>
              <button
                className="text-gold"
                onClick={() =>
                  setCard.mutate({
                    id: c.id,
                    card_no: c.card_no,
                    name: c.name,
                    tier: c.tier,
                    anime: c.anime,
                    image_url: c.image_url,
                    fragment_value: c.fragment_value,
                    active: !c.active,
                  })
                }
              >
                {c.active ? "ดรอป: เปิด" : "ดรอป: ปิด"}
              </button>
              <button className="text-destructive" onClick={() => delCard.mutate({ id: c.id })}>
                ลบ
              </button>
            </div>
          ))}
        </div>
        <div className="grid grid-cols-4 gap-1.5">
          <Input
            className="h-8"
            type="number"
            value={newCard.card_no}
            onChange={(e) => setNewCard({ ...newCard, card_no: Number(e.target.value) })}
          />
          <Input
            className="h-8"
            placeholder="ชื่อ"
            value={newCard.name}
            onChange={(e) => setNewCard({ ...newCard, name: e.target.value })}
          />
          <Input
            className="h-8"
            placeholder="เรื่อง"
            value={newCard.anime}
            onChange={(e) => setNewCard({ ...newCard, anime: e.target.value })}
          />
          <Input
            className="h-8"
            type="number"
            value={newCard.tier}
            onChange={(e) => setNewCard({ ...newCard, tier: Number(e.target.value) })}
          />
        </div>
        <Button size="sm" className="w-full" onClick={() => setCard.mutate(newCard)}>
          เพิ่มการ์ด DB
        </Button>
      </div>

      <div>
        <p className="text-xs font-bold">ประวัติการหมุนล่าสุด</p>
        <div className="mt-1 max-h-40 space-y-1 overflow-y-auto text-[10px] text-muted-foreground">
          {data.pulls.map((p) => (
            <p key={p.id}>
              {new Date(p.created_at).toLocaleString("th-TH")} · {p.display_name} · {p.prize_text}
            </p>
          ))}
        </div>
      </div>
    </section>
  );
}

function RateRow({
  row,
  onSave,
  onDelete,
}: {
  row: { key: string; label: string; weight: number; enabled: boolean };
  onSave: (weight: number, enabled: boolean) => void;
  onDelete: () => void;
}) {
  const [weight, setWeight] = useState(Number(row.weight));
  return (
    <div className="flex items-center gap-1.5 text-[11px]">
      <span className="flex-1 truncate">{row.label}</span>
      <Input
        className="h-8 w-20"
        type="number"
        value={weight}
        onChange={(e) => setWeight(Number(e.target.value))}
      />
      <Button size="sm" onClick={() => onSave(weight, row.enabled)}>
        บันทึก
      </Button>
      <Button size="sm" variant="secondary" onClick={() => onSave(weight, !row.enabled)}>
        {row.enabled ? "เปิด" : "ปิด"}
      </Button>
      <button className="text-destructive" onClick={onDelete}>
        ลบ
      </button>
    </div>
  );
}

/** เปิด/ปิดการดรอปการ์ดหลักรายใบ (UPDATE 5.5.5) */
export function DevCardDrops({
  cards,
}: {
  cards: {
    id: string;
    card_no: number;
    name: string;
    rarity: string;
    points: number;
    image_url: string;
    active: boolean;
  }[];
}) {
  const set = useAction(useServerFn(devSetCard), { success: () => "อัปเดตการ์ดแล้ว" });
  return (
    <section className="panel p-4">
      <h2 className="text-sm font-bold">การดรอปการ์ดหลัก ({cards.length} ใบ)</h2>
      <div className="mt-2 max-h-72 space-y-1 overflow-y-auto text-[11px]">
        {cards.map((c) => (
          <div key={c.id} className="flex items-center gap-2 rounded bg-background/40 px-2 py-1">
            <span className="flex-1 truncate">
              #{String(c.card_no).padStart(2, "0")} {c.name}
            </span>
            <span className="text-muted-foreground">{c.rarity}</span>
            <button
              className="text-gold"
              onClick={() =>
                set.mutate({
                  id: c.id,
                  card_no: c.card_no,
                  name: c.name,
                  rarity: c.rarity as Rarity,
                  points: c.points,
                  image_url: c.image_url,
                  active: !c.active,
                })
              }
            >
              {c.active ? "ดรอป: เปิด" : "ดรอป: ปิด"}
            </button>
          </div>
        ))}
      </div>
    </section>
  );
}
