import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { log, rewardText, applyReward, bkk } from "./game.server";
import type { Reward } from "./game.server";
import {
  DB_DISCOVERY_BONUS_DEFAULT,
  DB_DUP_FRAGMENTS_DEFAULT,
  DB_DUP_JIGSAW_DEFAULT,
  DB_TIER_WEIGHT,
} from "./game-data";

export type RoyaleSettings = {
  enabled: boolean;
  price: number;
  dup_fragments: number;
  daily_limit: number;
  pity_threshold: number;
  pity_enabled: boolean;
};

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
    daily_limit: Number(v.daily_limit ?? 50),
    pity_threshold: Number(v.pity_threshold ?? 30),
    pity_enabled: v.pity_enabled !== false,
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

export type DbCardPrize = Awaited<ReturnType<typeof drawDbCard>>["card"] & {
  isNew: boolean;
  fragmentsGained: number;
  jigsawGained: number;
  pointsGained: number;
};

export type RoyaleQuotaInfo = {
  used: number;
  limit: number;
  remaining: number;
  pityCount: number;
  pityThreshold: number;
  pityEnabled: boolean;
};

export type RoyaleResult = {
  prizeKey: string;
  label: string;
  text: string;
  dbCard?: DbCardPrize;
  mainCardNo?: number;
  spent: number;
  /** UPDATE 8.0 — การ์ดการันตีที่ได้จากการสุ่มครบเกณฑ์ */
  guaranteed?: DbCardPrize[];
  quota: RoyaleQuotaInfo;
};

type Gate = {
  ok: boolean;
  used: number;
  limit: number;
  remaining: number;
  pity_count: number;
  pity_threshold: number;
  pity_awards?: number;
};

function quotaInfo(settings: RoyaleSettings, gate: Gate): RoyaleQuotaInfo {
  return {
    used: gate.used,
    limit: gate.limit,
    remaining: gate.remaining,
    pityCount: gate.pity_count,
    pityThreshold: settings.pity_threshold,
    pityEnabled: settings.pity_enabled,
  };
}

/** Lucky Royale — สุ่มพิเศษลุ้นรับการ์ด Dimension Breaker */
export async function luckyRoyale(userId: string): Promise<RoyaleResult> {
  const settings = await royaleSettings();
  if (!settings.enabled) throw new Error("Lucky Royale ปิดใช้งานชั่วคราว");

  const { data: p } = await supabaseAdmin
    .from("profiles")
    .select("display_name")
    .eq("id", userId)
    .single();
  if (!p) throw new Error("ไม่พบโปรไฟล์");

  // UPDATE 8.0 — ตรวจ/บันทึกโควตารายวัน + ตัวนับการันตี (อะตอมมิก กันนับซ้ำ)
  const today = bkk().date;
  const { data: gateData, error: gateErr } = await supabaseAdmin.rpc("royale_reserve", {
    _user_id: userId,
    _today: today,
  });
  if (gateErr || !gateData) throw new Error("ระบบโควตาไม่พร้อมใช้งาน ลองอีกครั้ง");
  const gate = gateData as Gate;
  if (!gate.ok) {
    throw new Error(
      `โควตาวันนี้ใช้ครบแล้ว (${gate.used}/${gate.limit} ครั้ง) รอรีเซ็ต 00:00 น. ตามเวลาไทย`,
    );
  }

  const releaseQuota = () =>
    supabaseAdmin.rpc("royale_release", { _user_id: userId, _today: today });

  // หัก SR Point แบบอะตอมมิก — ถ้าแต้มไม่พอจะคืนโควตาและไม่นับเป็นครั้งที่สำเร็จ
  const { data: left } = await supabaseAdmin.rpc("royale_spend", {
    _user_id: userId,
    _price: settings.price,
  });
  if (left === null) {
    await releaseQuota();
    throw new Error(`ต้องมี ${settings.price} SR Point`);
  }

  const { data: rates } = await supabaseAdmin
    .from("lucky_royale_rates")
    .select("*")
    .eq("enabled", true)
    .order("sort_order");
  const rows = rates ?? [];
  if (rows.length === 0) {
    await supabaseAdmin.rpc("royale_refund", { _user_id: userId, _amount: settings.price });
    await releaseQuota();
    throw new Error("ยังไม่ได้ตั้งค่าอัตราของรางวัล");
  }
  const prize = weighted(rows);

  const result: RoyaleResult = {
    prizeKey: prize.key,
    label: prize.label,
    text: prize.label,
    spent: settings.price,
    quota: quotaInfo(settings, gate),
  };

  try {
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

    // การันตี — สุ่มครบเกณฑ์ได้รับการ์ด DB 1 ใบแบบสุ่มเข้าคอลเลกชันจริง
    if ((gate.pity_awards ?? 0) > 0) {
      result.guaranteed = [];
      for (let i = 0; i < (gate.pity_awards ?? 0); i++) {
        const drawn = await drawDbCard(userId);
        result.guaranteed.push({
          ...drawn.card,
          isNew: drawn.isNew,
          fragmentsGained: drawn.fragmentsGained,
          jigsawGained: drawn.jigsawGained,
          pointsGained: drawn.pointsGained,
        });
        result.text += ` 🎖️ การันตี! DB-${drawn.card.tier} ${drawn.card.name}`;
      }
    }

    await supabaseAdmin.from("lucky_royale_pulls").insert({
      user_id: userId,
      display_name: p.display_name,
      prize_key: prize.key,
      prize_text: result.text,
      detail: {
        date: today,
        guaranteed: (result.guaranteed ?? []).map((g) => g.card_no),
        pity_count: gate.pity_count,
      } as never,
    });
    await log(userId, "lucky_royale", {
      prize: prize.key,
      text: result.text,
      guaranteed: (result.guaranteed ?? []).length,
    });
    return result;
  } catch (err) {
    // สุ่มล้มเหลว — คืนแต้มและโควตา ไม่นับเป็นครั้งที่สุ่มสำเร็จ
    await supabaseAdmin.rpc("royale_refund", { _user_id: userId, _amount: settings.price });
    await releaseQuota();
    throw err;
  }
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

  const settings = await royaleSettings();
  const { data: quotaRow } = await supabaseAdmin
    .from("royale_quota")
    .select("quota_date, pulls_today, pity_count")
    .eq("user_id", userId)
    .maybeSingle();
  const today = bkk().date;
  const usedToday = quotaRow && quotaRow.quota_date === today ? quotaRow.pulls_today : 0;

  return {
    bonus: await dbBonusSettings(),
    cards: cardsRes.data ?? [],

    owned: ownedRes.data ?? [],
    rates: ratesRes.data ?? [],
    history: pullsRes.data ?? [],
    srPoints: profRes.data?.sr_points ?? 0,
    settings,
    quota: {
      used: usedToday,
      limit: settings.daily_limit,
      remaining: Math.max(settings.daily_limit - usedToday, 0),
      pityCount: quotaRow?.pity_count ?? 0,
      pityThreshold: settings.pity_threshold,
      pityEnabled: settings.pity_enabled,
    },
  };
}
