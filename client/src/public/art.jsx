// Drawn pictures used until the owner uploads real photos. No external images.

/** Acacia Tents & Events mark: an acacia tree spreading over two pagoda tents. */
export function Logo({ size }) {
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true" width={size} height={size}>
      <rect width="64" height="64" rx="14" fill="#0f3f2e" />
      <g fill="#f2b705">
       <path d="M5.5 18.6c3.4-3.3 10.2-5 16.8-5.2 3-2.3 7.7-3.4 12-3.2 4.9.2 8.6 1.7 10.2 3.7 5.1.4 9.4 1.9 11 4-3.1 1.5-10.2 2.3-18.3 2.3-4.7.2-9.6.2-14.3 0-7.7-.3-13.9-.8-17.4-1.6z"/>
       <path d="M30.2 20.3c.5 2.7.5 8 .2 20h3.4c-.6-12-.5-17.3.2-19.7 1.9-.4 3.7-1 5.2-1.8l-1-.5c-1.4.5-3 .9-4.6 1.2z"/>
       <path d="M30.7 23.5c-1.9-.7-3.9-1.8-5.4-3h1.6c1.2.9 2.7 1.7 4.1 2.2z"/>
      </g>
      <path d="M22 31c1 3.4 3.8 7.6 8 9.8H14c4.2-2.2 7-6.4 8-9.8z" fill="#ffffff"/>
      <path d="M42 28.6c1.2 3.8 4.4 8.6 9.2 11.6H32.8c4.8-3 8-7.8 9.2-11.6z" fill="#ffffff"/>
      <path d="M42 28.6c1.2 3.8 4.4 8.6 9.2 11.6H42z" fill="#e6e0d0"/>
      <path d="M22 31c1 3.4 3.8 7.6 8 9.8h-8z" fill="#e6e0d0"/>
      <circle cx="22" cy="30.4" r=".9" fill="#f2b705"/><circle cx="42" cy="28" r=".9" fill="#f2b705"/>
      <rect x="15" y="40" width="35" height="14" fill="#ffffff"/>
      <path d="M15 41.2q1.46 2.2 2.92 0t2.92 0 2.92 0 2.92 0 2.92 0 2.92 0 2.92 0 2.92 0 2.92 0 2.92 0 2.92 0 2.92 0" fill="none" stroke="#f2b705" strokeWidth="1.1" strokeLinejoin="round"/>
      <path d="M28.6 54v-9.4h7.6V54z" fill="#0f3f2e"/>
      <path d="M28.6 42.2c.4 3.4 1.4 6 2.6 7.6-1.3.6-2.2 2.4-2.6 4.2zM36.2 42.2c-.4 3.4-1.4 6-2.6 7.6 1.3.6 2.2 2.4 2.6 4.2z" fill="#f2b705"/>
      <path d="M8 55.4h48" stroke="#5c9e79" strokeWidth="1.8" strokeLinecap="round"/>
    </svg>
  );
}

