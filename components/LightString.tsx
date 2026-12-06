import type { CSSProperties } from "react";

export default function LightString({ count = 18 }: { count?: number }) {
  return (
    <div className="light-string" aria-hidden="true">
      {Array.from({ length: count }, (_, index) => (
        <span key={index} style={{ "--i": index } as CSSProperties} />
      ))}
    </div>
  );
}
