import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { OpenMode, Reward } from "./game.server";

export const getState = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const g = await import("./game.server");
    return await g.getGameState(context.userId);
  });

export const getGameState = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const g = await import("./game.server");
    return await g.getGameState(context.userId);
  });

export const openCard = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { mode: OpenMode }) => data)
  .handler(async ({ data, context }) => {
    const g = await import("./game.server");
    await g.assertNotBanned(context.userId);
    return await g.openCard(context.userId, data.mode);
  });

export const claimDailyJigsaw = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const g = await import("./game.server");
    await g.assertNotBanned(context.userId);
    return await g.claimDailyJigsaw(context.userId);
  });

export const claimOnlineReward = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const g = await import("./game.server");
    await g.assertNotBanned(context.userId);
    return await g.claimOnlineReward(context.userId);
  });

export const getDropRates = createServerFn({ method: "GET" }).handler(async () => {
  const g = await import("./game.server");
  return await g.getDropRates();
});

export const getJigsawRates = createServerFn({ method: "GET" }).handler(async () => {
  const g = await import("./game.server");
  return await g.getJigsawRates();
});

export const getRanking = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async () => {
    const g = await import("./game.server");
    return await g.getRanking();
  });

export const getCollection = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const g = await import("./game.server");
    return await g.getCollection(context.userId);
  });

export const getProfile = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const g = await import("./game.server");
    return await g.getProfile(context.userId);
  });

export const updateProfile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { displayName?: string; avatarUrl?: string | null }) => data)
  .handler(async ({ data, context }) => {
    const g = await import("./game.server");
    return await g.updateProfile(context.userId, data);
  });

export const getMissions = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const g = await import("./game.server");
    return await g.getMissions(context.userId);
  });

export const claimMission = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { missionId: string }) => data)
  .handler(async ({ data, context }) => {
    const g = await import("./game.server");
    await g.assertNotBanned(context.userId);
    return await g.claimMission(context.userId, data.missionId);
  });

export const getShopItems = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const g = await import("./game.server");
    return await g.getShopItems(context.userId);
  });

export const purchase = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { code: string; friendId?: number | null }) => data)
  .handler(async ({ data, context }) => {
    const g = await import("./game.server");
    await g.assertNotBanned(context.userId);
    return await g.purchase(context.userId, data.code, data.friendId);
  });

export const redeemCode = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { code: string }) => data)
  .handler(async ({ data, context }) => {
    const g = await import("./game.server");
    await g.assertNotBanned(context.userId);
    return await g.redeemCode(context.userId, data.code);
  });

export const getMail = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const g = await import("./game.server");
    return await g.getMail(context.userId);
  });

export const claimMail = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { mailId: string }) => data)
  .handler(async ({ data, context }) => {
    const g = await import("./game.server");
    await g.assertNotBanned(context.userId);
    return await g.claimMail(context.userId, data.mailId);
  });

export const claimAllMail = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const g = await import("./game.server");
    await g.assertNotBanned(context.userId);
    return await g.claimAllMail(context.userId);
  });

export const getHourlyBuyback = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async () => {
    const g = await import("./game.server");
    return await g.getHourlyBuyback();
  });

export const sellHourlyCard = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { cardNo: number }) => data)
  .handler(async ({ data, context }) => {
    const g = await import("./game.server");
    await g.assertNotBanned(context.userId);
    return await g.sellHourlyCard(context.userId, data.cardNo);
  });

export const sellCard = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { userCardId: string; amount?: number }) => data)
  .handler(async ({ data, context }) => {
    const g = await import("./game.server");
    await g.assertNotBanned(context.userId);
    return await g.sellCard(context.userId, data.userCardId, data.amount ?? 1);
  });

export const sellAllDuplicates = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const g = await import("./game.server");
    await g.assertNotBanned(context.userId);
    return await g.sellAllDuplicates(context.userId);
  });

export const getAiMarketState = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const g = await import("./game.server");
    return await g.getAiMarketState(context.userId);
  });

export const negotiateAiSale = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { cardNo: number; askedPrice: number; pitchMessage: string }) => data)
  .handler(async ({ data, context }) => {
    const g = await import("./game.server");
    await g.assertNotBanned(context.userId);
    return await g.negotiateAiSale(context.userId, data.cardNo, data.askedPrice, data.pitchMessage);
  });

export const acceptAiCounter = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const g = await import("./game.server");
    await g.assertNotBanned(context.userId);
    return await g.acceptAiCounter(context.userId);
  });

