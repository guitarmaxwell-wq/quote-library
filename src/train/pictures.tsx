import type { ReactNode } from 'react';
import { STATION_ART } from './art';
import type { Exercise } from './training';

// Pictures of exercises: a simple figure mid-movement with its equipment, line-drawn in a
// 120 × 90 box like the gym. Exercises without one show their part of the gym instead.

type P = [number, number];
interface Pose {
  head: P;
  sh: P;
  hip: P;
  el: P;
  ha: P;
  kn: P;
  ft: P;
  /** The far arm and leg, drawn fainter; leave out to hide them behind the near ones. */
  el2?: P;
  ha2?: P;
  kn2?: P;
  ft2?: P;
}

const line = (...pts: (P | undefined)[]) =>
  pts.every(Boolean) ? <polyline points={pts.map((p) => p!.join(',')).join(' ')} /> : null;

function Figure(p: Pose) {
  return (
    <g className="pic-body" strokeWidth="3.6">
      <g opacity="0.45">
        {line(p.sh, p.el2, p.ha2)}
        {line(p.hip, p.kn2, p.ft2)}
      </g>
      {line(p.hip, p.kn, p.ft)}
      {line(p.sh, p.hip)}
      {line(p.sh, p.el, p.ha)}
      <circle cx={p.head[0]} cy={p.head[1]} r="5.5" fill="currentColor" stroke="none" />
    </g>
  );
}

/** A barbell plate seen from the side. */
const plate = (x: number, y: number, r = 9) => (
  <>
    <circle cx={x} cy={y} r={r} />
    <circle cx={x} cy={y} r="1.6" />
  </>
);
/** A dumbbell, end on. */
const db = (x: number, y: number) => <rect x={x - 3.5} y={y - 3.5} width="7" height="7" rx="1.5" />;
const floor = <path d="M4 85h112" opacity="0.5" />;
/** A weight stack at the back of a machine. */
const stack = (x = 96) => (
  <g opacity="0.6">
    <path d={`M${x} 10v74M${x + 18} 10v74M${x} 10h18`} />
    <rect x={x + 3} y="54" width="12" height="28" />
    <path d={`M${x + 3} 61h12M${x + 3} 68h12M${x + 3} 75h12M${x + 9} 54V16`} />
  </g>
);

const standing = { ft: [58, 84] as P, kn: [58, 68] as P, hip: [58, 52] as P, sh: [60, 30] as P, head: [62, 21] as P };

