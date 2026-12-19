import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getRanking } from "@/lib/game.functions";
import { Avatar } from "@/components/Avatar";
import { formatOnlineDuration, onlineRank, TOTAL_CARDS } from "@/lib/game-data";

export const Route = createFileRoute("/_authenticated/ranking")({
  head: () => ({
    meta: [
      { title: "อันดับนักสะสม — SR Card Collection" },
      { name: "description", content: "จัดอันดับผู้เล่นตามจำนวนการ์ด การ์ด MSR และ SR Point" },
      { property: "og:title", content: "อันดับนักสะสม" },
      { property: "og:description", content: "ตารางอันดับผู้สะสมการ์ดจิบิ" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Ranking,
});

function Ranking() {
  const fn = useServerFn(getRanking);
  const { data } = useQuery({ queryKey: ["ranking"], queryFn: () => fn() });

  return (
    <div className="space-y-3">
      <h1 className="text-xl font-extrabold">อันดับนักสะสม</h1>
      {(data ?? []).map((p, i) => (
        <div key={p.id} className="panel flex items-center gap-3 p-3">
          <span className={`w-7 text-center font-extrabold ${i < 3 ? "text-gold" : "text-muted-foreground"}`}>
            {i + 1}
          </span>
          <Avatar url={p.avatar_url} name={p.display_name} size={36} />
          <div className="flex-1">
            <p className="text-sm font-bold">
              {p.display_name} {p.master_badge && "🏅"} {p.first_finisher && "👑"}
            </p>
            <p className="text-[11px] text-muted-foreground">{p.tier}</p>
          </div>
          <div className="text-right text-[11px]">
            <p className="font-bold">{p.cards}/{TOTAL_CARDS} ใบ</p>
            <p className="text-muted-foreground">
              MSR {p.msr} · <img src="https://i.postimg.cc/TwMgX57z/file-0000000066508211bc3473ead4535672.png" className="inline-block h-3 w-3 object-contain align-middle" alt="SR" /> {p.sr_points}
            </p>
            <p className="text-muted-foreground">
              {onlineRank(Math.floor((p.online_seconds ?? 0) / 60)).name} ·{" "}
              {formatOnlineDuration(p.online_seconds ?? 0)}
            </p>
          </div>
        </div>
      ))}
    </div>
  );
}
