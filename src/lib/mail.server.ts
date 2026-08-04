import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { applyReward, log, rewardText, type Reward } from "./game.server";

/** รับรางวัลจากจดหมาย 1 ฉบับ (ตรวจสอบสิทธิ์ + วันหมดอายุ) */
export async function claimMailReward(userId: string, mailId: string): Promise<string> {
  const { data: mail } = await supabaseAdmin
    .from("mail_messages")
    .select("*")
    .eq("id", mailId)
    .maybeSingle();
  if (!mail) throw new Error("ไม่พบข้อความ");
  if (mail.target_user && mail.target_user !== userId) throw new Error("ข้อความนี้ไม่ใช่ของคุณ");
  if (mail.expires_at && new Date(mail.expires_at) < new Date())
    throw new Error("จดหมายนี้หมดอายุแล้ว");

  const { data: claim } = await supabaseAdmin
    .from("mail_claims")
    .select("*")
    .eq("mail_id", mail.id)
    .eq("user_id", userId)
    .maybeSingle();
  if (claim?.claimed_at) throw new Error("รับรางวัลแล้ว");

  const reward = (mail.reward ?? {}) as Reward;
  await applyReward(userId, reward);
  const now = new Date().toISOString();
  await supabaseAdmin
    .from("mail_claims")
    .upsert(
      { mail_id: mail.id, user_id: userId, read_at: now, claimed_at: now },
      { onConflict: "mail_id,user_id" },
    );
  const text = rewardText(reward);
  await log(userId, "mail_claim", { mail: mail.title, reward: text });
  return text;
}

/** รับรางวัลทั้งหมดที่ยังรับได้ */
export async function claimAllMailRewards(userId: string): Promise<number> {
  const nowIso = new Date().toISOString();
  const { data: mails } = await supabaseAdmin
    .from("mail_messages")
    .select("id, reward, expires_at")
    .or(`target_user.is.null,target_user.eq.${userId}`);
  const { data: claims } = await supabaseAdmin
    .from("mail_claims")
    .select("mail_id, claimed_at, deleted_at")
    .eq("user_id", userId);

  let count = 0;
  for (const m of mails ?? []) {
    const c = (claims ?? []).find((x) => x.mail_id === m.id);
    if (c?.claimed_at || c?.deleted_at) continue;
    if (m.expires_at && m.expires_at < nowIso) continue;
    if (Object.keys((m.reward ?? {}) as Reward).length === 0) continue;
    await claimMailReward(userId, m.id);
    count++;
  }
  return count;
}
