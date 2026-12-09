import SiteNav from "@/components/SiteNav";

export default function ShopPage() {
  return (
    <main className="relative z-10 min-h-screen">
      <SiteNav />
      <div className="mx-auto max-w-4xl px-5 pb-28 pt-12 md:px-10 md:pt-20">
        <h1 className="font-wide text-4xl font-semibold uppercase leading-[0.95] tracking-[-0.03em] text-white md:text-6xl">
          Shop
        </h1>
        <p className="mt-4 max-w-md text-[15px] text-muted">Merch is on the way. Nothing to buy yet.</p>
      </div>
    </main>
  );
}
