import { randomInt } from "node:crypto";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { Rarity } from "./game-data";
import {
  DISCOVERY_RARITIES,
  JIGSAW_PER_POINT,
  MISSIONS,
  RARITIES,
  TOTAL_CARDS,
  ONLINE_REWARD_INTERVAL,
  ONLINE_REWARD_POINTS,
  tierName,
  titleFromBadges,
} from "./game-data";
import { onlineRewardDecision } from "./online-reward";

export type Reward = {
  opens?: number;
  points?: number;
  fragments?: number;
  jigsaw?: number;
  msr_packs?: number;
  transfers?: number;
  lucky?: number;
  tsr?: number;
  card_no?: number;
  badge?: boolean;
  background?: string;
};


export function bkk(): { date: string; hour: number } {
  const now = new Date(Date.now() + 7 * 3600 * 1000);
  return {
    date: now.toISOString().slice(0, 10),
    hour: now.getUTCHours(),
  };
}

export async function log(userId: string, kind: string, detail: Record<string, never> | object) {
  await supabaseAdmin.from("activity_log").insert({ user_id: userId, kind, detail: detail as never });
}

export async function assertNotBanned(userId: string) {
  const nowIso = new Date().toISOString();
  const { data } = await supabaseAdmin
    .from("bans")
    .select("reason, end_at, permanent")
    .eq("user_id", userId)
    .eq("active", true);
  const hit = (data ?? []).find((b) => b.permanent || (b.end_at && b.end_at > nowIso));
  if (hit) {
    throw new Error(
      hit.permanent
        ? `บัญชีถูกระงับถาวร (เหตุผล: ${hit.reason})`
        : `คุณถูกระงับการใช้งานถึง ${hit.end_at} (เหตุผล: ${hit.reason})`,
    );
  }
}


export async function getProfile(userId: string, email?: string, name?: string) {
  const { data } = await supabaseAdmin.from("profiles").select("*").eq("id", userId).maybeSingle();
  if (data) return await ensureFriendId(await refreshDaily(data));
  const { data: created, error } = await supabaseAdmin
    .from("profiles")
    .insert({ id: userId, display_name: name || email?.split("@")[0] || "Collector" })
    .select("*")
    .single();
  if (error) throw error;
  return await ensureFriendId(await refreshDaily(created));
}

/** Friend ID 4 หลัก (1000-9999) ไม่ซ้ำกัน */
export async function ensureFriendId(p: Profile): Promise<Profile> {
  if (p.friend_id) return p;
  for (let i = 0; i < 25; i++) {
    const candidate = 1000 + Math.floor(Math.random() * 9000);
    const { data, error } = await supabaseAdmin
      .from("profiles")
      .update({ friend_id: candidate })
      .eq("id", p.id)
      .is("friend_id", null)
      .select("*")
      .maybeSingle();
    if (!error && data) return data;
  }
  return p;
}

/** แลก Jigsaw เป็น SR Point (2 ชิ้น = 1 point) */
export async function exchangeJigsawFor(userId: string, pieces: number) {
  if (!Number.isInteger(pieces) || pieces < JIGSAW_PER_POINT) {
    throw new Error(`ต้องใช้ Jigsaw อย่างน้อย ${JIGSAW_PER_POINT} ชิ้น`);
  }
  const usable = pieces - (pieces % JIGSAW_PER_POINT);
  const { data, error } = await supabaseAdmin.rpc("exchange_jigsaw", {
    _user_id: userId,
    _pieces: usable,
  });
  if (error) throw error;
  const result = asRecord(data);
  if (
    !result ||
    typeof result["used"] !== "number" ||
    typeof result["gained"] !== "number"
  ) {
    throw new Error("ผลการแลก Jigsaw ไม่ถูกต้อง");
  }
  return { used: result["used"], gained: result["gained"] };
}


type Profile = Awaited<ReturnType<typeof getProfileRaw>>;
async function getProfileRaw(userId: string) {
  const { data, error } = await supabaseAdmin
    .from("profiles")
    .select("*")
    .eq("id", userId)
    .single();
  if (error) throw error;
  return data;
}

