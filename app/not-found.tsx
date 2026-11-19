import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Wrong turn", robots: { index: false, follow: true } };

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[#f9e6a8] px-6 text-center font-body text-ink">
      <h1 className="font-display text-6xl font-extrabold tracking-tight [text-shadow:4px_4px_0_#8dbdea]">Wrong turn</h1>
      <p className="text-xl">That road isn&apos;t on the map.</p>
      <Link
        href="/"
        className="rounded-xl border-[3px] border-ink bg-pin px-8 py-2 font-display text-2xl font-extrabold text-white shadow-[4px_4px_0_#1d1b16]"
      >
        Back to the map
      </Link>
    </main>
  );
}
