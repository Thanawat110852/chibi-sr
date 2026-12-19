export type Rarity = "R" | "SR" | "SSR" | "UR" | "LSR" | "MSR" | "TSR" | "OSR";

export const RARITIES: Rarity[] = ["R", "SR", "SSR", "UR", "LSR", "MSR", "TSR", "OSR"];

export const RARITY_LABEL: Record<Rarity, string> = {
  R: "Rare",
  SR: "Super Rare",
  SSR: "Special Super Rare",
  UR: "Ultra Rare",
  LSR: "Legendary Super Rare",
  MSR: "Mythic Super Rare",
  TSR: "Transcendent Super Rare",
  OSR: "Origin Super Rare",
};

export const RARITY_STYLE: Record<Rarity, { text: string; ring: string; glow: string; bg: string }> =
  {
    R: { text: "text-r", ring: "ring-r/50", glow: "shadow-[0_0_20px_-6px_var(--r)]", bg: "bg-r/15" },
    SR: {
      text: "text-sr",
      ring: "ring-sr/60",
      glow: "shadow-[0_0_26px_-6px_var(--sr)]",
      bg: "bg-sr/15",
    },
    SSR: {
      text: "text-ssr",
      ring: "ring-ssr/70",
      glow: "shadow-[0_0_30px_-4px_var(--ssr)]",
      bg: "bg-ssr/15",
    },
    UR: {
      text: "text-ur",
      ring: "ring-ur/70",
      glow: "shadow-[0_0_34px_-4px_var(--ur)]",
      bg: "bg-ur/15",
    },
    LSR: {
      text: "text-lsr",
      ring: "ring-lsr/80",
      glow: "shadow-[0_0_38px_-2px_var(--lsr)]",
      bg: "bg-lsr/15",
    },
    MSR: {
      text: "text-msr",
      ring: "ring-msr/90",
      glow: "shadow-[0_0_44px_0_var(--msr)]",
      bg: "bg-msr/20",
    },
    TSR: {
      text: "text-tsr",
      ring: "ring-tsr/90",
      glow: "shadow-[0_0_50px_0_var(--tsr)]",
      bg: "bg-tsr/20",
    },
    OSR: {
      text: "text-osr",
      ring: "ring-osr/90",
      glow: "shadow-[0_0_60px_2px_var(--osr)]",
      bg: "bg-osr/25",
    },
  };

export const TOTAL_CARDS = 300;

/** ===== UPDATE 5.0 — Dimension Breaker ===== */
export const DB_TOTAL = 100;

/** น้ำหนักการสุ่มระดับ DB-1 … DB-5 */
export const DB_TIER_WEIGHT = [45, 30, 15, 8, 2];

export const DB_TIERS = [
  { tier: 1, name: "DB-1 Rift", style: RARITY_STYLE.R },
  { tier: 2, name: "DB-2 Gate", style: RARITY_STYLE.SSR },
  { tier: 3, name: "DB-3 Vortex", style: RARITY_STYLE.UR },
  { tier: 4, name: "DB-4 Legend", style: RARITY_STYLE.LSR },
  { tier: 5, name: "DB-5 Mythic", style: RARITY_STYLE.OSR },
] as const;

export function dbTierStyle(tier: number) {
  return (DB_TIERS.find((t) => t.tier === tier) ?? DB_TIERS[0]).style;
}

export const TIERS = [
  { min: 0, max: 15, name: "Beginner Collector" },
  { min: 16, max: 27, name: "Advanced Collector" },
  { min: 28, max: 40, name: "Expert Collector" },
  { min: 41, max: 50, name: "Elite Collector" },
  { min: 51, max: 79, name: "Legend Collector" },
  { min: 80, max: 80, name: "Master Collector" },
];

export function tierName(unique: number): string {
  const t = TIERS.find((x) => unique >= x.min && unique <= x.max);
  return t ? t.name : "Beginner Collector";
}

export const MISSIONS = [
  { key: "m1", need: 15, reward: "เปิดฟรี 2 ครั้ง" },
  { key: "m2", need: 27, reward: "เปิดฟรี 3 ครั้ง" },
  { key: "m3", need: 40, reward: "MSR Special Pack 1 ครั้ง" },
  { key: "m4", need: 50, reward: "เปิดฟรี 6-7 ครั้ง (สุ่ม)" },
  { key: "final", need: TOTAL_CARDS, reward: "Master Collector Badge + เปิดฟรี 10 ครั้ง" },
];

/** ตราสัญลักษณ์ทั้งหมด (Badge System) */
export const BADGES = [
  { key: "first_open", icon: "🎴", name: "First Open", how: "เปิดการ์ดครั้งแรก" },
  { key: "rare_hunter", icon: "🏹", name: "Rare Hunter", how: "สะสมการ์ดระดับ R ครบทุกใบ" },
  { key: "mythic_owner", icon: "💠", name: "Mythic Owner", how: "ได้รับการ์ดระดับ MSR" },
  { key: "transcendent", icon: "🕊️", name: "Transcendent", how: "ได้รับการ์ดระดับ TSR" },
  { key: "origin_master", icon: "🌌", name: "Origin Master", how: "ได้รับการ์ดระดับ OSR" },
  { key: "master_collector", icon: "🏅", name: "Master Collector", how: `สะสมครบ ${TOTAL_CARDS} ใบ` },
  { key: "first_discovery", icon: "🔎", name: "First Discovery", how: "ค้นพบการ์ดหายากเป็นคนแรก" },
] as const;

export type BadgeKey = (typeof BADGES)[number]["key"];