export async function refreshDaily(p: Profile): Promise<Profile> {
  const { date, hour } = bkk();
  const patch: Record<string, string | number | boolean> = {};
  let free = p.free_opens;
  let noon = p.claimed_noon;
  let evening = p.claimed_evening;

  if (p.last_reset_date !== date) {
    free = 3;
    noon = false;
    evening = false;
    patch['last_reset_date'] = date;
  }
  if (hour >= 12 && !noon) {
    free += 2;
    noon = true;
  }
  if (hour >= 18 && !evening) {
    free += 1;
    evening = true;
  }
  if (
    Object.keys(patch).length > 0 ||
    free !== p.free_opens ||
    noon !== p.claimed_noon ||
    evening !== p.claimed_evening
  ) {
    patch['free_opens'] = free;
    patch['claimed_noon'] = noon;
    patch['claimed_evening'] = evening;
    const { data, error } = await supabaseAdmin
      .from("profiles")
      .update(patch as never)
      .eq("id", p.id)
      .select("*")
      .single();
    if (error) throw error;
    return data;
  }
  return p;
}

export async function uniqueCount(userId: string) {
  const { count } = await supabaseAdmin
    .from("user_cards")
    .select("card_id", { count: "exact", head: true })
    .eq("user_id", userId);
  return count ?? 0;
}

export async function rollRarity(pool?: Rarity[]): Promise<Rarity> {
  const { data } = await supabaseAdmin.from("drop_rates").select("*").eq("enabled", true);
  let rows = (data ?? []).filter((r) => (pool ? pool.includes(r.rarity as Rarity) : true));
  if (pool) {
    // fixed pool odds: LSR 70 / MSR 30
    rows = rows.map((r) => ({ ...r, rate: r.rarity === "LSR" ? 70 : 30 }));
  }
  if (rows.length === 0) throw new Error("ไม่มีระดับการ์ดที่เปิดใช้งาน");
  const total = rows.reduce((s, r) => s + Number(r.rate), 0);
  let x = Math.random() * total;
  for (const r of rows) {
    x -= Number(r.rate);
    if (x <= 0) return r.rarity as Rarity;
  }
  return rows[rows.length - 1]!.rarity as Rarity;
}

export type OpenResult = {
  card: {
    id: string;
    card_no: number;
    name: string;
    rarity: Rarity;
    points: number;
    image_url: string;
    description: string;
  };
  firstDiscovery?: boolean;

  isNew: boolean;
  pointsGained: number;
  fragmentsGained: number;
  uniqueTotal: number;
};

export async function drawCard(userId: string, pool?: Rarity[]): Promise<OpenResult> {
  const rarity = await rollRarity(pool);
  const { data: cards } = await supabaseAdmin
    .from("cards")
    .select("*")
    .eq("rarity", rarity)
    .eq("active", true);
  if (!cards || cards.length === 0) throw new Error("ยังไม่มีการ์ดในระดับนี้");
  const card = cards[Math.floor(Math.random() * cards.length)]!;
  const { data: opened, error } = await supabaseAdmin.rpc("open_card_atomic", {
    _user_id: userId,
    _card_id: card.id,
  });
  if (error) throw error;

  const result = asRecord(opened);
  if (
    !result ||
    typeof result["isNew"] !== "boolean" ||
    typeof result["pointsGained"] !== "number" ||
    typeof result["fragmentsGained"] !== "number" ||
    typeof result["firstDiscovery"] !== "boolean"
  ) {
    throw new Error("ผลการเปิดการ์ดไม่ถูกต้อง");
  }
  const isNew = result["isNew"];
  const pointsGained = result["pointsGained"];
  const fragmentsGained = result["fragmentsGained"];
  const firstDiscovery = result["firstDiscovery"];
  const uniqueTotal = await uniqueCount(userId);
  await maybeCrownFinisher(userId, uniqueTotal);
  await syncBadges(userId);
  await log(userId, "open", {
    card_no: card.card_no,
    name: card.name,
    rarity,
    isNew,
    pointsGained,
    fragmentsGained,
  });

  return {
    card: {
      id: card.id,
      card_no: card.card_no,
      name: card.name,
      rarity: card.rarity as Rarity,
      points: card.points,
      image_url: card.image_url,
      description: card.description ?? "",
    },
    isNew,
    pointsGained,
    fragmentsGained,
    uniqueTotal,
    firstDiscovery,
  };
}

type CardRow = {
  id: string;
  card_no: number;
  name: string;
  rarity: string;
  first_finder: string | null;
  description?: string | null;
};

