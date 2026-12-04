/**
 * Authentic Pakistani street-food branding & living visual motion:
 * - GaliKaZaiqaMark: Bold Outfit wordmark with warm charcoal-flame bowl crest
 * - HeroLivingAtmosphere: Moving smoke wisps, flickering coal fire + rising embers,
 *   and gently rippling mint-water waves (GPU transform/opacity only, respects reduced-motion)
 */

interface GaliKaZaiqaMarkProps {
  size?: 'sm' | 'md' | 'lg';
  inverted?: boolean;
}

export function GaliKaZaiqaMark({ size = 'md', inverted = false }: GaliKaZaiqaMarkProps) {
  const iconDim = size === 'sm' ? 'w-7 h-7' : size === 'lg' ? 'w-11 h-11' : 'w-9 h-9';
  const textSize =
    size === 'sm'
      ? 'text-base sm:text-lg'
      : size === 'lg'
      ? 'text-2xl sm:text-3xl'
      : 'text-xl';

  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      {/* Handcrafted Tawa Bowl + Flame Crest */}
      <span
        className={`${iconDim} rounded-xl bg-gradient-to-br from-[#231109] to-[#421F0E] border border-[#F59E0B]/40 shadow-sm flex items-center justify-center shrink-0 relative overflow-hidden`}
      >
        <svg viewBox="0 0 36 36" className="w-[82%] h-[82%]" aria-hidden="true">
          {/* Rising Flame */}
          <path
            d="M18 5c2.2 3.2 4.8 5.2 4.8 8.3a4.8 4.8 0 0 1-9.6 0c0-1.6.7-3.1 1.7-4.4.1 1.3.9 2.2 1.8 2.4-.5-2.1.1-4.3 1.3-6.3Z"
            fill="url(#gkzFlameGrad)"
            className="animate-flame-dance origin-bottom"
          />
          {/* Copper Handi / Bowl */}
          <path
            d="M8 20h20c-.6 5.2-4.6 8.8-10 8.8S8.6 25.2 8 20Z"
            fill="#F59E0B"
          />
          <rect x="6.5" y="18.2" width="23" height="2.4" rx="1.2" fill="#FFF9F0" />
          <defs>
            <linearGradient id="gkzFlameGrad" x1="18" y1="5" x2="18" y2="18" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FDE047" />
              <stop offset="55%" stopColor="#FB923C" />
              <stop offset="100%" stopColor="#EA580C" />
            </linearGradient>
          </defs>
        </svg>
      </span>

      <span
        className={`font-display font-black tracking-tight uppercase leading-none ${textSize} ${
          inverted ? 'text-[#FFF9F0]' : 'text-[#231109]'
        }`}
      >
        GALI KA{' '}
        <span className="bg-gradient-to-r from-[#EA580C] via-[#F97316] to-[#D97706] bg-clip-text text-transparent">
          ZAIQA
        </span>
      </span>
    </span>
  );
}