/** ฉายาผู้เล่น — เลือกอันแรกที่ผู้เล่นปลดล็อกได้ (สูงสุดก่อน) */
export const TITLE_RULES: { badge: BadgeKey; title: string }[] = [
  { badge: "origin_master", title: "Origin Seeker" },
  { badge: "master_collector", title: "Legend Collector" },
  { badge: "transcendent", title: "Transcendent One" },
  { badge: "mythic_owner", title: "Mythic Owner" },
  { badge: "first_discovery", title: "First Discovery" },
  { badge: "rare_hunter", title: "Rare Hunter" },
  { badge: "first_open", title: "Card Hunter" },
];

export function titleFromBadges(badges: string[]): string {
  const hit = TITLE_RULES.find((t) => badges.includes(t.badge));
  return hit ? hit.title : "Rookie Collector";
}

export const ONLINE_RANKS = [
  { rank: 1, name: "Novice", min: 0, max: 299 },
  { rank: 2, name: "Apprentice", min: 300, max: 599 },
  { rank: 3, name: "Knight", min: 600, max: 899 },
  { rank: 4, name: "Elite", min: 900, max: 1199 },
  { rank: 5, name: "Champion", min: 1200, max: 1499 },
  { rank: 6, name: "Master", min: 1500, max: 1799 },
  { rank: 7, name: "Grandmaster", min: 1800, max: 2099 },
  { rank: 8, name: "Mythic", min: 2100, max: 2399 },
  { rank: 9, name: "Immortal", min: 2400, max: 2699 },
  { rank: 10, name: "Eternal Legend", min: 2700, max: 3000 },
] as const;

export function onlineRank(points: number) {
  const safe = Math.max(0, Math.min(3000, Math.floor(points)));
  return ONLINE_RANKS.find((item) => safe >= item.min && safe <= item.max) ?? ONLINE_RANKS[0];
}

export function formatOnlineDuration(seconds: number) {
  const safe = Math.max(0, Math.floor(seconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  return `${hours} ชั่วโมง ${minutes} นาที`;
}

/** ระดับการ์ดที่ประกาศ Discovery เมื่อมีคนค้นพบเป็นคนแรก */
export const DISCOVERY_RARITIES: Rarity[] = ["LSR", "MSR", "TSR", "OSR"];

/** Jigsaw: 2 ชิ้น = 1 SR Point */
export const JIGSAW_PER_POINT = 2;

/** ตัวเลือกเวลาหมดอายุจดหมาย (นาที) */
export const MAIL_EXPIRY_OPTIONS = [
  { key: "30m", label: "30 นาที", minutes: 30 },
  { key: "1h", label: "1 ชั่วโมง", minutes: 60 },
  { key: "6h", label: "6 ชั่วโมง", minutes: 360 },
  { key: "24h", label: "24 ชั่วโมง", minutes: 1440 },
  { key: "7d", label: "7 วัน", minutes: 10080 },
  { key: "30d", label: "30 วัน", minutes: 43200 },
  { key: "never", label: "ไม่หมดอายุ", minutes: 0 },
];

/** ราคาเพิ่ม 15% เมื่อซื้อเป็นของขวัญให้เพื่อน */
export const GIFT_MARKUP = 1.15;

export function giftPrice(price: number) {
  return Math.ceil(price * GIFT_MARKUP);
}

export const LIMIT_PERIODS = [
  { key: "none", label: "ไม่จำกัด" },
  { key: "day", label: "ต่อวัน" },
  { key: "week", label: "ต่อสัปดาห์" },
  { key: "month", label: "ต่อเดือน" },
];


/** ===== UPDATE 5.5 — Direct Card Trading ===== */
/** ราคาตลาดกลางของแต่ละระดับ (ผู้ขายตั้งราคาเองไม่ได้) */
export const MARKET_PRICE_DEFAULT: Record<Rarity, number> = {
  R: 20,
  SR: 40,
  SSR: 70,
  UR: 100,
  LSR: 140,
  MSR: 220,
  TSR: 400,
  OSR: 700,
};

export const TRADE_STATUS_LABEL: Record<string, string> = {
  pending: "รออนุมัติ",
  completed: "สำเร็จ",
  rejected: "ปฏิเสธ",
  expired: "หมดอายุ",
  cancelled: "ยกเลิก",
  reverted: "ยกเลิกโดยผู้พัฒนา",
};

/** ===== UPDATE 7.5.5 — Dimension Breaker Improvement ===== */
export const DB_DISCOVERY_BONUS_DEFAULT: Record<number, number> = {
  1: 50,
  2: 100,
  3: 150,
  4: 200,
  5: 250,
};

export const DB_DUP_FRAGMENTS_DEFAULT = 30;
export const DB_DUP_JIGSAW_DEFAULT = 20;

/** ===== สีพื้นหลังของแอป (บันทึกตามบัญชีผู้เล่น) ===== */
export const APP_THEMES = [
  { key: "classic", label: "ม่วงแฟนตาซี", swatch: "linear-gradient(135deg,#2a1a4d,#6d28d9)" },
  { key: "pink", label: "พาสเทลชมพู", swatch: "linear-gradient(135deg,#fbd3e2,#fda4c4)" },
  { key: "mint", label: "พาสเทลมินต์", swatch: "linear-gradient(135deg,#d2f5e5,#7fd8b0)" },
  { key: "blue", label: "พาสเทลฟ้า", swatch: "linear-gradient(135deg,#d4e8fb,#8ec2f0)" },
] as const;

/** ===== Online Reward — ออนไลน์ครบทุก 4:20 นาที รับ 30 SR Point ===== */
export const ONLINE_REWARD_INTERVAL = 260; // วินาที (4 นาที 20 วินาที)
export const ONLINE_REWARD_POINTS = 30;
