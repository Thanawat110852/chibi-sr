/** ===== Season Pass — Server Logic (10 วัน/ซีซัน, FREE/SPECIAL 30 ขั้น, 30 EXP ต่อขั้น) =====
 * ทุกธุรกรรมตรวจจาก Backend + atomic ป้องกันรับซ้ำ/ซื้อซ้ำ
 * ไม่แตะระบบเดิม (Dimension Breaker, Online Reward, ธีม, ข้อมูลผู้เล่น)
 */
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import {
  DEFAULT_FREE_REWARDS,
  DEFAULT_SPECIAL_REWARDS,
  MISSION_POOL,
  SEASON_EXP_PER_TIER,
  dailyMissions,
  REWARD_TYPE_LABEL,
  type SeasonRewardType,
} from "./season-data";

/* ---------- เวลาไทย (UTC+7) ---------- */
export function bkkDate(): string {
  return new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10);
}
export function bkkDayStartIso(): string {
  return new Date(`${bkkDate()}T00:00:00+07:00`).toISOString();
}

/* ---------- ซีซันที่กำลังดำเนินอยู่ (อ้างอิงเวลา Backend) ---------- */
export type SeasonRow = {
  id: string;
  name: string;
  description: string;
  starts_at: string;
  ends_at: string;
  status: string;
  pass_price: number;
};

export async function resolveSeason(): Promise<SeasonRow | null> {
  const nowIso = new Date().toISOString();
  // ปิดซีซันที่หมดเวลาอัตโนมัติ (เก็บประวัติ/ข้อมูลทั้งหมดไว้)
  await supabaseAdmin.from("seasons").update({ status: "ended" }).eq("status", "active").lt("ends_at", nowIso);
  const { data } = await supabaseAdmin
    .from("seasons")
    .select("id, name, description, starts_at, ends_at, status, pass_price")
    .eq("status", "active")
    .lte("starts_at", nowIso)
    .gte("ends_at", nowIso)
    .order("starts_at", { ascending: false })
    .limit(1);
  return (data?.[0] as SeasonRow | undefined) ?? null;
}

export async function getProgress(userId: string, seasonId: string) {
  const { data } = await supabaseAdmin
    .from("user_season_progress")
    .select("exp, has_special_pass")
    .eq("user_id", userId)
    .eq("season_id", seasonId)
    .maybeSingle();
  return { exp: data?.exp ?? 0, has_special_pass: data?.has_special_pass ?? false };
}

async function addExp(userId: string, seasonId: string, amount: number) {
  const cur = await getProgress(userId, seasonId);
  await supabaseAdmin.from("user_season_progress").upsert(
    { user_id: userId, season_id: seasonId, exp: cur.exp + amount },
    { onConflict: "user_id,season_id" },
  );
}

/* ---------- ภารกิจรายวัน (สุ่ม 12 ข้อ/วัน จากคลัง 18 ข้อ) ---------- */
export async function todayMissions(userId: string, seasonId: string) {
  const date = bkkDate();
  const start = bkkDayStartIso();
  const set = dailyMissions(date);
  const [{ data: logs }, { data: claims }] = await Promise.all([
    supabaseAdmin
      .from("activity_log")
      .select("kind")
      .eq("user_id", userId)
      .gte("created_at", start),
    supabaseAdmin
      .from("user_season_mission_claims")
      .select("mission_key")
      .eq("user_id", userId)
      .eq("mission_date", date),
  ]);
  const countOf = (kinds: string[]) => (logs ?? []).filter((l) => kinds.includes(l.kind)).length;
  const claimedKeys = new Set((claims ?? []).map((c) => c.mission_key));
  return set.map((m) => {
    const progress = countOf(m.kinds);
    return {
      key: m.key,
      icon: m.icon,
      label: m.label,
      exp: m.exp,
      need: m.need,
      progress: Math.min(progress, m.need),
      done: progress >= m.need,
      claimed: claimedKeys.has(m.key),
    };
  });
}

