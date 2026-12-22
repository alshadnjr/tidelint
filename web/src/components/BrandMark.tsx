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
      <rect width="24" height="24" rx="4" fill="#0B2033" />
      <rect x="5" y="7" width="14" height="2" rx="1" fill="#FFFFFF" />
      <rect x="5" y="11" width="10" height="2" rx="1" fill="#FFFFFF" />
      <rect x="5" y="15" width="7" height="2" rx="1" fill="#FFFFFF" />
      <circle cx="17" cy="16" r="2" fill="#38BDF8" />
    </svg>
  );
}
