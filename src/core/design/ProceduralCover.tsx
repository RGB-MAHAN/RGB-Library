import type { CoverMotif, CoverPaletteKey } from '../../domain/model/index.ts';

export interface PaletteSpec {
  from: string;
  to: string;
  ink: string;
  accent: string;
  secondary: string;
  subtle: string;
}

export const COVER_PALETTES: Record<CoverPaletteKey, PaletteSpec> = {
  indigo_amber: {
    from: '#161B38',
    to: '#0B0D1B',
    ink: '#F5F0E6',
    accent: '#F2A93B',
    secondary: '#3CC8B4',
    subtle: 'rgba(242, 169, 59, 0.22)',
  },
  midnight_teal: {
    from: '#102833',
    to: '#0A161D',
    ink: '#EEF7F5',
    accent: '#3CC8B4',
    secondary: '#F2A93B',
    subtle: 'rgba(60, 200, 180, 0.22)',
  },
  cedar_gold: {
    from: '#38251C',
    to: '#1C130E',
    ink: '#FAF3E7',
    accent: '#E9B45A',
    secondary: '#3CC8B4',
    subtle: 'rgba(233, 180, 90, 0.22)',
  },
  plum_coral: {
    from: '#311B33',
    to: '#170E1A',
    ink: '#FBF1F3',
    accent: '#E8705F',
    secondary: '#F2A93B',
    subtle: 'rgba(232, 112, 95, 0.24)',
  },
  slate_jade: {
    from: '#1F2A38',
    to: '#101620',
    ink: '#F0F3F7',
    accent: '#6BD4C1',
    secondary: '#E8705F',
    subtle: 'rgba(107, 212, 193, 0.20)',
  },
  cobalt_sand: {
    from: '#16284F',
    to: '#0B142B',
    ink: '#F4F1E8',
    accent: '#EAC286',
    secondary: '#6EA8FE',
    subtle: 'rgba(234, 194, 134, 0.22)',
  },
  espresso_ochre: {
    from: '#2E231D',
    to: '#14100E',
    ink: '#F7EFE3',
    accent: '#DFA044',
    secondary: '#E8705F',
    subtle: 'rgba(223, 160, 68, 0.22)',
  },
  forest_pearl: {
    from: '#17302A',
    to: '#0B1A16',
    ink: '#F2F5F0',
    accent: '#7CD3AE',
    secondary: '#F2A93B',
    subtle: 'rgba(124, 211, 174, 0.22)',
  },
};

function renderMotif(motif: CoverMotif, p: PaletteSpec) {
  switch (motif) {
    case 'waves':
      return (
        <>
          <path d="M-10 170 Q 45 120, 100 165 T 210 160" fill="none" stroke={p.accent} strokeWidth="1.6" strokeOpacity="0.85" />
          <path d="M-10 190 Q 45 140, 100 185 T 210 180" fill="none" stroke={p.secondary} strokeWidth="1.3" strokeOpacity="0.7" />
          <path d="M-10 210 Q 45 160, 100 205 T 210 200" fill="none" stroke={p.ink} strokeWidth="0.9" strokeOpacity="0.28" />
          <circle cx="152" cy="64" r="34" fill={p.subtle} />
          <circle cx="152" cy="64" r="16" fill="none" stroke={p.accent} strokeWidth="1.1" strokeOpacity="0.6" />
        </>
      );
    case 'astrolabe':
      return (
        <>
          <circle cx="100" cy="138" r="76" fill="none" stroke={p.accent} strokeWidth="1.1" strokeOpacity="0.45" />
          <circle cx="100" cy="138" r="54" fill="none" stroke={p.ink} strokeWidth="0.9" strokeOpacity="0.28" strokeDasharray="3 5" />
          <circle cx="100" cy="138" r="30" fill={p.subtle} />
          <line x1="20" y1="138" x2="180" y2="138" stroke={p.secondary} strokeWidth="1" strokeOpacity="0.55" />
          <line x1="100" y1="54" x2="100" y2="220" stroke={p.accent} strokeWidth="1" strokeOpacity="0.45" />
          <circle cx="138" cy="100" r="4.5" fill={p.accent} />
        </>
      );
    case 'arches':
      return (
        <>
          <path d="M36 250 L36 146 A64 64 0 0 1 164 146 L164 250" fill="none" stroke={p.accent} strokeWidth="1.4" strokeOpacity="0.68" />
          <path d="M58 250 L58 152 A42 42 0 0 1 142 152 L142 250" fill={p.subtle} stroke={p.secondary} strokeWidth="1.1" strokeOpacity="0.55" />
          <path d="M80 250 L80 158 A20 20 0 0 1 120 158 L120 250" fill="none" stroke={p.ink} strokeWidth="0.9" strokeOpacity="0.3" />
        </>
      );
    case 'folios':
      return (
        <>
          <rect x="34" y="96" width="84" height="118" rx="4" transform="rotate(-10 76 155)" fill={p.subtle} stroke={p.ink} strokeWidth="0.9" strokeOpacity="0.25" />
          <rect x="70" y="90" width="84" height="118" rx="4" transform="rotate(8 112 149)" fill="none" stroke={p.accent} strokeWidth="1.4" strokeOpacity="0.72" />
          <line x1="90" y1="126" x2="136" y2="120" stroke={p.secondary} strokeWidth="1.5" strokeOpacity="0.75" />
          <line x1="92" y1="142" x2="126" y2="138" stroke={p.ink} strokeWidth="1" strokeOpacity="0.38" />
        </>
      );
    case 'meridian':
      return (
        <>
          <ellipse cx="100" cy="145" rx="70" ry="70" fill={p.subtle} stroke={p.accent} strokeWidth="1.2" strokeOpacity="0.6" />
          <ellipse cx="100" cy="145" rx="44" ry="70" fill="none" stroke={p.ink} strokeWidth="0.9" strokeOpacity="0.3" />
          <ellipse cx="100" cy="145" rx="20" ry="70" fill="none" stroke={p.secondary} strokeWidth="1" strokeOpacity="0.5" />
          <ellipse cx="100" cy="145" rx="70" ry="22" fill="none" stroke={p.ink} strokeWidth="0.9" strokeOpacity="0.3" />
        </>
      );
    case 'horizon':
      return (
        <>
          <rect x="0" y="168" width="200" height="92" fill={p.subtle} />
          <circle cx="100" cy="168" r="46" fill={p.accent} fillOpacity="0.82" />
          <line x1="16" y1="168" x2="184" y2="168" stroke={p.ink} strokeWidth="1.3" strokeOpacity="0.7" />
          <line x1="36" y1="186" x2="164" y2="186" stroke={p.secondary} strokeWidth="1.1" strokeOpacity="0.65" />
          <line x1="56" y1="204" x2="144" y2="204" stroke={p.ink} strokeWidth="0.9" strokeOpacity="0.35" />
        </>
      );
    case 'pleats':
      return (
        <>
          <polygon points="10,250 58,92 106,250" fill={p.subtle} stroke={p.accent} strokeWidth="1" strokeOpacity="0.45" />
          <polygon points="62,250 112,78 162,250" fill="none" stroke={p.secondary} strokeWidth="1.3" strokeOpacity="0.65" />
          <polygon points="108,250 156,112 204,250" fill={p.subtle} stroke={p.ink} strokeWidth="0.9" strokeOpacity="0.25" />
        </>
      );
    case 'constellation':
      return (
        <>
          <polyline points="34,116 78,94 128,136 164,88" fill="none" stroke={p.accent} strokeWidth="1.1" strokeOpacity="0.62" />
          <polyline points="78,94 98,176 154,196" fill="none" stroke={p.secondary} strokeWidth="1" strokeOpacity="0.52" />
          <circle cx="34" cy="116" r="3.5" fill={p.ink} />
          <circle cx="78" cy="94" r="5" fill={p.accent} />
          <circle cx="128" cy="136" r="4" fill={p.secondary} />
          <circle cx="164" cy="88" r="3.5" fill={p.ink} />
          <circle cx="98" cy="176" r="4" fill={p.accent} fillOpacity="0.8" />
          <circle cx="154" cy="196" r="3" fill={p.ink} fillOpacity="0.7" />
        </>
      );
  }
}