/** บันทึกผู้ค้นพบการ์ดคนแรก + ประกาศ Discovery สำหรับระดับหายาก */
export async function recordDiscovery(userId: string, card: CardRow): Promise<boolean> {
  if (card.first_finder) return false;
  const { data: claimed } = await supabaseAdmin
    .from("cards")
    .update({ first_finder: userId, first_found_at: new Date().toISOString() })
    .eq("id", card.id)
    .is("first_finder", null)
    .select("id");
  if (!claimed || claimed.length === 0) return false;

  const { data: prof } = await supabaseAdmin
    .from("profiles")
    .select("display_name")
    .eq("id", userId)
    .maybeSingle();

  if (DISCOVERY_RARITIES.includes(card.rarity as Rarity)) {
    await supabaseAdmin.from("discoveries").insert({
      card_id: card.id,
      user_id: userId,
      display_name: prof?.display_name ?? "Collector",
      rarity: card.rarity as Rarity,
      card_name: card.name,
    });
    await log(userId, "discovery", { card_no: card.card_no, rarity: card.rarity });
  }
  return true;
}

/** คำนวณตราสัญลักษณ์ + ฉายา จากคลังการ์ดของผู้เล่น */
export async function syncBadges(userId: string): Promise<{ badges: string[]; title: string }> {
  const [{ data: mine }, { data: allCards }, { data: disc }] = await Promise.all([
    supabaseAdmin.from("user_cards").select("card_id, cards(rarity)").eq("user_id", userId),
    supabaseAdmin.from("cards").select("id, rarity"),
    supabaseAdmin.from("discoveries").select("id").eq("user_id", userId).limit(1),
  ]);
  const owned = mine ?? [];
  const rarities = owned.map((o) => (o.cards as { rarity: string } | null)?.rarity ?? "");
  const totalR = (allCards ?? []).filter((c) => c.rarity === "R").length;
  const badges: string[] = [];
  if (owned.length > 0) badges.push("first_open");
  if (totalR > 0 && rarities.filter((r) => r === "R").length >= totalR) badges.push("rare_hunter");
  if (rarities.includes("MSR")) badges.push("mythic_owner");
  if (rarities.includes("TSR")) badges.push("transcendent");
  if (rarities.includes("OSR")) badges.push("origin_master");
  if (owned.length >= TOTAL_CARDS) badges.push("master_collector");
  if ((disc ?? []).length > 0) badges.push("first_discovery");

  const title = titleFromBadges(badges);
  await supabaseAdmin.from("profiles").update({ badges, title }).eq("id", userId);
  return { badges, title };
}


export async function maybeCrownFinisher(userId: string, unique: number) {
  if (unique < TOTAL_CARDS) return;
  const { data } = await supabaseAdmin.from("game_state").select("*").eq("id", true).maybeSingle();
  if (data && !data.first_finisher) {
    const { data: claimed } = await supabaseAdmin
      .from("game_state")
      .update({ first_finisher: userId, first_finished_at: new Date().toISOString() })
      .eq("id", true)
      .is("first_finisher", null)
      .select("id")
      .maybeSingle();
    if (!claimed) return;
    await supabaseAdmin.from("profiles").update({ first_finisher: true }).eq("id", userId);
    await supabaseAdmin.from("mail_messages").insert({
      title: "🎉 ผู้สะสมครบ 80 ใบคนแรก!",
      body: "ยินดีด้วย! คุณเป็นผู้สะสมการ์ดครบ 80 ใบคนแรก รับเงินรางวัล 100 บาท ติดต่อผู้พัฒนาเพื่อรับรางวัล",
      target_user: userId,
      reward: {},
    });
  }
}

export async function spendOpen(userId: string) {
  const { error } = await supabaseAdmin.rpc("consume_open", { _user_id: userId });
  if (error) throw error;
}

export async function applyReward(userId: string, reward: Reward) {
  const { error } = await supabaseAdmin.rpc("apply_profile_reward", {
    _user_id: userId,
    _reward: reward as unknown as never,
  });
  if (error) throw error;

  if (reward.card_no) {
    const { data: card } = await supabaseAdmin
      .from("cards")
      .select("*")
      .eq("card_no", reward.card_no)
      .maybeSingle();
    if (card) {
      const { data: owned } = await supabaseAdmin
        .from("user_cards")
        .select("copies")
        .eq("user_id", userId)
        .eq("card_id", card.id)
        .maybeSingle();
      if (owned) {
        await supabaseAdmin
          .from("user_cards")
          .update({ copies: owned.copies + 1 })
          .eq("user_id", userId)
          .eq("card_id", card.id);
      } else {
        await supabaseAdmin.from("user_cards").insert({ user_id: userId, card_id: card.id });
        await recordDiscovery(userId, card);
        await syncBadges(userId);
        await maybeCrownFinisher(userId, await uniqueCount(userId));
      }
    }
  }


  if (reward.background) {
    const pf = await import("./profile.server");
    await pf.grantBackground(userId, reward.background);
  }
}