export const createTradeListing = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { cardNo: number; price: number }) => data)
  .handler(async ({ data, context }) => {
    const g = await import("./game.server");
    await g.assertNotBanned(context.userId);
    return await g.createTradeListing(context.userId, data.cardNo, data.price);
  });

export const getActiveMarketListings = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const g = await import("./game.server");
    return await g.getActiveMarketListings(context.userId);
  });

export const cancelTradeListing = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { listingId: string }) => data)
  .handler(async ({ data, context }) => {
    const g = await import("./game.server");
    await g.assertNotBanned(context.userId);
    return await g.cancelTradeListing(context.userId, data.listingId);
  });

export const buyMarketListing = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { listingId: string }) => data)
  .handler(async ({ data, context }) => {
    const g = await import("./game.server");
    await g.assertNotBanned(context.userId);
    return await g.buyMarketListing(context.userId, data.listingId);
  });

export const getTradeHistory = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const g = await import("./game.server");
    return await g.getTradeHistory(context.userId);
  });

export const getFlashTrade = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const g = await import("./game.server");
    return await g.getFlashTrade(context.userId);
  });

export const acceptFlashTrade = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { offerId: string }) => data)
  .handler(async ({ data, context }) => {
    const g = await import("./game.server");
    await g.assertNotBanned(context.userId);
    return await g.acceptFlashTrade(context.userId, data.offerId);
  });

export const getDimensionBreakerState = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const g = await import("./game.server");
    return await g.getDimensionBreakerState(context.userId);
  });

export const pullDimensionBreaker = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { count: 1 | 10 }) => data)
  .handler(async ({ data, context }) => {
    const g = await import("./game.server");
    await g.assertNotBanned(context.userId);
    return await g.pullDimensionBreaker(context.userId, data.count);
  });

export const pullDiamondGacha = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { count: 1 | 10 }) => data)
  .handler(async ({ data, context }) => {
    const g = await import("./game.server");
    await g.assertNotBanned(context.userId);
    return await g.pullDiamondGacha(context.userId, data.count);
  });

export const sendFriendGift = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { friendId: number; reward: Reward; message?: string }) => data)
  .handler(async ({ data, context }) => {
    const g = await import("./game.server");
    await g.assertNotBanned(context.userId);
    return await g.sendFriendGift(context.userId, data.friendId, data.reward, data.message);
  });

export const createDirectTrade = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { friendId: number; offerCardNo: number; requestCardNo: number }) => data)
  .handler(async ({ data, context }) => {
    const g = await import("./game.server");
    await g.assertNotBanned(context.userId);
    return await g.createDirectTrade(
      context.userId,
      data.friendId,
      data.offerCardNo,
      data.requestCardNo,
    );
  });

export const getDirectTrades = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const g = await import("./game.server");
    return await g.getDirectTrades(context.userId);
  });

export const acceptDirectTrade = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { tradeId: string }) => data)
  .handler(async ({ data, context }) => {
    const g = await import("./game.server");
    await g.assertNotBanned(context.userId);
    return await g.acceptDirectTrade(context.userId, data.tradeId);
  });

export const cancelDirectTrade = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { tradeId: string }) => data)
  .handler(async ({ data, context }) => {
    const g = await import("./game.server");
    await g.assertNotBanned(context.userId);
    return await g.cancelDirectTrade(context.userId, data.tradeId);
  });

export const getLuckyWheelState = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const g = await import("./game.server");
    return await g.getLuckyWheelState(context.userId);
  });

export const spinLuckyWheel = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const g = await import("./game.server");
    await g.assertNotBanned(context.userId);
    return await g.spinLuckyWheel(context.userId);
  });

export const claimReferral = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { friendId: number }) => data)
  .handler(async ({ data, context }) => {
    const g = await import("./game.server");
    await g.assertNotBanned(context.userId);
    return await g.claimReferral(context.userId, data.friendId);
  });

export const getReferralStats = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const g = await import("./game.server");
    return await g.getReferralStats(context.userId);
  });

export const rollEmblem = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const g = await import("./game.server");
    return await g.rollSummoningEmblem(context.userId);
  });

export const claimEmblem = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { cardId: string }) => data)
  .handler(async ({ data, context }) => {
    const g = await import("./game.server");
    return await g.claimSummoningEmblem(context.userId, data.cardId);
  });

// ==================== API ห้องแชทรวมโลก ====================
export const getChatMessages = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async () => {
    const g = await import("./game.server");
    return await g.getChatMessages();
  });

