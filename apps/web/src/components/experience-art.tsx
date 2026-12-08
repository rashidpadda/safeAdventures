export function ExperienceArt({ kind, title }: { kind: string; title: string }) {
  const dunes = kind === 'dunes' || kind === 'camp' || kind === 'buggy' || kind === 'school';
  return (
    <svg viewBox="0 0 640 400" className="h-full w-full" role="img" aria-label={title}>
      <rect width="640" height="400" className={dunes ? 'fill-brand-700' : 'fill-brand-500'} />
      <circle cx="500" cy="90" r="42" className="fill-accent" />
      <path
        d="M0 250 C120 190 180 280 300 230 C420 180 480 270 640 210 L640 400 L0 400 Z"
        className="fill-sand-100"
      />
      <path
        d="M0 300 C140 250 220 330 360 290 C480 256 540 320 640 280 L640 400 L0 400 Z"
        className="fill-brand-500"
      />
      {kind === 'dhow' ? <path d="M300 150 L430 250 L250 250 Z" className="fill-sand-50" /> : null}
      {kind === 'transfer' ? (
        <rect x="180" y="210" width="220" height="48" rx="16" className="fill-sand-50" />
      ) : null}
      {kind === 'gallery' || kind === 'corniche' ? (
        <g className="fill-sand-50">
          <rect x="80" y="150" width="36" height="120" />
          <rect x="130" y="110" width="28" height="160" />
          <rect x="172" y="170" width="48" height="100" />
        </g>
      ) : null}
      {kind === 'lagoon' ? (
        <ellipse cx="320" cy="300" rx="140" ry="28" className="fill-brand-50" />
      ) : null}
      {kind === 'oasis' || kind === 'walk' ? (
        <g className="fill-success">
          <rect x="120" y="200" width="8" height="70" />
          <circle cx="124" cy="190" r="22" />
          <rect x="200" y="180" width="8" height="90" />
          <circle cx="204" cy="168" r="26" />
        </g>
      ) : null}
    </svg>
  );
}
