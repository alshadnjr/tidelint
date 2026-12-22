export function BrandMark({ size = 24 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      style={{ flexShrink: 0 }}
    >
      <rect width="24" height="24" rx="4" fill="var(--tl-accent)" />
      <rect x="5" y="7" width="14" height="2" rx="1" fill="var(--tl-on-accent)" />
      <rect x="5" y="11" width="10" height="2" rx="1" fill="var(--tl-on-accent)" />
      <rect x="5" y="15" width="7" height="2" rx="1" fill="var(--tl-on-accent)" />
      <circle cx="17" cy="16" r="2" fill="var(--tl-deco-1)" />
    </svg>
  );
}
