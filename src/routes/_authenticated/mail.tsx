import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useAction } from "@/hooks/useGame";
import { getMail, readMail, claimMail } from "@/lib/game.functions";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/mail")({
  head: () => ({
    meta: [
      { title: "กล่องจดหมาย — SR Card Collection" },
      { name: "description", content: "ประกาศจากผู้พัฒนาและรางวัลที่รอรับ" },
      { property: "og:title", content: "กล่องจดหมาย" },
      { property: "og:description", content: "ประกาศและรางวัลจากผู้พัฒนา" },
    ],
  }),
  component: Mail,
});

function Mail() {
  const fn = useServerFn(getMail);
  const { data } = useQuery({ queryKey: ["mail"], queryFn: () => fn() });
  const read = useAction(useServerFn(readMail));
  const claim = useAction(useServerFn(claimMail), { success: (r) => `รับรางวัล: ${r.reward}` });

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-extrabold">กล่องจดหมาย</h1>
      {(data ?? []).length === 0 && (
        <p className="panel p-6 text-center text-sm text-muted-foreground">ยังไม่มีข้อความ</p>
      )}
      {(data ?? []).map((m) => (
        <div key={m.id} className="panel p-4" onMouseEnter={() => !m.read && read.mutate({ mailId: m.id })}>
          <div className="flex items-start gap-2">
            <h2 className="flex-1 text-sm font-bold">
              {!m.read && <span className="mr-1 text-destructive">●</span>}
              {m.title}
            </h2>
            <span className="text-[10px] text-muted-foreground">
              {new Date(m.created_at).toLocaleDateString("th-TH")}
            </span>
          </div>
          <p className="mt-1 text-xs whitespace-pre-wrap text-muted-foreground">{m.body}</p>
          {Object.keys((m.reward ?? {}) as object).length > 0 && (
            <Button
              size="sm"
              className="mt-3 font-bold"
              disabled={m.claimed || claim.isPending}
              onClick={() => claim.mutate({ mailId: m.id })}
            >
              {m.claimed ? "รับรางวัลแล้ว" : "รับรางวัล"}
            </Button>
          )}
        </div>
      ))}
    </div>
  );
}
