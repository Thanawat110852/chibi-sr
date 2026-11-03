import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const getDbState = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const r = await import("./royale.server");
    return await r.loadDbState(context.userId);
  });

export const spinRoyale = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const g = await import("./game.server");
    const r = await import("./royale.server");
    await g.assertNotBanned(context.userId);
    return await r.luckyRoyale(context.userId);
  });

export const devRoyaleOverview = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const g = await import("./game.server");
    const r = await import("./royale.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await g.requireDeveloper(context.userId);
    const [rates, cards, pulls] = await Promise.all([
      supabaseAdmin.from("lucky_royale_rates").select("*").order("sort_order"),
      supabaseAdmin.from("db_cards").select("*").order("card_no"),
      supabaseAdmin
        .from("lucky_royale_pulls")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(60),
    ]);
    return {
      settings: await r.royaleSettings(),
      bonus: await r.dbBonusSettings(),

      rates: rates.data ?? [],
      cards: cards.data ?? [],
      pulls: pulls.data ?? [],
    };
  });

export const devSetRoyaleSettings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (data: {
      price: number;
      enabled: boolean;
      dup_fragments: number;
      daily_limit: number;
      pity_threshold: number;
      pity_enabled: boolean;
    }) => data,
  )
  .handler(async ({ data, context }) => {
    const g = await import("./game.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await g.requireDeveloper(context.userId);
    await supabaseAdmin
      .from("app_settings")
      .upsert({ key: "lucky_royale", value: data as never }, { onConflict: "key" });
    await g.devLog(context.userId, "royale_settings", { ...data });
    return { ok: true };
  });

export const devSetRoyaleRate = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (data: { key: string; label: string; weight: number; enabled: boolean; sort_order?: number }) =>
      data,
  )
  .handler(async ({ data, context }) => {
    const g = await import("./game.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await g.requireDeveloper(context.userId);
    await supabaseAdmin.from("lucky_royale_rates").upsert(
      {
        key: data.key.trim(),
        label: data.label.trim() || data.key,
        weight: data.weight,
        enabled: data.enabled,
        sort_order: data.sort_order ?? 99,
      },
      { onConflict: "key" },
    );
    await g.devLog(context.userId, "royale_rate", { ...data });
    return { ok: true };
  });

export const devDeleteRoyaleRate = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { key: string }) => data)
  .handler(async ({ data, context }) => {
    const g = await import("./game.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await g.requireDeveloper(context.userId);
    await supabaseAdmin.from("lucky_royale_rates").delete().eq("key", data.key);
    await g.devLog(context.userId, "royale_rate_delete", { key: data.key });
    return { ok: true };
  });

export const devSetDbCard = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (data: {
      id?: string;
      card_no: number;
      name: string;
      tier: number;
      anime?: string;
      image_url?: string;
      fragment_value?: number;
      active?: boolean;
    }) => data,
  )
  .handler(async ({ data, context }) => {
    const g = await import("./game.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await g.requireDeveloper(context.userId);
    const row = {
      card_no: data.card_no,
      name: data.name.trim(),
      tier: data.tier,
      anime: data.anime ?? "",
      image_url: data.image_url || `/cards/db/t${data.tier}.png`,
      fragment_value: data.fragment_value ?? 100,
      active: data.active ?? true,
    };
    if (data.id) {
      await supabaseAdmin.from("db_cards").update(row).eq("id", data.id);
    } else {
      const { error } = await supabaseAdmin.from("db_cards").insert(row);
      if (error) throw new Error("หมายเลขการ์ดนี้มีอยู่แล้ว");
    }
    await g.devLog(context.userId, "db_card_set", { ...row });
    return { ok: true };
  });

export const devDeleteDbCard = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { id: string }) => data)
  .handler(async ({ data, context }) => {
    const g = await import("./game.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await g.requireDeveloper(context.userId);
    await supabaseAdmin.from("db_cards").delete().eq("id", data.id);
    await g.devLog(context.userId, "db_card_delete", { id: data.id });
    return { ok: true };
  });

/** UPDATE 7.5.5 — ตั้งค่าโบนัสค้นพบ / รางวัลการ์ดซ้ำ */
export const devSetDbBonus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (data: {
      enabled?: boolean;
      dup_fragments?: number;
      dup_jigsaw?: number;
      discovery?: Record<string, number>;
    }) => data,
  )
  .handler(async ({ data, context }) => {
    const g = await import("./game.server");
    const r = await import("./royale.server");
    await g.requireDeveloper(context.userId);
    const next = await r.saveDbBonusSettings(data);
    await g.devLog(context.userId, "db_bonus_settings", { ...data });
    return next;
  });

export const devResetDbCollection = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { userId: string }) => data)
  .handler(async ({ data, context }) => {
    const g = await import("./game.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await g.requireDeveloper(context.userId);
    await supabaseAdmin.from("user_db_cards").delete().eq("user_id", data.userId);
    await g.devLog(context.userId, "db_collection_reset", { user: data.userId });
    return { ok: true };
  });
