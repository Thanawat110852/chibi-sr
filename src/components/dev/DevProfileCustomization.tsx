import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useAction } from "@/hooks/useGame";
import {
  devBackgrounds,
  devUpsertBackground,
  devDeleteBackground,
  devSetProfileSettings,
  devGiftBackground,
  devBackgroundCode,
} from "@/lib/dev.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function DevProfileCustomization() {
  const fn = useServerFn(devBackgrounds);
  const { data } = useQuery({ queryKey: ["dev-bg"], queryFn: () => fn(), retry: false });
  const upsert = useAction(useServerFn(devUpsertBackground), { success: () => "บันทึกพื้นหลังแล้ว" });
  const del = useAction(useServerFn(devDeleteBackground), { success: () => "ลบพื้นหลังแล้ว" });
  const setSettings = useAction(useServerFn(devSetProfileSettings), { success: () => "บันทึกการตั้งค่าแล้ว" });
  const gift = useAction(useServerFn(devGiftBackground), { success: (r) => `ส่งพื้นหลัง ${r.name} แล้ว` });
  const mkCode = useAction(useServerFn(devBackgroundCode), { success: (r) => `สร้างโค้ด ${r.code}` });

  const [nw, setNw] = useState({ key: "", name: "", css: "", price: 100 });
  const [giftForm, setGiftForm] = useState({ key: "", friendId: "" });
  const [codeForm, setCodeForm] = useState({ key: "", code: "", uses: 50 });

  if (!data) return null;
  const s = data.settings;

  return (
    <>
      <section className="panel space-y-3 p-4">
        <h2 className="text-sm font-bold">🎨 พื้นหลังโปรไฟล์ ({data.backgrounds.length})</h2>
        <div className="max-h-80 space-y-2 overflow-y-auto">
          {data.backgrounds.map((b) => (
            <BgRow
              key={b.key}
              row={b}
              onSave={(v) => upsert.mutate({ key: b.key, ...v })}
              onDelete={() => del.mutate({ key: b.key })}
            />
          ))}
        </div>
      </section>

      <section className="panel space-y-2 p-4">
        <h2 className="text-sm font-bold">➕ เพิ่มพื้นหลังใหม่</h2>
        <div className="grid grid-cols-2 gap-2">
          <Input placeholder="key (เช่น pastel_sky)" value={nw.key} onChange={(e) => setNw({ ...nw, key: e.target.value })} />
          <Input placeholder="ชื่อพื้นหลัง" value={nw.name} onChange={(e) => setNw({ ...nw, name: e.target.value })} />
        </div>
        <Input
          placeholder="CSS background เช่น linear-gradient(135deg,#fbcfe8,#fff)"
          value={nw.css}
          onChange={(e) => setNw({ ...nw, css: e.target.value })}
        />
        <div className="flex items-center gap-2">
          <Input type="number" className="w-28" value={nw.price} onChange={(e) => setNw({ ...nw, price: Number(e.target.value) })} />
          <div className="h-9 flex-1 rounded-md border border-border" style={{ background: nw.css || "transparent" }} />
        </div>
        <Button
          className="w-full font-bold"
          disabled={upsert.isPending || !nw.key || !nw.name || !nw.css}
          onClick={() => upsert.mutate({ ...nw, enabled: true })}
        >
          บันทึกพื้นหลังใหม่
        </Button>
      </section>

      <section className="panel space-y-2 p-4">
        <h2 className="text-sm font-bold">🎁 แจกพื้นหลัง</h2>
        <div className="grid grid-cols-2 gap-2">
          <select
            className="h-9 rounded-md bg-input px-2 text-xs"
            value={giftForm.key}
            onChange={(e) => setGiftForm({ ...giftForm, key: e.target.value })}
          >
            <option value="">เลือกพื้นหลัง</option>
            {data.backgrounds.map((b) => (
              <option key={b.key} value={b.key}>
                {b.name}
              </option>
            ))}
          </select>
          <Input
            placeholder="Friend ID (ว่าง = ทุกคน)"
            value={giftForm.friendId}
            onChange={(e) => setGiftForm({ ...giftForm, friendId: e.target.value })}
          />
        </div>
        <Button
          className="w-full font-bold"
          disabled={!giftForm.key || gift.isPending}
          onClick={() =>
            gift.mutate({
              key: giftForm.key,
              friendId: giftForm.friendId ? Number(giftForm.friendId) : null,
            })
          }
        >
          ส่งเข้ากล่องจดหมาย
        </Button>

        <div className="grid grid-cols-3 gap-2 pt-2">
          <select
            className="h-9 rounded-md bg-input px-2 text-xs"
            value={codeForm.key}
            onChange={(e) => setCodeForm({ ...codeForm, key: e.target.value })}
          >
            <option value="">พื้นหลัง</option>
            {data.backgrounds.map((b) => (
              <option key={b.key} value={b.key}>
                {b.name}
              </option>
            ))}
          </select>
          <Input placeholder="โค้ด (ว่าง=สุ่ม)" value={codeForm.code} onChange={(e) => setCodeForm({ ...codeForm, code: e.target.value })} />
          <Input type="number" value={codeForm.uses} onChange={(e) => setCodeForm({ ...codeForm, uses: Number(e.target.value) })} />
        </div>
        <Button
          variant="secondary"
          className="w-full font-bold"
          disabled={!codeForm.key || mkCode.isPending}
          onClick={() => mkCode.mutate({ key: codeForm.key, code: codeForm.code, max_uses: codeForm.uses })}
        >
          สร้างโค้ดแจกพื้นหลัง
        </Button>
      </section>

      <section className="panel space-y-2 p-4">
        <h2 className="text-sm font-bold">⚙️ ตั้งค่าระบบโปรไฟล์</h2>
        <div className="flex flex-wrap gap-2 text-[11px]">
          <Button
            size="sm"
            variant="secondary"
            onClick={() => setSettings.mutate({ friend_id_change_enabled: !s.friend_id_change_enabled })}
          >
            เปลี่ยน Friend ID: {s.friend_id_change_enabled ? "เปิด" : "ปิด"}
          </Button>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => setSettings.mutate({ avatar_change_enabled: !s.avatar_change_enabled })}
          >
            เปลี่ยนรูปโปรไฟล์: {s.avatar_change_enabled ? "เปิด" : "ปิด"}
          </Button>
        </div>
        <div className="flex items-center gap-2 text-[11px]">
          <span className="w-28">ราคาเปลี่ยน ID</span>
          <Input
            type="number"
            className="h-8 w-24"
            defaultValue={s.friend_id_change_price}
            onBlur={(e) => setSettings.mutate({ friend_id_change_price: Number(e.target.value) })}
          />
          <span className="w-28">จำกัดครั้ง (0=ไม่จำกัด)</span>
          <Input
            type="number"
            className="h-8 w-24"
            defaultValue={s.friend_id_change_limit}
            onBlur={(e) => setSettings.mutate({ friend_id_change_limit: Number(e.target.value) })}
          />
        </div>
      </section>
    </>
  );
}

