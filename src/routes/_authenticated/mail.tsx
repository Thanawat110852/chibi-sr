import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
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

function formatTimeLeft(expires: string, currentNow: number) {
  const ms = new Date(expires).getTime() - currentNow;
  if (ms <= 0) return { text: "หมดอายุ", isExpired: true };
  const s = Math.floor((ms % 60000) / 1000);
  const m = Math.floor((ms % 3600000) / 60000);
  const h = Math.floor(ms / 3600000);
  if (h >= 24) return { text: `เหลือ ${Math.floor(h / 24)} วัน`, isExpired: false };
  if (h > 0) return { text: `เหลือ ${h} ชม. ${m} น.`, isExpired: false };
  return {
    text: `เหลือ ${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")} นาที`,
    isExpired: false,
  };
}

function Mail() {
  const [now, setNow] = useState(Date.now());

  // ตัวนับเวลาแบบเรียลไทม์ทุก 1 วินาที
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const fn = useServerFn(getMail);
  const { data } = useQuery({ queryKey: ["mail"], queryFn: () => fn() });
  const read = useAction(useServerFn(readMail));
  const claim = useAction(useServerFn(claimMail), { success: (r) => `รับรางวัล: ${r.reward}` });
  const claimAll = useAction(useServerFn(claimAllMail), {
    success: (r) => `รับรางวัลทั้งหมด ${r.count} ฉบับ`,
  });
  const remove = useAction(useServerFn(deleteMail), { success: () => "ลบจดหมายแล้ว" });
  const answer = useAction(useServerFn(answerTrade), { success: (r) => r.text });

  // กรองจดหมาย: ถ้าเป็นจดหมายที่มีกำหนดเวลาและหมดอายุไปแล้ว (ไม่ได้กดรับภายใน 4 นาที) จะหายไปทันที
  const mails = (data ?? []).filter((m) => {
    if (m.expires_at && new Date(m.expires_at).getTime() <= now && !m.claimed) {
      return false;
    }
    return true;
  });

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

      {mails.map((m) => {
        const timeInfo = m.expires_at ? formatTimeLeft(m.expires_at, now) : null;
        const isExpiredNow = m.expired || (timeInfo?.isExpired ?? false);

        return (
          <div
            key={m.id}
            className={`panel p-4 ${isExpiredNow ? "opacity-60" : ""}`}
            onMouseEnter={() => !m.read && read.mutate({ mailId: m.id })}
          >
            <div className="flex items-start gap-2">
              <h2 className="flex-1 text-sm font-bold">
                {!m.read && !isExpiredNow && <span className="mr-1 text-destructive">●</span>}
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
                {isExpiredNow ? "❌ หมดอายุ — ไม่สามารถรับรางวัลได้" : `⏳ ${timeInfo?.text}`}
              </p>
            )}

            <div className="mt-3 flex flex-wrap gap-2">
              {m.trade &&
                (m.trade.status === "pending" && !isExpiredNow ? (
                  <>
                    <Button
                      size="sm"
                      className="font-bold"
                      disabled={answer.isPending}
                      onClick={() => answer.mutate({ tradeId: m.trade!.id, accept: true })}
                    >
                      <span className="inline-flex items-center gap-1">
                        ✅ ตกลงซื้อ ({m.trade.price}{" "}
                        <img
                          src="https://i.postimg.cc/TwMgX57z/file-0000000066508211bc3473ead4535672.png"
                          className="h-3.5 w-3.5 object-contain"
                          alt="SR"
                        />
                        )
                      </span>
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
                  disabled={m.claimed || isExpiredNow || claim.isPending}
                  onClick={() => claim.mutate({ mailId: m.id })}
                >
                  {isExpiredNow ? "หมดอายุ" : m.claimed ? "รับรางวัลแล้ว" : "รับรางวัล"}
                </Button>
              )}
              {(m.read || isExpiredNow) && (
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
        );
      })}
    </div>
  );
}
