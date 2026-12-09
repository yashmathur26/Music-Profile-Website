import type { ReactNode } from "react";

type SiteSectionProps = {
  index: string;
  label: string;
  children: ReactNode;
};

/**
 * One block of the home page: a small numbered label in the left column on
 * desktop (above the content on phones), the content on the right.
 */
export default function SiteSection({ index, label, children }: SiteSectionProps) {
  return (
    <section className="grid gap-4 border-t border-line pt-5 md:grid-cols-[10rem_1fr] md:gap-8">
      <h2 className="flex items-baseline gap-3 font-mono text-[11px] text-muted">
        <span className="text-white/30">{index}</span>
        <span className="uppercase tracking-[0.08em]">{label}</span>
      </h2>
      <div className="min-w-0">{children}</div>
    </section>
  );
}