export function rewardText(r: Reward): string {
  const parts: string[] = [];
  if (r.opens) parts.push(`เปิดฟรี ${r.opens} ครั้ง`);
  if (r.points) parts.push(`${r.points} SR Point`);
  if (r.fragments) parts.push(`${r.fragments} Fragment`);
  if (r.jigsaw) parts.push(`${r.jigsaw} Jigsaw`);
  if (r.msr_packs) parts.push(`MSR Pack ${r.msr_packs} ซอง`);
  if (r.transfers) parts.push(`Ticket โอนคะแนน ${r.transfers} ใบ`);
  if (r.lucky) parts.push(`Lucky Ticket ${r.lucky} ใบ`);
  if (r.tsr) parts.push(`TSR Pack Ticket ${r.tsr} ใบ`);
  if (r.card_no) parts.push(`การ์ดหมายเลข ${r.card_no}`);
  if (r.badge) parts.push("Master Collector Badge");
  if (r.background) parts.push("พื้นหลังโปรไฟล์");
  return parts.length ? parts.join(" + ") : "ไม่มีรางวัล";
}

/** ===== Jigsaw รายวัน ===== */
export async function claimDailyJigsaw(userId: string) {
  const { date } = bkk();
  const { data: rates } = await supabaseAdmin
    .from("jigsaw_rates")
    .select("*")
    .eq("enabled", true)
    .order("amount");
  const rows = rates ?? [];
  if (rows.length === 0) throw new Error("ระบบรับ Jigsaw ปิดใช้งานชั่วคราว");
  const total = rows.reduce((s, r) => s + Number(r.weight), 0);
  let x = Math.random() * total;
  let amount = Number(rows[rows.length - 1]!.amount);
  for (const r of rows) {
    x -= Number(r.weight);
    if (x <= 0) {
      amount = Number(r.amount);
      break;
    }
  }

  const { data, error } = await supabaseAdmin.rpc("claim_daily_jigsaw", {
    _user_id: userId,
    _date: date,
    _amount: amount,
  });
  if (error) throw error;
  const result = asRecord(data);
  if (!result || typeof result["amount"] !== "number") {
    throw new Error("ผลการรับ Jigsaw รายวันไม่ถูกต้อง");
  }
  return { amount: result["amount"] };
}

/** ===== ร้านค้า ===== */
function rint(min: number, max: number) {
  return min + Math.floor(Math.random() * (max - min + 1));
}

/** รางวัลที่ได้จากสินค้าแต่ละชิ้น (สุ่มสำหรับกล่องสุ่ม) */
export function shopReward(code: string): Reward {
  switch (code) {
    case "normal_pack":
      return { opens: 1 };
    case "msr_pack":
      return { msr_packs: 1 };
    case "opens_5":
      return { opens: 5 };
    case "opens_10":
      return { opens: 10 };
    case "transfer_card":
      return { transfers: 1 };
    case "fragment_box_s":
      return { fragments: rint(100, 300) };
    case "fragment_box_l":
      return { fragments: rint(500, 1000) };
    case "jigsaw_box":
      return { jigsaw: rint(100, 500) };
    case "lucky_ticket": {
      const roll = Math.random();
      if (roll < 0.4) return { opens: rint(1, 3) };
      if (roll < 0.7) return { fragments: rint(50, 400) };
      if (roll < 0.9) return { jigsaw: rint(50, 300) };
      return { points: rint(50, 250) };
    }
    case "mystery_box": {
      if (Math.random() < 0.01) return { tsr: 1 };
      const roll = Math.random();
      if (roll < 0.2) return { opens: 5 };
      if (roll < 0.38) return { msr_packs: 1 };
      if (roll < 0.56) return { fragments: 1000 };
      if (roll < 0.74) return { jigsaw: 1000 };
      if (roll < 0.88) return { points: 500 };
      if (roll < 0.97) return { lucky: 3 };
      return { transfers: 1 };
    }
    default:
      return { opens: 1 };
  }
}