interface ProceduralCoverProps {
  title: string;
  author?: string;
  motif: CoverMotif;
  palette: CoverPaletteKey;
  size?: 'sm' | 'md' | 'lg' | 'wide';
  className?: string;
}

export function ProceduralCover({
  title,
  author,
  motif,
  palette,
  size = 'md',
  className = '',
}: ProceduralCoverProps) {
  const p = COVER_PALETTES[palette] ?? COVER_PALETTES.indigo_amber;
  const aspectClass = size === 'wide' ? 'aspect-[16/9]' : 'aspect-[3/4]';

  return (
    <div
      className={`relative overflow-hidden rounded-xl select-none ${aspectClass} ${className}`}
      style={{
        background: `linear-gradient(155deg, ${p.from} 0%, ${p.to} 100%)`,
        color: p.ink,
      }}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 200 260"
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 h-full w-full"
      >
        <defs>
          <linearGradient id={`spine-${palette}-${motif}`} x1="0" x2="1" y1="0" y2="0">
            <stop offset="0%" stopColor="#000000" stopOpacity="0.32" />
            <stop offset="6%" stopColor="#FFFFFF" stopOpacity="0.06" />
            <stop offset="12%" stopColor="#000000" stopOpacity="0" />
          </linearGradient>
        </defs>
        {renderMotif(motif, p)}
        <rect x="0" y="0" width="200" height="260" fill={`url(#spine-${palette}-${motif})`} />
      </svg>

      <div
        className="relative z-10 flex h-full flex-col justify-between p-3.5"
        style={{
          background: `linear-gradient(180deg, rgba(0,0,0,0.28) 0%, rgba(0,0,0,0) 45%, rgba(0,0,0,0.45) 100%)`,
        }}
      >
        <div className="flex items-center justify-between gap-2">
          <span
            className="h-1.5 w-6 rounded-full"
            style={{ backgroundColor: p.accent }}
          />
          <span
            className="font-mono text-[10px] tracking-widest opacity-80"
            style={{ color: p.ink }}
          >
            RGB
          </span>
        </div>

        <div className="space-y-1">
          <div
            className={
              size === 'lg'
                ? 'font-editorial text-lg font-bold leading-snug sm:text-xl'
                : size === 'sm'
                  ? 'text-[11px] font-semibold leading-snug line-clamp-2'
                  : 'text-sm font-bold leading-snug line-clamp-2'
            }
            style={{ color: p.ink }}
          >
            {title}
          </div>
          {author && size !== 'sm' && (
            <div className="text-[11px] opacity-80 line-clamp-1" style={{ color: p.ink }}>
              {author}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
