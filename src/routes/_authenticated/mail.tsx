import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useAction } from "@/hooks/useGame";
import { getMail, readMail, claimMail, claimAllMail, deleteMail } from "@/lib/game.functions";
import { answerTrade } from "@/lib/trade.functions";
import { TRADE_STATUS_LABEL } from "@/lib/game-data";
import { Button } from "@/components/ui/button";


export const Route = createFileRoute("/_authenticated/mail")({
  head: () => ({
    meta: [
      { title: "กล่องจดหมาย — SR Card Collection" },
      { name: "description", content: "ประกาศจากผู้พัฒนา ของขวัญจากเพื่อน และรางวัลที่รอรับ" },
      { property: "og:title", content: "กล่องจดหมาย" },
      { property: "og:description", content: "ประกาศ ของขวัญ และรางวัลจากผู้พัฒนา" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Mail,
});

function timeLeft(expires: string): string {
  const ms = new Date(expires).getTime() - Date.now();
  if (ms <= 0) return "หมดอายุ";
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  if (h >= 24) return `เหลือ ${Math.floor(h / 24)} วัน`;
  if (h > 0) return `เหลือ ${h} ชม. ${m} น.`;
  return `เหลือ ${m} นาที`;
}

function Mail() {
  const fn = useServerFn(getMail);
  const { data } = useQuery({ queryKey: ["mail"], queryFn: () => fn() });
  const read = useAction(useServerFn(readMail));
  const claim = useAction(useServerFn(claimMail), { success: (r) => `รับรางวัล: ${r.reward}` });
  const claimAll = useAction(useServerFn(claimAllMail), {
    success: (r) => `รับรางวัลทั้งหมด ${r.count} ฉบับ`,
  });
  const remove = useAction(useServerFn(deleteMail), { success: () => "ลบจดหมายแล้ว" });
  const answer = useAction(useServerFn(answerTrade), { success: (r) => r.text });


  const mails = data ?? [];
  const unread = mails.filter((m) => !m.read && !m.expired).length;
  const claimable = mails.filter((m) => m.hasReward && !m.claimed && !m.expired).length;

  return (
    <div className="space-y-4">
      <div className="flex items-end justify-between">
        <div>
          <h1 className="text-xl font-extrabold">กล่องจดหมาย</h1>
          <p className="text-[11px] text-muted-foreground">
            ยังไม่ได้อ่าน {unread} ฉบับ · รอรับรางวัล {claimable} ฉบับ
          </p>
        </div>
        <Button
          size="sm"
          className="font-bold"
          disabled={claimable === 0 || claimAll.isPending}
          onClick={() => claimAll.mutate(undefined as never)}
        >
          รับทั้งหมด
        </Button>
      </div>

      {mails.length === 0 && (
        <p className="panel p-6 text-center text-sm text-muted-foreground">ยังไม่มีข้อความ</p>
      )}

      {mails.map((m) => (
        <div
          key={m.id}
          className={`panel p-4 ${m.expired ? "opacity-60" : ""}`}
          onMouseEnter={() => !m.read && read.mutate({ mailId: m.id })}
        >
          <div className="flex items-start gap-2">
            <h2 className="flex-1 text-sm font-bold">
              {!m.read && !m.expired && <span className="mr-1 text-destructive">●</span>}
              {m.kind === "announcement" ? "📢 " : "🎁 "}
              {m.title}
            </h2>
            <span className="text-[10px] text-muted-foreground">
              {new Date(m.created_at).toLocaleDateString("th-TH")}
            </span>
          </div>
          <p className="mt-0.5 text-[10px] text-muted-foreground">จาก: {m.sender}</p>
          <p className="mt-1 text-xs whitespace-pre-wrap text-muted-foreground">{m.body}</p>

          {m.hasReward && (
            <p className="mt-2 text-[11px] font-bold text-gold">รางวัล: {m.rewardText}</p>
          )}
          {m.expires_at && (
            <p className="mt-1 text-[10px] text-muted-foreground">
              {m.expired ? "❌ หมดอายุ — ไม่สามารถรับรางวัลได้" : `⏳ ${timeLeft(m.expires_at)}`}
            </p>
          )}

          <div className="mt-3 flex flex-wrap gap-2">
            {m.trade &&
              (m.trade.status === "pending" && !m.expired ? (
                <>
                  <Button
                    size="sm"
                    className="font-bold"
                    disabled={answer.isPending}
                    onClick={() => answer.mutate({ tradeId: m.trade!.id, accept: true })}
                  >
                    <span className="inline-flex items-center gap-1">✅ ตกลงซื้อ ({m.trade.price} <img src="https://i.postimg.cc/TwMgX57z/file-0000000066508211bc3473ead4535672.png" className="h-3.5 w-3.5 object-contain" alt="SR" />)</span>
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={answer.isPending}
                    onClick={() => answer.mutate({ tradeId: m.trade!.id, accept: false })}
                  >
                    ❌ ปฏิเสธ
                  </Button>
                </>
              ) : (
                <span className="self-center text-[11px] font-bold text-muted-foreground">
                  สถานะคำขอ: {TRADE_STATUS_LABEL[m.trade.status] ?? m.trade.status}
                </span>
              ))}

            {m.hasReward && (
              <Button
                size="sm"
                className="font-bold"
                disabled={m.claimed || m.expired || claim.isPending}
                onClick={() => claim.mutate({ mailId: m.id })}
              >
                {m.expired ? "หมดอายุ" : m.claimed ? "รับรางวัลแล้ว" : "รับรางวัล"}
              </Button>
            )}
            {(m.read || m.expired) && (
              <Button
                size="sm"
                variant="secondary"
                disabled={remove.isPending}
                onClick={() => remove.mutate({ mailId: m.id })}
              >
                ลบ
              </Button>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
