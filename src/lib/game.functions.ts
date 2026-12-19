import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Rarity } from "./game-data";
import type { Reward } from "./game.server";

export const getState = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const g = await import("./game.server");
    const claims = context.claims as { email?: string; user_metadata?: { full_name?: string } };
    return await g.loadState(
      context.userId,
      claims.email,
      claims.user_metadata?.full_name,
    );
  });

export const openCard = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { source: "free" | "normal" | "msr" }) => data)
  .handler(async ({ data, context }) => {
    const g = await import("./game.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const userId = context.userId;
    await g.assertNotBanned(userId);

    if (data.source === "msr") {
      const { data: p } = await supabaseAdmin
        .from("profiles")
        .select("msr_tickets")
        .eq("id", userId)
        .single();
      if (!p || p.msr_tickets <= 0) throw new Error("ไม่มีสิทธิ์ MSR Special Pack");
      await supabaseAdmin
        .from("profiles")
        .update({ msr_tickets: p.msr_tickets - 1 })
        .eq("id", userId);
      const pool: Rarity[] = ["LSR", "MSR"];
      return await g.drawCard(userId, pool);
    }

    await g.spendOpen(userId);
    return await g.drawCard(userId);
  });

export const buyItem = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { code: string; friendId?: number | null }) => data)
  .handler(async ({ data, context }) => {
    const g = await import("./game.server");
    await g.assertNotBanned(context.userId);
    return await g.purchase(context.userId, data.code, data.friendId ?? null);
  });

export const getPurchases = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data } = await supabaseAdmin
      .from("purchases")
      .select("*")
      .eq("user_id", context.userId)
      .order("created_at", { ascending: false })
      .limit(50);
    return data ?? [];
  });

export const claimDailyJigsaw = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const g = await import("./game.server");
    await g.assertNotBanned(context.userId);
    return await g.claimDailyJigsaw(context.userId);
  });