function BgRow({
  row,
  onSave,
  onDelete,
}: {
  row: { key: string; name: string; css: string; price: number; enabled: boolean; is_default: boolean };
  onSave: (v: { name: string; css: string; price: number; enabled: boolean }) => void;
  onDelete: () => void;
}) {
  const [v, setV] = useState({ name: row.name, css: row.css, price: row.price, enabled: row.enabled });
  return (
    <div className="space-y-1 rounded-lg bg-background/40 p-2">
      <div className="flex items-center gap-2">
        <div className="h-8 w-12 shrink-0 rounded border border-border" style={{ background: v.css }} />
        <Input className="h-8 flex-1 text-[11px]" value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} />
        <Input
          className="h-8 w-20 text-[11px]"
          type="number"
          value={v.price}
          onChange={(e) => setV({ ...v, price: Number(e.target.value) })}
        />
      </div>
      <Input className="h-8 text-[10px]" value={v.css} onChange={(e) => setV({ ...v, css: e.target.value })} />
      <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
        <span className="text-muted-foreground">{row.key}{row.is_default && " · ค่าเริ่มต้น"}</span>
        <Button size="sm" className="h-7" onClick={() => onSave(v)}>
          บันทึก
        </Button>
        <Button size="sm" variant="secondary" className="h-7" onClick={() => onSave({ ...v, enabled: !v.enabled })}>
          {v.enabled ? "เปิดขาย" : "ปิดขาย"}
        </Button>
        {!row.is_default && (
          <Button size="sm" variant="secondary" className="h-7" onClick={onDelete}>
            ลบ
          </Button>
        )}
      </div>
    </div>
  );
}
