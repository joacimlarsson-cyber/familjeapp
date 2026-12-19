export function MemberDot({ color, size = 12 }: { color: string; size?: number }) {
  return (
    <span
      className="inline-block rounded-full shrink-0"
      style={{ background: color, width: size, height: size }}
      aria-hidden
    />
  );
}
