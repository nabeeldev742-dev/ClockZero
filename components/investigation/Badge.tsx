import { cn } from "@/lib/utils";

type Props = {
  children: React.ReactNode;
  tone?: "neutral" | "success" | "danger" | "warning" | "muted" | "simulated";
  className?: string;
};

const toneClass: Record<NonNullable<Props["tone"]>, string> = {
  neutral: "bg-neutral-100 text-neutral-900 border-neutral-300 dark:bg-neutral-800 dark:text-neutral-100 dark:border-neutral-600",
  success: "bg-emerald-50 text-emerald-900 border-emerald-400 dark:bg-emerald-950 dark:text-emerald-100",
  danger: "bg-red-50 text-red-900 border-red-500 dark:bg-red-950 dark:text-red-100",
  warning: "bg-amber-50 text-amber-950 border-amber-500 dark:bg-amber-950 dark:text-amber-100",
  muted: "bg-neutral-200 text-neutral-700 border-neutral-400 dark:bg-neutral-700 dark:text-neutral-200",
  simulated: "bg-violet-50 text-violet-950 border-violet-500 dark:bg-violet-950 dark:text-violet-100",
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