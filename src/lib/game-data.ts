export type Rarity = "R" | "SR" | "SSR" | "UR" | "LSR" | "MSR";

export const RARITIES: Rarity[] = ["R", "SR", "SSR", "UR", "LSR", "MSR"];

export const RARITY_LABEL: Record<Rarity, string> = {
  R: "Rare",
  SR: "Super Rare",
  SSR: "Special Super Rare",
  UR: "Ultra Rare",
  LSR: "Legendary Super Rare",
  MSR: "Mythic Super Rare",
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
  };

export const TIERS = [
  { min: 0, max: 15, name: "Beginner Collector" },
  { min: 16, max: 27, name: "Advanced Collector" },
  { min: 28, max: 40, name: "Expert Collector" },
  { min: 41, max: 50, name: "Elite Collector" },
  { min: 51, max: 64, name: "Legend Collector" },
  { min: 65, max: 65, name: "Master Collector" },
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
  { key: "final", need: 65, reward: "Master Collector Badge + เปิดฟรี 10 ครั้ง" },
];

export const TOTAL_CARDS = 65;
