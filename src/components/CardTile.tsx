import { RARITY_STYLE, type Rarity } from "@/lib/game-data";

export function RarityBadge({ rarity }: { rarity: Rarity }) {
  const s = RARITY_STYLE[rarity];
  return (
    <span
      className={`rounded-full px-2 py-0.5 text-[10px] font-bold tracking-wider ${s.bg} ${s.text} ring-1 ${s.ring}`}
    >
      {rarity}
    </span>
  );
}

export function CardTile({
  card,
  owned,
  copies,
  onClick,
}: {
  card: { card_no: number; name: string; rarity: string; points: number; image_url: string };
  owned: boolean;
  copies?: number | undefined;
  onClick?: () => void;
}) {
  const rarity = card.rarity as Rarity;
  const s = RARITY_STYLE[rarity];
  return (
    <button
      onClick={onClick}
      className={`group relative overflow-hidden rounded-xl border text-left transition-transform duration-200 hover:-translate-y-1 ${
        owned ? `${s.glow} border-transparent ring-1 ${s.ring}` : "border-border/60 opacity-70"
      }`}
    >
      <div className="relative aspect-3/4 w-full bg-surface-2">
        <img
          src={card.image_url}
          alt={card.name}
          loading="lazy"
          className={`h-full w-full object-cover transition duration-300 ${
            owned ? "" : "grayscale brightness-[0.35]"
          }`}
        />
        {!owned && (
          <div className="absolute inset-0 flex items-center justify-center text-3xl">🔒</div>
        )}
        <div className="absolute top-1 left-1">
          <RarityBadge rarity={rarity} />
        </div>
        {owned && (copies ?? 1) > 1 && (
          <div className="absolute top-1 right-1 rounded-full bg-background/80 px-1.5 py-0.5 text-[10px] font-bold text-gold">
            x{copies}
          </div>
        )}
      </div>
      <div className="bg-surface/90 px-2 py-1.5">
        <p className="truncate text-[11px] font-semibold">
          #{String(card.card_no).padStart(2, "0")} {owned ? card.name : "???"}
        </p>
        <p className="text-[10px] text-muted-foreground">{card.points} pts</p>
      </div>
    </button>
  );
}
