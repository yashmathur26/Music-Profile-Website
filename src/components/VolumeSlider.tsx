"use client";

type VolumeSliderProps = {
  value: number;
  onChange: (value: number) => void;
  className?: string;
};

/** A small speaker + range input under a SoundCloud player. */
export default function VolumeSlider({ value, onChange, className = "" }: VolumeSliderProps) {
  return (
    <div className={`flex items-center gap-3 ${className}`}>
      <button
        type="button"
        onClick={() => onChange(value > 0 ? 0 : 25)}
        aria-label={value > 0 ? "Mute" : "Unmute"}
        className="shrink-0 text-white/50 transition hover:text-white"
      >
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M11 5 6 9H3v6h3l5 4V5z" fill="currentColor" />
          {value > 0 && <path d="M15.5 8.5a5 5 0 0 1 0 7" />}
          {value > 50 && <path d="M18.5 5.5a9 9 0 0 1 0 13" />}
          {value === 0 && <path d="m16 9 5 6m0-6-5 6" />}
        </svg>
      </button>
      <input
        type="range"
        min={0}
        max={100}
        step={1}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        aria-label="Volume"
        className="h-1 w-full cursor-pointer accent-white"
      />
    </div>
  );
}
