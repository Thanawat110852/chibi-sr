import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useGame } from "@/hooks/useGame";
import { RARITY_STYLE, TOTAL_CARDS, type Rarity, RARITIES } from "@/lib/game-data";
import { getSummary } from "@/lib/season.functions";
import { SEASON_EXP_PER_TIER, SEASON_TIER_COUNT } from "@/lib/season-data";

export const Route = createFileRoute("/_authenticated/home")({
  head: () => ({
    meta: [
      { title: "หน้าหลัก — SR Card Collection" },
      { name: "description", content: "ภาพรวมคลังการ์ด SR Point และสิทธิ์เปิดการ์ดของคุณ" },
      { property: "og:title", content: "หน้าหลัก — SR Card Collection" },
      { property: "og:description", content: "ภาพรวมคลังการ์ดและความคืบหน้าการสะสม" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Home,
});

function Home() {
  const { data, isLoading } = useGame();
  const summaryFn = useServerFn(getSummary);
  const { data: seasonSummary } = useQuery({
    queryKey: ["seasonSummary"],
    queryFn: () => summaryFn(),
  });
  if (isLoading || !data) return <p className="py-20 text-center text-muted-foreground">กำลังโหลด…</p>;

  const p = data.profile;
  const pct = Math.round((p.unique / TOTAL_CARDS) * 100);
  const ownedIds = new Set(data.owned.map((o) => o.card_id));
  const byRarity = RARITIES.map((r) => {
    const all = data.cards.filter((c) => c.rarity === r);
    return { r, have: all.filter((c) => ownedIds.has(c.id)).length, total: all.length };
  });

  return (
    <div className="space-y-5">
      <section className="panel relative overflow-hidden p-5">
        <div className="absolute -top-10 -right-10 h-32 w-32 rounded-full bg-primary/25 blur-2xl" />
        <p className="text-[11px] font-semibold tracking-[0.25em] text-gold/80">ยินดีต้อนรับกลับ</p>
        <h1 className="mt-1 text-2xl font-extrabold">{p.display_name}</h1>
        <p className="mt-1 text-sm text-gold">
          {p.tier} {p.master_badge && "· 🏅 Master Badge"} {p.first_finisher && "· 👑 คนแรกของโลก"}
        </p>

        <div className="mt-4">
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>ความคืบหน้า</span>
            <span className="font-bold text-foreground">
              {p.unique}/{TOTAL_CARDS} ({pct}%)
            </span>
          </div>
          <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-background/60">
            <div
              className="h-full rounded-full bg-gradient-to-r from-primary to-gold transition-all"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>

        <div className="mt-4 grid grid-cols-4 gap-2 text-center text-[11px]">
                    {[
            [<img key="sr" src="https://i.postimg.cc/TwMgX57z/file-0000000066508211bc3473ead4535672.png" className="mx-auto h-5 w-5 object-contain" alt="SR" />, p.sr_points, "SR Point"],
            [<img key="fg" src="https://i.postimg.cc/c1mKHb51/file-0000000009708211bae867c48c739ac8.png" className="mx-auto h-5 w-5 object-contain" alt="Fragment" />, p.fragments, "Fragment"],
            [<img key="op" src="https://i.postimg.cc/BZg86VwQ/file-00000000d708821184e661d6bcfc9fba.png" className="mx-auto h-5 w-5 object-contain" alt="Ticket" />, p.free_opens + p.bonus_opens, "สิทธิ์เปิด"],
            ["🎁", p.msr_tickets, "MSR Pack"],
          ].map(([i, v, l]) => (
            <div key={String(l)} className="rounded-lg bg-background/50 py-2">
              <p className="text-base">{i}</p>
              <p className="text-sm font-bold">{v}</p>
              <p className="text-muted-foreground">{l}</p>
            </div>
          ))}
        </div>
      </section>

      <Link
        to="/season-pass"
        className="panel flex items-center gap-3 border border-gold/30 bg-gold/5 p-4 transition-colors hover:border-gold/60"
      >
        <span className="text-3xl" aria-hidden="true">🎟️</span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-extrabold text-gold">SEASON PASS</span>
          <span className="block truncate text-[11px] text-muted-foreground">
            {seasonSummary?.active
              ? `${seasonSummary.name} · ขั้น ${Math.min(SEASON_TIER_COUNT, Math.floor(seasonSummary.exp / SEASON_EXP_PER_TIER))}/${SEASON_TIER_COUNT}`
              : "ดูซีซันและรางวัลที่มี"}
          </span>
        </span>
        <span className="shrink-0 text-[11px] font-bold text-gold">
          {seasonSummary?.active && seasonSummary.claimable > 0
            ? `รับได้ ${seasonSummary.claimable}`
            : "เข้าสู่ซีซัน →"}
        </span>
      </Link>

      <div className="grid grid-cols-2 gap-3">
        <Link
          to="/open"
          className="panel animate-glow flex flex-col items-center gap-1 py-5 text-center font-bold"
        >
          <span className="text-3xl">✨</span>เปิดการ์ด
          <span className="text-[11px] font-normal text-muted-foreground">
            ฟรี {p.free_opens} · โบนัส {p.bonus_opens}
          </span>
        </Link>
        <Link to="/missions" className="panel flex flex-col items-center gap-1 py-5 text-center font-bold">
          <span className="text-3xl">🎯</span>ภารกิจ
          <span className="text-[11px] font-normal text-muted-foreground">
            รับได้ {data.missions.filter((m) => m.done && !m.claimed).length} รายการ
          </span>
        </Link>
        <Link to="/ranking" className="panel flex flex-col items-center gap-1 py-4 text-center text-sm font-bold">
          🏆 อันดับนักสะสม
        </Link>
        <Link to="/redeem" className="panel flex flex-col items-center gap-1 py-4 text-center text-sm font-bold">
          🎫 โค้ด & โอนคะแนน
        </Link>
      </div>

      <section className="panel p-4">
        <h2 className="text-sm font-bold">สะสมตามระดับ</h2>
        <div className="mt-3 space-y-2">
          {byRarity.map(({ r, have, total }) => (
            <div key={r} className="flex items-center gap-3 text-xs">
              <span className={`w-10 font-bold ${RARITY_STYLE[r as Rarity].text}`}>{r}</span>
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-background/60">
                <div
                  className="h-full rounded-full bg-current opacity-80"
                  style={{ width: `${total ? (have / total) * 100 : 0}%`, color: `var(--${r.toLowerCase()})` }}
                />
              </div>
              <span className="w-12 text-right text-muted-foreground">
                {have}/{total}
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
