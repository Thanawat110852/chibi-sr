import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useGame, useAction } from "@/hooks/useGame";
import { getHistory, updateName } from "@/lib/game.functions";
import { devLogin } from "@/lib/dev.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/_authenticated/profile")({
  head: () => ({
    meta: [
      { title: "โปรไฟล์นักสะสม — SR Card Collection" },
      { name: "description", content: "แก้ชื่อผู้เล่น ดูระดับนักสะสม และประวัติการเปิดการ์ด" },
      { property: "og:title", content: "โปรไฟล์นักสะสม" },
      { property: "og:description", content: "ระดับนักสะสมและประวัติกิจกรรมของคุณ" },
    ],
  }),
  component: Profile,
});

function Profile() {
  const { data } = useGame();
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const rename = useAction(useServerFn(updateName), { success: () => "บันทึกชื่อแล้ว" });
  const dev = useAction(useServerFn(devLogin), { success: () => "เข้าสู่ระบบผู้พัฒนาแล้ว" });
  const hFn = useServerFn(getHistory);
  const { data: history } = useQuery({ queryKey: ["history"], queryFn: () => hFn() });

  if (!data) return <p className="py-20 text-center text-muted-foreground">กำลังโหลด…</p>;
  const p = data.profile;

  return (
    <div className="space-y-4">
      <section className="panel p-5 text-center">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-primary/25 text-2xl">
          👤
        </div>
        <h1 className="mt-2 text-lg font-extrabold">{p.display_name}</h1>
        <p className="text-xs text-gold">
          {p.tier} · {p.unique}/65 ใบ {p.master_badge && "· 🏅"} {p.first_finisher && "· 👑"}
        </p>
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
