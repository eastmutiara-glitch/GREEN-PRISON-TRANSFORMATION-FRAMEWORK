import Image from "next/image";

// Decorative pictures for the KPI cards: an owner-supplied photo where one is set, else a drawing.
// They sit in a reserved strip at the bottom of each card, never under the text, so the
// white-on-colour text keeps its contrast ratio. Screen readers skip them (aria-hidden).

export type KpiArtKind = "diverted" | "recovery" | "savings" | "emissions" | "trained";

const common = {
  viewBox: "0 0 240 96",
  preserveAspectRatio: "xMidYMax meet",
  "aria-hidden": true,
  focusable: false,
  className: "h-full w-full",
} as const;

function Diverted() {
  // Compost bin full of vegetable trimmings.
  return (
    <svg {...common}>
      <ellipse cx="120" cy="92" rx="110" ry="6" fill="#000" opacity=".18" />
      <path d="M48 46h144l-12 48H60z" fill="#1d2b2a" />
      <rect x="44" y="40" width="152" height="10" rx="3" fill="#2c3d3b" />
      <circle cx="78" cy="38" r="15" fill="#7ccf6a" />
      <circle cx="100" cy="30" r="17" fill="#5fb85a" />
      <circle cx="126" cy="34" r="14" fill="#f08a4b" />
      <circle cx="150" cy="30" r="16" fill="#8fdc74" />
      <circle cx="172" cy="38" r="12" fill="#e5533d" />
      <path d="M92 26c8-16 22-20 30-18-6 6-14 14-30 18z" fill="#3d9b4a" />
      <path d="M140 22c10-12 24-12 30-8-8 4-18 10-30 8z" fill="#3d9b4a" />
    </svg>
  );
}

function Recovery() {
  // Mound of finished compost with a hand trowel.
  return (
    <svg {...common}>
      <path d="M0 96c20-30 60-46 110-46s100 16 130 46z" fill="#4a3424" />
      <path d="M20 96c24-22 56-34 96-34s80 12 104 34z" fill="#5d4330" />
      {[30, 52, 74, 96, 118, 140, 162, 184, 206].map((x, i) => (
        <circle key={x} cx={x} cy={i % 2 ? 80 : 86} r="3" fill="#7a5a40" />
      ))}
      <path d="M168 10l10 6-26 44-6-4z" fill="#8a6a4a" />
      <path d="M140 52l14 10-8 18-16-10z" fill="#b9c3cc" />
    </svg>
  );
}

function Savings() {
  // Rising columns of coins.
  const cols = [
    { x: 70, n: 3 },
    { x: 104, n: 5 },
    { x: 138, n: 7 },
    { x: 172, n: 9 },
  ];
  return (
    <svg {...common}>
      {cols.map(({ x, n }) =>
        Array.from({ length: n }, (_, i) => (
          <g key={`${x}-${i}`}>
            <rect x={x - 14} y={88 - i * 8} width="28" height="8" rx="2" fill={i % 2 ? "#e2b23c" : "#f2cb5c"} />
            <rect x={x - 14} y={88 - i * 8} width="28" height="2" fill="#fff2c4" opacity=".7" />
          </g>
        )),
      )}
    </svg>
  );
}

function Emissions() {
  // A large leaf with a water droplet.
  return (
    <svg {...common}>
      <path d="M100 96C110 40 170 12 236 10c-4 56-46 88-104 86z" fill="#4fbf7a" />
      <path d="M112 94c30-30 70-56 116-78" stroke="#2f8f55" strokeWidth="3" fill="none" />
      <path d="M150 70c14-4 30-4 44 0M170 50c12-2 24-2 34 2" stroke="#2f8f55" strokeWidth="2" fill="none" />
      <path d="M196 74c0 6-4 10-8 10s-8-4-8-10 8-14 8-14 8 8 8 14z" fill="#d8f3ff" opacity=".9" />
    </svg>
  );
}

function Trained() {
  // Three people in silhouette: a class, no faces, no names.
  const person = (x: number, s: number, fill: string) => (
    <g key={x} fill={fill}>
      <circle cx={x} cy={96 - 58 * s} r={12 * s} />
      <path d={`M${x - 26 * s} 96c0-24 ${12 * s}-${36 * s} ${26 * s}-${36 * s}s${26 * s} 12 ${26 * s} 36z`} />
    </g>
  );
  return (
    <svg {...common}>
      {person(70, 0.9, "#3a5a86")}
      {person(190, 0.95, "#3a5a86")}
      {person(130, 1.25, "#5579a8")}
    </svg>
  );
}

/**
 * Photos for the card strips, one per KPI, in /public/kpi/. The four photos were supplied by the
 * owner, who confirmed the rights to publish them. A null entry falls back to the drawing.
 */
const KPI_PHOTOS: Record<KpiArtKind, string | null> = {
  diverted: "/kpi/diverted.webp",
  recovery: "/kpi/recovery.webp",
  savings: "/kpi/savings.webp",
  emissions: "/kpi/emissions.webp",
  trained: null,
};

export function KpiArt({ kind }: { kind: KpiArtKind }) {
  const photo = KPI_PHOTOS[kind];
  if (photo) {
    return (
      <span className="relative block h-full w-full [mask-image:linear-gradient(to_bottom,transparent,black_45%)]">
        <Image src={photo} alt="" fill sizes="(min-width: 1024px) 20vw, 100vw" className="object-cover" />
      </span>
    );
  }
  switch (kind) {
    case "diverted":
      return <Diverted />;
    case "recovery":
      return <Recovery />;
    case "savings":
      return <Savings />;
    case "emissions":
      return <Emissions />;
    case "trained":
      return <Trained />;
  }
}
