import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useGame, useAction } from "@/hooks/useGame";
import { claimMission } from "@/lib/game.functions";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/missions")({
  head: () => ({
    meta: [
      { title: "ภารกิจสะสม — SR Card Collection" },
      { name: "description", content: "ภารกิจสะสมการ์ด 15/27/40/50/80 ใบ พร้อมรางวัลพิเศษ" },
      { property: "og:title", content: "ภารกิจสะสม" },
      { property: "og:description", content: "ทำภารกิจสะสมการ์ดเพื่อรับสิทธิ์เปิดฟรีและ MSR Pack" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Missions,
});

function Missions() {
  const { data } = useGame();
  const claim = useAction(useServerFn(claimMission), { success: (r) => `รับรางวัล: ${r.reward}` });
  if (!data) return <p className="py-20 text-center text-muted-foreground">กำลังโหลด…</p>;

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-extrabold">ภารกิจสะสม</h1>
      <p className="text-xs text-muted-foreground">สะสมแล้ว {data.profile.unique}/80 ใบ</p>
      {data.missions.map((m) => (
        <div key={m.key} className="panel p-4">
          <div className="flex items-center gap-3">
            <div className="flex-1">
              <h2 className="text-sm font-bold">สะสมครบ {m.need} ใบ</h2>
              <p className="text-[11px] text-gold">รางวัล: {m.reward}</p>
            </div>
            <Button
              size="sm"
              disabled={!m.done || m.claimed || claim.isPending}
              onClick={() => claim.mutate({ key: m.key })}
              className="font-bold"
            >
              {m.claimed ? "รับแล้ว" : m.done ? "รับรางวัล" : "ยังไม่ครบ"}
            </Button>
          </div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-background/60">
            <div
              className="h-full bg-gradient-to-r from-primary to-gold"
              style={{ width: `${Math.min(100, (data.profile.unique / m.need) * 100)}%` }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}
