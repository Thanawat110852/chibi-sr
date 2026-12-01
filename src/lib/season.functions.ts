/** ===== Season Pass — ฟังก์ชันฝั่งผู้เล่น + ผู้พัฒนา =====
 * ทุกการรับรางวัล/ซื้อพาส ตรวจจาก Backend (season.server) ทั้งหมด
 */
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/* ---------- ผู้เล่น ---------- */

export const getPage = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const g = await import("./game.server");
    const s = await import("./season.server");
    await g.assertNotBanned(context.userId);
    await s.logVisit(context.userId, "visit_season");
    return await s.seasonPageState(context.userId);
  });

export const getSummary = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const s = await import("./season.server");
    return await s.seasonSummary(context.userId);
  });

export const getOwnedLimitedCards = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const s = await import("./season.server");
    return await s.ownedLimitedCardsForUser(context.userId);
  });

export const buySpecialPass = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const g = await import("./game.server");
    const s = await import("./season.server");
    await g.assertNotBanned(context.userId);
    return await s.buySpecialPass(context.userId);
  });

export const claimReward = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { track: "free" | "special"; tier: number }) => data)
  .handler(async ({ data, context }) => {
    const g = await import("./game.server");
    const s = await import("./season.server");
    await g.assertNotBanned(context.userId);
    return await s.claimSeasonReward(context.userId, data.track, data.tier);
  });

export const claimMission = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { key: string }) => data)
  .handler(async ({ data, context }) => {
    const g = await import("./game.server");
    const s = await import("./season.server");
    await g.assertNotBanned(context.userId);
    return await s.claimSeasonMission(context.userId, data.key);
  });

/* ---------- ผู้พัฒนา (requireDeveloper) ---------- */

export const devSeason = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const g = await import("./game.server");
    const s = await import("./season.server");
    await g.requireDeveloper(context.userId);
    return await s.devSeasonData();
  });

export const devSaveSeason = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (data: {
      id?: string;
      name: string;
      description?: string;
      starts_at: string;
      ends_at: string;
      status: string;
      pass_price?: number;
    }) => data,
  )
  .handler(async ({ data, context }) => {
    const g = await import("./game.server");
    const s = await import("./season.server");
    await g.requireDeveloper(context.userId);
    const r = await s.devSaveSeason(data);
    await g.devLog(context.userId, "season_save", { id: r.id, status: data.status });
    return r;
  });

export const devSeedSeason = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { seasonId: string }) => data)
  .handler(async ({ data, context }) => {
    const g = await import("./game.server");
    const s = await import("./season.server");
    await g.requireDeveloper(context.userId);
    const r = await s.devSeedSeason(data.seasonId);
    await g.devLog(context.userId, "season_seed", { season: data.seasonId });
    return r;
  });

export const devSaveSeasonCard = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (data: {
      season_id: string;
      slot: number;
      character_name: string;
      card_name: string;
      description?: string;
      image_url?: string;
      hologram_style?: string;
    }) => data,
  )
  .handler(async ({ data, context }) => {
    const g = await import("./game.server");
    const s = await import("./season.server");
    await g.requireDeveloper(context.userId);
    const r = await s.devSaveSeasonCard(data);
    await g.devLog(context.userId, "season_card_save", { slot: data.slot });
    return r;
  });

export const devSaveReward = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (data: {
      season_id: string;
      track: "free" | "special";
      tier: number;
      reward_type: string;
      reward_amount: number;
    }) => data,
  )
  .handler(async ({ data, context }) => {
    const g = await import("./game.server");
    const s = await import("./season.server");
    await g.requireDeveloper(context.userId);
    const r = await s.devSaveReward(data as never);
    await g.devLog(context.userId, "season_reward_save", { ...data });
    return r;
  });

export const devAddSeasonExp = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { userId: string; amount: number }) => data)
  .handler(async ({ data, context }) => {
    const g = await import("./game.server");
    const s = await import("./season.server");
    await g.requireDeveloper(context.userId);
    const r = await s.devAddSeasonExp(data.userId, data.amount);
    await g.devLog(context.userId, "season_add_exp", { ...data });
    return r;
  });