export const exchangeFragment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { cardId: string }) => data)
  .handler(async ({ data, context }) => {
    const g = await import("./game.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const userId = context.userId;
    await g.assertNotBanned(userId);

    const { data: card } = await supabaseAdmin
      .from("cards")
      .select("*")
      .eq("id", data.cardId)
      .maybeSingle();
    if (!card) throw new Error("ไม่พบการ์ด");
    const { data: owned } = await supabaseAdmin
      .from("user_cards")
      .select("card_id")
      .eq("user_id", userId)
      .eq("card_id", card.id)
      .maybeSingle();
    if (owned) throw new Error("คุณมีการ์ดใบนี้อยู่แล้ว");

    const { data: rate } = await supabaseAdmin
      .from("drop_rates")
      .select("exchange_cost")
      .eq("rarity", card.rarity)
      .single();
    const cost = rate?.exchange_cost ?? 999999;
    const { data: p } = await supabaseAdmin
      .from("profiles")
      .select("fragments, sr_points")
      .eq("id", userId)
      .single();
    if (!p || p.fragments < cost) throw new Error("Fragment ไม่เพียงพอ");

    await supabaseAdmin.from("user_cards").insert({ user_id: userId, card_id: card.id });
    await supabaseAdmin
      .from("profiles")
      .update({ fragments: p.fragments - cost, sr_points: p.sr_points + card.points })
      .eq("id", userId);
    const unique = await g.uniqueCount(userId);
    await g.maybeCrownFinisher(userId, unique);
    await g.log(userId, "exchange", { card_no: card.card_no, cost });
    return { ok: true, card_no: card.card_no, name: card.name };
  });

export const claimMission = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { key: string }) => data)
  .handler(async ({ data, context }) => {
    const g = await import("./game.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { MISSIONS } = await import("./game-data");
    const userId = context.userId;
    await g.assertNotBanned(userId);

    const mission = MISSIONS.find((m) => m.key === data.key);
    if (!mission) throw new Error("ไม่พบภารกิจ");
    const unique = await g.uniqueCount(userId);
    if (unique < mission.need) throw new Error("ยังสะสมไม่ครบตามเงื่อนไข");

    const { data: exists } = await supabaseAdmin
      .from("mission_claims")
      .select("mission_key")
      .eq("user_id", userId)
      .eq("mission_key", mission.key)
      .maybeSingle();
    if (exists) throw new Error("รับรางวัลภารกิจนี้แล้ว");

    let reward: { opens?: number; msr_packs?: number; badge?: boolean } = {};
    if (mission.key === "m1") reward = { opens: 2 };
    if (mission.key === "m2") reward = { opens: 3 };
    if (mission.key === "m3") reward = { msr_packs: 1 };
    if (mission.key === "m4") reward = { opens: Math.random() < 0.5 ? 6 : 7 };
    if (mission.key === "final") reward = { opens: 10, badge: true };

    await g.applyReward(userId, reward);
    const text = g.rewardText(reward);
    await supabaseAdmin
      .from("mission_claims")
      .insert({ user_id: userId, mission_key: mission.key, reward_text: text });
    await g.log(userId, "mission", { key: mission.key, reward: text });
    return { ok: true, reward: text };
  });

export const redeemCode = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { code: string }) => data)
  .handler(async ({ data, context }) => {
    const g = await import("./game.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const userId = context.userId;
    await g.assertNotBanned(userId);

    const code = data.code.trim().toUpperCase();
    const { data: row } = await supabaseAdmin
      .from("redeem_codes")
      .select("*")
      .eq("code", code)
      .maybeSingle();
    if (!row) throw new Error("โค้ดไม่ถูกต้อง");
    if (!row.enabled) throw new Error("โค้ดนี้ถูกปิดใช้งาน");
    if (row.expires_at && new Date(row.expires_at) < new Date()) throw new Error("โค้ดหมดอายุแล้ว");
    if (row.used_count >= row.max_uses) throw new Error("โค้ดถูกใช้ครบจำนวนแล้ว");

    const { data: used } = await supabaseAdmin
      .from("code_redemptions")
      .select("id")
      .eq("code_id", row.id)
      .eq("user_id", userId)
      .maybeSingle();
    if (used) throw new Error("คุณใช้โค้ดนี้แล้ว");

    await supabaseAdmin.from("code_redemptions").insert({ code_id: row.id, user_id: userId });
    await supabaseAdmin
      .from("redeem_codes")
      .update({ used_count: row.used_count + 1 })
      .eq("id", row.id);
    const reward = (row.reward ?? {}) as Reward;
    await g.applyReward(userId, reward);
    const text = g.rewardText(reward);
    await g.log(userId, "redeem", { code, reward: text });
    return { ok: true, reward: text };
  });

export const createTransfer = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { amount: number }) => data)
  .handler(async ({ data, context }) => {
    const g = await import("./game.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const userId = context.userId;
    await g.assertNotBanned(userId);

    const amount = Math.floor(data.amount);
    if (!Number.isFinite(amount) || amount < 1) throw new Error("จำนวนคะแนนไม่ถูกต้อง");
    const { data: p } = await supabaseAdmin
      .from("profiles")
      .select("sr_points, transfer_tickets")
      .eq("id", userId)
      .single();
    if (!p) throw new Error("ไม่พบโปรไฟล์");
    if (p.transfer_tickets <= 0) throw new Error("ต้องซื้อ Transfer Card ก่อน");
    if (p.sr_points < amount) throw new Error("คะแนนไม่เพียงพอ");

    const code = g.randomCode("TR");
    await supabaseAdmin.from("transfer_codes").insert({ code, from_user: userId, amount });
    await supabaseAdmin
      .from("profiles")
      .update({ sr_points: p.sr_points - amount, transfer_tickets: p.transfer_tickets - 1 })
      .eq("id", userId);
    await g.log(userId, "transfer_create", { code, amount });
    return { ok: true, code, amount };
  });

export const useTransfer = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { code: string }) => data)
  .handler(async ({ data, context }) => {
    const g = await import("./game.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const userId = context.userId;
    await g.assertNotBanned(userId);

    const code = data.code.trim().toUpperCase();
    const { data: row } = await supabaseAdmin
      .from("transfer_codes")
      .select("*")
      .eq("code", code)
      .maybeSingle();
    if (!row) throw new Error("รหัสโอนไม่ถูกต้อง");
    if (row.used_by) throw new Error("รหัสนี้ถูกใช้แล้ว");
    if (new Date(row.expires_at) < new Date()) throw new Error("รหัสหมดอายุแล้ว");
    if (row.from_user === userId) throw new Error("ไม่สามารถใช้รหัสของตัวเองได้");

    await supabaseAdmin
      .from("transfer_codes")
      .update({ used_by: userId, used_at: new Date().toISOString() })
      .eq("id", row.id);
    await g.applyReward(userId, { points: row.amount });
    await g.log(userId, "transfer_use", { code, amount: row.amount });
    return { ok: true, amount: row.amount };
  });

export const getMail = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const g = await import("./game.server");
    const userId = context.userId;
    const nowIso = new Date().toISOString();
    const { data: mails } = await supabaseAdmin
      .from("mail_messages")
      .select("*")
      .or(`target_user.is.null,target_user.eq.${userId}`)
      .order("created_at", { ascending: false });
    const { data: claims } = await supabaseAdmin
      .from("mail_claims")
      .select("*")
      .eq("user_id", userId);
    const tradeIds = (mails ?? []).map((m) => m.trade_id).filter(Boolean) as string[];
    const { data: trades } = tradeIds.length
      ? await supabaseAdmin.from("trades").select("id, status, price, card_name, rarity").in("id", tradeIds)
      : { data: [] };
    return (mails ?? [])
      .map((m) => {
        const c = (claims ?? []).find((x) => x.mail_id === m.id);
        const expired = Boolean(m.expires_at && m.expires_at < nowIso);
        const reward = (m.reward ?? {}) as Reward;
        const trade = m.trade_id ? (trades ?? []).find((t) => t.id === m.trade_id) ?? null : null;
        return {
          ...m,
          read: Boolean(c?.read_at),
          claimed: Boolean(c?.claimed_at),
          deleted: Boolean(c?.deleted_at),
          expired,
          rewardText: g.rewardText(reward),
          hasReward: Object.keys(reward).length > 0,
          trade,
        };
      })
      .filter((m) => !m.deleted);
  });


