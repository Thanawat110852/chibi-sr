import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { log, rewardText, applyReward, bkk } from "./game.server";
import type { Reward } from "./game.server";
import {
  DB_DISCOVERY_BONUS_DEFAULT,
  DB_DUP_FRAGMENTS_DEFAULT,
  DB_DUP_JIGSAW_DEFAULT,
  DB_TIER_WEIGHT,
} from "./game-data";

export type RoyaleSettings = { enabled: boolean; price: number; dup_fragments: number };

export async function royaleSettings(): Promise<RoyaleSettings> {
  const { data } = await supabaseAdmin
    .from("app_settings")
    .select("value")
    .eq("key", "lucky_royale")
    .maybeSingle();
  const v = (data?.value ?? {}) as Partial<RoyaleSettings>;
  return {
    enabled: v.enabled !== false,
    price: Number(v.price ?? 300),
    dup_fragments: Number(v.dup_fragments ?? 100),
  };
}

function weighted<T extends { weight?: number; rate?: number }>(rows: T[]): T {
  const total = rows.reduce((s, r) => s + Number(r.weight ?? r.rate ?? 0), 0);
  let x = Math.random() * total;
  for (const r of rows) {
    x -= Number(r.weight ?? r.rate ?? 0);
    if (x <= 0) return r;
  }
  return rows[rows.length - 1]!;
}

export type DbBonusSettings = {
  enabled: boolean;
  discovery: Record<string, number>;
  dup_fragments: number;
  dup_jigsaw: number;
};

/** UPDATE 7.5.5 — โบนัสค้นพบครั้งแรก + รางวัลการ์ดซ้ำ */
export async function dbBonusSettings(): Promise<DbBonusSettings> {
  const { data } = await supabaseAdmin
    .from("app_settings")
    .select("value")
    .eq("key", "db_bonus")
    .maybeSingle();
  const v = (data?.value ?? {}) as Partial<DbBonusSettings>;
  return {
    enabled: v.enabled !== false,
    discovery: { ...DB_DISCOVERY_BONUS_DEFAULT, ...(v.discovery ?? {}) } as Record<string, number>,
    dup_fragments: Number(v.dup_fragments ?? DB_DUP_FRAGMENTS_DEFAULT),
    dup_jigsaw: Number(v.dup_jigsaw ?? DB_DUP_JIGSAW_DEFAULT),
  };
}

export async function saveDbBonusSettings(patch: Partial<DbBonusSettings>) {
  const current = await dbBonusSettings();
  const next = {
    ...current,
    ...patch,
    discovery: { ...current.discovery, ...(patch.discovery ?? {}) },
  };
  await supabaseAdmin
    .from("app_settings")
    .upsert({ key: "db_bonus", value: next as never }, { onConflict: "key" });
  return next;
}

/** สุ่มการ์ด Dimension Breaker (ระดับ DB-1 ถึง DB-5 ตามน้ำหนัก) */
export async function drawDbCard(userId: string) {
  const { data: all } = await supabaseAdmin.from("db_cards").select("*").eq("active", true);
  const rows = all ?? [];
  if (rows.length === 0) throw new Error("ยังไม่มีการ์ด Dimension Breaker");

  const tiers = [1, 2, 3, 4, 5].filter((t) => rows.some((r) => r.tier === t));
  const tier = Number(
    weighted(tiers.map((t) => ({ t, weight: DB_TIER_WEIGHT[t - 1] ?? 1 }))).t,
  );
  const pool = rows.filter((r) => r.tier === tier);
  const card = pool[Math.floor(Math.random() * pool.length)]!;

  const { data: owned } = await supabaseAdmin
    .from("user_db_cards")
    .select("copies")
    .eq("user_id", userId)
    .eq("db_card_id", card.id)
    .maybeSingle();

  const bonus = await dbBonusSettings();
  let fragmentsGained = 0;
  let jigsawGained = 0;
  let pointsGained = 0;

  if (owned) {
    fragmentsGained = bonus.dup_fragments;
    jigsawGained = bonus.dup_jigsaw;
    await supabaseAdmin
      .from("user_db_cards")
      .update({ copies: owned.copies + 1 })
      .eq("user_id", userId)
      .eq("db_card_id", card.id);
    await applyReward(userId, { fragments: fragmentsGained, jigsaw: jigsawGained });
  } else {
    await supabaseAdmin.from("user_db_cards").insert({ user_id: userId, db_card_id: card.id });
    if (bonus.enabled) {
      pointsGained = Number(bonus.discovery[String(card.tier)] ?? 0);
      if (pointsGained > 0) await applyReward(userId, { points: pointsGained });
    }
    if (!card.first_finder) {
      await supabaseAdmin
        .from("db_cards")
        .update({ first_finder: userId, first_found_at: new Date().toISOString() })
        .eq("id", card.id)
        .is("first_finder", null);
    }
  }

  await log(userId, "db_card", {
    card_no: card.card_no,
    tier: card.tier,
    isNew: !owned,
    pointsGained,
    fragmentsGained,
    jigsawGained,
  });
  return {
    card: {
      id: card.id,
      card_no: card.card_no,
      name: card.name,
      tier: card.tier,
      anime: card.anime,
      image_url: card.image_url,
    },
    isNew: !owned,
    fragmentsGained,
    jigsawGained,
    pointsGained,
  };
}


