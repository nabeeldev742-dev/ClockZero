import { cn } from "@/lib/utils";

type Props = {
  children: React.ReactNode;
  tone?:
    | "neutral"
    | "success"
    | "danger"
    | "warning"
    | "muted"
    | "simulated"
    | "accepted"
    | "reportable"
    | "engine";
  className?: string;
};

const toneClass: Record<NonNullable<Props["tone"]>, string> = {
  neutral: "bg-white/10 text-slate-100 border-white/20",
  success: "bg-emerald-500/15 text-emerald-200 border-emerald-400/50",
  accepted: "bg-emerald-500/15 text-emerald-200 border-emerald-400/50",
  danger: "bg-red-500/15 text-red-200 border-red-400/50",
  warning: "bg-amber-500/15 text-amber-100 border-amber-400/50",
  muted: "bg-slate-500/20 text-slate-300 border-slate-500/40",
  simulated: "bg-violet-500/15 text-violet-100 border-violet-400/50",
  reportable: "bg-orange-500/15 text-orange-100 border-orange-400/50",
  engine: "bg-slate-500/25 text-slate-200 border-slate-400/45",
};

export function Badge({ children, tone = "neutral", className }: Props) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded border px-1.5 py-0.5 text-xs font-medium",
        toneClass[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}