export async function sendMail(opts: {
  title: string;
  body: string;
  reward: Reward;
  targetUser?: string | null;
  sender?: string;
  kind?: string;
  expiresAt?: string | null;
}) {
  await supabaseAdmin.from("mail_messages").insert({
    title: opts.title,
    body: opts.body,
    reward: opts.reward as unknown as null,
    target_user: opts.targetUser ?? null,
    sender: opts.sender ?? "ผู้พัฒนา",
    kind: opts.kind ?? "gift",
    expires_at: opts.expiresAt ?? null,
  });
}

export async function purchase(userId: string, code: string, friendId?: number | null) {
  const { data: item } = await supabaseAdmin
    .from("shop_items")
    .select("*")
    .eq("code", code)
    .maybeSingle();
  if (!item || !item.enabled) throw new Error("สินค้านี้ไม่พร้อมจำหน่าย");
  const reward = shopReward(code);
  const text = rewardText(reward);
  const { data, error } = await supabaseAdmin.rpc("purchase_shop_item", {
    _user_id: userId,
    _item_code: code,
    _friend_id: friendId ?? null,
    _reward: reward as unknown as never,
  });
  if (error) throw error;
  const result = asRecord(data);
  if (
    !result ||
    typeof result["name"] !== "string" ||
    typeof result["price"] !== "number" ||
    (result["gifted"] !== null && typeof result["gifted"] !== "string")
  ) {
    throw new Error("ผลการซื้อสินค้าไม่ถูกต้อง");
  }
  return {
    ok: true,
    name: result["name"],
    price: result["price"],
    reward: text,
    gifted: typeof result["gifted"] === "string" ? result["gifted"] : null,
  };
}

export async function devLog(actor: string, action: string, detail: object) {
  const { data: p } = await supabaseAdmin
    .from("profiles")
    .select("display_name")
    .eq("id", actor)
    .maybeSingle();
  await supabaseAdmin.from("dev_logs").insert({
    actor,
    actor_name: p?.display_name ?? "",
    action,
    detail: detail as never,
  });
}


export async function loadState(userId: string, email?: string, name?: string) {
  const profile = await getProfile(userId, email, name);
  const [cardsRes, ownedRes, ratesRes, shopRes, claimsRes, banRes, roleRes, stateRes, discRes] =
    await Promise.all([
      supabaseAdmin.from("cards").select("*").order("card_no"),
      supabaseAdmin.from("user_cards").select("card_id, copies, discovered_at").eq("user_id", userId),
      supabaseAdmin.from("drop_rates").select("*"),
      supabaseAdmin.from("shop_items").select("*").order("sort_order"),
      supabaseAdmin.from("mission_claims").select("mission_key").eq("user_id", userId),
      supabaseAdmin
        .from("bans")
        .select("reason, end_at, permanent")
        .eq("user_id", userId)
        .eq("active", true),
      supabaseAdmin.from("user_roles").select("role").eq("user_id", userId).eq("role", "developer"),
      supabaseAdmin.from("game_state").select("*").eq("id", true).maybeSingle(),
      supabaseAdmin
        .from("discoveries")
        .select("id, display_name, rarity, card_name, created_at")
        .order("created_at", { ascending: false })
        .limit(20),
    ]);


  const owned = ownedRes.data ?? [];
  const unique = owned.length;
  const claimed = (claimsRes.data ?? []).map((c) => c.mission_key);
  const nowIso = new Date().toISOString();
  const ban =
    (banRes.data ?? []).find((b) => b.permanent || (b.end_at && b.end_at > nowIso)) ?? null;

  const { data: mails } = await supabaseAdmin
    .from("mail_messages")
    .select("id, expires_at")
    .or(`target_user.is.null,target_user.eq.${userId}`);
  const { data: mailClaims } = await supabaseAdmin
    .from("mail_claims")
    .select("mail_id, read_at, deleted_at")
    .eq("user_id", userId);
  const readIds = new Set((mailClaims ?? []).filter((m) => m.read_at).map((m) => m.mail_id));
  const deletedIds = new Set(
    (mailClaims ?? []).filter((m) => m.deleted_at).map((m) => m.mail_id),
  );
  const unreadMail = (mails ?? []).filter(
    (m) =>
      !readIds.has(m.id) &&
      !deletedIds.has(m.id) &&
      (!m.expires_at || m.expires_at > nowIso),
  ).length;

  const pf = await import("./profile.server");
  const [bgRes, ownedBg, profileSettings] = await Promise.all([
    supabaseAdmin.from("profile_backgrounds").select("*").order("sort_order"),
    pf.ownedKeys(userId),
    pf.getSettings(),
  ]);
  const allBg = bgRes.data ?? [];
  const currentBg = allBg.find((b) => b.key === profile.background_key) ?? allBg[0] ?? null;

  return {
    profile: {
      ...profile,
      unique,
      tier: tierName(unique),
      totalOpens: profile.free_opens + profile.bonus_opens,
      backgroundCss: currentBg?.css ?? "linear-gradient(135deg,#d8b4fe,#ffffff)",
    },
    backgrounds: allBg.map((b) => ({
      ...b,
      owned: b.is_default || b.price === 0 || ownedBg.includes(b.key),
    })),
    profileSettings,
    cards: cardsRes.data ?? [],
    owned,
    rates: ratesRes.data ?? [],
    shop: (shopRes.data ?? []).filter(
      (s) =>
        s.enabled &&
        (!s.start_at || s.start_at <= nowIso) &&
        (!s.end_at || s.end_at >= nowIso),
    ),
    missions: MISSIONS.map((m) => ({
      ...m,
      done: unique >= m.need,
      claimed: claimed.includes(m.key),
    })),
    ban,
    isDeveloper: (roleRes.data ?? []).length > 0,
    unreadMail,
    jigsawReady: profile.last_jigsaw_date !== bkk().date,
    firstFinisherTaken: Boolean(stateRes.data?.first_finisher),
    discoveries: (discRes.data ?? []).map((d) => ({
      id: d.id,
      display_name: d.display_name,
      rarity: d.rarity as Rarity,
      card_name: d.card_name,
      created_at: d.created_at,
    })),

  };
}


