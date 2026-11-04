/** ===== Season Pass — ข้อมูลกลาง (รางวัลเริ่มต้น 60 ขั้น + คลังภารกิจรายวัน) ===== */

export type SeasonRewardType = "points" | "jigsaw" | "fragments" | "opens" | "ssr_card";

export const SEASON_EXP_PER_TIER = 30;
export const SEASON_TOTAL_EXP = SEASON_EXP_PER_TIER * 30; // 900
export const SEASON_TIER_COUNT = 30;

/** รางวัล FREE PASS ขั้น 1-30 (ค่าเริ่มต้นของซีซันใหม่) */
export const DEFAULT_FREE_REWARDS: [tier: number, type: SeasonRewardType, amount: number][] = [
  [1, "points", 30], [2, "jigsaw", 10], [3, "fragments", 5], [4, "opens", 1], [5, "points", 40],
  [6, "jigsaw", 15], [7, "fragments", 5], [8, "opens", 1], [9, "points", 40], [10, "fragments", 10],
  [11, "points", 50], [12, "jigsaw", 20], [13, "opens", 1], [14, "fragments", 10], [15, "points", 60],
  [16, "jigsaw", 20], [17, "fragments", 10], [18, "opens", 1], [19, "points", 70], [20, "fragments", 10],
  [21, "points", 80], [22, "jigsaw", 30], [23, "opens", 2], [24, "fragments", 15], [25, "points", 100],
  [26, "jigsaw", 40], [27, "fragments", 15], [28, "opens", 2], [29, "points", 120], [30, "opens", 3],
];

/** รางวัล SPECIAL PASS ขั้น 1-30 (SSR Limited ประจำซีซันที่ขั้น 10 / 20 / 30) */
export const DEFAULT_SPECIAL_REWARDS: [tier: number, type: SeasonRewardType, amount: number][] = [
  [1, "points", 40], [2, "jigsaw", 15], [3, "fragments", 10], [4, "opens", 1], [5, "points", 50],
  [6, "jigsaw", 20], [7, "fragments", 10], [8, "opens", 1], [9, "points", 60], [10, "ssr_card", 1],
  [11, "jigsaw", 20], [12, "fragments", 15], [13, "points", 60], [14, "opens", 1], [15, "points", 70],
  [16, "jigsaw", 25], [17, "fragments", 15], [18, "opens", 1], [19, "points", 80], [20, "ssr_card", 2],
  [21, "jigsaw", 25], [22, "fragments", 15], [23, "points", 80], [24, "opens", 1], [25, "points", 90],
  [26, "jigsaw", 30], [27, "fragments", 20], [28, "opens", 1], [29, "points", 100], [30, "ssr_card", 3],
];

export const REWARD_TYPE_LABEL: Record<SeasonRewardType, string> = {
  points: "SR Point",
  jigsaw: "Jigsaw",
  fragments: "Fragment",
  opens: "ตั๋วเปิดการ์ด",
  ssr_card: "SSR Limited",
};

export const REWARD_TYPE_ICON: Record<SeasonRewardType, string> = {
  points: "⭐",
  jigsaw: "🧩",
  fragments: "💎",
  opens: "🎟️",
  ssr_card: "🃏",
};

/** ===== คลังภารกิจรายวัน (สุ่ม 12 ข้อ/วัน จาก 18 ข้อ, รวม ~90 EXP/วัน) =====
 * kind อ้างอิง activity_log ของระบบเดิมทั้งหมด — ตรวจจาก Backend ทุกครั้ง
 */
export type SeasonMission = {
  key: string;
  icon: string;
  label: string;
  exp: number;
  kinds: string[];
  need: number;
};

export const MISSION_POOL: SeasonMission[] = [
  { key: "login", icon: "🔑", label: "เข้าเยี่ยมชมหน้า Season Pass", exp: 5, kinds: ["visit_season"], need: 1 },
  { key: "open1", icon: "🎴", label: "เปิดการ์ด 1 ครั้ง", exp: 5, kinds: ["open"], need: 1 },
  { key: "open3", icon: "🎴", label: "เปิดการ์ด 3 ครั้ง", exp: 10, kinds: ["open"], need: 3 },
  { key: "open5", icon: "🎴", label: "เปิดการ์ด 5 ครั้ง", exp: 10, kinds: ["open"], need: 5 },
  { key: "online", icon: "🎁", label: "รับ Online Reward 1 ครั้ง", exp: 5, kinds: ["online_reward"], need: 1 },
  { key: "dim", icon: "🌌", label: "สุ่ม Dimension Breaker 1 ครั้ง", exp: 10, kinds: ["db_card"], need: 1 },
  { key: "royale", icon: "🎰", label: "สุ่ม Lucky Royale 1 ครั้ง", exp: 10, kinds: ["lucky_royale"], need: 1 },
  { key: "jigd", icon: "🧩", label: "รับ Jigsaw รายวัน 1 ครั้ง", exp: 5, kinds: ["jigsaw_daily"], need: 1 },
  { key: "jigx", icon: "🧩", label: "แลก Jigsaw เป็น SR Point 1 ครั้ง", exp: 5, kinds: ["jigsaw_exchange"], need: 1 },
  { key: "gift", icon: "💌", label: "ส่งของขวัญ / โอนแต้ม / ตั้งขายการ์ด 1 ครั้ง", exp: 10, kinds: ["gift_sent", "transfer_create", "transfer_use", "trade_offer"], need: 1 },
  { key: "rank", icon: "🏆", label: "เปิดดูหน้าอันดับนักสะสม 1 ครั้ง", exp: 5, kinds: ["visit_ranking"], need: 1 },
  { key: "col", icon: "📖", label: "เปิดตรวจสมุดสะสมของตนเอง 1 ครั้ง", exp: 5, kinds: ["visit_collection"], need: 1 },
  { key: "shop", icon: "🛒", label: "ซื้อสินค้าในร้านค้า 1 ครั้ง", exp: 10, kinds: ["shop"], need: 1 },
  { key: "mail", icon: "✉️", label: "รับรางวัลจากกล่องจดหมาย 1 ครั้ง", exp: 5, kinds: ["mail_claim"], need: 1 },
  { key: "redeem", icon: "🎫", label: "ใช้โค้ดกิจกรรม 1 ครั้ง", exp: 10, kinds: ["redeem"], need: 1 },
  { key: "frag", icon: "💎", label: "แลก Fragment เป็นการ์ด 1 ครั้ง", exp: 10, kinds: ["exchange"], need: 1 },
  { key: "trade", icon: "🤝", label: "ซื้อการ์ดจากตลาดซื้อขาย 1 ครั้ง", exp: 10, kinds: ["trade_buy"], need: 1 },
  { key: "bg", icon: "🖼️", label: "ซื้อพื้นหลังโปรไฟล์ 1 ครั้ง", exp: 10, kinds: ["buy_background"], need: 1 },
];

/** สุ่มภารกิจ 12 ข้อของวันนั้น — deterministic ตามวันที่ (ทุกคนได้ชุดเดียวกันต่อวัน) */
export function dailyMissions(date: string): SeasonMission[] {
  let h = 2166136261;
  for (const c of date) {
    h ^= c.charCodeAt(0);
    h = Math.imul(h, 16777619) >>> 0;
  }
  const rng = () => {
    h = (Math.imul(h, 1103515245) + 12345) >>> 0;
    return h / 4294967296;
  };
  const arr = [...MISSION_POOL];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j]!, arr[i]!];
  }
  return arr.slice(0, 12);
}
