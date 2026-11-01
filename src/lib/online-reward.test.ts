import { describe, expect, it } from "vitest";
import { ONLINE_REWARD_INTERVAL, ONLINE_REWARD_POINTS } from "./game-data";
import { onlineRewardDecision } from "./online-reward";

const NOW = new Date("2026-11-01T14:00:00Z").getTime();

describe("online reward", () => {
  it("แต้มรางวัล 30 SR Point ต่อรอบ 4 นาที 20 วินาที (260 วินาที)", () => {
    expect(ONLINE_REWARD_POINTS).toBe(30);
    expect(ONLINE_REWARD_INTERVAL).toBe(260);
  });

  it("ผู้เล่นครั้งแรกเริ่มจับเวลาโดยยังไม่ได้แต้ม", () => {
    expect(onlineRewardDecision(null, NOW).action).toBe("init");
  });

  it("ยังไม่ครบ 4:20 → ห้ามรับ และบอกเวลาที่เหลือ", () => {
    const last = new Date(NOW - 259_000).toISOString();
    expect(onlineRewardDecision(last, NOW)).toEqual({ action: "wait", remainingSec: 1 });
  });

  it("ครบ 4:20 พอดี → รับได้", () => {
    const last = new Date(NOW - 260_000).toISOString();
    expect(onlineRewardDecision(last, NOW).action).toBe("award");
  });
});
