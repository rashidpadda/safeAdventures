/** Re-mounted on every navigation: a band of sand sweeps up and off the screen. */
export default function Template({ children }: { children: React.ReactNode }) {
  return (
    <>
      <div
        aria-hidden
        className="pointer-events-none fixed inset-0 z-[80] motion-safe:animate-[sand-wipe_0.8s_cubic-bezier(0.7,0,0.3,1)_forwards] motion-reduce:hidden"
        style={{
          background:
            'linear-gradient(180deg, #f3e5ab 0%, #e9cf7a 55%, #d4af37 92%, transparent 100%)',
        }}
      />
      {children}
    </>
  );
}
