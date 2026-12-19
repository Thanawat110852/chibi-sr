import { describe, expect, it } from "vitest";
import { formatOnlineDuration, onlineRank } from "./game-data";

describe("online rank", () => {
  it("uses the configured rank boundaries and caps at Eternal Legend", () => {
    expect(onlineRank(299)).toMatchObject({ rank: 1, name: "Novice" });
    expect(onlineRank(300)).toMatchObject({ rank: 2, name: "Apprentice" });
    expect(onlineRank(2700)).toMatchObject({ rank: 10, name: "Eternal Legend" });
    expect(onlineRank(5000)).toMatchObject({ rank: 10, name: "Eternal Legend" });
  });

  it("formats accumulated time as hours and whole minutes", () => {
    expect(formatOnlineDuration(68_999)).toBe("19 ชั่วโมง 9 นาที");
  });
});