export function HeroLivingAtmosphere() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-10 overflow-hidden"
    >
      {/* 1. Glowing Charcoal Fire Bed & Flickering Embers (Bottom-left grill zone) */}
      <div className="animate-coal-glow absolute -bottom-6 left-2 w-56 h-28 rounded-full bg-radial from-[#FF5E1A]/60 via-[#EA580C]/25 to-transparent blur-xl" />

      {/* Flickering Flame Tongues over Charcoal */}
      <svg
        viewBox="0 0 120 70"
        className="animate-flame-dance absolute bottom-12 left-6 w-28 h-16 opacity-75 mix-blend-screen"
      >
        <defs>
          <linearGradient id="coalFireA" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0%" stopColor="#EA580C" stopOpacity="0.9" />
            <stop offset="55%" stopColor="#F59E0B" stopOpacity="0.7" />
            <stop offset="100%" stopColor="#FEF08A" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d="M18 68 C14 48, 25 36, 26 18 C32 34, 39 46, 33 68 Z" fill="url(#coalFireA)" />
        <path d="M46 68 C40 44, 56 32, 57 12 C64 30, 72 44, 65 68 Z" fill="url(#coalFireA)" />
        <path d="M78 68 C74 50, 86 38, 87 22 C93 36, 100 48, 94 68 Z" fill="url(#coalFireA)" />
      </svg>

      {/* Rising Glowing Charcoal Embers */}
      <span className="animate-ember-1 absolute bottom-16 left-12 w-2 h-2 rounded-full bg-[#FDE047] shadow-[0_0_8px_#FB923C]" />
      <span className="animate-ember-2 absolute bottom-14 left-24 w-1.5 h-1.5 rounded-full bg-[#FB923C] shadow-[0_0_8px_#EA580C]" />
      <span className="animate-ember-3 absolute bottom-20 left-32 w-2 h-2 rounded-full bg-[#FDBA74] shadow-[0_0_6px_#F59E0B]" />
      <span className="animate-ember-1 absolute bottom-12 left-44 w-1.5 h-1.5 rounded-full bg-[#FDE047] shadow-[0_0_6px_#FB923C]" />

      {/* 2. Rising Tawa & Copper Deg Smoke / Steam Wisps */}
      <svg
        viewBox="0 0 80 140"
        className="animate-steam-1 absolute bottom-24 left-10 w-24 h-36 opacity-55"
      >
        <path
          d="M32 130 C16 104, 48 84, 30 56 C18 38, 42 20, 34 4"
          fill="none"
          stroke="rgba(255,249,240,0.65)"
          strokeWidth="9"
          strokeLinecap="round"
          filter="blur(4px)"
        />
      </svg>
      <svg
        viewBox="0 0 80 140"
        className="animate-steam-2 absolute bottom-28 left-1/3 w-24 h-36 opacity-50"
      >
        <path
          d="M44 132 C60 102, 26 82, 42 54 C54 34, 30 18, 38 6"
          fill="none"
          stroke="rgba(255,249,240,0.58)"
          strokeWidth="10"
          strokeLinecap="round"
          filter="blur(5px)"
        />
      </svg>
      <svg
        viewBox="0 0 80 140"
        className="animate-steam-3 absolute bottom-24 right-1/4 w-20 h-32 opacity-45"
      >
        <path
          d="M36 128 C20 100, 50 76, 36 48 C24 30, 44 16, 40 4"
          fill="none"
          stroke="rgba(255,249,240,0.52)"
          strokeWidth="8"
          strokeLinecap="round"
          filter="blur(4px)"
        />
      </svg>

      {/* 3. Hilta Hua Pani (Rippling Mint Water Accent & Concentric Water Rings) */}
      <div className="absolute bottom-14 right-8 w-20 h-20 flex items-center justify-center opacity-70">
        <span className="animate-water-ripple absolute inset-2 rounded-full border-2 border-[#6EE7B7]/60" />
        <span
          className="animate-water-ripple absolute inset-4 rounded-full border border-[#A7F3D0]/70"
          style={{ animationDelay: '0.9s' }}
        />
      </div>

      {/* Gentle Sliding Liquid Wave Strip at very bottom edge of hero */}
      <div className="absolute inset-x-0 bottom-0 h-5 overflow-hidden opacity-45">
        <svg
          viewBox="0 0 400 24"
          preserveAspectRatio="none"
          className="animate-water-wave w-[135%] h-full"
        >
          <path
            d="M0 12 Q 25 2, 50 12 T 100 12 T 150 12 T 200 12 T 250 12 T 300 12 T 350 12 T 400 12 L 400 24 L 0 24 Z"
            fill="rgba(52, 211, 153, 0.35)"
          />
          <path
            d="M0 16 Q 25 8, 50 16 T 100 16 T 150 16 T 200 16 T 250 16 T 300 16 T 350 16 T 400 16 L 400 24 L 0 24 Z"
            fill="rgba(249, 115, 22, 0.35)"
          />
        </svg>
      </div>
    </div>
  );
}