export const readMail = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { mailId: string }) => data)
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin.from("mail_claims").upsert(
      { mail_id: data.mailId, user_id: context.userId, read_at: new Date().toISOString() },
      { onConflict: "mail_id,user_id" },
    );
    return { ok: true };
  });

export const claimMail = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { mailId: string }) => data)
  .handler(async ({ data, context }) => {
    const g = await import("./game.server");
    const m = await import("./mail.server");
    await g.assertNotBanned(context.userId);
    const reward = await m.claimMailReward(context.userId, data.mailId);
    return { ok: true, reward };
  });

export const claimAllMail = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const g = await import("./game.server");
    const m = await import("./mail.server");
    await g.assertNotBanned(context.userId);
    const count = await m.claimAllMailRewards(context.userId);
    if (count === 0) throw new Error("ไม่มีรางวัลที่รับได้");
    return { ok: true, count };
  });


export const deleteMail = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { mailId: string }) => data)
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const now = new Date().toISOString();
    await supabaseAdmin.from("mail_claims").upsert(
      { mail_id: data.mailId, user_id: context.userId, read_at: now, deleted_at: now },
      { onConflict: "mail_id,user_id" },
    );
    return { ok: true };
  });


export const getRanking = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async () => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { tierName } = await import("./game-data");
        const { data: profiles } = await supabaseAdmin
      .from("profiles")
      .select("id, display_name, avatar_url, sr_points, master_badge, first_finisher, title, badges, friend_id, online_seconds")
      .limit(100000);
    const { data: owned } = await supabaseAdmin
      .from("user_cards")
      .select("user_id, card_id, cards(rarity)")
      .limit(100000);
    
    return (profiles ?? [])
      .map((p) => {
        const mine = (owned ?? []).filter((o) => o.user_id === p.id);
        const msr = mine.filter((o) => {
          const c = o.cards as { rarity: string } | null;
          return c?.rarity === "MSR";
        }).length;
        return {
          ...p,
          cards: mine.length,
          msr,
          tier: tierName(mine.length),
        };
      })
      .sort((a, b) => b.cards - a.cards || b.msr - a.msr || b.sr_points - a.sr_points);
  });

export const getHistory = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data } = await supabaseAdmin
      .from("activity_log")
      .select("*")
      .eq("user_id", context.userId)
      .order("created_at", { ascending: false })
      .limit(100);
    return data ?? [];
  });

export const updateName = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { name: string }) => data)
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const name = data.name.trim().slice(0, 24);
    if (name.length < 2) throw new Error("ชื่อสั้นเกินไป");
    await supabaseAdmin.from("profiles").update({ display_name: name }).eq("id", context.userId);
    return { ok: true };
  });

export const exchangeJigsaw = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { pieces: number }) => data)
  .handler(async ({ data, context }) => {
    const g = await import("./game.server");
    await g.assertNotBanned(context.userId);
    return await g.exchangeJigsawFor(context.userId, data.pieces);
  });

