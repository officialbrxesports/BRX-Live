import Image from "next/image";
import Link from "next/link";

export function Brand({ href }: { href: string }) {
  return (
    <Link className="brand" href={href} aria-label="BRX Live home">
      <Image src="/brx-logo.png" alt="" width={42} height={28} priority unoptimized />
      <span>BRX<span className="brand-light">LIVE</span></span>
    </Link>
  );
}