async function randomMainCardNo(): Promise<number | null> {
  const { data } = await supabaseAdmin.from("cards").select("card_no").eq("active", true);
  const rows = data ?? [];
  if (rows.length === 0) return null;
  return rows[Math.floor(Math.random() * rows.length)]!.card_no;
}

function prizeReward(key: string): Reward | null {
  const frag = /^frag(\d+)$/.exec(key);
  if (frag) return { fragments: Number(frag[1]) };
  const jig = /^jigsaw(\d+)$/.exec(key);
  if (jig) return { jigsaw: Number(jig[1]) };
  const pt = /^point(\d+)$/.exec(key);
  if (pt) return { points: Number(pt[1]) };
  return null;
}

export type RoyaleResult = {
  prizeKey: string;
  label: string;
  text: string;
  dbCard?: Awaited<ReturnType<typeof drawDbCard>>["card"] & {
    isNew: boolean;
    fragmentsGained: number;
    jigsawGained: number;
    pointsGained: number;
  };
  mainCardNo?: number;
  spent: number;
};


/** Lucky Royale — สุ่มพิเศษลุ้นรับการ์ด Dimension Breaker */
export async function luckyRoyale(userId: string): Promise<RoyaleResult> {
  const settings = await royaleSettings();
  if (!settings.enabled) throw new Error("Lucky Royale ปิดใช้งานชั่วคราว");

  const { data: p } = await supabaseAdmin
    .from("profiles")
    .select("sr_points, display_name")
    .eq("id", userId)
    .single();
  if (!p) throw new Error("ไม่พบโปรไฟล์");
  if (p.sr_points < settings.price) throw new Error(`ต้องมี ${settings.price} SR Point`);

  await supabaseAdmin
    .from("profiles")
    .update({ sr_points: p.sr_points - settings.price })
    .eq("id", userId);

  const { data: rates } = await supabaseAdmin
    .from("lucky_royale_rates")
    .select("*")
    .eq("enabled", true)
    .order("sort_order");
  const rows = rates ?? [];
  if (rows.length === 0) throw new Error("ยังไม่ได้ตั้งค่าอัตราของรางวัล");
  const prize = weighted(rows);

  const result: RoyaleResult = {
    prizeKey: prize.key,
    label: prize.label,
    text: prize.label,
    spent: settings.price,
  };

  if (prize.key === "db_card") {
    const drawn = await drawDbCard(userId);
    result.dbCard = {
      ...drawn.card,
      isNew: drawn.isNew,
      fragmentsGained: drawn.fragmentsGained,
      jigsawGained: drawn.jigsawGained,
      pointsGained: drawn.pointsGained,
    };
    result.text = drawn.isNew
      ? `🌌 DB-${drawn.card.tier} ${drawn.card.name}${drawn.pointsGained ? ` (+${drawn.pointsGained} SR Point)` : ""}`
      : `🌌 การ์ดซ้ำ → +${drawn.fragmentsGained} Fragment +${drawn.jigsawGained} Jigsaw`;

  } else if (prize.key === "main_card") {
    const cardNo = await randomMainCardNo();
    if (cardNo) {
      await applyReward(userId, { card_no: cardNo });
      result.mainCardNo = cardNo;
      result.text = `🎴 การ์ดหมายเลข ${cardNo}`;
    }
  } else {
    const reward = prizeReward(prize.key);
    if (reward) {
      await applyReward(userId, reward);
      result.text = rewardText(reward);
    }
  }

  await supabaseAdmin.from("lucky_royale_pulls").insert({
    user_id: userId,
    display_name: p.display_name,
    prize_key: prize.key,
    prize_text: result.text,
    detail: { date: bkk().date } as never,
  });
  await log(userId, "lucky_royale", { prize: prize.key, text: result.text });
  return result;
}

export async function loadDbState(userId: string) {
  const [cardsRes, ownedRes, ratesRes, pullsRes, profRes] = await Promise.all([
    supabaseAdmin.from("db_cards").select("*").order("card_no"),
    supabaseAdmin.from("user_db_cards").select("db_card_id, copies").eq("user_id", userId),
    supabaseAdmin.from("lucky_royale_rates").select("*").eq("enabled", true).order("sort_order"),
    supabaseAdmin
      .from("lucky_royale_pulls")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(30),
    supabaseAdmin.from("profiles").select("sr_points").eq("id", userId).single(),
  ]);
  return {
    bonus: await dbBonusSettings(),
    cards: cardsRes.data ?? [],

    owned: ownedRes.data ?? [],
    rates: ratesRes.data ?? [],
    history: pullsRes.data ?? [],
    srPoints: profRes.data?.sr_points ?? 0,
    settings: await royaleSettings(),
  };
}
