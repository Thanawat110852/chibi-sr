import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useAction } from "@/hooks/useGame";
import {
  devTradeOverview,
  devSetTradeSettings,
  devCancelTrade,
  devResetTrades,
} from "@/lib/trade.functions";
import { RARITIES, TRADE_STATUS_LABEL, type Rarity } from "@/lib/game-data";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function DevTrading() {
  const [search, setSearch] = useState("");
  const [term, setTerm] = useState("");
  const fn = useServerFn(devTradeOverview);
  const { data } = useQuery({
    queryKey: ["dev-trade", term],
    queryFn: () => fn({ data: { search: term } }),
    retry: false,
  });
  const save = useAction(useServerFn(devSetTradeSettings), { success: () => "บันทึกการตั้งค่าแล้ว" });
  const cancel = useAction(useServerFn(devCancelTrade), { success: () => "ยกเลิกธุรกรรมและคืนของแล้ว" });
  const reset = useAction(useServerFn(devResetTrades), { success: () => "รีเซ็ตประวัติการซื้อขายแล้ว" });

  if (!data) return null;
  const s = data.settings;

  return (
    <section className="panel space-y-3 p-4">
      <h2 className="text-sm font-bold">🤝 Trading System</h2>

      <div className="flex flex-wrap gap-1.5">
        <Button
          size="sm"
          variant="secondary"
          className="h-7"
          onClick={() => save.mutate({ enabled: !s.enabled })}
        >
          ระบบซื้อขาย: {s.enabled ? "เปิด" : "ปิด"}
        </Button>
        <Button
          size="sm"
          variant="secondary"
          className="h-7"
          onClick={() => save.mutate({ notify: !s.notify })}
        >
          แจ้งเตือน: {s.notify ? "เปิด" : "ปิด"}
        </Button>
      </div>

      <div className="grid grid-cols-3 gap-2 text-[11px]">
        <label className="space-y-1">
          <span className="text-muted-foreground">ขาย/วัน</span>
          <Input
            type="number"
            className="h-8"
            defaultValue={s.daily_sell_limit}
            onBlur={(e) => save.mutate({ daily_sell_limit: Number(e.target.value) })}
          />
        </label>
        <label className="space-y-1">
          <span className="text-muted-foreground">ซื้อ/วัน</span>
          <Input
            type="number"
            className="h-8"
            defaultValue={s.daily_buy_limit}
            onBlur={(e) => save.mutate({ daily_buy_limit: Number(e.target.value) })}
          />
        </label>
        <label className="space-y-1">
          <span className="text-muted-foreground">หมดอายุ (ชม.)</span>
          <Input
            type="number"
            className="h-8"
            defaultValue={s.expire_hours}
            onBlur={(e) => save.mutate({ expire_hours: Number(e.target.value) })}
          />
        </label>
      </div>

      <div>
        <p className="text-[11px] font-bold">ราคาตลาดกลาง (SR Point)</p>
        <div className="mt-1 grid grid-cols-4 gap-2 text-[11px]">
          {RARITIES.map((r) => (
            <label key={r} className="space-y-1">
              <span className="text-muted-foreground">{r}</span>
              <Input
                type="number"
                className="h-8"
                defaultValue={s.prices[r as Rarity]}
                onBlur={(e) => save.mutate({ prices: { [r]: Number(e.target.value) } })}
              />
            </label>
          ))}
        </div>
      </div>

      <div className="flex gap-2">
        <Input
          placeholder="ค้นหา Username / Friend ID"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <Button size="sm" className="font-bold" onClick={() => setTerm(search)}>
          ค้นหา
        </Button>
        <Button
          size="sm"
          variant="destructive"
          disabled={reset.isPending}
          onClick={() => reset.mutate(undefined as never)}
        >
          รีเซ็ตประวัติ
        </Button>
      </div>

      <div className="max-h-72 space-y-1 overflow-y-auto text-[11px]">
        {data.trades.length === 0 && <p className="text-muted-foreground">ยังไม่มีธุรกรรม</p>}
        {data.trades.map((t) => (
          <div key={t.id} className="rounded bg-background/40 p-2">
            <p className="font-bold">
              {t.card_name} · {t.rarity} · {t.price} ⭐ ·{" "}
              <span className="text-gold">{TRADE_STATUS_LABEL[t.status] ?? t.status}</span>
            </p>
            <p className="text-muted-foreground">
              {new Date(t.created_at).toLocaleString("th-TH")} · {t.seller_name} (
              {t.seller_friend_id ?? "—"}) → {t.buyer_name} ({t.buyer_friend_id ?? "—"})
            </p>
            {(t.status === "pending" || t.status === "completed") && (
              <Button
                size="sm"
                variant="secondary"
                className="mt-1 h-7"
                disabled={cancel.isPending}
                onClick={() => cancel.mutate({ tradeId: t.id })}
              >
                ยกเลิก + คืนการ์ด/แต้ม
              </Button>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
