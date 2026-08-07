import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Rarity } from "./game-data";

export const getTradeState = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const t = await import("./trade.server");
    return await t.loadTradeState(context.userId);
  });

export const lookupFriend = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { friendId: number }) => data)
  .handler(async ({ data }) => {
    const t = await import("./trade.server");
    return await t.findByFriendId(data.friendId);
  });

export const offerTrade = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { cardId: string; friendId: number }) => data)
  .handler(async ({ data, context }) => {
    const g = await import("./game.server");
    const t = await import("./trade.server");
    await g.assertNotBanned(context.userId);
    const r = await t.createTrade(context.userId, data.cardId, data.friendId);
    return { ok: true, text: `ส่งคำขอขายให้ ${r.buyer} แล้ว (${r.price} SR Point)` };
  });

export const answerTrade = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { tradeId: string; accept: boolean }) => data)
  .handler(async ({ data, context }) => {
    const t = await import("./trade.server");
    return await t.respondTrade(context.userId, data.tradeId, data.accept);
  });

/** ===== ผู้พัฒนา ===== */
export const devTradeOverview = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { search?: string }) => data)
  .handler(async ({ data, context }) => {
    const g = await import("./game.server");
    const t = await import("./trade.server");
    await g.requireDeveloper(context.userId);
    return await t.devTradeOverview(data.search);
  });

export const devSetTradeSettings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (data: {
      enabled?: boolean;
      notify?: boolean;
      daily_sell_limit?: number;
      daily_buy_limit?: number;
      expire_hours?: number;
      prices?: Partial<Record<Rarity, number>>;
    }) => data,
  )
  .handler(async ({ data, context }) => {
    const g = await import("./game.server");
    const t = await import("./trade.server");
    await g.requireDeveloper(context.userId);
    const next = await t.saveTradeSettings(data as never);
    await g.devLog(context.userId, "trade_settings", { ...data });
    return next;
  });

export const devCancelTrade = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { tradeId: string }) => data)
  .handler(async ({ data, context }) => {
    const g = await import("./game.server");
    const t = await import("./trade.server");
    await g.requireDeveloper(context.userId);
    await t.devCancelTrade(data.tradeId);
    await g.devLog(context.userId, "trade_cancel", { trade: data.tradeId });
    return { ok: true };
  });

export const devResetTrades = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const g = await import("./game.server");
    const t = await import("./trade.server");
    await g.requireDeveloper(context.userId);
    await t.devResetTradeHistory();
    await g.devLog(context.userId, "trade_reset", {});
    return { ok: true };
  });
