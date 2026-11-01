import { ONLINE_REWARD_INTERVAL } from "./game-data";

export type OnlineRewardAction = "init" | "wait" | "award";

/**
 * ตัดสินใจฝั่ง server ว่าจะมอบ Online Reward หรือไม่
 * - init   : ยังไม่เคยรับ → เริ่มจับเวลาใหม่ (ยังไม่ให้แต้ม)
 * - wait   : ออนไลน์ยังไม่ครบ 4 นาที 20 วินาทีนับจากรอบล่าสุด
 * - award  : ครบเวลาแล้ว → มอบรางวัล
 * ผู้เล่นต้องออนไลน์ (เปิดหน้าเว็บค้างไว้) จึงจะกดรับผ่านตัวนับได้
 * ปิดเว็บ/ออกจากระบบแล้วไม่มีตัวนับร้องขอ จึงไม่สะสมเวลาเพิ่ม
 */
export function onlineRewardDecision(
  lastIso: string | null,
  nowMs: number,
): { action: OnlineRewardAction; remainingSec: number } {
  if (!lastIso) return { action: "init", remainingSec: ONLINE_REWARD_INTERVAL };
  const elapsed = (nowMs - new Date(lastIso).getTime()) / 1000;
  if (elapsed < 0) return { action: "wait", remainingSec: ONLINE_REWARD_INTERVAL };
  if (elapsed < ONLINE_REWARD_INTERVAL) {
    return { action: "wait", remainingSec: Math.ceil(ONLINE_REWARD_INTERVAL - elapsed) };
  }
  return { action: "award", remainingSec: ONLINE_REWARD_INTERVAL };
}