/** ส่ง SR Point ให้เพื่อนด้วย Friend ID 4 หลัก */
export const giftPoints = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { friendId: number; amount: number }) => data)
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const g = await import("./game.server");
    await g.assertNotBanned(context.userId);
    const amount = Math.floor(data.amount);
    if (!Number.isFinite(amount) || amount <= 0) throw new Error("จำนวนไม่ถูกต้อง");

    const me = await supabaseAdmin
      .from("profiles")
      .select("id, sr_points, display_name, friend_id")
      .eq("id", context.userId)
      .single();
    if (me.error) throw me.error;
    if (me.data.friend_id === data.friendId) throw new Error("ไม่สามารถส่งให้ตัวเองได้");
    if (me.data.sr_points < amount) throw new Error("SR Point ไม่เพียงพอ");

    const target = await supabaseAdmin
      .from("profiles")
      .select("id, display_name, sr_points")
      .eq("friend_id", data.friendId)
      .maybeSingle();
    if (!target.data) throw new Error("ไม่พบ Friend ID นี้");

    await supabaseAdmin
      .from("profiles")
      .update({ sr_points: me.data.sr_points - amount })
      .eq("id", context.userId);
    await supabaseAdmin
      .from("profiles")
      .update({ sr_points: target.data.sr_points + amount })
      .eq("id", target.data.id);
    await supabaseAdmin.from("mail_messages").insert({
      title: "🎁 ได้รับของขวัญ",
      body: `${me.data.display_name} ส่ง ${amount} SR Point ให้คุณ`,
      reward: {} as never,
      target_user: target.data.id,
    });
    await g.log(context.userId, "gift_sent", { to: data.friendId, amount });
    return { ok: true, to: target.data.display_name, amount };
  });


/** ===== UPDATE 6.0 — ปรับแต่งโปรไฟล์ ===== */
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
    const pf = await import("./profile.server");
    await g.assertNotBanned(context.userId);
    return await pf.buyBackground(context.userId, data.key);
  });

export const selectBackground = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { key: string }) => data)
  .handler(async ({ data, context }) => {
    const pf = await import("./profile.server");
    return await pf.selectBackground(context.userId, data.key);
  });

export const uploadAvatar = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { dataUrl: string }) => data)
  .handler(async ({ data, context }) => {
    const g = await import("./game.server");
    const pf = await import("./profile.server");
    await g.assertNotBanned(context.userId);
    return await pf.uploadAvatar(context.userId, data.dataUrl);
  });

export const changeFriendId = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const g = await import("./game.server");
    const pf = await import("./profile.server");
    await g.assertNotBanned(context.userId);
    return await pf.changeFriendId(context.userId);
  });

/** ===== Online Reward — ออนไลน์ครบทุก 4:20 นาที รับ 30 SR Point (backend ตรวจกันรับซ้ำ) ===== */
export const claimOnlineReward = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const g = await import("./game.server");
    return await g.claimOnlineReward(context.userId);
  });

export const heartbeatOnline = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const g = await import("./game.server");
    return await g.heartbeatOnline(context.userId);
  });

/** ===== สีพื้นหลังของแอป — บันทึกตามบัญชีผู้เล่น ===== */
export const setAppTheme = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { theme: string }) => data)
  .handler(async ({ data, context }) => {
    const pf = await import("./profile.server");
    return await pf.setAppTheme(context.userId, data.theme);
  });
// ==================== API ตราอัญเชิญ ====================
export const rollDiamondGacha = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const g = await import("./game.server");
    return await g.rollDiamondGacha(context.userId);
  });

export const getPendingEmblemChoices = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const g = await import("./game.server");
    return await g.getPendingEmblemChoices(context.userId);
  });

export const rollEmblemChoices = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const g = await import("./game.server");
    return await g.rollSummoningEmblem(context.userId);
  });

export const buyEmblem = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const g = await import("./game.server");
    return await g.buySummoningEmblem(context.userId);
  });

export const claimEmblem = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { cardId: string }) => data)
  .handler(async ({ data, context }) => {
    const g = await import("./game.server");
    return await g.claimSummoningEmblem(context.userId, data.cardId);
  });
// ==================== API แชทโลก ====================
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
    const { assertNotBanned } = await import("./profile.server");
    await assertNotBanned(context.userId);
    const g = await import("./game.server");
    return await g.sendChatMessage(context.userId, data.message);
  });
