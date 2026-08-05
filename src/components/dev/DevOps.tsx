import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useAction } from "@/hooks/useGame";
import {
  devFindPlayers,
  devAdjustPlayer,
  devSetProfile,
  devGiveCard,
  devResetMissions,
  devResetDailyJigsaw,
  devSendMailAdvanced,
  devAnnounce,
  devReset,
  devBackup,
  devRestore,
  devBan,
  devUnban,
  devSetJigsawRate,
} from "@/lib/dev.functions";
import { Avatar } from "@/components/Avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const EXPIRY = [
  ["ไม่หมดอายุ", 0],
  ["30 นาที", 30],
  ["1 ชม.", 60],
  ["6 ชม.", 360],
  ["24 ชม.", 1440],
  ["7 วัน", 10080],
  ["30 วัน", 43200],
] as const;

type Player = { id: string; display_name: string; avatar_url: string | null; friend_id: number | null; sr_points: number };

export function DevDashboard({
  stats,
  jigsawRates,
}: {
  stats: {
    players: number;
    online: number;
    opensToday: number;
    redeemsToday: number;
    revenueToday: number;
    salesToday: number;
    activeEvents: number;
  };
  jigsawRates: { amount: number; weight: number; enabled: boolean }[];
}) {
  const setJig = useAction(useServerFn(devSetJigsawRate), { success: () => "อัปเดตอัตรา Jigsaw แล้ว" });
  return (
    <>
      <section className="panel p-4">
        <h2 className="text-sm font-bold">📊 แดชบอร์ดเรียลไทม์</h2>
        <div className="mt-2 grid grid-cols-3 gap-2 text-center text-[11px]">
          {[
            ["ผู้เล่นทั้งหมด", stats.players],
            ["ออนไลน์ (15 น.)", stats.online],
            ["เปิดการ์ด 24 ชม.", stats.opensToday],
            ["ใช้โค้ด 24 ชม.", stats.redeemsToday],
            ["ยอดขาย ⭐", stats.revenueToday],
            ["รายการซื้อ", stats.salesToday],
          ].map(([l, v]) => (
            <div key={String(l)} className="rounded-lg bg-surface-2 py-2">
              <p className="text-base font-extrabold text-gold">{String(v)}</p>
              <p className="text-muted-foreground">{l}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="panel p-4">
        <h2 className="text-sm font-bold">🧩 น้ำหนักสุ่ม Jigsaw รายวัน</h2>
        <div className="mt-2 space-y-1.5">
          {jigsawRates.map((r) => (
            <div key={r.amount} className="flex items-center gap-2 text-[11px]">
              <span className="w-12 font-bold">{r.amount}</span>
              <Input
                type="number"
                className="h-8 flex-1"
                defaultValue={Number(r.weight)}
                onBlur={(e) => setJig.mutate({ amount: r.amount, weight: Number(e.target.value), enabled: r.enabled })}
              />
              <Button
                size="sm"
                variant="secondary"
                onClick={() => setJig.mutate({ amount: r.amount, weight: Number(r.weight), enabled: !r.enabled })}
              >
                {r.enabled ? "เปิด" : "ปิด"}
              </Button>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}

export function DevPlayerManager() {
  const [q, setQ] = useState("");
  const [found, setFound] = useState<Player[]>([]);
  const search = useAction(useServerFn(devFindPlayers), {
    onDone: (r) => setFound(r as Player[]),
  });
  const adjust = useAction(useServerFn(devAdjustPlayer), { success: () => "ปรับค่าแล้ว" });
  const setProfile = useAction(useServerFn(devSetProfile), { success: () => "แก้โปรไฟล์แล้ว" });
  const giveCard = useAction(useServerFn(devGiveCard), { success: () => "อัปเดตการ์ดแล้ว" });
  const resetMissions = useAction(useServerFn(devResetMissions), { success: () => "รีเซ็ตภารกิจแล้ว" });
  const resetJig = useAction(useServerFn(devResetDailyJigsaw), { success: () => "รีเซ็ต Jigsaw รายวันแล้ว" });
  const ban = useAction(useServerFn(devBan), { success: () => "ระงับผู้เล่นแล้ว" });
  const unban = useAction(useServerFn(devUnban), { success: () => "ปลดระงับแล้ว" });

  return (
    <section className="panel space-y-2 p-4">
      <h2 className="text-sm font-bold">🔍 ค้นหา & จัดการผู้เล่น</h2>
      <div className="flex gap-2">
        <Input placeholder="ชื่อ / Friend ID 4 หลัก / User ID" value={q} onChange={(e) => setQ(e.target.value)} />
        <Button className="font-bold" disabled={search.isPending} onClick={() => search.mutate({ q })}>
          ค้นหา
        </Button>
      </div>
      {found.map((pl) => (
        <div key={pl.id} className="space-y-1.5 rounded-lg bg-background/40 p-2 text-[11px]">
          <div className="flex items-center gap-2">
            <Avatar url={pl.avatar_url} name={pl.display_name} size={32} />
            <div className="flex-1">
              <p className="font-bold">{pl.display_name}</p>
              <p className="text-muted-foreground">ID {pl.friend_id ?? "—"} · ⭐ {pl.sr_points}</p>
            </div>
          </div>
          <Input
            className="h-8 text-[11px]"
            placeholder="เปลี่ยนชื่อผู้เล่น"
            onBlur={(e) => e.target.value && setProfile.mutate({ userId: pl.id, display_name: e.target.value })}
          />
          <div className="flex flex-wrap gap-1">
            {[
              ["+100 ⭐", { sr_points: 100 }],
              ["-100 ⭐", { sr_points: -100 }],
              ["+5 เปิด", { bonus_opens: 5 }],
              ["+50 🧩", { jigsaw: 50 }],
              ["+100 Frag", { fragments: 100 }],
            ].map(([l, patch]) => (
              <Button
                key={String(l)}
                size="sm"
                variant="secondary"
                className="h-7"
                onClick={() => adjust.mutate({ userId: pl.id, patch: patch as Record<string, number> })}
              >
                {String(l)}
              </Button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-1">
            <Input
              className="h-7 w-20 text-[11px]"
              type="number"
              placeholder="เลขการ์ด"
              id={`card-${pl.id}`}
            />
            <Button
              size="sm"
              className="h-7"
              onClick={() => {
                const el = document.getElementById(`card-${pl.id}`) as HTMLInputElement | null;
                if (el?.value) giveCard.mutate({ userId: pl.id, cardNo: Number(el.value) });
              }}
            >
              แจกการ์ด
            </Button>
            <Button
              size="sm"
              variant="secondary"
              className="h-7"
              onClick={() => {
                const el = document.getElementById(`card-${pl.id}`) as HTMLInputElement | null;
                if (el?.value) giveCard.mutate({ userId: pl.id, cardNo: Number(el.value), remove: true });
              }}
            >
              ลบการ์ด
            </Button>
          </div>
          <div className="flex flex-wrap gap-1">
            <Button size="sm" variant="secondary" className="h-7" onClick={() => resetMissions.mutate({ userId: pl.id })}>
              รีเซ็ตภารกิจ
            </Button>
            <Button size="sm" variant="secondary" className="h-7" onClick={() => resetJig.mutate({ userId: pl.id })}>
              รีเซ็ต Jigsaw
            </Button>
            <Button
              size="sm"
              variant="secondary"
              className="h-7"
              onClick={() => ban.mutate({ userId: pl.id, hours: 24, reason: "ละเมิดกฎ" })}
            >
              ระงับ 24 ชม.
            </Button>
            <Button
              size="sm"
              variant="secondary"
              className="h-7"
              onClick={() => ban.mutate({ userId: pl.id, hours: 0, reason: "ระงับถาวร", permanent: true })}
            >
              ระงับถาวร
            </Button>
            <Button size="sm" variant="secondary" className="h-7" onClick={() => unban.mutate({ userId: pl.id })}>
              ปลดระงับ
            </Button>
          </div>
        </div>
      ))}
    </section>
  );
}

export function DevMailTools() {
  const send = useAction(useServerFn(devSendMailAdvanced), { success: (r) => `ส่งแล้ว ${r.sent} ฉบับ` });
  const announce = useAction(useServerFn(devAnnounce), { success: () => "ประกาศแล้ว" });
  const [m, setM] = useState({ title: "", body: "", opens: 0, points: 0, jigsaw: 0, fragments: 0, expires: 0 });
  const [an, setAn] = useState({ title: "", body: "", expires: 0 });

  return (
    <>
      <section className="panel space-y-2 p-4">
        <h2 className="text-sm font-bold">✉️ ส่งจดหมายพร้อมรางวัล (ทุกคน)</h2>
        <Input placeholder="หัวข้อ" value={m.title} onChange={(e) => setM({ ...m, title: e.target.value })} />
        <Input placeholder="เนื้อหา" value={m.body} onChange={(e) => setM({ ...m, body: e.target.value })} />
        <div className="grid grid-cols-4 gap-2">
          <Input type="number" placeholder="เปิด" value={m.opens} onChange={(e) => setM({ ...m, opens: Number(e.target.value) })} />
          <Input type="number" placeholder="⭐" value={m.points} onChange={(e) => setM({ ...m, points: Number(e.target.value) })} />
          <Input type="number" placeholder="🧩" value={m.jigsaw} onChange={(e) => setM({ ...m, jigsaw: Number(e.target.value) })} />
          <Input type="number" placeholder="Frag" value={m.fragments} onChange={(e) => setM({ ...m, fragments: Number(e.target.value) })} />
        </div>
        <select
          className="h-9 w-full rounded-md bg-input px-2 text-xs"
          value={m.expires}
          onChange={(e) => setM({ ...m, expires: Number(e.target.value) })}
        >
          {EXPIRY.map(([l, v]) => (
            <option key={v} value={v}>
              หมดอายุ: {l}
            </option>
          ))}
        </select>
        <Button
          className="w-full font-bold"
          disabled={send.isPending}
          onClick={() =>
            send.mutate({
              title: m.title,
              body: m.body,
              reward: { opens: m.opens, points: m.points, jigsaw: m.jigsaw, fragments: m.fragments },
              targets: [],
              expiresMinutes: m.expires,
            })
          }
        >
          ส่งจดหมาย
        </Button>
      </section>

      <section className="panel space-y-2 p-4">
        <h2 className="text-sm font-bold">📢 ประกาศถึงผู้เล่นทุกคน</h2>
        <Input placeholder="หัวข้อประกาศ" value={an.title} onChange={(e) => setAn({ ...an, title: e.target.value })} />
        <Input placeholder="รายละเอียด" value={an.body} onChange={(e) => setAn({ ...an, body: e.target.value })} />
        <select
          className="h-9 w-full rounded-md bg-input px-2 text-xs"
          value={an.expires}
          onChange={(e) => setAn({ ...an, expires: Number(e.target.value) })}
        >
          {EXPIRY.map(([l, v]) => (
            <option key={v} value={v}>
              หมดอายุ: {l}
            </option>
          ))}
        </select>
        <Button
          className="w-full font-bold"
          disabled={announce.isPending}
          onClick={() => announce.mutate({ title: an.title, body: an.body, expiresMinutes: an.expires })}
        >
          ประกาศ
        </Button>
      </section>
    </>
  );
}

export function DevMaintenance() {
  const reset = useAction(useServerFn(devReset), { success: () => "รีเซ็ตเรียบร้อย" });
  const restore = useAction(useServerFn(devRestore), { success: () => "กู้คืนข้อมูลแล้ว" });
  const backupFn = useServerFn(devBackup);
  const [confirm, setConfirm] = useState("");
  const [json, setJson] = useState("");

  async function download() {
    const data = await backupFn();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `sr-card-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  return (
    <section className="panel space-y-2 p-4">
      <h2 className="text-sm font-bold">🛠️ รีเซ็ต / สำรองข้อมูล</h2>
      <div className="flex flex-wrap gap-1.5 text-[11px]">
        {(["cards", "shop", "events", "ranking", "mailbox", "codes"] as const).map((s) => (
          <Button key={s} size="sm" variant="secondary" className="h-7" onClick={() => reset.mutate({ scope: s })}>
            รีเซ็ต {s}
          </Button>
        ))}
      </div>
      <div className="flex gap-2">
        <Input placeholder='พิมพ์ CONFIRM RESET' value={confirm} onChange={(e) => setConfirm(e.target.value)} />
        <Button
          variant="destructive"
          className="font-bold"
          disabled={confirm !== "CONFIRM RESET" || reset.isPending}
          onClick={() => reset.mutate({ scope: "factory", confirm })}
        >
          Factory Reset
        </Button>
      </div>
      <Button variant="secondary" className="w-full font-bold" onClick={() => void download()}>
        ⬇️ ดาวน์โหลดไฟล์สำรอง
      </Button>
      <Input placeholder="วาง JSON สำรองเพื่อกู้คืน" value={json} onChange={(e) => setJson(e.target.value)} />
      <Button className="w-full font-bold" disabled={!json || restore.isPending} onClick={() => restore.mutate({ json })}>
        ♻️ กู้คืนข้อมูล
      </Button>
    </section>
  );
}