/** บันทึก "เปิดดูหน้า" สำหรับภารกิจเปิดหน้า (ลบซ้ำต่อวัน) */
export async function logVisit(userId: string, kind: string) {
  if (!["visit_season", "visit_ranking", "visit_collection"].includes(kind)) return;
  const start = bkkDayStartIso();
  const { count } = await supabaseAdmin
    .from("activity_log")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .eq("kind", kind)
    .gte("created_at", start);
  if ((count ?? 0) === 0) {
    await supabaseAdmin.from("activity_log").insert({ user_id: userId, kind, detail: {} });
  }
}

/* ---------- สรุปสำหรับแบนเนอร์หน้าหลัก ---------- */
export async function seasonSummary(userId: string) {
  const season = await resolveSeason();
  if (!season) return { active: false as const };
  const [{ data: rewards }, { data: claims }, { data: ownedCards }] = await Promise.all([
    supabaseAdmin.from("season_pass_rewards").select("track, tier").eq("season_id", season.id),
    supabaseAdmin.from("user_season_claims").select("track, tier").eq("user_id", userId).eq("season_id", season.id),
    supabaseAdmin.from("user_season_cards").select("card_id").eq("user_id", userId),
  ]);
  const progress = await getProgress(userId, season.id);
  const claimedSet = new Set((claims ?? []).map((c) => `${c.track}:${c.tier}`));
  const claimable = (rewards ?? []).filter(
    (r) =>
      r.tier * SEASON_EXP_PER_TIER <= progress.exp &&
      !claimedSet.has(`${r.track}:${r.tier}`) &&
      (r.track === "free" || progress.has_special_pass),
  ).length;
  const missions = await todayMissions(userId, season.id);
  const missionClaimable = missions.filter((m) => m.done && !m.claimed).length;
  return {
    active: true as const,
    seasonId: season.id,
    name: season.name,
    endsAt: season.ends_at,
    exp: progress.exp,
    hasPass: progress.has_special_pass,
    seasonCardsOwned: (ownedCards ?? []).length,
    claimable,
    missionClaimable,
  };
}

/** รายการ SSR Limited ที่ผู้เล่นได้รับจากทุกซีซัน */
export async function ownedLimitedCardsForUser(userId: string) {
  const { data: ownedRows, error: ownedError } = await supabaseAdmin
    .from("user_season_cards")
    .select("card_id, claimed_at")
    .eq("user_id", userId)
    .order("claimed_at", { ascending: false });
  if (ownedError) throw ownedError;

  const owned = ownedRows ?? [];
  const cardIds = [...new Set(owned.map((row) => row.card_id))];
  if (cardIds.length === 0) return [];

  const { data: cards, error: cardsError } = await supabaseAdmin
    .from("season_limited_cards")
    .select("id, season_id, slot, card_name, character_name, description, image_url, hologram_style")
    .in("id", cardIds)
    .order("slot");
  if (cardsError) throw cardsError;

  const seasonIds = [...new Set((cards ?? []).map((card) => card.season_id))];
  const { data: seasons, error: seasonsError } = await supabaseAdmin
    .from("seasons")
    .select("id, name")
    .in("id", seasonIds);
  if (seasonsError) throw seasonsError;

  const claimedAtByCard = new Map(owned.map((row) => [row.card_id, row.claimed_at]));
  const seasonNameById = new Map((seasons ?? []).map((season) => [season.id, season.name]));
  return (cards ?? [])
    .map((card) => ({
      ...card,
      claimed_at: claimedAtByCard.get(card.id) ?? null,
      season_name: seasonNameById.get(card.season_id) ?? "Season Pass",
    }))
    .sort((a, b) => (b.claimed_at ?? "").localeCompare(a.claimed_at ?? ""));
}

