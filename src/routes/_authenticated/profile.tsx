import { createFileRoute, Link } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useGame, useAction } from "@/hooks/useGame";
import {
  buyBackground,
  changeFriendId,
  exchangeJigsaw,
  getCustomization,
  getHistory,
  giftPoints,
  selectBackground,
  setAppTheme,
  updateName,
  uploadAvatar,
} from "@/lib/game.functions";
import {
  APP_THEMES,
  BADGES,
  formatOnlineDuration,
  JIGSAW_PER_POINT,
  onlineRank,
  TOTAL_CARDS,
} from "@/lib/game-data";
import { devLogin } from "@/lib/dev.functions";
import { Avatar } from "@/components/Avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/_authenticated/profile")({
  head: () => ({
    meta: [
      { title: "โปรไฟล์นักสะสม — SR Card Collection" },
      { name: "description", content: "ปรับแต่งโปรไฟล์ เปลี่ยนรูป พื้นหลัง Friend ID และดูประวัติการเปิดการ์ด" },
      { property: "og:title", content: "โปรไฟล์นักสะสม" },
      { property: "og:description", content: "ปรับแต่งพื้นหลัง รูปโปรไฟล์ และดูระดับนักสะสมของคุณ" },
      { property: "og:type", content: "profile" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Profile,
});

function Profile() {
  const { data } = useGame();
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [fid, setFid] = useState("");
  const [amt, setAmt] = useState("");
  const [preview, setPreview] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const jig = useAction(useServerFn(exchangeJigsaw), { success: (r) => `แลกได้ ${r.gained} SR Point` });
  const gift = useAction(useServerFn(giftPoints), { success: (r) => `ส่ง ${r.amount} SR Point ให้ ${r.to} แล้ว` });
  const rename = useAction(useServerFn(updateName), { success: () => "บันทึกชื่อแล้ว" });
  const dev = useAction(useServerFn(devLogin), { success: () => "เข้าสู่ระบบผู้พัฒนาแล้ว" });
  const pick = useAction(useServerFn(selectBackground), { success: (r) => `เปลี่ยนพื้นหลังเป็น ${r.name}` });
  const buyBg = useAction(useServerFn(buyBackground), { success: (r) => `ซื้อพื้นหลัง ${r.name} แล้ว!` });
  const avatar = useAction(useServerFn(uploadAvatar), { success: () => "เปลี่ยนรูปโปรไฟล์แล้ว" });
  const newFid = useAction(useServerFn(changeFriendId), { success: (r) => `Friend ID ใหม่: ${r.friendId}` });
  const theme = useAction(useServerFn(setAppTheme), {
    success: (r) => `เปลี่ยนสีพื้นหลังแอปเป็น ${APP_THEMES.find((t) => t.key === r.theme)?.label ?? r.theme} แล้ว`,
    onDone: (r) => document.documentElement.setAttribute("data-app-theme", r.theme),
  });

  const hFn = useServerFn(getHistory);
  const { data: history } = useQuery({ queryKey: ["history"], queryFn: () => hFn() });
  const cFn = useServerFn(getCustomization);
  const { data: custom } = useQuery({ queryKey: ["customization"], queryFn: () => cFn() });

  if (!data) return <p className="py-20 text-center text-muted-foreground">กำลังโหลด…</p>;
  const p = data.profile;
  const settings = data.profileSettings;
  const previewCss =
    (preview && data.backgrounds.find((b) => b.key === preview)?.css) || p.backgroundCss;

  function onPickFile(file: File | undefined) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => avatar.mutate({ dataUrl: String(reader.result) });
    reader.readAsDataURL(file);
  }

  return (
    <div className="space-y-4">
      <section
        className="panel p-5 text-center text-pastel-foreground"
        style={{ background: previewCss }}
      >
        <button
          type="button"
          onClick={() => settings.avatar_change_enabled && fileRef.current?.click()}
          className="mx-auto block rounded-full ring-2 ring-white/70"
          aria-label="เปลี่ยนรูปโปรไฟล์"
        >
          <Avatar url={p.avatar_url} name={p.display_name} size={72} />
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="hidden"
          onChange={(e) => onPickFile(e.target.files?.[0])}
        />
        <h1 className="mt-2 text-lg font-extrabold">{p.display_name}</h1>
        <p className="text-xs font-semibold">« {p.title} »</p>
        <p className="text-xs text-pastel-muted">
          {p.tier} · {p.unique}/{TOTAL_CARDS} ใบ {p.first_finisher && "· 👑"}
        </p>
        <p className="mt-2 inline-block rounded-full bg-white/60 px-3 py-1 text-xs font-bold">
          Friend ID: {p.friend_id ?? "—"}
        </p>
        <div className="mt-3 grid grid-cols-4 gap-2 text-[11px]">
                    {[
            [<img key="sr" src="https://i.postimg.cc/TwMgX57z/file-0000000066508211bc3473ead4535672.png" className="mx-auto h-5 w-5 object-contain" alt="SR" />, p.sr_points, "SR Point"],
            [<img key="fg" src="https://i.postimg.cc/c1mKHb51/file-0000000009708211bae867c48c739ac8.png" className="mx-auto h-5 w-5 object-contain" alt="Fragment" />, p.fragments, "Fragment"],
            [<img key="jg" src="https://i.postimg.cc/NG4yMzPB/file-00000000a694821183c56263edef445b.png" className="mx-auto h-5 w-5 object-contain" alt="Jigsaw" />, p.jigsaw, "Jigsaw"],
            ["🗂️", p.unique, "การ์ด"],
          ].map(([i, v, l]) => (            
            <div key={String(l)} className="rounded-lg bg-white/55 py-2">
              <p className="text-base">{i}</p>
              <p className="font-bold">{String(v)}</p>
              <p className="text-pastel-muted">{l}</p>
            </div>
          ))}
        </div>
        {settings.avatar_change_enabled && (
          <p className="mt-2 text-[10px] text-pastel-muted">
            แตะรูปเพื่อเปลี่ยนรูปโปรไฟล์ (เปลี่ยนได้ไม่จำกัดครั้ง)
          </p>
        )}
      </section>

      {(() => {
        const onlineSeconds = p.online_seconds ?? 0;
        const todaySeconds = p.online_seconds_today ?? 0;
        const points = Math.min(3000, Math.floor(onlineSeconds / 60));
        const rank = onlineRank(points);
        const rankPoints = points - rank.min;
        const earnedStars = rank.rank === 10 ? 3 : Math.min(3, Math.floor(rankPoints / 100));
        const progressPoints = rank.rank === 10 ? 300 : rankPoints % 300;
        const progressPercent =
          rank.rank === 10 ? 100 : Math.min(100, Math.round((progressPoints / 300) * 100));
        return (
          <section className="panel space-y-3 p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[11px] text-muted-foreground">Rank {rank.rank} · Online Rank</p>
                <h2 className="text-lg font-extrabold text-gold">{rank.name}</h2>
              </div>
              <div className="text-right text-sm font-bold">
                {[0, 1, 2].map((star) => (
                  <span key={star} className={star < earnedStars ? "text-gold" : "text-muted"}>
                    ★
                  </span>
                ))}
              </div>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-surface-2">
              <div className="h-full rounded-full bg-gold" style={{ width: `${progressPercent}%` }} />
            </div>
            <div className="grid grid-cols-2 gap-2 text-center text-[11px]">
              <div className="rounded-lg bg-surface-2 p-2">
                <p className="text-base font-bold">{points.toLocaleString()}</p>
                <p className="text-muted-foreground">แต้มรวม</p>
              </div>
              <div className="rounded-lg bg-surface-2 p-2">
                <p className="font-bold">{formatOnlineDuration(todaySeconds)}</p>
                <p className="text-muted-foreground">ออนไลน์วันนี้</p>
              </div>
              <div className="rounded-lg bg-surface-2 p-2">
                <p className="font-bold">{formatOnlineDuration(onlineSeconds)}</p>
                <p className="text-muted-foreground">ออนไลน์รวม</p>
              </div>
              <div className="rounded-lg bg-surface-2 p-2">
                <p className="font-bold">{p.diamonds.toLocaleString()}</p>
                <p className="text-muted-foreground">Coins</p>
              </div>
            </div>
            <p className="text-center text-[11px] text-muted-foreground">
              Progress {progressPercent}% ·{" "}
              {rank.rank === 10 ? "ถึงแรงค์สูงสุดแล้ว" : `อีก ${rank.max - points} แต้มถึงแรงค์ถัดไป`}
            </p>
          </section>
        );
      })()}

      <section className="panel space-y-2 p-4">
        <h2 className="text-sm font-bold">🌈 สีพื้นหลังของแอป</h2>
        <p className="text-[11px] text-muted-foreground">เลือกสีธีมทั้งแอป — บันทึกตามบัญชีของคุณทันที</p>
        <div className="grid grid-cols-4 gap-2">
          {APP_THEMES.map((t) => (
            <button
              key={t.key}
              type="button"
              disabled={theme.isPending || (p.app_theme ?? "classic") === t.key}
              onClick={() => theme.mutate({ theme: t.key })}
              className={`rounded-lg border-2 p-1 text-center ${
                (p.app_theme ?? "classic") === t.key ? "border-gold" : "border-transparent"
              }`}
              aria-label={`ใช้สีพื้นหลัง ${t.label}`}
            >
              <span className="block h-10 w-full rounded-md" style={{ background: t.swatch }} />
              <span className="mt-1 block truncate text-[10px] font-bold">{t.label}</span>
            </button>
          ))}
        </div>
      </section>

      <section className="panel space-y-3 p-4">
        <div className="flex items-end justify-between">
          <h2 className="text-sm font-bold">🎨 พื้นหลังโปรไฟล์</h2>
          {preview && (
            <button className="text-[11px] text-gold" onClick={() => setPreview(null)}>
              ยกเลิกตัวอย่าง
            </button>
          )}
        </div>
        <div className="grid grid-cols-3 gap-2">
          {data.backgrounds
            .filter((b) => b.owned || b.enabled)
            .map((b) => (
              <div key={b.key} className="rounded-lg bg-surface-2 p-1.5">
                <button
                  type="button"
                  onClick={() => setPreview(b.key)}
                  className={`block h-12 w-full rounded-md border ${
                    p.background_key === b.key ? "border-gold" : "border-border"
                  }`}
                  style={{ background: b.css }}
                  aria-label={`ดูตัวอย่างพื้นหลัง ${b.name}`}
                />
                <p className="mt-1 truncate text-[10px] font-bold">{b.name}</p>
                {b.owned ? (
                  <Button
                    size="sm"
                    variant={p.background_key === b.key ? "default" : "secondary"}
                    className="mt-1 h-6 w-full px-1 text-[10px] font-bold"
                    disabled={p.background_key === b.key || pick.isPending}
                    onClick={() => pick.mutate({ key: b.key })}
                  >
                    {p.background_key === b.key ? "ใช้อยู่" : "ใช้"}
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    className="mt-1 h-6 w-full px-1 text-[10px] font-bold"
                    disabled={buyBg.isPending || p.sr_points < b.price}
                    onClick={() => buyBg.mutate({ key: b.key })}
                  >
                    ⭐ {b.price}
                  </Button>
                )}
              </div>
            ))}
        </div>
      </section>

      <section className="panel space-y-2 p-4">
        <h2 className="text-sm font-bold">🆔 เปลี่ยน Friend ID</h2>
        <p className="text-[11px] text-muted-foreground">
          {settings.friend_id_change_enabled
            ? `เลขเดิมจะถูกยกเลิกทันที · ใช้ได้ ${
                settings.friend_id_change_limit > 0
                  ? `${settings.friend_id_change_limit - p.friend_id_changes}/${settings.friend_id_change_limit}`
                  : "ไม่จำกัด"
              } ครั้ง${settings.friend_id_change_price > 0 ? ` · ค่าธรรมเนียม ⭐ ${settings.friend_id_change_price}` : " · ฟรี"}`
            : "ระบบนี้ปิดใช้งานชั่วคราว"}
        </p>
        <Button
          variant="secondary"
          className="w-full font-bold"
          disabled={!settings.friend_id_change_enabled || newFid.isPending}
          onClick={() => newFid.mutate(undefined as never)}
        >
          สุ่ม Friend ID ใหม่
        </Button>
        {(custom?.friendIdHistory ?? []).length > 0 && (
          <div className="space-y-0.5 text-[10px] text-muted-foreground">
            {(custom?.friendIdHistory ?? []).map((h) => (
              <p key={h.id}>
                {h.old_friend_id ?? "—"} → {h.new_friend_id} ·{" "}
                {new Date(h.created_at).toLocaleString("th-TH")}
              </p>
            ))}
          </div>
        )}
      </section>

      <section className="panel space-y-3 p-4">
        <h2 className="text-sm font-bold">🎖️ ตราสัญลักษณ์</h2>
        <div className="grid grid-cols-2 gap-2">
          {BADGES.map((b) => {
            const got = (p.badges ?? []).includes(b.key);
            return (
              <div
                key={b.key}
                className={`rounded-lg p-2 text-[11px] ${got ? "bg-primary/20 text-foreground" : "bg-surface-2 text-muted-foreground opacity-60"}`}
              >
                <p className="text-base">{b.icon}</p>
                <p className="font-bold">{b.name}</p>
                <p>{got ? "ปลดล็อกแล้ว" : b.how}</p>
              </div>
            );
          })}
        </div>
      </section>

      <section className="panel space-y-2 p-4">
                <h2 className="inline-flex items-center gap-1.5 text-sm font-bold">
          <img src="https://i.postimg.cc/NG4yMzPB/file-00000000a694821183c56263edef445b.png" className="h-4 w-4 object-contain" alt="Jigsaw" />
          แลก Jigsaw เป็น SR Point
        </h2>
        <p className="text-xs text-muted-foreground">
          {JIGSAW_PER_POINT} Jigsaw = 1 SR Point · มี {p.jigsaw} ชิ้น
        </p>
        <Button
          className="w-full font-bold"
          disabled={jig.isPending || p.jigsaw < JIGSAW_PER_POINT}
          onClick={() => jig.mutate({ pieces: p.jigsaw })}
        >
          แลกทั้งหมด
        </Button>
      </section>

      <section className="panel space-y-2 p-4">
        <h2 className="text-sm font-bold">🎁 ส่ง SR Point ให้เพื่อน</h2>
        <Input placeholder="Friend ID (4 หลัก)" value={fid} onChange={(e) => setFid(e.target.value)} />
        <Input placeholder="จำนวน SR Point" value={amt} onChange={(e) => setAmt(e.target.value)} />
        <Button
          className="w-full font-bold"
          disabled={gift.isPending}
          onClick={() => gift.mutate({ friendId: Number(fid), amount: Number(amt) })}
        >
          ส่งของขวัญ
        </Button>
      </section>

      <section className="panel space-y-2 p-4">
        <h2 className="text-sm font-bold">เปลี่ยนชื่อผู้เล่น</h2>
        <Input placeholder={p.display_name} value={name} onChange={(e) => setName(e.target.value)} />
        <Button className="w-full font-bold" disabled={rename.isPending} onClick={() => rename.mutate({ name })}>
          บันทึก
        </Button>
      </section>

      <section className="panel space-y-2 p-4">
        <h2 className="text-sm font-bold">🔧 โหมดผู้พัฒนา</h2>
        {data.isDeveloper ? (
          <Link to="/dev" className="block rounded-md bg-primary py-2 text-center text-sm font-bold text-primary-foreground">
            เปิดแผงผู้พัฒนา
          </Link>
        ) : (
          <>
            <Input
              placeholder="รหัสผู้พัฒนา"
              type="password"
              value={code}
              onChange={(e) => setCode(e.target.value)}
            />
            <Button
              variant="secondary"
              className="w-full font-bold"
              disabled={dev.isPending}
              onClick={() => dev.mutate({ code })}
            >
              ยืนยันรหัส
            </Button>
          </>
        )}
      </section>

      <section className="panel p-4">
        <h2 className="text-sm font-bold">ประวัติกิจกรรม</h2>
        <div className="mt-2 max-h-72 space-y-1.5 overflow-y-auto text-[11px]">
          {(history ?? []).map((h) => (
            <div key={h.id} className="flex justify-between rounded bg-background/40 px-2 py-1.5">
              <span>{h.kind}</span>
              <span className="text-muted-foreground">
                {new Date(h.created_at).toLocaleString("th-TH")}
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
