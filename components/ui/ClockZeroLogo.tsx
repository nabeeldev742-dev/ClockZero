type Props = { size?: number; className?: string };

export function ClockZeroLogo({ size = 32, className }: Props) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      className={className}
      aria-hidden
    >
      <circle cx="16" cy="16" r="13" fill="none" stroke="#2A3446" strokeWidth="3" />
      <path
        d="M16 3 a13 13 0 0 1 13 13"
        fill="none"
        stroke="#FF7A45"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <circle cx="16" cy="16" r="3" fill="#FF7A45" />
    </svg>
  );
}