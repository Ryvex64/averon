import type { ReactNode } from 'react';
import styles from './AboutArt.module.css';

/** Orbit rings around the cube, as [x radius, y radius, tilt in degrees, opacity]. */
const RINGS: readonly [number, number, number, number][] = [
  [286, 92, -5, 0.55],
  [262, 66, -13, 1],
  [214, 48, 9, 0.85],
];
const CX = 300;
const CY = 220;

/**
 * One half of every ring: `back` is the far side, drawn behind the cube, `front` the near side.
 * Thin gradient strokes, cyan on the left to magenta on the right, with a faint narrow halo.
 */
function Rings({ part }: { part: 'back' | 'front' }) {
  const id = `about-ring-${part}`;
  return (
    <svg className={styles.rings} viewBox="0 0 600 440" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={id} gradientUnits="userSpaceOnUse" x1="20" x2="580" y1="0" y2="0">
          <stop offset="0" stopColor="#33d3fb" />
          <stop offset="0.5" stopColor="#8f7bff" />
          <stop offset="1" stopColor="#e040f8" />
        </linearGradient>
      </defs>
      {RINGS.map(([rx, ry, tilt, opacity]) => {
        // back: left to right over the top; front: right to left under the bottom
        const d =
          part === 'back'
            ? `M${CX - rx} ${CY}A${rx} ${ry} 0 0 1 ${CX + rx} ${CY}`
            : `M${CX + rx} ${CY}A${rx} ${ry} 0 0 1 ${CX - rx} ${CY}`;
        return (
          <g key={rx} transform={`rotate(${tilt} ${CX} ${CY})`} opacity={part === 'back' ? opacity * 0.7 : opacity}>
            <path d={d} fill="none" stroke={`url(#${id})`} strokeWidth="5" strokeOpacity="0.13" />
            <path d={d} fill="none" stroke={`url(#${id})`} strokeWidth="1.6" strokeLinecap="round" />
          </g>
        );
      })}
      {part === 'front' && (
        <>
          <circle cx={CX - 236} cy={CY + 52} r="2.6" fill="#c9f4ff" />
          <circle cx={CX + 198} cy={CY + 30} r="2.2" fill="#f3c9ff" />
        </>
      )}
    </svg>
  );
}

function Panel({ className, children }: { className: string; children: ReactNode }) {
  return <div className={`${styles.panel} ${className}`}>{children}</div>;
}

/**
 * A flat drawing of the About scene: a glass cube inside its orbit rings, with floating dashboards.
 * Shown while the 3D scene loads and instead of it where WebGL can't run.
 */
export default function AboutArt() {
  return (
    <div className={styles.art} aria-hidden="true">
      <Rings part="back" />
      <div className={styles.cubeSlot}>
        <div className={styles.cube} />
      </div>
      <Rings part="front" />

      {/* a line chart */}
      <Panel className={styles.p1}>
        <svg viewBox="0 0 120 70">
          <rect x="0" y="0" width="38" height="5" rx="2.5" fill="#8fb4ff" opacity="0.7" />
          <rect x="0" y="9" width="22" height="4" rx="2" fill="#8fb4ff" opacity="0.35" />
          <path d="M0 58 18 46 34 52 52 30 70 38 88 18 106 26 120 12V70H0z" fill="#33d3fb" opacity="0.12" />
          <path d="M0 58 18 46 34 52 52 30 70 38 88 18 106 26 120 12" fill="none" stroke="#33d3fb" strokeWidth="2" strokeLinejoin="round" />
          <circle cx="88" cy="18" r="3" fill="#e0f8ff" />
        </svg>
      </Panel>

      {/* a bar chart */}
      <Panel className={styles.p2}>
        <svg viewBox="0 0 100 70">
          <rect x="0" y="0" width="30" height="5" rx="2.5" fill="#c4a8ff" opacity="0.7" />
          {[34, 22, 44, 30, 52, 40].map((h, i) => (
            <rect key={i} x={4 + i * 16} y={68 - h} width="9" height={h} rx="2" fill={i % 2 ? '#b167f9' : '#64b3fa'} opacity="0.85" />
          ))}
        </svg>
      </Panel>

      {/* a progress ring */}
      <Panel className={styles.p3}>
        <svg viewBox="0 0 80 64">
          <circle cx="26" cy="32" r="18" fill="none" stroke="#2a3a8f" strokeWidth="5" />
          <circle cx="26" cy="32" r="18" fill="none" stroke="#e040f8" strokeWidth="5" strokeDasharray="80 113" strokeLinecap="round" transform="rotate(-90 26 32)" />
          <rect x="52" y="22" width="26" height="5" rx="2.5" fill="#c4a8ff" opacity="0.7" />
          <rect x="52" y="33" width="18" height="4" rx="2" fill="#8fb4ff" opacity="0.4" />
        </svg>
      </Panel>
    </div>
  );
}