export async function requireDeveloper(userId: string) {
  const { data } = await supabaseAdmin
    .from("user_roles")
    .select("role")
    .eq("user_id", userId)
    .eq("role", "developer")
    .maybeSingle();
  if (!data) throw new Error("ต้องเข้าสู่ระบบผู้พัฒนาก่อน");
}

export function randomCode(prefix: string) {
  return `${prefix}-${Math.floor(100000 + Math.random() * 900000)}`;
}

/** ===== Online Reward — ออนไลน์ครบทุก 4:20 นาที รับ 30 SR Point =====
 * Backend ตรวจเวลาจริงจาก DB ป้องกันรับซ้ำ (atomic update เทียบเวลารอบล่าสุด)
 */
export async function claimOnlineReward(userId: string) {
  await assertNotBanned(userId);
  const now = new Date();
  const p = await getProfileRaw(userId);
  const decision = onlineRewardDecision(p.online_reward_at ?? null, now.getTime());

  if (decision.action === "init") {
    await supabaseAdmin
      .from("profiles")
      .update({ online_reward_at: now.toISOString() })
      .eq("id", userId)
      .is("online_reward_at", null);
    return { awarded: false, points: 0, remaining: ONLINE_REWARD_INTERVAL };
  }

  if (decision.action === "wait") {
    return { awarded: false, points: 0, remaining: decision.remainingSec };
  }

    // award — อัปเดตแบบ atomic: สำเร็จได้แค่ผู้เรียกเดียวต่อรอบ (กันหลายแท็บรับซ้ำ)
  const { data: upd, error } = await supabaseAdmin
    .from("profiles")
    .update({
      online_reward_at: now.toISOString(),
    })
    .eq("id", userId)
    .eq("online_reward_at", p.online_reward_at!)
    .select("id")
    .maybeSingle();
  if (error || !upd) {
    // แท็บ/อุปกรณ์อื่นรับไปก่อนแล้ว — ซิงก์ตัวนับใหม่
    return { awarded: false, points: 0, remaining: ONLINE_REWARD_INTERVAL };
  }

  // ส่งเข้ากล่องจดหมาย พร้อมตั้งเวลาหมดอายุ 4 นาที (นับถอยหลัง Real-time)
  const expiresAt = new Date(now.getTime() + 4 * 60 * 1000).toISOString();
  await sendMail({
    title: "🎁 รางวัลออนไลน์สะสม",
    body: "คุณออนไลน์ครบ 4 นาที 20 วินาที! กรุณากดรับรางวัล 30 SR Point ภายใน 4 นาที ก่อนที่จดหมายจะหมดอายุ",
    reward: { points: ONLINE_REWARD_POINTS },
    targetUser: userId,
    sender: "ระบบรางวัลออนไลน์",
    kind: "gift",
    expiresAt,
  });

  await log(userId, "online_reward_mail", { points: ONLINE_REWARD_POINTS });
  return { awarded: true, points: ONLINE_REWARD_POINTS, remaining: ONLINE_REWARD_INTERVAL };
}