const PICS: Record<string, ReactNode> = {
  'back-squat': (
    <>
      {floor}
      {plate(52, 36, 8)}
      <Figure head={[64, 28]} sh={[55, 37]} hip={[42, 60]} el={[45, 45]} ha={[53, 36]} kn={[64, 60]} ft={[60, 84]} />
    </>
  ),
  deadlift: (
    <>
      {floor}
      <Figure head={[78, 35]} sh={[70, 41]} hip={[48, 54]} el={[69, 56]} ha={[67, 70]} kn={[70, 66]} ft={[63, 84]} />
      {plate(66, 74, 10)}
    </>
  ),
  'bench-press': (
    <>
      {floor}
      <path d="M18 61h58v5H18zM24 66v18M70 66v18" />
      {plate(34, 22, 8)}
      <Figure head={[22, 55]} sh={[32, 58]} hip={[58, 58]} el={[33, 45]} ha={[34, 31]} kn={[76, 58]} ft={[80, 84]} />
    </>
  ),
  'overhead-press': (
    <>
      {floor}
      {plate(67, 7, 6)}
      <Figure {...standing} head={[56, 21]} el={[69, 20]} ha={[67, 8]} />
    </>
  ),
  'barbell-row': (
    <>
      {floor}
      <Figure head={[77, 36]} sh={[69, 41]} hip={[45, 54]} el={[57, 52]} ha={[64, 63]} kn={[56, 68]} ft={[50, 84]} />
      {plate(64, 64, 9)}
    </>
  ),
  'db-curl': (
    <>
      {floor}
      <Figure {...standing} el={[60, 45]} ha={[70, 37]} el2={[57, 45]} ha2={[57, 59]} />
      {db(70, 36)}
      <g opacity="0.45">{db(57, 61)}</g>
    </>
  ),
  'db-shoulder-press': (
    <>
      {floor}
      <Figure head={[60, 17]} sh={[60, 28]} hip={[60, 54]} el={[74, 27]} ha={[73, 13]} el2={[46, 27]} ha2={[47, 13]} kn={[64, 69]} ft={[66, 84]} kn2={[56, 69]} ft2={[54, 84]} />
      {db(73, 10)}
      {db(47, 10)}
    </>
  ),
  'lateral-raise': (
    <>
      {floor}
      <Figure head={[60, 17]} sh={[60, 28]} hip={[60, 54]} el={[74, 30]} ha={[88, 31]} el2={[46, 30]} ha2={[32, 31]} kn={[64, 69]} ft={[66, 84]} kn2={[56, 69]} ft2={[54, 84]} />
      {db(91, 31)}
      {db(29, 31)}
    </>
  ),
  'db-row': (
    <>
      {floor}
      <path d="M16 60h54v5H16zM22 65v19M64 65v19" />
      <Figure head={[71, 36]} sh={[62, 40]} hip={[36, 43]} el={[48, 35]} ha={[50, 50]} kn={[34, 58]} ft={[18, 58]} el2={[62, 50]} ha2={[62, 59]} kn2={[44, 68]} ft2={[44, 84]} />
      {db(50, 53)}
    </>
  ),
  'goblet-squat': (
    <>
      {floor}
      <Figure head={[60, 27]} sh={[57, 37]} hip={[46, 61]} el={[64, 47]} ha={[64, 38]} kn={[66, 61]} ft={[62, 84]} />
      <rect x="62" y="34" width="9" height="12" rx="2" />
    </>
  ),
  lunge: (
    <>
      {floor}
      <Figure head={[59, 23]} sh={[58, 32]} hip={[57, 56]} el={[59, 44]} ha={[60, 57]} kn={[74, 62]} ft={[75, 84]} kn2={[47, 76]} ft2={[33, 83]} />
      {db(60, 60)}
    </>
  ),
  'pull-up': (
    <>
      <path d="M24 8h72M30 8V2M90 8V2" strokeWidth="2.6" />
      <Figure head={[60, 20]} sh={[59, 29]} hip={[56, 53]} el={[69, 20]} ha={[63, 8]} kn={[54, 69]} ft={[44, 74]} />
    </>
  ),
  dip: (
    <>
      {floor}
      <path d="M38 46h44M44 46v38M76 46v38" strokeWidth="2.6" />
      <Figure head={[56, 12]} sh={[56, 22]} hip={[54, 46]} el={[63, 33]} ha={[66, 46]} kn={[60, 60]} ft={[48, 66]} />
    </>
  ),
  'push-up': (
    <>
      {floor}
      <Figure head={[80, 58]} sh={[71, 63]} hip={[46, 70]} el={[71, 73]} ha={[71, 83]} kn={[30, 76]} ft={[14, 82]} />
    </>
  ),
  plank: (
    <>
      {floor}
      <Figure head={[80, 66]} sh={[71, 71]} hip={[46, 73]} el={[71, 83]} ha={[86, 83]} kn={[30, 77]} ft={[14, 82]} />
    </>
  ),
  'sit-up': (
    <>
      {floor}
      <Figure head={[46, 53]} sh={[42, 62]} hip={[52, 81]} el={[50, 68]} ha={[47, 61]} kn={[68, 64]} ft={[82, 83]} />
    </>
  ),
  'leg-press': (
    <>
      {floor}
      <path d="M40 78L102 36M34 84l8-12" opacity="0.6" />
      <path d="M14 40l18 30h20" />
      <path d="M74 26l14 22" strokeWidth="3" />
      <Figure head={[18, 36]} sh={[24, 45]} hip={[40, 66]} el={[32, 57]} ha={[42, 66]} kn={[58, 48]} ft={[78, 38]} />
    </>
  ),
  'leg-extension': (
    <>
      {floor}
      {stack(94)}
      <path d="M30 28v34M30 62h30M44 62v22M32 84h40" />
      <Figure head={[38, 24]} sh={[37, 34]} hip={[40, 58]} el={[40, 47]} ha={[48, 58]} kn={[59, 58]} ft={[78, 52]} />
      <circle cx="76" cy="56" r="3.5" />
      <path d="M59 58l17-2" opacity="0.6" />
    </>
  ),
  'leg-curl': (
    <>
      {floor}
      {stack(98)}
      <path d="M16 62h66v5H16zM22 67v17M76 67v17" />
      <Figure head={[22, 55]} sh={[31, 58]} hip={[56, 58]} el={[25, 66]} ha={[18, 68]} kn={[78, 58]} ft={[76, 39]} />
      <circle cx="80" cy="42" r="3.5" />
    </>
  ),
  'lat-pulldown': (
    <>
      {floor}
      <path d="M90 4v80M62 4h28" />
      <path d="M62 4v12" opacity="0.6" />
      <path d="M44 18h36" strokeWidth="3" />
      <path d="M42 66h28v4H42zM56 70v14M44 84h28" />
      <rect x="66" y="52" width="10" height="5" rx="1" />
      <Figure head={[47, 34]} sh={[51, 43]} hip={[55, 65]} el={[61, 31]} ha={[63, 18]} kn={[73, 61]} ft={[74, 84]} />
    </>
  ),
  'vertical-row': (
    <>
      {floor}
      {stack(98)}
      <path d="M40 66h26v4H40zM53 70v14M40 84h30" />
      <path d="M76 30v30" strokeWidth="5" opacity="0.6" />
      <path d="M62 46L90 20" />
      <Figure head={[60, 29]} sh={[58, 39]} hip={[54, 65]} el={[45, 44]} ha={[62, 46]} kn={[72, 64]} ft={[76, 84]} />
    </>
  ),
  'chest-press-machine': (
    <>
      {floor}
      {stack(98)}
      <path d="M36 26v42M36 68h28M50 68v16M38 84h30" />
      <path d="M72 36v12M72 42L94 22" />
      <Figure head={[46, 28]} sh={[44, 38]} hip={[44, 64]} el={[58, 44]} ha={[72, 42]} kn={[62, 64]} ft={[64, 84]} />
    </>
  ),
  'preacher-curl-machine': (
    <>
      {floor}
      {stack(96)}
      <path d="M34 68h22v4H34zM45 72v12M34 84h26" />
      <path d="M50 46l18 14-3 4-18-14z" opacity="0.7" />
      <circle cx="64" cy="56" r="4" />
      <path d="M64 56l16-20" opacity="0.6" />
      <Figure head={[47, 31]} sh={[46, 41]} hip={[42, 66]} el={[60, 52]} ha={[58, 38]} kn={[58, 66]} ft={[58, 84]} />
      <circle cx="58" cy="36" r="2.5" />
    </>
  ),
  'pec-deck': (
    <>
      {floor}
      <path d="M48 18h24v44H48z" opacity="0.35" />
      <path d="M44 62h32v4H44zM60 66v18M48 84h24" />
      <rect x="77" y="18" width="5" height="18" rx="1" />
      <rect x="38" y="18" width="5" height="18" rx="1" />
      <Figure head={[60, 20]} sh={[60, 31]} hip={[60, 58]} el={[76, 33]} ha={[77, 20]} el2={[44, 33]} ha2={[43, 20]} kn={[67, 66]} ft={[68, 84]} kn2={[53, 66]} ft2={[52, 84]} />
    </>
  ),
  'cable-row': (
    <>
      {floor}
      {stack(98)}
      <path d="M22 70h40v4H22zM28 74v10M56 74v10" />
      <path d="M78 56v16" strokeWidth="3" />
      <path d="M48 58L98 66" opacity="0.6" />
      <Figure head={[46, 36]} sh={[43, 46]} hip={[40, 69]} el={[32, 55]} ha={[48, 58]} kn={[58, 58]} ft={[76, 64]} />
    </>
  ),
  'triceps-pushdown': (
    <>
      {floor}
      <path d="M92 4v80M76 4h16" />
      <path d="M78 4L73 56" opacity="0.6" />
      <Figure {...standing} el={[63, 44]} ha={[73, 57]} />
    </>
  ),
  'kb-swing': (
    <>
      {floor}
      <Figure {...standing} el={[72, 32]} ha={[84, 33]} />
      <path d="M85 29c0-4 2-5 4-5s4 1 4 5" strokeWidth="2" />
      <path d="M82 40c-2-1-3-3-3-5 0-4 4-6 10-6s10 2 10 6c0 2-1 4-3 5z" />
    </>
  ),
  'treadmill-run': (
    <>
      <path d="M8 80l80-10 6 2-80 10z" />
      <path d="M90 70l6-46M92 24h18v8h-16" />
      <Figure head={[56, 15]} sh={[53, 25]} hip={[48, 47]} el={[61, 33]} ha={[68, 27]} el2={[46, 36]} ha2={[41, 44]} kn={[58, 58]} ft={[56, 72]} kn2={[42, 60]} ft2={[30, 70]} />
    </>
  ),
  'bike-ride': (
    <>
      <path d="M20 84h80M34 84l18-44M86 84l-12-40M74 44l10-22h12" opacity="0.7" />
      <path d="M42 32h18" strokeWidth="3" />
      <circle cx="58" cy="62" r="13" opacity="0.7" />
      <Figure head={[78, 12]} sh={[70, 19]} hip={[50, 30]} el={[80, 26]} ha={[90, 22]} kn={[66, 44]} ft={[64, 68]} kn2={[60, 40]} ft2={[52, 55]} />
    </>
  ),
  row: (
    <>
      <path d="M10 70h88" strokeWidth="2.5" />
      <path d="M14 70v12M94 70v12" />
      <circle cx="100" cy="54" r="12" />
      <path d="M80 58v12" strokeWidth="3" />
      <path d="M46 48L92 52" opacity="0.6" />
      <rect x="34" y="64" width="18" height="5" rx="2" />
      <Figure head={[30, 34]} sh={[36, 42]} hip={[44, 64]} el={[32, 53]} ha={[46, 48]} kn={[62, 58]} ft={[80, 66]} />
    </>
  ),
};

/** The picture for an exercise: its own drawing, or else its part of the gym. */
export function ExercisePicture({ exercise, className }: { exercise: Exercise; className?: string }) {
  return (
    <svg
      viewBox="0 0 120 90"
      className={className ? `ex-pic ${className}` : 'ex-pic'}
      aria-hidden
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {PICS[exercise.id] ?? STATION_ART[exercise.station]}
    </svg>
  );
}

export const hasOwnPicture = (id: string) => id in PICS;