/**
 * Compact atmospheric strip inside Hero showing moving Fire, Smoke & Water icons
 */
export function StreetMoodStrip() {
  return (
    <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-[#F5E0C2]">
      {/* Moving Charcoal Fire */}
      <span className="inline-flex items-center gap-1.5">
        <svg viewBox="0 0 24 24" className="w-4 h-4 animate-flame-dance origin-bottom" aria-hidden="true">
          <path
            d="M12 2c2.5 3.6 5.5 6 5.5 9.8a5.5 5.5 0 0 1-11 0c0-2 .8-3.7 2-5.1.1 1.5 1 2.5 2 2.7-.5-2.5.1-5 1.5-7.4Z"
            fill="#FB923C"
          />
          <circle cx="12" cy="14" r="2.2" fill="#FDE047" />
        </svg>
        <span>Coal-Fired Grill</span>
      </span>

      <span className="text-[#7A4B2E]" aria-hidden="true">·</span>

      {/* Moving Rising Steam */}
      <span className="inline-flex items-center gap-1.5">
        <svg viewBox="0 0 24 24" className="w-4 h-4 overflow-visible" aria-hidden="true">
          <path
            d="M8 15c-1.5-2.5 1.5-4.5 0-7"
            fill="none"
            stroke="#FFF9F0"
            strokeWidth="1.8"
            strokeLinecap="round"
            className="animate-steam-1"
          />
          <path
            d="M14 15c-1.5-2.5 1.5-4.5 0-7"
            fill="none"
            stroke="#F59E0B"
            strokeWidth="1.8"
            strokeLinecap="round"
            className="animate-steam-2"
          />
          <path d="M5 17h14l-1.5 4h-11L5 17Z" fill="#F5E0C2" />
        </svg>
        <span>Hot Tawa Steam</span>
      </span>

      <span className="text-[#7A4B2E]" aria-hidden="true">·</span>

      {/* Moving Rippling Mint Water */}
      <span className="inline-flex items-center gap-1.5">
        <svg viewBox="0 0 24 24" className="w-4 h-4 overflow-hidden" aria-hidden="true">
          <path
            d="M1 12 Q4 9 7 12 T13 12 T19 12 T25 12"
            fill="none"
            stroke="#6EE7B7"
            strokeWidth="2"
            strokeLinecap="round"
            className="animate-water-wave"
          />
          <path
            d="M1 17 Q4 14 7 17 T13 17 T19 17 T25 17"
            fill="none"
            stroke="#34D399"
            strokeWidth="2"
            strokeLinecap="round"
            className="animate-water-wave"
            style={{ animationDelay: '0.6s' }}
          />
        </svg>
        <span>Chilled Mint Paani</span>
      </span>
    </div>
  );
}

/**
 * Subtle rippling water overlay for liquid street items (Gol Gappay Paani, Lassi, Falooda)
 */
export function WaterRippleAccent() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute bottom-2 right-2 z-[2] w-11 h-11 flex items-center justify-center"
    >
      <span className="animate-water-ripple absolute inset-1 rounded-full border-2 border-[#6EE7B7]/75" />
      <span
        className="animate-water-ripple absolute inset-2.5 rounded-full border border-[#A7F3D0]/85"
        style={{ animationDelay: '1.1s' }}
      />
    </div>
  );
}

/**
 * Subtle glowing coal-fire & smoke overlay for BBQ & Tawa dishes
 */
export function GrillEmberAccent() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-[2] overflow-hidden"
    >
      <div className="animate-coal-glow absolute -bottom-3 inset-x-4 h-7 rounded-full bg-gradient-to-t from-[#EA580C]/45 to-transparent blur-md" />
      <span className="animate-ember-1 absolute bottom-3 left-5 w-1.5 h-1.5 rounded-full bg-[#FDE047]" />
      <span className="animate-ember-2 absolute bottom-2 right-7 w-1.5 h-1.5 rounded-full bg-[#FB923C]" />
    </div>
  );
}
