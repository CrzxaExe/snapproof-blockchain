export function Seal({
  size = 36,
  className = "",
}: {
  size?: number;
  className?: string;
}) {
  return (
    <span
      aria-hidden
      className={`relative inline-flex shrink-0 items-center justify-center rounded-full border border-accent/45 text-accent ${className}`}
      style={{ width: size, height: size }}
    >
      <span className="absolute inset-[3px] rounded-full border border-accent/20" />
      <span
        className="font-serif leading-none"
        style={{ fontSize: size * 0.36 }}
      >
        SP
      </span>
    </span>
  );
}
