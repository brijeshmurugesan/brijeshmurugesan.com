export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-paper px-6 text-center font-body text-ink">
      <h1 className="font-display text-6xl font-extrabold tracking-tight">Wrong turn</h1>
      <p className="text-xl">That road isn&apos;t on the map.</p>
      <a
        href="/"
        className="rounded-xl border-[3px] border-ink bg-pin px-8 py-2 font-display text-2xl font-extrabold text-white shadow-[4px_4px_0_#1d1b16]"
      >
        Back to the map
      </a>
    </main>
  );
}