/* ---------- หน้า Season Pass ของผู้เล่น ---------- */
export async function seasonPageState(userId: string) {
  const season = await resolveSeason();
  if (!season) return { active: false as const };

  const [progress, rewardsRes, cardsRes, ownedRes, claimsRes, profRes, missions] = await Promise.all([
    getProgress(userId, season.id),
    supabaseAdmin.from("season_pass_rewards").select("*").eq("season_id", season.id),
    supabaseAdmin
      .from("season_limited_cards")
      .select("*")
      .eq("season_id", season.id)
      .order("slot"),
    supabaseAdmin.from("user_season_cards").select("card_id").eq("user_id", userId),
    supabaseAdmin.from("user_season_claims").select("track, tier").eq("user_id", userId).eq("season_id", season.id),
    supabaseAdmin.from("profiles").select("fragments").eq("id", userId).single(),
    todayMissions(userId, season.id),
  ]);

  const claimedSet = new Set((claimsRes.data ?? []).map((c) => `${c.track}:${c.tier}`));
  const ownedCardIds = new Set((ownedRes.data ?? []).map((o) => o.card_id));

  return {
    active: true as const,
    season,
    progress,
    fragments: profRes.data?.fragments ?? 0,
    rewards: rewardsRes.data ?? [],
    limitedCards: (cardsRes.data ?? []).map((c) => ({ ...c, owned: ownedCardIds.has(c.id) })),
    claims: [...claimedSet],
    missions,
    tier: Math.floor(progress.exp / SEASON_EXP_PER_TIER),
  };
}

/* ---------- ซื้อ Special Pass (399 Fragment, atomic ป้องกันซื้อซ้ำ) ---------- */
export async function buySpecialPass(userId: string) {
  const season = await resolveSeason();
  if (!season) throw new Error("ไม่มีซีซันที่กำลังดำเนินอยู่");
  const progress = await getProgress(userId, season.id);
  if (progress.has_special_pass) throw new Error("คุณมี Special Pass ของซีซันนี้อยู่แล้ว");

  const { data: prof } = await supabaseAdmin
    .from("profiles")
    .select("fragments")
    .eq("id", userId)
    .single();
  const price = season.pass_price;
  if (!prof || prof.fragments < price) throw new Error(`Fragment ไม่เพียงพอ (ต้องใช้ ${price})`);

  // atomic: หักได้เฉพาะเมื่อยอดคงเหลือยัง >= ราคา
  const { data: upd } = await supabaseAdmin
    .from("profiles")
    .update({ fragments: prof.fragments - price })
    .eq("id", userId)
    .gte("fragments", price)
    .select("fragments")
    .maybeSingle();
  if (!upd) throw new Error("Fragment ไม่เพียงพอ");

  await supabaseAdmin.from("user_season_progress").upsert(
    {
      user_id: userId,
      season_id: season.id,
      has_special_pass: true,
      purchased_at: new Date().toISOString(),
    },
    { onConflict: "user_id,season_id" },
  );
  const g = await import("./game.server");
  await g.log(userId, "season_pass_buy", { season: season.id, price });
  return { fragments: upd.fragments };
}

