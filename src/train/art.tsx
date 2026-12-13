import type { ReactNode } from 'react';

/** Line drawings of each part of the gym, in a 120 × 90 box. */
export const STATION_ART: Record<string, ReactNode> = {
  rack: (
    <>
      <path d="M32 8v74M88 8v74M22 82h20M78 82h20M32 8h56" />
      <path d="M32 36h6v-5M88 36h-6v-5" />
      <path d="M6 32h108" strokeWidth="3" />
      <rect x="12" y="20" width="7" height="24" rx="1.5" />
      <rect x="101" y="20" width="7" height="24" rx="1.5" />
      <rect x="20" y="24" width="5" height="16" rx="1" />
      <rect x="95" y="24" width="5" height="16" rx="1" />
    </>
  ),
  bench: (
    <>
      <rect x="18" y="44" width="84" height="10" rx="4" />
      <path d="M30 54v26M90 54v26M22 80h16M82 80h16M60 54v10" />
      <path d="M8 22h104" strokeWidth="3" />
      <path d="M20 18v-6M100 18v-6M20 26v6M100 26v6M28 22v-8M28 22v8M92 22v-8M92 22v8" />
    </>
  ),
  dumbbells: (
    <>
      <path d="M10 30h100M10 56h100M16 30v52M104 30v52M10 82h100" />
      {[22, 50, 78].map((x) => (
        <g key={x}>
          <rect x={x} y="20" width="6" height="10" rx="1" />
          <rect x={x + 14} y="20" width="6" height="10" rx="1" />
          <path d={`M${x + 6} 25h8`} strokeWidth="2.5" />
          <rect x={x} y="44" width="6" height="12" rx="1" />
          <rect x={x + 14} y="44" width="6" height="12" rx="1" />
          <path d={`M${x + 6} 50h8`} strokeWidth="2.5" />
        </g>
      ))}
    </>
  ),
  cable: (
    <>
      <path d="M24 6v78M96 6v78M24 6h72M14 84h92" />
      <circle cx="60" cy="14" r="5" />
      <path d="M60 19v20M54 46h12" />
      <rect x="48" y="54" width="24" height="26" rx="1" />
      <path d="M48 60h24M48 66h24M48 72h24M60 54v-15" />
    </>
  ),
  machines: (
    <>
      <path d="M78 6v78M104 6v78M78 6h26M70 84h42" />
      <rect x="84" y="40" width="14" height="38" rx="1" />
      <path d="M84 48h14M84 56h14M84 64h14M84 72h14M91 40V14" />
      <path d="M22 50h30v6H22zM30 56v28M20 84h40M24 50l-6-28h6l6 28" />
      <path d="M52 52l18-8M66 40v10" strokeWidth="2.6" />
    </>
  ),
  pullup: (
    <>
      <path d="M20 84V14M100 84V14M12 84h16M92 84h16" />
      <path d="M14 18h92" strokeWidth="3" />
      <path d="M44 18c-4 10-4 20 0 30M76 18c4 10 4 20 0 30" strokeDasharray="2 4" />
    </>
  ),
  kettlebell: (
    <>
      <path d="M8 82h104" />
      {[
        [38, 1],
        [80, 0.8],
      ].map(([x, s]) => (
        <g key={x} transform={`translate(${x} ${82 - 46 * s}) scale(${s})`}>
          <path d="M-12 14c0-12 5-14 12-14s12 2 12 14" strokeWidth="3.5" />
          <path d="M-18 46c-6-4-8-10-8-16 0-11 11-18 26-18s26 7 26 18c0 6-2 12-8 16z" />
        </g>
      ))}
    </>
  ),
  mat: (
    <>
      <path d="M8 74l70-20 34 10-70 20z" />
      <path d="M78 54v-8l34 10v8" />
      <ellipse cx="30" cy="42" rx="16" ry="16" />
      <ellipse cx="30" cy="42" rx="9" ry="9" />
      <path d="M30 26h40v32" />
    </>
  ),
  treadmill: (
    <>
      <path d="M8 80l78-14 22 4-78 14z" />
      <path d="M86 66L94 18M90 18h20v10h-18" />
      <path d="M94 34l-22 6" />
      <circle cx="18" cy="80" r="3" />
      <circle cx="98" cy="69" r="3" />
    </>
  ),
  bike: (
    <>
      <path d="M20 84h80M34 84l18-44M86 84l-12-40" />
      <path d="M44 32h18" strokeWidth="3" />
      <path d="M74 44l10-22h12" />
      <circle cx="58" cy="62" r="14" />
      <circle cx="58" cy="62" r="2" />
      <path d="M58 62l8 10M58 62l-8-10" />
    </>
  ),
  rower: (
    <>
      <path d="M10 70h88" strokeWidth="2.5" />
      <path d="M14 70v12M94 70v12" />
      <circle cx="98" cy="54" r="14" />
      <circle cx="98" cy="54" r="5" />
      <rect x="34" y="62" width="18" height="6" rx="2" />
      <path d="M84 50H70l-4 6M70 50h-6" />
    </>
  ),
  outdoors: (
    <>
      <circle cx="92" cy="20" r="8" />
      <path d="M2 84c30-18 46-24 62-24s40 8 54 18" />
      <path d="M30 64V38" />
      <path d="M30 18l-14 24h28zM30 30l-12 18h24z" />
      <path d="M60 84c4-8 10-14 18-18" strokeDasharray="3 4" />
    </>
  ),
};