/** Dusk over Garissa: white marquees glowing under an acacia tree. */
export function HeroArt({ className }) {
  const tents = [
    { x: 520, w: 260, h: 150 },
    { x: 760, w: 200, h: 120 },
    { x: 930, w: 150, h: 92 }
  ];
  return (
    <svg className={className} viewBox="0 0 1200 640" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#123b2e" /><stop offset=".55" stopColor="#3f5a3c" /><stop offset=".82" stopColor="#c98a3d" /><stop offset="1" stopColor="#e9b25a" /></linearGradient>
        <linearGradient id="sand" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#b88a4e" /><stop offset="1" stopColor="#7a5530" /></linearGradient>
        <linearGradient id="glow" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff7e0" /><stop offset="1" stopColor="#f6d68a" /></linearGradient>
        <radialGradient id="sun" cx=".5" cy=".5" r=".5"><stop offset="0" stopColor="#ffe08a" /><stop offset="1" stopColor="#ffe08a" stopOpacity="0" /></radialGradient>
      </defs>
      <rect width="1200" height="640" fill="url(#sky)" />
      <circle cx="1010" cy="430" r="140" fill="url(#sun)" opacity=".7" />
      <circle cx="1010" cy="440" r="34" fill="#ffd36b" />
      <path d="M0 470 Q200 430 420 458 T820 450 T1200 462 V640 H0z" fill="#8f6a3e" opacity=".6" />
      <path d="M0 500 Q260 470 560 492 T1200 488 V640 H0z" fill="url(#sand)" />
      {/* acacia tree */}
      <g fill="#0d2a20">
        <path d="M250 500 C246 450 240 410 228 372 L236 370 C252 404 262 440 266 500z" />
        <path d="M238 380 C210 360 186 352 160 350 L162 343 C192 343 220 352 246 372z" />
        <path d="M244 376 C270 352 300 342 336 338 L338 345 C306 351 280 362 252 384z" />
        <ellipse cx="248" cy="330" rx="170" ry="26" />
        <ellipse cx="196" cy="318" rx="92" ry="18" />
        <ellipse cx="300" cy="316" rx="100" ry="17" />
      </g>
      {/* string lights */}
      <path d="M520 420 Q640 450 760 428 T1080 424" fill="none" stroke="#fbe3a0" strokeWidth="1.2" opacity=".8" />
      {Array.from({ length: 22 }, (_, i) => {
        const t = i / 21;
        const x = 520 + t * 560;
        const y = 420 + Math.sin(t * Math.PI * 2) * 12 + 8;
        return <circle key={i} cx={x} cy={y} r="2.6" fill="#ffe7a1" />;
      })}
      {/* marquees */}
      {tents.map((t, i) => {
        const base = 500 - i * 4;
        const top = base - t.h;
        const peak = top - t.h * 0.32;
        return (
          <g key={i}>
            <ellipse cx={t.x + t.w / 2} cy={base + 6} rx={t.w * 0.56} ry="8" fill="#000" opacity=".22" />
            <rect x={t.x} y={top} width={t.w} height={t.h} fill="url(#glow)" />
            <rect x={t.x + t.w * 0.38} y={top + t.h * 0.35} width={t.w * 0.24} height={t.h * 0.65} fill="#f2b705" opacity=".5" />
            {Array.from({ length: 4 }, (_, k) => <rect key={k} x={t.x + (t.w / 4) * k} y={top} width="2" height={t.h} fill="#e9cf8f" />)}
            <path d={`M${t.x - 8} ${top + 2} L${t.x + t.w / 2} ${peak} L${t.x + t.w + 8} ${top + 2} Z`} fill="#fbfaf5" />
            <path d={`M${t.x + t.w / 2} ${peak} L${t.x + t.w + 8} ${top + 2} L${t.x + t.w / 2} ${top + 2} Z`} fill="#e7e2d3" />
            <path d={`M${t.x - 8} ${top + 2} q ${t.w / 8} 14 ${t.w / 4} 0 q ${t.w / 8} 14 ${t.w / 4} 0 q ${t.w / 8} 14 ${t.w / 4} 0 q ${t.w / 8} 14 ${t.w / 4 + 16} 0`} fill="#fbfaf5" />
          </g>
        );
      })}
    </svg>
  );
}

const P = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round' };
export const ICONS = {
  Tents: <svg viewBox="0 0 24 24" {...P}><path d="M2 20h20M4 20V11l8-6 8 6v9M10 20v-5h4v5" /></svg>,
  Chairs: <svg viewBox="0 0 24 24" {...P}><path d="M7 3v10h10V3M7 13l-1 8M17 13l1 8M7 9h10" /></svg>,
  Tables: <svg viewBox="0 0 24 24" {...P}><path d="M3 8h18M5 8l-1 12M19 8l1 12M8 8v6h8V8" /></svg>,
  Sound: <svg viewBox="0 0 24 24" {...P}><rect x="6" y="3" width="12" height="18" rx="2" /><circle cx="12" cy="14" r="3.5" /><circle cx="12" cy="7" r="1.5" /></svg>,
  Screens: <svg viewBox="0 0 24 24" {...P}><rect x="3" y="4" width="18" height="12" rx="1.5" /><path d="M9 20h6M12 16v4" /></svg>,
  Stage: <svg viewBox="0 0 24 24" {...P}><path d="M3 20h18M5 20v-5h14v5M10 15V9h4v6M9 9h6l-1-4h-4z" /></svg>,
  Decoration: <svg viewBox="0 0 24 24" {...P}><path d="M12 21c-4-3-8-6-8-11a4 4 0 0 1 8-1 4 4 0 0 1 8 1c0 5-4 8-8 11z" /></svg>,
  Power: <svg viewBox="0 0 24 24" {...P}><path d="M13 2 4 14h7l-1 8 9-12h-7z" /></svg>,
  Catering: <svg viewBox="0 0 24 24" {...P}><path d="M4 13h16a8 8 0 0 1-16 0zM2 13h20M12 5v3M9 6v2M15 6v2" /></svg>,
  Package: <svg viewBox="0 0 24 24" {...P}><path d="M3 7l9-4 9 4-9 4zM3 7v10l9 4 9-4V7M12 11v10" /></svg>
};
export const iconFor = (cat) => ICONS[cat] || ICONS.Package;