/* ---------- รับรางวัล (ตรวจ EXP / พาส / ประวัติรับ ทั้งหมดจาก Backend) ---------- */
export async function claimSeasonReward(userId: string, track: "free" | "special", tier: number) {
  const season = await resolveSeason();
  if (!season) throw new Error("ไม่มีซีซันที่กำลังดำเนินอยู่");
  if (track !== "free" && track !== "special") throw new Error("เส้นทางไม่ถูกต้อง");
  if (!Number.isInteger(tier) || tier < 1 || tier > 30) throw new Error("ขั้นไม่ถูกต้อง");

  const progress = await getProgress(userId, season.id);
  if (progress.exp < tier * SEASON_EXP_PER_TIER)
    throw new Error(`ต้องมี EXP ครบ ${tier * SEASON_EXP_PER_TIER} ก่อนจึงจะรับขั้นที่ ${tier} ได้`);
  if (track === "special" && !progress.has_special_pass)
    throw new Error("ขั้นนี้ต้องมี Special Pass จึงจะรับรางวัลได้");

  // บันทึกการรับก่อนแจก — insert ซ้ำไม่สำเร็จ = รับไปแล้ว (ป้องกันกดซ้ำ/คำขอพร้อมกัน)
  const { data: claimRow } = await supabaseAdmin
    .from("user_season_claims")
    .insert({ user_id: userId, season_id: season.id, track, tier })
    .select("tier")
    .maybeSingle();
  if (!claimRow) throw new Error("คุณรับรางวัลขั้นนี้ไปแล้ว");

  const { data: reward } = await supabaseAdmin
    .from("season_pass_rewards")
    .select("*")
    .eq("season_id", season.id)
    .eq("track", track)
    .eq("tier", tier)
    .maybeSingle();

  let rewardText = "ไม่มีรางวัล";
  if (reward) {
    const type = reward.reward_type as SeasonRewardType;
    const amount = reward.reward_amount;
    if (type === "ssr_card") {
      const { data: card } = await supabaseAdmin
        .from("season_limited_cards")
        .select("*")
        .eq("season_id", season.id)
        .eq("slot", amount)
        .maybeSingle();
      if (card) {
        // บันทึกลงคลังถาวร (ไม่จำกัดจำนวนสำเนาตามเงื่อนไขเกม, กันซ้ำด้วย PK)
        const { data: owned } = await supabaseAdmin
          .from("user_season_cards")
          .insert({ user_id: userId, card_id: card.id })
          .select("card_id")
          .maybeSingle();
        rewardText = `SSR Limited ประจำซีซัน: ${card.card_name || `ใบที่ ${amount}`}`;
        if (!owned) rewardText += " (มีอยู่แล้ว)";
      } else {
        rewardText = "SSR Limited (ยังไม่ได้ตั้งค่า — ติดต่อผู้พัฒนา)";
      }
    } else {
      const g = await import("./game.server");
      const rewardObj: Record<string, number> = {};
      if (type === "points") rewardObj["points"] = amount;
      if (type === "jigsaw") rewardObj["jigsaw"] = amount;
      if (type === "fragments") rewardObj["fragments"] = amount;
      if (type === "opens") rewardObj["opens"] = amount;
      await g.applyReward(userId, rewardObj as never);
      rewardText = `${REWARD_TYPE_LABEL[type]} × ${amount}`;
    }
  }

  const g = await import("./game.server");
  await g.log(userId, "season_claim", { season: season.id, track, tier, reward: rewardText });
  return { rewardText, tier };
}

/* ---------- รับ EXP จากภารกิจรายวัน ---------- */
export async function claimSeasonMission(userId: string, key: string) {
  const season = await resolveSeason();
  if (!season) throw new Error("ไม่มีซีซันที่กำลังดำเนินอยู่");
  const date = bkkDate();
  const mission = dailyMissions(date).find((m) => m.key === key);
  if (!mission) throw new Error("ภารกิจนี้ไม่อยู่ในรายการของวันนี้");

  const start = bkkDayStartIso();
  const { count } = await supabaseAdmin
    .from("activity_log")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .in("kind", mission.kinds)
    .gte("created_at", start);
  if ((count ?? 0) < mission.need) throw new Error("ยังทำภารกิจนี้ไม่ครบ");

  const { data: row } = await supabaseAdmin
    .from("user_season_mission_claims")
    .insert({ user_id: userId, mission_date: date, mission_key: key })
    .select("mission_key")
    .maybeSingle();
  if (!row) throw new Error("รับ EXP ภารกิจนี้ไปแล้ว");

  await addExp(userId, season.id, mission.exp);
  const g = await import("./game.server");
  await g.log(userId, "season_mission", { key, exp: mission.exp });
  return { exp: mission.exp };
}

/* ============================================================
 * ฝั่งผู้พัฒนา (เรียกผ่าน requireDeveloper ใน season.functions.ts)
 * ============================================================ */
export async function devSeasonData(seasonId?: string) {
  const { data: seasons } = await supabaseAdmin
    .from("seasons")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(10);
  const list = seasons ?? [];
  const current = list.find((s) => s.id === seasonId) ?? list[0] ?? null;
  if (!current) return { seasons: [], current: null, rewards: [], limitedCards: [] };
  const [rewards, cards] = await Promise.all([
    supabaseAdmin.from("season_pass_rewards").select("*").eq("season_id", current.id),
    supabaseAdmin.from("season_limited_cards").select("*").eq("season_id", current.id).order("slot"),
  ]);
  return { seasons: list, current, rewards: rewards.data ?? [], limitedCards: cards.data ?? [] };
}

