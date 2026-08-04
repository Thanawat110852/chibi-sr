import { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { Rarity } from "./game-data";
import { DISCOVERY_RARITIES, JIGSAW_PER_POINT, MISSIONS, TOTAL_CARDS, tierName, titleFromBadges } from "./game-data";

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
  const p = await getProfileRaw(userId);
  if (p.jigsaw < usable) throw new Error("Jigsaw ไม่เพียงพอ");
  const gained = usable / JIGSAW_PER_POINT;
  const { error } = await supabaseAdmin
    .from("profiles")
    .update({ jigsaw: p.jigsaw - usable, sr_points: p.sr_points + gained })
    .eq("id", userId);
  if (error) throw error;
  await log(userId, "jigsaw_exchange", { pieces: usable, gained });
  return { used: usable, gained };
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

  const { data: owned } = await supabaseAdmin
    .from("user_cards")
    .select("copies")
    .eq("user_id", userId)
    .eq("card_id", card.id)
    .maybeSingle();

  const { data: rate } = await supabaseAdmin
    .from("drop_rates")
    .select("fragment_value")
    .eq("rarity", rarity)
    .single();

  let pointsGained = 0;
  let fragmentsGained = 0;
  if (owned) {
    fragmentsGained = rate?.fragment_value ?? 1;
    await supabaseAdmin
      .from("user_cards")
      .update({ copies: owned.copies + 1 })
      .eq("user_id", userId)
      .eq("card_id", card.id);
  } else {
    pointsGained = card.points;
    await supabaseAdmin.from("user_cards").insert({ user_id: userId, card_id: card.id });
  }

  const prof = await getProfileRaw(userId);
  await supabaseAdmin
    .from("profiles")
    .update({
      sr_points: prof.sr_points + pointsGained,
      fragments: prof.fragments + fragmentsGained,
    })
    .eq("id", userId);

  const firstDiscovery = await recordDiscovery(userId, card);
  const uniqueTotal = await uniqueCount(userId);
  await maybeCrownFinisher(userId, uniqueTotal);
  await syncBadges(userId);
  await log(userId, "open", {
    card_no: card.card_no,
    name: card.name,
    rarity,
    isNew: !owned,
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
    isNew: !owned,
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
    await supabaseAdmin
      .from("game_state")
      .update({ first_finisher: userId, first_finished_at: new Date().toISOString() })
      .eq("id", true);
    await supabaseAdmin.from("profiles").update({ first_finisher: true }).eq("id", userId);
    await supabaseAdmin.from("mail_messages").insert({
      title: "🎉 ผู้สะสมครบ 67 ใบคนแรก!",
      body: "ยินดีด้วย! คุณเป็นผู้สะสมการ์ดครบ 67 ใบคนแรก รับเงินรางวัล 100 บาท ติดต่อผู้พัฒนาเพื่อรับรางวัล",
      target_user: userId,
      reward: {},
    });
  }
}

export async function spendOpen(userId: string) {
  const p = await getProfileRaw(userId);
  if (p.free_opens > 0) {
    await supabaseAdmin.from("profiles").update({ free_opens: p.free_opens - 1 }).eq("id", userId);
    return;
  }
  if (p.bonus_opens > 0) {
    await supabaseAdmin.from("profiles").update({ bonus_opens: p.bonus_opens - 1 }).eq("id", userId);
    return;
  }
  throw new Error("สิทธิ์เปิดการ์ดหมดแล้ว ซื้อเพิ่มได้ที่ร้านค้า");
}

export async function applyReward(userId: string, reward: Reward) {
  const p = await getProfileRaw(userId);
  await supabaseAdmin
    .from("profiles")
    .update({
      sr_points: p.sr_points + (reward.points ?? 0),
      fragments: p.fragments + (reward.fragments ?? 0),
      bonus_opens: p.bonus_opens + (reward.opens ?? 0),
      msr_tickets: p.msr_tickets + (reward.msr_packs ?? 0),
      transfer_tickets: p.transfer_tickets + (reward.transfers ?? 0),
      master_badge: p.master_badge || reward.badge === true,
    })
    .eq("id", userId);
}

export function rewardText(r: Reward): string {
  const parts: string[] = [];
  if (r.opens) parts.push(`เปิดฟรี ${r.opens} ครั้ง`);
  if (r.points) parts.push(`${r.points} SR Point`);
  if (r.fragments) parts.push(`${r.fragments} Fragment`);
  if (r.msr_packs) parts.push(`MSR Pack ${r.msr_packs} ครั้ง`);
  if (r.transfers) parts.push(`Transfer Card ${r.transfers} ใบ`);
  if (r.badge) parts.push("Master Collector Badge");
  return parts.length ? parts.join(" + ") : "ไม่มีรางวัล";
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
        .select("reason, end_at")
        .eq("user_id", userId)
        .eq("active", true)
        .gt("end_at", new Date().toISOString())
        .maybeSingle(),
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

  const { data: mails } = await supabaseAdmin
    .from("mail_messages")
    .select("id")
    .or(`target_user.is.null,target_user.eq.${userId}`);
  const { data: mailClaims } = await supabaseAdmin
    .from("mail_claims")
    .select("mail_id, read_at")
    .eq("user_id", userId);
  const readIds = new Set((mailClaims ?? []).filter((m) => m.read_at).map((m) => m.mail_id));
  const unreadMail = (mails ?? []).filter((m) => !readIds.has(m.id)).length;

  return {
    profile: {
      ...profile,
      unique,
      tier: tierName(unique),
      totalOpens: profile.free_opens + profile.bonus_opens,
    },
    cards: cardsRes.data ?? [],
    owned,
    rates: ratesRes.data ?? [],
    shop: shopRes.data ?? [],
    missions: MISSIONS.map((m) => ({
      ...m,
      done: unique >= m.need,
      claimed: claimed.includes(m.key),
    })),
    ban: banRes.data ?? null,
    isDeveloper: (roleRes.data ?? []).length > 0,
    unreadMail,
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
