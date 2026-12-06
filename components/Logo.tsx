import Link from "next/link";

export function YartMark({
  size = 44,
  withHat = false,
  className = "",
}: {
  size?: number;
  withHat?: boolean;
  className?: string;
}) {
  return (
    <span
      className={`yart-mark ${className}`}
      style={{ width: size, height: Math.round(size * 0.586) }}
      aria-hidden="true"
    >
      <img src="/assets/yc.png" alt="" className="yart-mark-img" draggable={false} />
      {withHat ? (
        <svg className="santa-hat" viewBox="0 0 120 100" aria-hidden="true">
          <path
            d="M25 72C22 42 48 16 78 22c16 3 26 15 24 30l-19-4c2-9-5-16-15-16-16 0-25 14-21 28Z"
            fill="#e11d48"
          />
          <path
            d="M18 67c18-9 48-14 78-5 4 1 7 5 6 9-1 5-6 8-12 7-24-5-46-3-64 4-6 2-12-1-13-6-1-4 1-7 5-9Z"
            fill="#fff"
          />
          <circle cx="103" cy="52" r="10" fill="#fff" />
          <circle cx="103" cy="52" r="10" fill="none" stroke="rgba(0,0,0,.08)" />
        </svg>
      ) : null}
    </span>
  );
}

export function Brand({
  size = 44,
  withHat = false,
  href = "/",
}: {
  size?: number;
  withHat?: boolean;
  href?: string;
}) {
  return (
    <Link href={href} className="brand">
      <YartMark size={size} withHat={withHat} />
      <span className="brand-copy">
        <span className="brand-name">Yart</span>
        <span className="brand-sub">Client</span>
      </span>
    </Link>
  );
}
