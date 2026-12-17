import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { claimOnlineReward } from "@/lib/game.functions";
import { ONLINE_REWARD_INTERVAL, ONLINE_REWARD_POINTS } from "@/lib/game-data";

type OnlineResult = { awarded: boolean; points: number; remaining: number };

/** ตัวนับเวลาถอยหลัง Online Reward — อยู่บนแถบบน จึงนับต่อได้ทุกหน้าในเว็บ */
export function OnlineReward() {
  const qc = useQueryClient();
  const fn = useServerFn(claimOnlineReward);
  const [left, setLeft] = useState(ONLINE_REWARD_INTERVAL);
  const busy = useRef(false);

  useEffect(() => {
    const t = setInterval(() => setLeft((v) => (v > 0 ? v - 1 : 0)), 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (left > 0 || busy.current) return;
    busy.current = true;
    fn()
      .then((r: OnlineResult) => {
        busy.current = false;
        if (r.awarded) {
          toast.success(`🎁 ส่งรางวัลออนไลน์ ${r.points} SR Point เข้ากล่องจดหมายแล้ว! (มีเวลารับ 4 นาที)`);
          // รีเฟรชกล่องจดหมายและตัวเลขจุดแดงแจ้งเตือนทันที
          qc.invalidateQueries({ queryKey: ["mail"] });
          qc.invalidateQueries({ queryKey: ["state"] });
        }
        setLeft(Math.max(1, r.remaining));
      })
      .catch(() => {
        busy.current = false;
        setLeft(15);
      });
  }, [left, fn, qc]);

  const label = `${String(Math.floor(left / 60)).padStart(2, "0")}:${String(left % 60).padStart(2, "0")}`;

  return (
    <span
      className={`rounded-full px-2 py-1 text-[11px] font-semibold ${
        left === 0 ? "animate-glow bg-gold/20 text-gold" : "bg-surface-2 text-gold"
      }`}
      title={`ออนไลน์ครบทุก 4:20 นาที รับ ${ONLINE_REWARD_POINTS} SR Point ทางจดหมาย (มีเวลารับ 4 นาที)`}
    >
      🎁 {label}
    </span>
  );
}
