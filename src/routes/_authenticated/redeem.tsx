import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useGame, useAction } from "@/hooks/useGame";
import { redeemCode, createTransfer, useTransfer } from "@/lib/game.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/_authenticated/redeem")({
  head: () => ({
    meta: [
      { title: "โค้ด & โอนคะแนน — SR Card Collection" },
      { name: "description", content: "ใช้โค้ดกิจกรรมและโอน SR Point ให้เพื่อนด้วย Transfer Card" },
      { property: "og:title", content: "โค้ด & โอนคะแนน" },
      { property: "og:description", content: "ใช้โค้ดรับรางวัลและโอน SR Point" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Redeem,
});

function Redeem() {
  const { data } = useGame();
  const [code, setCode] = useState("");
  const [tCode, setTCode] = useState("");
  const [amount, setAmount] = useState(50);
  const [made, setMade] = useState<string | null>(null);

  const redeem = useAction(useServerFn(redeemCode), { success: (r) => `ได้รับ: ${r.reward}` });
  const create = useAction(useServerFn(createTransfer), {
    success: () => "สร้างรหัสโอนสำเร็จ",
    onDone: (r) => setMade(r.code),
  });
  const use = useAction(useServerFn(useTransfer), { success: (r) => `รับ ${r.amount} SR Point` });

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-extrabold">โค้ด & โอนคะแนน</h1>

      <section className="panel space-y-2 p-4">
        <h2 className="text-sm font-bold">🎫 โค้ดกิจกรรม</h2>
        <Input placeholder="กรอกโค้ด เช่น SR-123456" value={code} onChange={(e) => setCode(e.target.value)} />
        <Button className="w-full font-bold" disabled={redeem.isPending} onClick={() => redeem.mutate({ code })}>
          ใช้โค้ด
        </Button>
      </section>

      <section className="panel space-y-2 p-4">
        <h2 className="text-sm font-bold">💸 โอน SR Point</h2>
        <p className="text-[11px] text-muted-foreground">
          <span className="inline-flex items-center gap-1">Transfer Card คงเหลือ {data?.profile.transfer_tickets ?? 0} ใบ · <img src="https://i.postimg.cc/TwMgX57z/file-0000000066508211bc3473ead4535672.png" className="h-3 w-3 object-contain" alt="SR" /> {data?.profile.sr_points ?? 0}</span>
        </p>
        <Input
          type="number"
          min={1}
          value={amount}
          onChange={(e) => setAmount(Number(e.target.value))}
        />
        <Button
          variant="secondary"
          className="w-full font-bold"
          disabled={create.isPending}
          onClick={() => create.mutate({ amount })}
        >
          สร้างรหัสโอน
        </Button>
        {made && <p className="text-center text-sm font-bold text-gold">รหัส: {made}</p>}
      </section>

      <section className="panel space-y-2 p-4">
        <h2 className="text-sm font-bold">📥 รับคะแนนจากรหัสโอน</h2>
        <Input placeholder="TR-123456" value={tCode} onChange={(e) => setTCode(e.target.value)} />
        <Button className="w-full font-bold" disabled={use.isPending} onClick={() => use.mutate({ code: tCode })}>
          รับคะแนน
        </Button>
      </section>
    </div>
  );
}
