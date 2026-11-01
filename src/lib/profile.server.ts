import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { log } from "./game.server";

export type ProfileSettings = {
  friend_id_change_enabled: boolean;
  friend_id_change_price: number;
  friend_id_change_limit: number;
  avatar_change_enabled: boolean;
};

export const DEFAULT_SETTINGS: ProfileSettings = {
  friend_id_change_enabled: true,
  friend_id_change_price: 0,
  friend_id_change_limit: 3,
  avatar_change_enabled: true,
};

export async function getSettings(): Promise<ProfileSettings> {
  const { data } = await supabaseAdmin
    .from("app_settings")
    .select("value")
    .eq("key", "profile")
    .maybeSingle();
  return { ...DEFAULT_SETTINGS, ...((data?.value ?? {}) as Partial<ProfileSettings>) };
}

export async function setSettings(patch: Partial<ProfileSettings>) {
  const current = await getSettings();
  const value = { ...current, ...patch };
  await supabaseAdmin
    .from("app_settings")
    .upsert({ key: "profile", value: value as never, updated_at: new Date().toISOString() });
  return value;
}

export async function listBackgrounds() {
  const { data } = await supabaseAdmin
    .from("profile_backgrounds")
    .select("*")
    .order("sort_order");
  return data ?? [];
}

export async function ownedKeys(userId: string) {
  const { data } = await supabaseAdmin
    .from("user_backgrounds")
    .select("background_key")
    .eq("user_id", userId);
  return (data ?? []).map((r) => r.background_key);
}

/** ข้อมูลสำหรับหน้าปรับแต่งโปรไฟล์ + ร้านพื้นหลัง */
export async function customization(userId: string) {
  const [all, owned, settings, hist] = await Promise.all([
    listBackgrounds(),
    ownedKeys(userId),
    getSettings(),
    supabaseAdmin
      .from("friend_id_history")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(20),
  ]);
  return {
    backgrounds: all.map((b) => ({
      ...b,
      owned: b.is_default || b.price === 0 || owned.includes(b.key),
    })),
    settings,
    friendIdHistory: hist.data ?? [],
  };
}

export async function grantBackground(userId: string, key: string) {
  const { data: bg } = await supabaseAdmin
    .from("profile_backgrounds")
    .select("key, name")
    .eq("key", key)
    .maybeSingle();
  if (!bg) throw new Error("ไม่พบพื้นหลังนี้");
  await supabaseAdmin
    .from("user_backgrounds")
    .upsert({ user_id: userId, background_key: key }, { onConflict: "user_id,background_key" });
  return bg.name;
}

export async function buyBackground(userId: string, key: string) {
  const { data: bg } = await supabaseAdmin
    .from("profile_backgrounds")
    .select("*")
    .eq("key", key)
    .maybeSingle();
  if (!bg) throw new Error("ไม่พบพื้นหลังนี้");
  if (!bg.enabled) throw new Error("พื้นหลังนี้ปิดจำหน่ายอยู่");
  if (bg.is_default || bg.price === 0) throw new Error("พื้นหลังนี้เป็นของเริ่มต้น ใช้ได้เลย");

  const owned = await ownedKeys(userId);
  if (owned.includes(key)) throw new Error("คุณมีพื้นหลังนี้อยู่แล้ว");

  const { data: p, error } = await supabaseAdmin
    .from("profiles")
    .select("sr_points")
    .eq("id", userId)
    .single();
  if (error) throw error;
  if (p.sr_points < bg.price) throw new Error("SR Point ไม่เพียงพอ");

  await supabaseAdmin
    .from("profiles")
    .update({ sr_points: p.sr_points - bg.price })
    .eq("id", userId);
  await grantBackground(userId, key);
  await supabaseAdmin.from("purchases").insert({
    user_id: userId,
    item_code: `bg_${key}`,
    item_name: `พื้นหลัง ${bg.name}`,
    price: bg.price,
    detail: { background: key } as never,
  });
  await log(userId, "buy_background", { key, price: bg.price });
  return { ok: true, name: bg.name, price: bg.price };
}

export async function selectBackground(userId: string, key: string) {
  const { data: bg } = await supabaseAdmin
    .from("profile_backgrounds")
    .select("*")
    .eq("key", key)
    .maybeSingle();
  if (!bg) throw new Error("ไม่พบพื้นหลังนี้");
  const free = bg.is_default || bg.price === 0;
  if (!free) {
    const owned = await ownedKeys(userId);
    if (!owned.includes(key)) throw new Error("ต้องซื้อพื้นหลังนี้ก่อน");
  }
  await supabaseAdmin.from("profiles").update({ background_key: key }).eq("id", userId);
  await log(userId, "set_background", { key });
  return { ok: true, name: bg.name };
}

const SIGNED_TTL = 60 * 60 * 24 * 365 * 5;

