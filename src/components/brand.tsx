import Link from "next/link";
import { House } from "lucide-react";

export function Brand() {
  return (
    <Link href="/" className="brand" aria-label="Nosso Lar, início">
      <span className="brand-icon">
        <House size={21} strokeWidth={1.8} />
      </span>
      <span>Nosso Lar</span>
    </Link>
  );
}