export const sendChatMessage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { message: string }) => data)
  .handler(async ({ data, context }) => {
    const g = await import("./game.server");
    await g.assertNotBanned(context.userId);
    return await g.sendChatMessage(context.userId, data.message);
  });

export const heartbeatOnline = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const g = await import("./game.server");
    await g.assertNotBanned(context.userId);
    return await g.heartbeatOnline(context.userId);
  });

export const exchangeFragment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { cardId: string }) => data)
  .handler(async ({ data, context }) => {
    const g = await import("./game.server");
    await g.assertNotBanned(context.userId);
    return await g.exchangeFragment(context.userId, data.cardId);
  });

export const exchangeJigsaw = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { pieces: number }) => data)
  .handler(async ({ data, context }) => {
    const g = await import("./game.server");
    await g.assertNotBanned(context.userId);
    return await g.exchangeJigsawFor(context.userId, data.pieces);
  });

export const giftPoints = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { friendId: number; amount: number }) => data)
  .handler(async ({ data, context }) => {
    const g = await import("./game.server");
    await g.assertNotBanned(context.userId);
    return await g.giftPoints(context.userId, data.friendId, data.amount);
  });

export const updateName = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { name: string }) => data)
  .handler(async ({ data, context }) => {
    const g = await import("./game.server");
    return await g.updateName(context.userId, data.name);
  });

export const getHistory = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const g = await import("./game.server");
    return await g.getHistory(context.userId);
  });

export const getCustomization = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const pf = await import("./profile.server");
    return await pf.customization(context.userId);
  });

export const buyBackground = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { key: string }) => data)
  .handler(async ({ data, context }) => {
    const g = await import("./game.server");
    await g.assertNotBanned(context.userId);
    const pf = await import("./profile.server");
    return await pf.buyBackground(context.userId, data.key);
  });

export const selectBackground = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { key: string }) => data)
  .handler(async ({ data, context }) => {
    const pf = await import("./profile.server");
    return await pf.selectBackground(context.userId, data.key);
  });

export const setAppTheme = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { theme: string }) => data)
  .handler(async ({ data, context }) => {
    const pf = await import("./profile.server");
    return await pf.setAppTheme(context.userId, data.theme);
  });

export const uploadAvatar = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { dataUrl: string }) => data)
  .handler(async ({ data, context }) => {
    const pf = await import("./profile.server");
    return await pf.uploadAvatar(context.userId, data.dataUrl);
  });

export const changeFriendId = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const g = await import("./game.server");
    await g.assertNotBanned(context.userId);
    const pf = await import("./profile.server");
    return await pf.changeFriendId(context.userId);
  });

export const buyItem = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { code: string; friendId?: number | null }) => data)
  .handler(async ({ data, context }) => {
    const g = await import("./game.server");
    await g.assertNotBanned(context.userId);
    return await g.purchase(context.userId, data.code, data.friendId);
  });

export const buyEmblem = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const g = await import("./game.server");
    await g.assertNotBanned(context.userId);
    return await g.buySummoningEmblem(context.userId);
  });

export const getPurchases = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const g = await import("./game.server");
    return await g.getPurchases(context.userId);
  });

export const readMail = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { mailId: string }) => data)
  .handler(async ({ data, context }) => {
    const g = await import("./game.server");
    return await g.readMail(context.userId, data.mailId);
  });

export const deleteMail = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { mailId: string }) => data)
  .handler(async ({ data, context }) => {
    const g = await import("./game.server");
    return await g.deleteMail(context.userId, data.mailId);
  });

export const rollEmblemChoices = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const g = await import("./game.server");
    await g.assertNotBanned(context.userId);
    return await g.rollSummoningEmblem(context.userId);
  });

export const getPendingEmblemChoices = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const g = await import("./game.server");
    return await g.getPendingEmblemChoices(context.userId);
  });

export const rollDiamondGacha = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const g = await import("./game.server");
    await g.assertNotBanned(context.userId);
    return await g.rollDiamondGacha(context.userId);
  });

export const createTransfer = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { amount: number }) => data)
  .handler(async ({ data, context }) => {
    const g = await import("./game.server");
    await g.assertNotBanned(context.userId);
    return await g.createTransfer(context.userId, data.amount);
  });

export const useTransfer = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { code: string }) => data)
  .handler(async ({ data, context }) => {
    const g = await import("./game.server");
    await g.assertNotBanned(context.userId);
    return await g.useTransfer(context.userId, data.code);
  });
