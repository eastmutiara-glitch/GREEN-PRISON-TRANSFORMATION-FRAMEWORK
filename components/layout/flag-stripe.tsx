// Decorative diagonal bands in the colours of the Jalur Gemilang (red, white, yellow, blue).
// Colours only: no flag, crest or emblem is reproduced. Screen readers skip it.
export function FlagCorner({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 240 120" aria-hidden focusable={false} className={className} preserveAspectRatio="xMinYMin slice">
      <path d="M0 0h120L0 72z" fill="#cc0001" />
      <path d="M120 0h22L0 85V72z" fill="#ffffff" />
      <path d="M142 0h22L0 98V85z" fill="#ffcc00" />
      <path d="M164 0h26L0 114V98z" fill="#010066" />
    </svg>
  );
}

/** A thin horizontal band in the same colours, for the phone header. */
export function FlagBand() {
  return (
    <div aria-hidden className="flex h-1">
      <span className="flex-[3] bg-[#cc0001]" />
      <span className="flex-1 bg-white" />
      <span className="flex-1 bg-[#ffcc00]" />
      <span className="flex-[2] bg-[#010066]" />
    </div>
  );
}