export async function devSaveSeason(input: {
  id?: string;
  name: string;
  description?: string;
  starts_at: string;
  ends_at: string;
  status: string;
  pass_price?: number;
}) {
  if (!input.name.trim()) throw new Error("ต้องตั้งชื่อซีซัน");
  if (new Date(input.ends_at) <= new Date(input.starts_at)) throw new Error("วันสิ้นสุดต้องหลังวันเริ่ม");
  const status = ["draft", "active", "ended"].includes(input.status) ? input.status : "draft";
  const row = {
    name: input.name.trim(),
    description: input.description ?? "",
    starts_at: input.starts_at,
    ends_at: input.ends_at,
    status,
    pass_price: input.pass_price ?? 399,
  };
  let id = input.id;
  if (id) {
    await supabaseAdmin.from("seasons").update(row).eq("id", id);
  } else {
    const { data } = await supabaseAdmin.from("seasons").insert(row).select("id").single();
    id = data!.id;
  }
  if (status === "active") {
    await supabaseAdmin
      .from("seasons")
      .update({ status: "ended" })
      .eq("status", "active")
      .neq("id", id!);
  }
  return { id: id! };
}

/** สร้างค่าเริ่มต้น: รางวัลครบ 60 ขั้น + ช่อง SSR Limited 3 ใบ (ไม่ทับข้อมูลที่มีอยู่) */
export async function devSeedSeason(seasonId: string) {
  const rows = [
    ...DEFAULT_FREE_REWARDS.map(([tier, type, amount]) => ({ season_id: seasonId, track: "free", tier, reward_type: type, reward_amount: amount })),
    ...DEFAULT_SPECIAL_REWARDS.map(([tier, type, amount]) => ({ season_id: seasonId, track: "special", tier, reward_type: type, reward_amount: amount })),
  ];
  const { error } = await supabaseAdmin.from("season_pass_rewards").upsert(rows, { onConflict: "season_id,track,tier", ignoreDuplicates: false });
  if (error) throw error;
  await supabaseAdmin.from("season_limited_cards").upsert(
    [1, 2, 3].map((slot) => ({ season_id: seasonId, slot })),
    { onConflict: "season_id,slot", ignoreDuplicates: true },
  );
  return { ok: true };
}

export async function devSaveSeasonCard(input: {
  season_id: string;
  slot: number;
  character_name: string;
  card_name: string;
  description?: string;
  image_url?: string;
  hologram_style?: string;
}) {
  const { error } = await supabaseAdmin.from("season_limited_cards").upsert(
    {
      season_id: input.season_id,
      slot: input.slot,
      character_name: input.character_name,
      card_name: input.card_name,
      description: input.description ?? "",
      image_url: input.image_url ?? "",
      hologram_style: input.hologram_style ?? "holo-anime",
    },
    { onConflict: "season_id,slot" },
  );
  if (error) throw error;
  return { ok: true };
}

export async function devSaveReward(input: {
  season_id: string;
  track: "free" | "special";
  tier: number;
  reward_type: SeasonRewardType;
  reward_amount: number;
}) {
  const { error } = await supabaseAdmin.from("season_pass_rewards").upsert(
    {
      season_id: input.season_id,
      track: input.track,
      tier: input.tier,
      reward_type: input.reward_type,
      reward_amount: input.reward_amount,
    },
    { onConflict: "season_id,track,tier" },
  );
  if (error) throw error;
  return { ok: true };
}

/** ปุ่มทดสอบ: เพิ่ม Season EXP ให้ผู้เล่น */
export async function devAddSeasonExp(userId: string, amount: number) {
  const season = await resolveSeason();
  const target = season ?? (await latestSeason());
  if (!target) throw new Error("ยังไม่มีซีซัน");
  await addExp(userId, target.id, amount);
  return { ok: true };
}

async function latestSeason() {
  const { data } = await supabaseAdmin
    .from("seasons")
    .select("id")
    .in("status", ["active", "draft"])
    .order("created_at", { ascending: false })
    .limit(1);
  return data?.[0] ?? null;
}

export { MISSION_POOL };
