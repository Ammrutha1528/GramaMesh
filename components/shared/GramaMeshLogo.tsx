import { cn } from "@/lib/utils";

export function GramaMeshMark({ className = "h-8 w-8" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 100 110"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Top house roof silhouette */}
      <path
        d="M50 10 L14 31 M50 10 L86 31"
        stroke="#0F172A"
        strokeWidth="5.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M50 14 L32 34 L38 34 L38 46 L62 46 L62 34 L68 34 Z"
        stroke="#0F172A"
        strokeWidth="4"
        strokeLinejoin="round"
        fill="none"
      />
      <rect x="46" y="31" width="8" height="8" fill="#059669" rx="1" />

      {/* Left charcoal "G" cube face */}
      <path
        d="M14 31 L14 78 L50 98"
        stroke="#0F172A"
        strokeWidth="6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M44 48 L24 37 L24 72 L44 83 L44 64 L34 58"
        stroke="#0F172A"
        strokeWidth="5.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Right emerald mesh face */}
      <path
        d="M50 10 L86 31 L86 78 L50 98 L50 52 Z"
        stroke="#059669"
        strokeWidth="5.5"
        strokeLinejoin="round"
      />
      <line x1="50" y1="52" x2="86" y2="78" stroke="#059669" strokeWidth="4" />
      <line x1="86" y1="31" x2="50" y2="98" stroke="#059669" strokeWidth="4" />

      {/* Network nodes */}
      <circle cx="50" cy="10" r="5" fill="#059669" />
      <circle cx="14" cy="31" r="4.5" fill="#0F172A" />
      <circle cx="86" cy="31" r="5" fill="#059669" />
      <circle cx="86" cy="78" r="5" fill="#059669" />
      <circle cx="50" cy="98" r="5" fill="#059669" />
      <circle cx="50" cy="52" r="5" fill="#059669" />
      <circle cx="68" cy="64" r="4.5" fill="#059669" />
    </svg>
  );
}

export function GramaMeshLogo({
  className,
  dark = false,
  size = "md",
}: {
  className?: string;
  dark?: boolean;
  size?: "sm" | "md" | "lg";
}) {
  const markSize =
    size === "lg" ? "h-10 w-10" : size === "sm" ? "h-7 w-7" : "h-9 w-9";
  const textSize =
    size === "lg" ? "text-2xl" : size === "sm" ? "text-base" : "text-xl";

  return (
    <span className={cn("inline-flex items-center gap-2.5 select-none", className)}>
      <GramaMeshMark className={markSize} />
      <span className={cn("font-bold tracking-tight", textSize)}>
        <span className={dark ? "text-white" : "text-[#0F172A]"}>Grama</span>
        <span className={dark ? "text-[#34D399]" : "text-[#059669]"}>Mesh</span>
      </span>
    </span>
  );
}
