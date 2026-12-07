import {
  BrickWall,
  Cog,
  Construction,
  Droplets,
  Hammer,
  Lightbulb,
  Paintbrush,
  Plug,
  ShieldCheck,
  Sparkles,
  Tractor,
  Trash2,
  Trees,
  Waves,
  Wrench,
  Zap,
} from "lucide-react";

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  zap: Zap,
  wrench: Wrench,
  hammer: Hammer,
  cog: Cog,
  paintbrush: Paintbrush,
  "brick-wall": BrickWall,
  sparkles: Sparkles,
  plug: Plug,
  tractor: Tractor,
  construction: Construction,
  lightbulb: Lightbulb,
  "trash-2": Trash2,
  droplets: Droplets,
  waves: Waves,
  trees: Trees,
  "shield-check": ShieldCheck,
};

export function CategoryIcon({
  iconKey,
  className = "h-5 w-5",
}: {
  iconKey: string;
  className?: string;
}) {
  const Icon = ICON_MAP[iconKey] ?? Wrench;
  return <Icon className={className} aria-hidden="true" />;
}