/** อัปโหลดรูปโปรไฟล์ใหม่ (dataURL) — เปลี่ยนได้ไม่จำกัดครั้ง */
export async function uploadAvatar(userId: string, dataUrl: string) {
  const settings = await getSettings();
  if (!settings.avatar_change_enabled) throw new Error("ระบบเปลี่ยนรูปโปรไฟล์ปิดใช้งานชั่วคราว");

  const match = /^data:(image\/(png|jpeg|jpg|webp|gif));base64,(.+)$/.exec(dataUrl.trim());
  if (!match) throw new Error("ไฟล์ต้องเป็นรูปภาพ (PNG/JPG/WEBP)");
  const contentType = match[1]!;
  const bytes = Buffer.from(match[3]!, "base64");
  if (bytes.length > 3 * 1024 * 1024) throw new Error("ไฟล์ใหญ่เกิน 3MB");

  const ext = contentType.split("/")[1]!.replace("jpeg", "jpg");
  const path = `${userId}/${Date.now()}.${ext}`;
  const up = await supabaseAdmin.storage
    .from("avatars")
    .upload(path, bytes, { contentType, upsert: true });
  if (up.error) throw up.error;

  const signed = await supabaseAdmin.storage.from("avatars").createSignedUrl(path, SIGNED_TTL);
  if (signed.error) throw signed.error;
  const url = signed.data.signedUrl;
  await supabaseAdmin.from("profiles").update({ avatar_url: url }).eq("id", userId);
  await log(userId, "avatar_change", { path });
  return { ok: true, url };
}

/** เปลี่ยน Friend ID — เลขเดิมถูกยกเลิก ระบบสุ่มเลขใหม่ที่ไม่ซ้ำ */
export async function changeFriendId(userId: string) {
  const settings = await getSettings();
  if (!settings.friend_id_change_enabled) throw new Error("ระบบเปลี่ยน Friend ID ปิดใช้งานชั่วคราว");

  const { data: p, error } = await supabaseAdmin
    .from("profiles")
    .select("friend_id, friend_id_changes, sr_points")
    .eq("id", userId)
    .single();
  if (error) throw error;
  if (settings.friend_id_change_limit > 0 && p.friend_id_changes >= settings.friend_id_change_limit) {
    throw new Error(`เปลี่ยน Friend ID ได้สูงสุด ${settings.friend_id_change_limit} ครั้ง`);
  }
  const price = settings.friend_id_change_price;
  if (price > 0 && p.sr_points < price) throw new Error("SR Point ไม่เพียงพอ");

  for (let i = 0; i < 40; i++) {
    const candidate = 1000 + Math.floor(Math.random() * 9000);
    if (candidate === p.friend_id) continue;
    const { data: taken } = await supabaseAdmin
      .from("profiles")
      .select("id")
      .eq("friend_id", candidate)
      .maybeSingle();
    if (taken) continue;
    const upd = await supabaseAdmin
      .from("profiles")
      .update({
        friend_id: candidate,
        friend_id_changes: p.friend_id_changes + 1,
        sr_points: p.sr_points - (price > 0 ? price : 0),
      })
      .eq("id", userId)
      .select("friend_id")
      .maybeSingle();
    if (upd.error || !upd.data) continue;
    await supabaseAdmin.from("friend_id_history").insert({
      user_id: userId,
      old_friend_id: p.friend_id,
      new_friend_id: candidate,
    });
    await log(userId, "friend_id_change", { from: p.friend_id, to: candidate, price });
    return { ok: true, friendId: candidate, price };
  }
  throw new Error("สุ่ม Friend ID ใหม่ไม่สำเร็จ ลองอีกครั้ง");
}

export async function upsertBackground(row: {
  key: string;
  name: string;
  css: string;
  price: number;
  enabled: boolean;
  sort_order?: number;
}) {
  const { error } = await supabaseAdmin.from("profile_backgrounds").upsert(
    {
      key: row.key.trim(),
      name: row.name.trim(),
      css: row.css.trim(),
      price: Math.max(0, Math.floor(row.price)),
      enabled: row.enabled,
      sort_order: row.sort_order ?? 100,
    },
    { onConflict: "key" },
  );
  if (error) throw error;
  return { ok: true };
}

export async function deleteBackground(key: string) {
  await supabaseAdmin.from("profile_backgrounds").delete().eq("key", key);
  await supabaseAdmin.from("user_backgrounds").delete().eq("background_key", key);
  await supabaseAdmin.from("profiles").update({ background_key: "rainbow" }).eq("background_key", key);
  return { ok: true };
}

/** สีพื้นหลังของแอป — เลือกได้ 4 แบบ (ม่วงเดิม + พาสเทล 3 สี) บันทึกตามบัญชี */
const APP_THEME_KEYS = ["classic", "pink", "mint", "blue"];

export async function setAppTheme(userId: string, theme: string) {
  if (!APP_THEME_KEYS.includes(theme)) throw new Error("ธีมไม่ถูกต้อง");
  await supabaseAdmin.from("profiles").update({ app_theme: theme }).eq("id", userId);
  await log(userId, "set_app_theme", { theme });
  return { ok: true, theme };
}