/** บันทึกเวลาออนไลน์ผ่าน RPC ฝั่งฐานข้อมูล */
export async function heartbeatOnline(userId: string) {
  await assertNotBanned(userId);
  const { data, error } = await supabaseAdmin.rpc("heartbeat_online", { _user_id: userId });
  if (error) throw error;
  return data as {
    points: number;
    rank: number;
    online_seconds: number;
    online_seconds_today: number;
    diamond_reward: number;
    lucky_reward: number;
  };
}

// ==================== ระบบตราอัญเชิญ (Summoning Emblem) ====================

type EmblemCard = {
  id: string;
  card_no: number;
  name: string;
  rarity: Rarity;
  image_url: string;
};

function asRecord(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function parseEmblemChoices(value: unknown): EmblemCard[] | null {
  const choices = asRecord(value)?.["choices"];
  if (choices === null) return null;
  if (!Array.isArray(choices) || choices.length !== 3) {
    throw new Error("ข้อมูลชุดการ์ดอัญเชิญไม่ถูกต้อง");
  }

  return choices.map((choice) => {
    const card = asRecord(choice);
    if (
      !card ||
      typeof card["id"] !== "string" ||
      typeof card["card_no"] !== "number" ||
      typeof card["name"] !== "string" ||
      typeof card["rarity"] !== "string" ||
      !RARITIES.includes(card["rarity"] as Rarity) ||
      typeof card["image_url"] !== "string"
    ) {
      throw new Error("ข้อมูลการ์ดอัญเชิญไม่ถูกต้อง");
    }

    return {
      id: card["id"],
      card_no: card["card_no"],
      name: card["name"],
      rarity: card["rarity"] as Rarity,
      image_url: card["image_url"],
    };
  });
}

export async function rollDiamondGacha(userId: string) {
  await assertNotBanned(userId);

  let rewardType: "card" | "msr_tickets" | "fragments";
  let rarity: Rarity | undefined;
  let amount = 1;

  const rewardRoll = randomInt(100);
  if (rewardRoll < 70) {
    rewardType = "card";
    const rarityRoll = randomInt(100);
    rarity =
      rarityRoll < 40
        ? "UR"
        : rarityRoll < 70
          ? "LSR"
          : rarityRoll < 90
            ? "MSR"
            : rarityRoll < 97
              ? "TSR"
              : "OSR";
  } else if (rewardRoll < 85) {
    rewardType = "msr_tickets";
  } else {
    rewardType = "fragments";
    amount = 50;
  }

  const { data, error } = await supabaseAdmin.rpc("premium_gacha_claim", {
    _user_id: userId,
    _cost: 1,
    _reward_type: rewardType,
    _amount: amount,
    ...(rarity ? { _rarity: rarity } : {}),
  });
  if (error) throw error;

  const result = asRecord(data);
  if (!result || typeof result["reward_type"] !== "string") {
    throw new Error("ผลการสุ่มเพชรไม่ถูกต้อง");
  }

  if (result["reward_type"] === "card") {
    const card = asRecord(result["card"]);
    if (
      !card ||
      typeof card["id"] !== "string" ||
      typeof card["card_no"] !== "number" ||
      typeof card["name"] !== "string" ||
      typeof card["rarity"] !== "string" ||
      !RARITIES.includes(card["rarity"] as Rarity) ||
      typeof card["image_url"] !== "string" ||
      typeof card["copies"] !== "number"
    ) {
      throw new Error("ข้อมูลการ์ดจากตู้เพชรไม่ถูกต้อง");
    }

    return {
      title: "✨ ได้รับการ์ดพรีเมียม!",
      type: "card" as const,
      card: {
        id: card["id"],
        card_no: card["card_no"],
        name: card["name"],
        rarity: card["rarity"] as Rarity,
        image_url: card["image_url"],
      },
      isNew: card["copies"] === 1,
    };
  }

  if (result["reward_type"] === "msr_tickets") {
    return {
      title: "🎁 ได้รับรางวัลพิเศษ!",
      type: "reward" as const,
      rewardIcon: "🎁",
      message: "ได้รับ MSR Special Pack 1 ใบ!",
    };
  }

  if (result["reward_type"] === "fragments") {
    return {
      title: "🎁 ได้รับรางวัลพิเศษ!",
      type: "reward" as const,
      rewardIcon: "🧩",
      message: "ได้รับ 50 Fragments!",
    };
  }

  throw new Error("ได้รับประเภทรางวัลที่ไม่รองรับจากตู้เพชร");
}

export async function getPendingEmblemChoices(userId: string) {
  await assertNotBanned(userId);
  const { data, error } = await supabaseAdmin.rpc("get_summoning_emblem_choices", {
    _user_id: userId,
  });
  if (error) throw error;
  return { choices: parseEmblemChoices(data) };
}

export async function rollSummoningEmblem(userId: string) {
  await assertNotBanned(userId);
  const { data, error } = await supabaseAdmin.rpc("roll_summoning_emblem", {
    _user_id: userId,
  });
  if (error) throw error;

  const remaining = asRecord(data)?.["remaining"];
  const choices = parseEmblemChoices(data);
  if (!choices || typeof remaining !== "number") {
    throw new Error("ไม่สามารถสุ่มชุดการ์ดอัญเชิญได้");
  }
  return { choices, remaining };
}

// การซื้อตราและการหักแต้มดำเนินการใน RPC แบบ transaction
export async function buySummoningEmblem(userId: string) {
  await assertNotBanned(userId);
  const { data, error } = await supabaseAdmin.rpc("purchase_summoning_emblem", {
    _user_id: userId,
  });
  if (error) throw error;
  return data;
}

// การเลือกการ์ดต้องอยู่ในชุดที่สร้างและล็อกไว้บนเซิร์ฟเวอร์
export async function claimSummoningEmblem(userId: string, selectedCardId: string) {
  await assertNotBanned(userId);
  const { data, error } = await supabaseAdmin.rpc("claim_summoning_emblem", {
    _user_id: userId,
    _card_id: selectedCardId,
  });
  if (error) throw error;

  const result = asRecord(data);
  const card = asRecord(result?.["card"]);
  if (
    !result ||
    !card ||
    typeof card["id"] !== "string" ||
    typeof card["card_no"] !== "number" ||
    typeof card["name"] !== "string" ||
    typeof card["rarity"] !== "string" ||
    !RARITIES.includes(card["rarity"] as Rarity) ||
    typeof card["image_url"] !== "string" ||
    typeof result["isNew"] !== "boolean" ||
    typeof result["pointsGained"] !== "number" ||
    typeof result["fragmentsGained"] !== "number"
  ) {
    throw new Error("ผลการรับการ์ดอัญเชิญไม่ถูกต้อง");
  }

  return {
    ok: true,
    card: {
      id: card["id"],
      card_no: card["card_no"],
      name: card["name"],
      rarity: card["rarity"] as Rarity,
      image_url: card["image_url"],
    },
    isNew: result["isNew"],
    pointsGained: result["pointsGained"],
    fragmentsGained: result["fragmentsGained"],
  };
}
// ==================== ระบบห้องแชทรวมโลก ====================
export interface ChatMessage {
  id: string;
  userId: string;
  displayName: string;
  avatarUrl: string | null;
  masterBadge?: boolean;
  firstFinisher?: boolean;
  message: string;
  createdAt: string;
}

export async function getChatMessages(): Promise<ChatMessage[]> {
  const { data } = await supabaseAdmin
    .from("app_settings")
    .select("value")
    .eq("key", "world_chat")
    .maybeSingle();

  if (!data || !Array.isArray(data.value)) return [];
  return data.value as ChatMessage[];
}

export async function sendChatMessage(userId: string, rawText: string) {
  const text = (rawText ?? "").trim();
  if (!text) throw new Error("กรุณากรอกข้อความ");
  if (text.length > 200) throw new Error("ข้อความยาวเกิน 200 ตัวอักษร");
  const messageId = crypto.randomUUID();
  const createdAt = new Date().toISOString();
  const { data, error } = await supabaseAdmin.rpc("send_world_chat", {
    _user_id: userId,
    _message_id: messageId,
    _message: text,
    _created_at: createdAt,
  });
  if (error) throw error;
  const message = asRecord(data);
  if (!message) throw new Error("ไม่สามารถส่งข้อความแชทได้");
  return { ok: true, message };
}
