import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useAction } from "@/hooks/useGame";
import {
  devAddSeasonExp,
  devSaveReward,
  devSaveSeason,
  devSaveSeasonCard,
  devSeedSeason,
  devSeason,
} from "@/lib/season.functions";

type SeasonRow = {
  id: string;
  name: string;
  description: string;
  starts_at: string;
  ends_at: string;
  status: string;
  pass_price: number;
};

const REWARD_TYPES = ["points", "jigsaw", "fragments", "opens", "ssr_card"] as const;

/** แท็บ Season Pass ของแผงผู้พัฒนา — จัดการซีซัน รางวัล 60 ขั้น และการ์ด SSR Limited */
export function DevSeason() {
  const fn = useServerFn(devSeason);
  const { data, refetch } = useQuery({ queryKey: ["devSeason"], queryFn: () => fn() });

  const save = useAction(useServerFn(devSaveSeason), { success: () => "บันทึกซีซันแล้ว" });
  const seed = useAction(useServerFn(devSeedSeason), { success: () => "สร้างรางวัลค่าเริ่มต้นแล้ว (60 ขั้น)" });
  const saveCard = useAction(useServerFn(devSaveSeasonCard), { success: () => "บันทึกการ์ด SSR แล้ว" });
  const saveReward = useAction(useServerFn(devSaveReward), { success: () => "บันทึกรางวัลขั้นนั้นแล้ว" });
  const addExp = useAction(useServerFn(devAddSeasonExp), { success: (r) => "เพิ่ม Season EXP แล้ว" });

  const [form, setForm] = useState<Partial<SeasonRow>>({});
  const [reward, setReward] = useState({ track: "free", tier: 1, reward_type: "points", reward_amount: 30 });
  const [card, setCard] = useState({ slot: 1, character_name: "", card_name: "", description: "", image_url: "" });
  const [expForm, setExpForm] = useState({ userId: "", amount: 30 });

  const seasons = (data?.seasons ?? []) as SeasonRow[];
  const current = data?.current as SeasonRow | null;

  return (
    <section className="panel space-y-3 p-4">
      <h2 className="text-sm font-bold">🎟️ Season Pass</h2>

      {seasons.length === 0 && (
        <p className="text-[11px] text-muted-foreground">ยังไม่มีซีซัน — สร้างใหม่ด้านล่าง แล้วกด "สร้างรางวัลค่าเริ่มต้น"</p>
      )}

      {current && (
        <p className="rounded-lg bg-surface-2 p-2 text-[11px]">
          ล่าสุด: <b>{current.name}</b> · {current.status} · ราคาพาส {current.pass_price} 🧩
        </p>
      )}

      {/* แบบฟอร์มซีซัน */}
      <div className="grid grid-cols-2 gap-2 text-xs">
        <input
          className="h-8 rounded-lg bg-surface-2 px-2"
          placeholder="ชื่อซีซัน"
          value={form.name ?? ""}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
        />
        <input
          className="h-8 rounded-lg bg-surface-2 px-2"
          placeholder="ราคา Special Pass (Fragment)"
          type="number"
          value={form.pass_price ?? 399}
          onChange={(e) => setForm({ ...form, pass_price: Number(e.target.value) })}
        />
        <input
          className="h-8 rounded-lg bg-surface-2 px-2"
          placeholder="เริ่ม (เช่น 2026-11-05T00:00:00+07:00)"
          value={form.starts_at ?? ""}
          onChange={(e) => setForm({ ...form, starts_at: e.target.value })}
        />
        <input
          className="h-8 rounded-lg bg-surface-2 px-2"
          placeholder="สิ้นสุด (10 วันถัดมา)"
          value={form.ends_at ?? ""}
          onChange={(e) => setForm({ ...form, ends_at: e.target.value })}
        />
        <select
          className="h-8 rounded-lg bg-surface-2 px-2"
          value={form.status ?? "draft"}
          onChange={(e) => setForm({ ...form, status: e.target.value })}
        >
          <option value="draft">ฉบับร่าง</option>
          <option value="active">เปิดใช้งาน (ซีซันอื่นจะปิดอัตโนมัติ)</option>
          <option value="ended">จบแล้ว</option>
        </select>
        <input
          className="h-8 rounded-lg bg-surface-2 px-2"
          placeholder="คำอธิบาย"
          value={form.description ?? ""}
          onChange={(e) => setForm({ ...form, description: e.target.value })}
        />
      </div>
      <div className="flex gap-2">
        <button
          onClick={() => save.mutate({ ...form, name: form.name ?? "", starts_at: form.starts_at ?? "", ends_at: form.ends_at ?? "", status: form.status ?? "draft", pass_price: form.pass_price ?? 399, description: form.description ?? "" })}
          className="rounded-lg bg-gold/90 px-3 py-1.5 text-xs font-bold text-background disabled:opacity-40"
          disabled={save.isPending}
        >
          💾 บันทึกซีซัน
        </button>
        {current && (
          <>
            <button
              onClick={() => seed.mutate({ seasonId: current.id })}
              className="rounded-lg bg-surface-2 px-3 py-1.5 text-xs font-bold"
              disabled={seed.isPending}
            >
              🎁 สร้างรางวัลค่าเริ่มต้น (60 ขั้น)
            </button>
            <button
              onClick={() => setForm(current)}
              className="rounded-lg bg-surface-2 px-3 py-1.5 text-xs font-bold"
            >
              ✏️ แก้ซีซันนี้
            </button>
          </>
        )}
      </div>

      {current && (
        <>
          {/* รางวัลแต่ละขั้น */}
          <div className="rounded-lg border border-gold/15 p-2 text-xs">
            <p className="font-bold">แก้รางวัลขั้นใดก็ได้ (ไม่ทับรางวัลที่ผู้เล่นรับไปแล้ว)</p>
            <div className="mt-2 grid grid-cols-4 gap-1.5">
              <select className="h-7 rounded bg-surface-2 px-1" value={reward.track} onChange={(e) => setReward({ ...reward, track: e.target.value })}>
                <option value="free">FREE</option>
                <option value="special">SPECIAL</option>
              </select>
              <select className="h-7 rounded bg-surface-2 px-1" value={reward.tier} onChange={(e) => setReward({ ...reward, tier: Number(e.target.value) })}>
                {Array.from({ length: 30 }, (_, i) => i + 1).map((t) => (
                  <option key={t} value={t}>ขั้น {t}</option>
                ))}
              </select>
              <select className="h-7 rounded bg-surface-2 px-1" value={reward.reward_type} onChange={(e) => setReward({ ...reward, reward_type: e.target.value })}>
                {REWARD_TYPES.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
              <input className="h-7 rounded bg-surface-2 px-1" type="number" value={reward.reward_amount} onChange={(e) => setReward({ ...reward, reward_amount: Number(e.target.value) })} />
            </div>
            <button
              onClick={() => saveReward.mutate({ season_id: current.id, ...reward } as never)}
              className="mt-2 rounded bg-gold/80 px-2 py-1 font-bold text-background"
              disabled={saveReward.isPending}
            >
              บันทึกรางวัล
            </button>
          </div>

          {/* การ์ด SSR Limited 3 ใบ */}
          <div className="rounded-lg border border-gold/15 p-2 text-xs">
            <p className="font-bold">การ์ด SSR Limited (ขั้น Special 10/20/30)</p>
            <div className="mt-2 grid grid-cols-3 gap-1.5">
              <select className="h-7 rounded bg-surface-2 px-1" value={card.slot} onChange={(e) => setCard({ ...card, slot: Number(e.target.value) })}>
                {[1, 2, 3].map((s) => (
                  <option key={s} value={s}>ใบที่ {s}</option>
                ))}
              </select>
              <input className="h-7 rounded bg-surface-2 px-1" placeholder="ชื่อตัวละคร" value={card.character_name} onChange={(e) => setCard({ ...card, character_name: e.target.value })} />
              <input className="h-7 rounded bg-surface-2 px-1" placeholder="ชื่อการ์ด" value={card.card_name} onChange={(e) => setCard({ ...card, card_name: e.target.value })} />
              <input className="col-span-2 h-7 rounded bg-surface-2 px-1" placeholder="คำอธิบาย" value={card.description} onChange={(e) => setCard({ ...card, description: e.target.value })} />
              <input className="h-7 rounded bg-surface-2 px-1" placeholder="URL รูปภาพ" value={card.image_url} onChange={(e) => setCard({ ...card, image_url: e.target.value })} />
            </div>
            <button
              onClick={() => saveCard.mutate({ season_id: current.id, ...card })}
              className="mt-2 rounded bg-gold/80 px-2 py-1 font-bold text-background"
              disabled={saveCard.isPending}
            >
              บันทึกการ์ด
            </button>
          </div>

          {/* เพิ่ม EXP ทดสอบ */}
          <div className="flex items-center gap-1.5 rounded-lg border border-gold/15 p-2 text-xs">
            <input className="h-7 flex-1 rounded bg-surface-2 px-2" placeholder="User ID ผู้เล่น" value={expForm.userId} onChange={(e) => setExpForm({ ...expForm, userId: e.target.value })} />
            <input className="h-7 w-20 rounded bg-surface-2 px-2" type="number" value={expForm.amount} onChange={(e) => setExpForm({ ...expForm, amount: Number(e.target.value) })} />
            <button
              onClick={() => addExp.mutate(expForm)}
              className="rounded bg-gold/80 px-2 py-1 font-bold text-background"
              disabled={addExp.isPending}
            >
              +EXP ทดสอบ
            </button>
          </div>
        </>
      )}
    </section>
  );
}
