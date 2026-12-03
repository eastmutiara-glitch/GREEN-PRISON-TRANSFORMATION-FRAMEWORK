import Link from "next/link";

export default function NotFound() {
  return (
    <div className="rounded-xl border border-line bg-white p-8 text-center">
      <h1 className="font-display text-2xl font-bold text-navy">Page not found</h1>
      <p className="mt-2 text-muted">This address does not exist in GREENPRISON AI.</p>
      <Link href="/" className="mt-4 inline-block font-semibold text-emerald underline">
        Go to the dashboard
      </Link>
    </div>
  );
}
