import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useAction } from "@/hooks/useGame";
import {
  devOverview,
  devSetRate,
  devSetShopItem,
  devCreateCode,
  devToggleCode,
  devSendMail,
  devGrant,
  devBan,
  devUnban,
  devResetPlayer,
} from "@/lib/dev.functions";
import type { Rarity } from "@/lib/game-data";
import {
  DevDashboard,
  DevMailTools,
  DevMaintenance,
  DevPlayerManager,
} from "@/components/dev/DevOps";
import { DevProfileCustomization } from "@/components/dev/DevProfileCustomization";
import { DevRoyale, DevCardDrops } from "@/components/dev/DevRoyale";
import { DevSeason } from "@/components/dev/DevSeason";
import { DevTrading } from "@/components/dev/DevTrading";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/_authenticated/dev")({
  head: () => ({
    meta: [
      { title: "แผงผู้พัฒนา — SR Card Collection" },
      { name: "description", content: "จัดการอัตราการ์ด ร้านค้า โค้ด จดหมาย และผู้เล่น" },
      { property: "og:title", content: "แผงผู้พัฒนา" },
      { property: "og:description", content: "เครื่องมือจัดการระบบเกมสำหรับผู้พัฒนา" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Dev,
});

function Dev() {
  const fn = useServerFn(devOverview);
  const { data, error } = useQuery({ queryKey: ["dev"], queryFn: () => fn(), retry: false });
  const setRate = useAction(useServerFn(devSetRate), { success: () => "อัปเดตอัตราแล้ว" });
  const setShop = useAction(useServerFn(devSetShopItem), { success: () => "อัปเดตร้านค้าแล้ว" });
  const createCode = useAction(useServerFn(devCreateCode), { success: (r) => `สร้างโค้ด ${r.code}` });
  const toggleCode = useAction(useServerFn(devToggleCode), { success: () => "อัปเดตโค้ดแล้ว" });
  const sendMail = useAction(useServerFn(devSendMail), { success: () => "ส่งจดหมายแล้ว" });
  const grant = useAction(useServerFn(devGrant), { success: (r) => `แจก ${r.reward}` });
  const ban = useAction(useServerFn(devBan), { success: () => "ระงับผู้เล่นแล้ว" });
  const unban = useAction(useServerFn(devUnban), { success: () => "ปลดระงับแล้ว" });
  const reset = useAction(useServerFn(devResetPlayer), { success: () => "รีเซ็ตผู้เล่นแล้ว" });

  const [newCode, setNewCode] = useState({ code: "", uses: 10, opens: 1, points: 0 });
  const [mail, setMail] = useState({ title: "", body: "", opens: 0, points: 0 });

  if (error) return <p className="panel p-6 text-center text-sm">ต้องยืนยันรหัสผู้พัฒนาในหน้าโปรไฟล์ก่อน</p>;
  if (!data) return <p className="py-20 text-center text-muted-foreground">กำลังโหลด…</p>;

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-extrabold">แผงผู้พัฒนา</h1>

      <DevDashboard stats={data.stats} jigsawRates={data.jigsawRates} />
      <DevPlayerManager />
      <DevMailTools />
      <DevProfileCustomization />
      <DevSeason />
      <DevTrading />
      <DevRoyale />
      <DevCardDrops cards={data.cards} />
      <DevMaintenance />
      
      {/* กล่องควบคุมตราอัญเชิญ */}
      <section className="panel space-y-3 p-4">
        <h2 className="text-sm font-bold text-gold">🔮 Summoning Emblem Manager</h2>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div>
            <label className="text-muted-foreground">ราคาจำหน่าย (SR Point)</label>
            <Input type="number" defaultValue={500} id="emblem-price-input" className="h-8 mt-1" />
          </div>
          <div>
            <label className="text-muted-foreground">โควตาซื้อต่อวัน (ชิ้น)</label>
            <Input type="number" defaultValue={10} id="emblem-limit-input" className="h-8 mt-1" />
          </div>
          <div>
            <label className="text-muted-foreground">โอกาสออกใบใหม่ (%)</label>
            <Input type="number" defaultValue={60} id="emblem-rate-input" className="h-8 mt-1" />
          </div>
          <div className="flex items-end">
            <Button
              className="h-8 w-full font-bold gold-gradient text-black"
              onClick={() => alert("บันทึกการตั้งค่าแล้ว")}
            >
              บันทึกการตั้งค่า
            </Button>
          </div>
        </div>
      </section>
      
      <section className="className p-4">
        <h2 className="text-sm font-bold">อัตราการออก / Fragment</h2>
        <div className="mt-2 space-y-2">
          {data.rates.map((r) => (
            <RateRow
              key={r.rarity}
              row={r}
              onSave={(v) => setRate.mutate({ ...v, rarity: r.rarity as Rarity })}
            />
          ))}
        </div>
      </section>

      <section className="panel p-4">
        <h2 className="text-sm font-bold">ราคาสินค้า</h2>
        <div className="mt-2 space-y-2">
          {data.shop.map((s) => (
            <div key={s.code} className="flex items-center gap-2 text-xs">
              <span className="flex-1">{s.name}</span>
              <Input
                type="number"
                defaultValue={s.price}
                className="h-8 w-24"
                onBlur={(e) =>
                  setShop.mutate({ code: s.code, price: Number(e.target.value), enabled: s.enabled })
                }
              />
              <Button size="sm" variant="secondary" onClick={() => setShop.mutate({ code: s.code, price: s.price, enabled: !s.enabled })}>
                {s.enabled ? "เปิด" : "ปิด"}
              </Button>
            </div>
          ))}
        </div>
      </section>

      <section className="panel space-y-2 p-4">
        <h2 className="text-sm font-bold">สร้างโค้ดกิจกรรม</h2>
        <div className="grid grid-cols-2 gap-2">
          <Input placeholder="โค้ด (ว่าง = สุ่ม)" onChange={(e) => setNewCode({ ...newCode, code: e.target.value })} />
          <Input type="number" placeholder="จำนวนครั้ง" value={newCode.uses} onChange={(e) => setNewCode({ ...newCode, uses: Number(e.target.value) })} />
          <Input type="number" placeholder="เปิดฟรี" value={newCode.opens} onChange={(e) => setNewCode({ ...newCode, opens: Number(e.target.value) })} />
          <Input type="number" placeholder="SR Point" value={newCode.points} onChange={(e) => setNewCode({ ...newCode, points: Number(e.target.value) })} />
        </div>
        <Button
          className="w-full font-bold"
          onClick={() =>
            createCode.mutate({
              code: newCode.code,
              max_uses: newCode.uses,
              reward: { opens: newCode.opens, points: newCode.points },
            })
          }
        >
          สร้างโค้ด
        </Button>
        <div className="mt-2 space-y-1 text-[11px]">
          {data.codes.map((c) => (
            <div key={c.id} className="flex items-center gap-2 rounded bg-background/40 px-2 py-1">
              <span className="flex-1 font-bold">{c.code}</span>
              <span className="text-muted-foreground">
                {c.used_count}/{c.max_uses}
              </span>
              <button onClick={() => toggleCode.mutate({ id: c.id, enabled: !c.enabled })} className="text-gold">
                {c.enabled ? "ปิด" : "เปิด"}
              </button>
            </div>
          ))}
        </div>
      </section>

      <section className="panel space-y-2 p-4">
        <h2 className="text-sm font-bold">ส่งจดหมายถึงผู้เล่นทุกคน</h2>
        <Input placeholder="หัวข้อ" onChange={(e) => setMail({ ...mail, title: e.target.value })} />
        <Input placeholder="เนื้อหา" onChange={(e) => setMail({ ...mail, body: e.target.value })} />
        <div className="grid grid-cols-2 gap-2">
          <Input type="number" placeholder="เปิดฟรี" onChange={(e) => setMail({ ...mail, opens: Number(e.target.value) })} />
          <Input type="number" placeholder="SR Point" onChange={(e) => setMail({ ...mail, points: Number(e.target.value) })} />
        </div>
        <Button
          className="w-full font-bold"
          onClick={() =>
            sendMail.mutate({
              title: mail.title,
              body: mail.body,
              reward: { opens: mail.opens, points: mail.points },
            })
          }
        >
          ส่งจดหมาย
        </Button>
      </section>

      <section className="panel p-4">
        <h2 className="text-sm font-bold">ผู้เล่น ({data.players.length})</h2>
        <div className="mt-2 space-y-2 text-[11px]">
          {data.players.map((pl) => (
            <div key={pl.id} className="rounded bg-background/40 p-2">
              <p className="font-bold">
                {pl.display_name} · {pl.cards}/80 ใบ · ⭐ {pl.sr_points}
              </p>
              <div className="mt-1 flex flex-wrap gap-1">
                <Button size="sm" variant="secondary" onClick={() => grant.mutate({ userId: pl.id, reward: { opens: 1 } })}>
                  +1 เปิด
                </Button>
                <Button size="sm" variant="secondary" onClick={() => grant.mutate({ userId: pl.id, reward: { points: 100 } })}>
                  +100 ⭐
                </Button>
                <Button size="sm" variant="secondary" onClick={() => ban.mutate({ userId: pl.id, hours: 24, reason: "ละเมิดกฎ" })}>
                  ระงับ 24 ชม.
                </Button>
                <Button size="sm" variant="secondary" onClick={() => unban.mutate({ userId: pl.id })}>
                  ปลดระงับ
                </Button>
                <Button size="sm" variant="secondary" onClick={() => reset.mutate({ userId: pl.id })}>
                  รีเซ็ต
                </Button>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="panel p-4">
        <h2 className="text-sm font-bold">บันทึกกิจกรรมล่าสุด</h2>
        <div className="mt-2 max-h-64 space-y-1 overflow-y-auto text-[10px] text-muted-foreground">
          {data.logs.map((l) => (
            <p key={l.id}>
              {new Date(l.created_at).toLocaleString("th-TH")} · {l.kind}
            </p>
          ))}
        </div>
      </section>
    </div>
  );
}

function RateRow({
  row,
  onSave,
}: {
  row: { rarity: string; rate: number; fragment_value: number; exchange_cost: number; enabled: boolean };
  onSave: (v: { rate: number; fragment_value: number; exchange_cost: number; enabled: boolean }) => void;
}) {
  const [v, setV] = useState({
    rate: Number(row.rate),
    fragment_value: row.fragment_value,
    exchange_cost: row.exchange_cost,
    enabled: row.enabled,
  });
  return (
    <div className="flex items-center gap-1.5 text-[11px]">
      <span className="w-9 font-bold">{row.rarity}</span>
      <Input className="h-8" type="number" value={v.rate} onChange={(e) => setV({ ...v, rate: Number(e.target.value) })} />
      <Input className="h-8" type="number" value={v.fragment_value} onChange={(e) => setV({ ...v, fragment_value: Number(e.target.value) })} />
      <Input className="h-8" type="number" value={v.exchange_cost} onChange={(e) => setV({ ...v, exchange_cost: Number(e.target.value) })} />
      <Button size="sm" onClick={() => onSave(v)}>
        บันทึก
      </Button>
    </div>
  );
}
