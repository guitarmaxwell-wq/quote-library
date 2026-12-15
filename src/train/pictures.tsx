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
  'front-squat': (
    <>
      {floor}
      <Figure head={[60, 26]} sh={[56, 36]} hip={[44, 60]} el={[68, 40]} ha={[62, 36]} kn={[64, 60]} ft={[60, 84]} />
      {plate(66, 37, 8)}
    </>
  ),
  'romanian-deadlift': (
    <>
      {floor}
      <Figure head={[80, 38]} sh={[72, 44]} hip={[50, 50]} el={[71, 56]} ha={[70, 64]} kn={[55, 67]} ft={[52, 84]} />
      {plate(70, 66, 9)}
    </>
  ),
  'hip-thrust': (
    <>
      {floor}
      <path d="M8 54h28v5H8zM14 59v26M30 59v26" />
      <Figure head={[28, 45]} sh={[36, 52]} hip={[62, 47]} el={[48, 54]} ha={[60, 46]} kn={[80, 53]} ft={[82, 84]} />
      {plate(62, 39, 8)}
    </>
  ),
  'incline-bench': (
    <>
      {floor}
      <path d="M26 74L48 36l5 3-22 38zM26 74h24M34 76v8M46 74v10" opacity="0.8" />
      <Figure head={[55, 34]} sh={[50, 43]} hip={[36, 69]} el={[60, 34]} ha={[62, 20]} kn={[58, 72]} ft={[62, 84]} />
      {plate(62, 17, 7)}
    </>
  ),
  'skull-crusher': (
    <>
      {floor}
      <path d="M18 61h58v5H18zM24 66v18M70 66v18" />
      <Figure head={[22, 55]} sh={[32, 58]} hip={[58, 58]} el={[32, 36]} ha={[21, 43]} kn={[76, 58]} ft={[80, 84]} />
      {plate(19, 42, 6)}
    </>
  ),
  'db-bench': (
    <>
      {floor}
      <path d="M18 61h58v5H18zM24 66v18M70 66v18" />
      <Figure head={[22, 55]} sh={[32, 58]} hip={[58, 58]} el={[33, 45]} ha={[34, 31]} kn={[76, 58]} ft={[80, 84]} />
      {db(34, 28)}
    </>
  ),
  'db-incline': (
    <>
      {floor}
      <path d="M26 74L48 36l5 3-22 38zM26 74h24M34 76v8M46 74v10" opacity="0.8" />
      <Figure head={[55, 34]} sh={[50, 43]} hip={[36, 69]} el={[60, 34]} ha={[62, 20]} kn={[58, 72]} ft={[62, 84]} />
      {db(62, 17)}
    </>
  ),
  'hammer-curl': (
    <>
      {floor}
      <Figure {...standing} el={[60, 45]} ha={[69, 36]} el2={[57, 45]} ha2={[57, 59]} />
      <rect x="66.5" y="29" width="5" height="12" rx="1.5" />
      <g opacity="0.45">
        <rect x="54.5" y="56" width="5" height="12" rx="1.5" />
      </g>
    </>
  ),
  'split-squat': (
    <>
      {floor}
      <path d="M14 58h26v5H14zM20 63v21M34 63v21" />
      <Figure head={[62, 22]} sh={[60, 31]} hip={[56, 55]} el={[58, 44]} ha={[58, 56]} kn={[72, 62]} ft={[73, 84]} kn2={[44, 70]} ft2={[32, 57]} />
      {db(58, 59)}
    </>
  ),
  'db-fly': (
    <>
      <rect x="50" y="22" width="20" height="50" rx="2" opacity="0.4" />
      <Figure head={[60, 15]} sh={[60, 25]} hip={[60, 52]} el={[76, 30]} ha={[90, 38]} el2={[44, 30]} ha2={[30, 38]} kn={[64, 68]} ft={[66, 84]} kn2={[56, 68]} ft2={[54, 84]} />
      {db(93, 39)}
      {db(27, 39)}
    </>
  ),
  'arnold-press': (
    <>
      {floor}
      <Figure head={[60, 17]} sh={[60, 28]} hip={[60, 54]} el={[72, 38]} ha={[68, 25]} el2={[48, 38]} ha2={[52, 25]} kn={[64, 69]} ft={[66, 84]} kn2={[56, 69]} ft2={[54, 84]} />
      {db(68, 22)}
      {db(52, 22)}
    </>
  ),
  'rear-delt-fly': (
    <>
      {floor}
      <Figure head={[82, 42]} sh={[73, 45]} hip={[48, 50]} el={[64, 36]} ha={[56, 28]} el2={[72, 55]} ha2={[72, 65]} kn={[55, 67]} ft={[51, 84]} />
      {db(54, 26)}
    </>
  ),
  shrug: (
    <>
      {floor}
      <Figure head={[60, 16]} sh={[60, 26]} hip={[60, 54]} el={[71, 40]} ha={[73, 54]} el2={[49, 40]} ha2={[47, 54]} kn={[64, 69]} ft={[66, 84]} kn2={[56, 69]} ft2={[54, 84]} />
      {db(73, 57)}
      {db(47, 57)}
      <path d="M80 22l3-4 3 4M83 18v9M34 22l3-4 3 4M37 18v9" opacity="0.6" />
    </>
  ),
  'step-up': (
    <>
      {floor}
      <path d="M66 85V66h32v19" />
      <Figure head={[62, 17]} sh={[60, 27]} hip={[58, 50]} el={[60, 39]} ha={[61, 51]} kn={[74, 50]} ft={[78, 66]} kn2={[54, 67]} ft2={[50, 84]} />
      {db(61, 54)}
    </>
  ),
  'face-pull': (
    <>
      {floor}
      <path d="M102 4v80M88 4h14" />
      <circle cx="99" cy="22" r="2.5" />
      <path d="M78 21L97 22" opacity="0.6" />
      <Figure {...standing} el={[72, 24]} ha={[77, 21]} />
    </>
  ),
  'cable-fly': (
    <>
      {floor}
      <path d="M10 4v80M110 4v80" />
      <path d="M13 20L56 42M107 20L64 42" opacity="0.6" />
      <Figure head={[60, 17]} sh={[60, 28]} hip={[60, 54]} el={[74, 34]} ha={[64, 42]} el2={[46, 34]} ha2={[56, 42]} kn={[64, 69]} ft={[66, 84]} kn2={[56, 69]} ft2={[54, 84]} />
    </>
  ),
  'cable-curl': (
    <>
      {floor}
      <path d="M96 4v80M84 84h20" />
      <circle cx="93" cy="78" r="2.5" />
      <path d="M72 37L92 76" opacity="0.6" />
      <Figure {...standing} el={[61, 45]} ha={[71, 37]} />
    </>
  ),
  'overhead-triceps': (
    <>
      {floor}
      <path d="M16 4v80M4 84h22" />
      <circle cx="19" cy="62" r="2.5" />
      <path d="M21 61L48 7" opacity="0.6" />
      <Figure ft={[62, 84]} kn={[61, 68]} hip={[60, 52]} sh={[58, 30]} head={[50, 23]} el={[63, 14]} ha={[50, 6]} />
    </>
  ),
  'cable-lateral': (
    <>
      {floor}
      <path d="M104 4v80" />
      <circle cx="101" cy="78" r="2.5" />
      <path d="M88 31L99 76" opacity="0.6" />
      <Figure head={[60, 17]} sh={[60, 28]} hip={[60, 54]} el={[74, 30]} ha={[88, 31]} el2={[50, 40]} ha2={[54, 52]} kn={[64, 69]} ft={[66, 84]} kn2={[56, 69]} ft2={[54, 84]} />
    </>
  ),
  'shoulder-press-machine': (
    <>
      {floor}
      {stack(98)}
      <path d="M36 22v46M36 68h28M50 68v16M38 84h30" />
      <path d="M44 15h14" strokeWidth="3" />
      <path d="M58 15L96 26" opacity="0.6" />
      <Figure head={[46, 28]} sh={[44, 38]} hip={[44, 64]} el={[54, 30]} ha={[51, 16]} kn={[62, 64]} ft={[64, 84]} />
    </>
  ),
  'rear-delt-machine': (
    <>
      {floor}
      {stack(98)}
      <path d="M40 64h26v4H40zM53 68v16M40 84h30" />
      <rect x="68" y="30" width="5" height="26" rx="1" opacity="0.8" />
      <path d="M36 37L70 26" opacity="0.6" />
      <Figure head={[58, 24]} sh={[58, 34]} hip={[54, 61]} el={[46, 36]} ha={[36, 37]} kn={[70, 63]} ft={[72, 84]} />
    </>
  ),
  'triceps-machine': (
    <>
      {floor}
      {stack(96)}
      <path d="M34 68h22v4H34zM45 72v12M34 84h26" />
      <path d="M50 44l14 8-3 4-14-8z" opacity="0.7" />
      <circle cx="68" cy="62" r="3.5" />
      <path d="M68 62l20-26" opacity="0.6" />
      <Figure head={[47, 31]} sh={[46, 41]} hip={[42, 66]} el={[58, 49]} ha={[67, 61]} kn={[58, 66]} ft={[58, 84]} />
    </>
  ),
  'hack-squat': (
    <>
      {floor}
      <path d="M18 8L64 84" opacity="0.4" />
      <path d="M26 14l14 40" strokeWidth="5" opacity="0.45" />
      <path d="M60 80l20-5" strokeWidth="3" />
      <Figure head={[31, 16]} sh={[36, 26]} hip={[44, 52]} el={[46, 31]} ha={[40, 24]} kn={[64, 46]} ft={[68, 76]} />
    </>
  ),
  'calf-raise-machine': (
    <>
      {floor}
      {stack(96)}
      <path d="M50 80h22v5H50z" />
      <path d="M52 27h18" strokeWidth="4" />
      <path d="M70 27h26" opacity="0.6" />
      <Figure head={[61, 16]} sh={[60, 28]} hip={[58, 52]} el={[66, 38]} ha={[66, 28]} kn={[59, 66]} ft={[62, 79]} />
      <path d="M78 74l3-4 3 4M81 70v9" opacity="0.6" />
    </>
  ),
  'hip-abduction': (
    <>
      {floor}
      <path d="M44 54h32v5H44zM60 59v25M48 84h24M48 20v34" opacity="0.7" />
      <rect x="83" y="54" width="5" height="12" rx="1" />
      <rect x="32" y="54" width="5" height="12" rx="1" />
      <Figure head={[60, 17]} sh={[60, 28]} hip={[60, 52]} el={[70, 40]} ha={[74, 53]} el2={[50, 40]} ha2={[46, 53]} kn={[79, 60]} ft={[80, 80]} kn2={[41, 60]} ft2={[40, 80]} />
      <path d="M96 60h12M104 56l4 4-4 4M24 60H12M16 56l-4 4 4 4" opacity="0.6" />
    </>
  ),
  'hip-adduction': (
    <>
      {floor}
      <path d="M44 54h32v5H44zM60 59v25M48 84h24M48 20v34" opacity="0.7" />
      <rect x="73" y="54" width="5" height="12" rx="1" />
      <rect x="42" y="54" width="5" height="12" rx="1" />
      <Figure head={[60, 17]} sh={[60, 28]} hip={[60, 52]} el={[70, 40]} ha={[74, 53]} el2={[50, 40]} ha2={[46, 53]} kn={[82, 60]} ft={[84, 80]} kn2={[38, 60]} ft2={[36, 80]} />
      <path d="M108 60H96M100 56l-4 4 4 4M12 60h12M20 56l4 4-4 4" opacity="0.6" />
    </>
  ),
  'ab-crunch-machine': (
    <>
      {floor}
      {stack(96)}
      <path d="M30 66h26v4H30zM43 70v14M30 84h28M32 66V34" />
      <path d="M58 26L94 16" opacity="0.6" />
      <Figure head={[60, 37]} sh={[53, 42]} hip={[40, 64]} el={[60, 30]} ha={[56, 26]} kn={[58, 64]} ft={[62, 84]} />
    </>
  ),
  'assisted-pull-up': (
    <>
      {floor}
      {stack(96)}
      <path d="M30 8h56M38 8V2M78 8V2" strokeWidth="2.6" />
      <path d="M46 66h22v4H46zM57 70v14M44 84h26" />
      <Figure head={[60, 20]} sh={[59, 29]} hip={[57, 52]} el={[69, 20]} ha={[63, 8]} kn={[58, 66]} ft={[44, 67]} />
    </>
  ),
  'chin-up': (
    <>
      <path d="M24 8h72M30 8V2M90 8V2" strokeWidth="2.6" />
      <Figure head={[60, 19]} sh={[60, 29]} hip={[60, 53]} el={[72, 22]} ha={[67, 8]} el2={[48, 22]} ha2={[53, 8]} kn={[63, 68]} ft={[59, 80]} kn2={[57, 68]} ft2={[61, 80]} />
    </>
  ),
  'hanging-leg-raise': (
    <>
      <path d="M24 8h72M30 8V2M90 8V2" strokeWidth="2.6" />
      <Figure head={[51, 22]} sh={[56, 30]} hip={[56, 54]} el={[61, 19]} ha={[60, 8]} kn={[74, 55]} ft={[92, 53]} />
    </>
  ),
  'dead-hang': (
    <>
      <path d="M24 8h72M30 8V2M90 8V2" strokeWidth="2.6" />
      <Figure head={[60, 20]} sh={[60, 30]} hip={[60, 56]} el={[70, 19]} ha={[68, 8]} el2={[50, 19]} ha2={[52, 8]} kn={[62, 70]} ft={[61, 83]} kn2={[58, 70]} ft2={[59, 83]} />
    </>
  ),
  'turkish-getup': (
    <>
      {floor}
      <Figure head={[50, 41]} sh={[52, 50]} hip={[56, 74]} el={[54, 30]} ha={[56, 17]} el2={[44, 64]} ha2={[40, 83]} kn={[72, 62]} ft={[78, 84]} kn2={[36, 82]} ft2={[22, 83]} />
      <path d="M52 13c0-4 2-6 4-6s4 2 4 6" strokeWidth="2" />
      <circle cx="56" cy="8" r="5" />
    </>
  ),
  'side-plank': (
    <>
      {floor}
      <Figure head={[80, 55]} sh={[72, 62]} hip={[48, 71]} el={[72, 83]} ha={[86, 83]} el2={[73, 48]} ha2={[74, 36]} kn={[30, 77]} ft={[14, 83]} />
    </>
  ),
  stretching: (
    <>
      {floor}
      <Figure head={[68, 57]} sh={[60, 62]} hip={[40, 80]} el={[72, 70]} ha={[84, 77]} kn={[62, 82]} ft={[86, 82]} />
    </>
  ),
  crunch: (
    <>
      {floor}
      <Figure head={[32, 65]} sh={[38, 73]} hip={[54, 81]} el={[42, 62]} ha={[31, 64]} kn={[70, 64]} ft={[82, 83]} />
    </>
  ),
  'glute-bridge': (
    <>
      {floor}
      <Figure head={[20, 78]} sh={[29, 80]} hip={[52, 64]} el={[40, 83]} ha={[52, 83]} kn={[70, 58]} ft={[77, 83]} />
    </>
  ),
  burpee: (
    <>
      {floor}
      <Figure head={[60, 20]} sh={[60, 30]} hip={[60, 54]} el={[68, 18]} ha={[72, 6]} el2={[52, 18]} ha2={[48, 6]} kn={[62, 67]} ft={[62, 78]} kn2={[58, 67]} ft2={[58, 78]} />
      <path d="M48 83h8M64 83h8" opacity="0.5" />
    </>
  ),
  'mountain-climber': (
    <>
      {floor}
      <Figure head={[80, 58]} sh={[71, 63]} hip={[46, 66]} el={[72, 74]} ha={[73, 84]} kn={[62, 74]} ft={[52, 82]} kn2={[30, 74]} ft2={[14, 83]} />
    </>
  ),
  yoga: (
    <>
      <path d="M18 85h84" strokeWidth="3" opacity="0.5" />
      <Figure head={[60, 20]} sh={[60, 30]} hip={[60, 54]} el={[76, 30]} ha={[92, 30]} el2={[44, 30]} ha2={[28, 30]} kn={[76, 64]} ft={[80, 83]} kn2={[46, 68]} ft2={[36, 83]} />
    </>
  ),
  'incline-walk': (
    <>
      <path d="M8 84l84-20 5 2-84 20z" />
      <path d="M92 64l4-40M94 24h16v8h-14" />
      <Figure head={[54, 15]} sh={[52, 25]} hip={[50, 49]} el={[56, 37]} ha={[61, 46]} el2={[46, 37]} ha2={[42, 46]} kn={[57, 60]} ft={[60, 72]} kn2={[46, 63]} ft2={[40, 76]} />
    </>
  ),
  run: (
    <>
      {floor}
      <path d="M10 30h12M6 40h14M12 50h10" opacity="0.4" />
      <Figure head={[64, 15]} sh={[60, 25]} hip={[52, 47]} el={[68, 33]} ha={[75, 26]} el2={[50, 35]} ha2={[43, 43]} kn={[66, 58]} ft={[62, 75]} kn2={[44, 62]} ft2={[30, 66]} />
    </>
  ),
  walk: (
    <>
      {floor}
      <path d="M98 84V62M91 68l7-14 7 14z" opacity="0.5" />
      <Figure head={[62, 17]} sh={[60, 27]} hip={[58, 51]} el={[64, 39]} ha={[68, 50]} el2={[54, 39]} ha2={[50, 50]} kn={[64, 67]} ft={[68, 84]} kn2={[54, 67]} ft2={[48, 84]} />
    </>
  ),
  hike: (
    <>
      <path d="M4 86L116 54" opacity="0.5" />
      <rect x="43" y="25" width="9" height="17" rx="2" />
      <path d="M73 30L77 72" />
      <Figure head={[63, 16]} sh={[58, 25]} hip={[52, 48]} el={[67, 34]} ha={[74, 40]} kn={[64, 58]} ft={[70, 66]} kn2={[46, 64]} ft2={[42, 74]} />
    </>
  ),
  cycle: (
    <>
      <circle cx="32" cy="70" r="14" opacity="0.7" />
      <circle cx="88" cy="70" r="14" opacity="0.7" />
      <path d="M32 70l18-24h30L88 70M50 46l10 24 20-24M60 70H32M80 46l3-8h7M46 42h10" opacity="0.7" />
      <Figure head={[80, 16]} sh={[72, 23]} hip={[52, 40]} el={[80, 31]} ha={[87, 38]} kn={[68, 52]} ft={[62, 72]} kn2={[60, 50]} ft2={[58, 66]} />
    </>
  ),
  swim: (
    <>
      <Figure head={[86, 54]} sh={[76, 56]} hip={[48, 58]} el={[86, 42]} ha={[100, 52]} el2={[62, 64]} ha2={[50, 63]} kn={[32, 58]} ft={[16, 56]} />
      <path d="M4 62q6-4 12 0t12 0t12 0t12 0t12 0t12 0t12 0t12 0t12 0" opacity="0.7" />
    </>
  ),
  climbing: (
    <>
      <path d="M88 2v86" strokeWidth="2.4" />
      <path d="M84 12h4M84 38h4M84 56h4M84 74h4" strokeWidth="3" />
      <Figure head={[73, 22]} sh={[73, 32]} hip={[70, 54]} el={[80, 22]} ha={[84, 12]} el2={[79, 44]} ha2={[84, 38]} kn={[80, 62]} ft={[84, 74]} kn2={[64, 70]} ft2={[76, 84]} />
    </>
  ),
  sport: (
    <>
      {floor}
      <Figure head={[56, 18]} sh={[56, 28]} hip={[54, 52]} el={[64, 36]} ha={[72, 40]} el2={[46, 34]} ha2={[40, 40]} kn={[52, 68]} ft={[50, 84]} kn2={[64, 64]} ft2={[76, 72]} />
      <circle cx="85" cy="76" r="6" />
      <path d="M81 72l4 3 4-3M85 75v6" opacity="0.6" />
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

/** An exercise's drawing on its own, to draw in another frame (a kind of workout on the week). */
export const pictureArt = (id: string): ReactNode => PICS[id];
