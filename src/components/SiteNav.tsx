"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import clsx from "clsx";

const LINKS = [
  { href: "/home", label: "Home" },
  { href: "/downloads", label: "Downloads" },
  { href: "/shop", label: "Shop" }
];

/** The thin bar across the top of every public page: name left, pages right. */
export default function SiteNav() {
  const pathname = usePathname();
  const artistName = process.env.NEXT_PUBLIC_ARTIST_NAME?.trim() || "YVSH";

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-surface/95">
      <div className="mx-auto flex h-14 max-w-4xl items-center justify-between px-5 md:px-10">
        <Link
          href="/home"
          className="font-wide text-[15px] font-semibold uppercase tracking-tight text-white"
        >
          {artistName}
        </Link>
        <nav className="flex items-center gap-5 text-[13px] sm:gap-7">
          {LINKS.map((link) => {
            const active = pathname === link.href;
            return (
              <Link
                key={link.href}
                href={link.href}
                aria-current={active ? "page" : undefined}
                className={clsx(
                  "py-1 transition-colors",
                  active
                    ? "text-white underline decoration-accent decoration-[1.5px] underline-offset-[6px]"
                    : "text-muted hover:text-white"
                )}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
