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
  devGenerateLuckyCode,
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

  // Lucky Code Generator State
  const [luckyUses, setLuckyUses] = useState(1);
  const [lastLucky, setLastLucky] = useState<{ code: string; rewardText: string; max_uses: number } | null>(null);
  const generateLucky = useAction(useServerFn(devGenerateLuckyCode), {
    success: (r) => `สร้าง ${r.code} สำเร็จ! [${r.rewardText}]`,
    onDone: (r) => setLastLucky(r),
  });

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

      {/* 🎲 Lucky Code Generator */}
      <section className="panel space-y-3 p-4 border border-gold/40 bg-surface-1/90">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-gold flex items-center gap-1.5">
            <span>🎲</span> Lucky Code Generator (สุ่มโค้ดรางวัล)
          </h2>
          <span className="text-[10px] text-muted-foreground">สุ่ม 1–3 รางวัล</span>
        </div>

        <p className="text-[11px] text-muted-foreground">
          สร้างโค้ดรูปแบบ <span className="text-gold font-bold">Lucky-XXXXXX</span> สุ่มรางวัลเข้าโค้ดอัตโนมัติ (SR Point, Jigsaw, Fragment, ตั๋วเปิดการ์ด, MSR Pack, Lucky Ticket)
        </p>

        <div className="flex items-center gap-2">
          <div className="flex-1">
            <label className="text-[10px] text-muted-foreground">จำนวนคนที่แลกได้</label>
            <select
              value={luckyUses}
              onChange={(e) => setLuckyUses(Number(e.target.value))}
              className="w-full h-8 mt-1 rounded bg-surface-2 px-2 text-xs border border-border"
            >
              <option value={1}>1 คน (แจกรายบุคคล)</option>
              <option value={5}>5 คน</option>
              <option value={10}>10 คน</option>
              <option value={50}>50 คน</option>
              <option value={100}>100 คน</option>
              <option value={9999}>ไม่จำกัด (แจกทุกคน)</option>
            </select>
          </div>

          <div className="flex items-end pt-4">
            <Button
              className="h-8 font-bold gold-gradient text-black"
              disabled={generateLucky.isPending}
              onClick={() => generateLucky.mutate({ max_uses: luckyUses })}
            >
              {generateLucky.isPending ? "กำลังสุ่ม..." : "🎲 สุ่มสร้าง Lucky Code"}
            </Button>
          </div>
        </div>

        {lastLucky && (
          <div className="rounded-lg border border-gold/60 bg-gold/10 p-3 text-xs space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-gold font-extrabold text-sm tracking-wider">{lastLucky.code}</span>
              <Button
                size="sm"
                variant="secondary"
                className="h-6 text-[10px] font-bold"
                onClick={() => {
                  navigator.clipboard?.writeText(lastLucky.code);
                  alert(`คัดลอกรหัส ${lastLucky.code} เรียบร้อย!`);
                }}
              >
                📋 คัดลอกโค้ด
              </Button>
            </div>
            <p className="text-muted-foreground text-[11px]">
              🎁 รางวัลที่บรรจุ: <span className="text-foreground font-semibold">{lastLucky.rewardText}</span>
            </p>
            <p className="text-muted-foreground text-[10px]">
              👥 โควตาสิทธิ์แลก: {lastLucky.max_uses >= 9999 ? "ไม่จำกัด" : `${lastLucky.max_uses} คน`}
            </p>
          </div>
        )}
      </section>

      {/* โค้ดกิจกรรมปกติ */}
      <section className="panel space-y-2 p-4">
        <h2 className="text-sm font-bold">สร้างโค้ดกิจกรรมทั่วไป</h2>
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

      {/* ส่งจดหมาย */}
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

      {/* ผู้เล่น */}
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

      {/* บันทึกกิจกรรม */}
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
