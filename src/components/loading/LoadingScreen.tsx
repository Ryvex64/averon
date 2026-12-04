import Image from 'next/image';
import type { CSSProperties, ReactNode } from 'react';
import badge from '@/assets/brand/averon-badge.webp';
import { buttonClass } from '@/components/ui/Button';
import { buildLoadingPlan } from '@/lib/loading/build-plan';
import { STAGES } from '@/lib/loading/plan';
import { runLoadingScreen } from '@/lib/loading/screen';
import { createLoadingTracker } from '@/lib/loading/tracker';
import AppReady from './AppReady';
import styles from './LoadingScreen.module.css';

type Vars = CSSProperties & Record<`--${string}`, string | number>;

/**
 * Orbit rings around the emblem: diameter (in emblem widths), tilt, how flat the ring looks (the
 * cosine of the angle it's seen at), seconds per lap, where the lap starts, and line width.
 */
const ORBITS = [
  { size: 2.75, tilt: -9, flat: 0.27, lap: 15, start: 0, line: 1.8 },
  { size: 2.2, tilt: 10, flat: 0.21, lap: 11, start: -7, line: 1.5 },
  { size: 3.35, tilt: -2, flat: 0.31, lap: 21, start: -13, line: 1.1 },
] as const;

/** Asteroids drifting at the sides (the hero's own rock sprites): place, width, drift and tumble. */
const ROCKS = [
  { src: '/images/rock1.webp', width: 88, height: 88, x: 15, y: 27, size: 20, dx: 18, dy: -14, turn: 70, time: 19 },
  { src: '/images/rock2.webp', width: 118, height: 110, x: 9, y: 49, size: 30, dx: -14, dy: 18, turn: -60, time: 23 },
  { src: '/images/rock3.webp', width: 125, height: 126, x: 4, y: 69, size: 64, dx: 16, dy: -10, turn: 40, time: 27 },
  { src: '/images/rock2.webp', width: 118, height: 110, x: 85, y: 46, size: 48, dx: -18, dy: -16, turn: -50, time: 25 },
  { src: '/images/rock1.webp', width: 88, height: 88, x: 79, y: 74, size: 24, dx: 12, dy: 14, turn: 80, time: 17 },
] as const;

/** Specks of light: place (%), size (px), seconds per twinkle, delay. */
const DUST = [
  [12, 16, 3, 5.2, 0], [24, 62, 2, 6.4, 1.8], [33, 22, 2.5, 4.6, 3.1], [44, 84, 2, 5.8, 0.6], [58, 12, 3, 6.9, 2.4],
  [66, 70, 2, 5.1, 4.2], [74, 20, 2.5, 6.2, 1.1], [83, 62, 3, 4.9, 3.6], [91, 14, 2, 5.6, 0.3], [6, 40, 2, 6.7, 2.9],
  [38, 52, 2, 7.2, 5.1], [62, 40, 2.5, 6.1, 3.3], [95, 80, 2, 5.4, 1.5], [18, 86, 2.5, 6.6, 4.7],
] as const;

/** Glints around the emblem, in emblem widths from its centre: place, size (px), delay. */
const SPARKS = [
  [-0.62, -0.18, 4, 0.4], [0.58, -0.34, 3, 2.2], [0.7, 0.22, 4, 3.9], [-0.46, 0.5, 3, 1.3],
  [0.12, -0.64, 3, 4.8], [-0.78, 0.12, 2.5, 5.9], [0.36, 0.6, 3, 0.9], [-0.2, 0.66, 2.5, 3.1],
] as const;

const LINE = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.6,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
  focusable: false,
} as const;

/** One icon per stage: a cube (assets), a planet in orbit (3D scene), a chip (GPU work), a rocket (lift-off). */
const STAGE_ICONS = [
  <svg key="assets" {...LINE}>
    <path d="M12 2.8 20 7.4v9.2l-8 4.6-8-4.6V7.4z" />
    <path d="m4 7.4 8 4.6 8-4.6M12 12v9.2" />
  </svg>,
  <svg key="scene" {...LINE}>
    <circle cx="12" cy="12" r="4.4" />
    <path d="M7.6 14.7c-3.6 1.9-5.8 3.6-5.2 4.6.9 1.6 6.8-.5 13.2-4.6S23 6.4 22.1 4.8c-.5-1-3.4-.5-7.1 1.1" />
  </svg>,
  <svg key="prepare" {...LINE}>
    <rect x="6.5" y="6.5" width="11" height="11" rx="2.2" />
    <rect x="9.9" y="9.9" width="4.2" height="4.2" rx="0.8" />
    <path d="M9.5 3.5v3M14.5 3.5v3M9.5 17.5v3M14.5 17.5v3M3.5 9.5h3M3.5 14.5h3M17.5 9.5h3M17.5 14.5h3" />
  </svg>,
  <svg key="finish" {...LINE}>
    <path d="M12 2.6c2.9 2 4.5 5.2 4.3 9.2l-2 3.4H9.7l-2-3.4C7.5 7.8 9.1 4.6 12 2.6Z" />
    <circle cx="12" cy="9" r="1.6" />
    <path d="m7.9 12.6-2.5 3.6 3.4-.5M16.1 12.6l2.5 3.6-3.4-.5M10.4 18.3c.2 1.4.7 2.3 1.6 3 .9-.7 1.4-1.6 1.6-3" />
  </svg>,
];

/** One half of every orbit ring: the far side (`back`, behind the emblem) or the near side (`front`). */
function Orbits({ part }: { part: 'back' | 'front' }) {
  return ORBITS.map(({ size, tilt, flat, lap, start, line }) => (
    <span
      key={size}
      className={`${styles.orbit} ${styles[part]}`}
      style={{ '--size': size, '--tilt': `${tilt}deg`, '--flat': flat, '--lap': `${lap}s`, '--start': `${start}s`, '--line': `${line}px` } as Vars}
    >
      <svg className={styles.path} viewBox="0 0 200 200" preserveAspectRatio="none" aria-hidden="true" focusable="false">
        <ellipse cx="100" cy="100" rx="99" ry="99" />
      </svg>
      <span className={styles.ellipse}>
        <span className={styles.comet} />
      </span>
    </span>
  ));
}

/**
 * The full-window loading screen shown while the first screen loads, over the page it wraps.
 *
 * Server-rendered, so it's there in the first paint, with an inline script at the end of the page
 * that tracks the real loading before any of the page's own scripts run (see lib/loading/screen.ts).
 * The percentage and bar show measured progress only: downloads by the byte, everything else as it
 * settles. Lets the visitor in once the first screen is ready, then everything the first screen
 * doesn't need starts loading behind it.
 */
export default function LoadingScreen({ children }: { children: ReactNode }) {
  const plan = buildLoadingPlan();
  // The tracker and the controller run inline as their own source text: both are self-contained.
  const boot = `(${runLoadingScreen})(${createLoadingTracker},${JSON.stringify(plan).replace(/</g, '\\u003c')})`;
  if (/<\/script/i.test(boot)) throw new Error('The loading screen script must not contain "</script"');

  return (
    <>
      <div className={styles.screen} data-loading-screen="" data-nosnippet="" suppressHydrationWarning>
        <svg className={styles.defs} aria-hidden="true" focusable="false">
          <defs>
            <linearGradient id="loading-orbit" x1="0" x2="1" y1="0" y2="0">
              <stop offset="0" stopColor="#36d7ff" />
              <stop offset="0.45" stopColor="#7b82ff" />
              <stop offset="1" stopColor="#e044f8" />
            </linearGradient>
          </defs>
        </svg>

        <div className={styles.space} aria-hidden="true">
          <span className={styles.nebula} />
          <span className={styles.stars} />
          <span className={styles.planet} />
          <span className={styles.moon} />
          {ROCKS.map((rock, i) => (
            <Image
              key={i}
              className={styles.rock}
              src={rock.src}
              width={rock.width}
              height={rock.height}
              alt=""
              loading="eager"
              unoptimized
              style={
                {
                  '--x': `${rock.x}%`,
                  '--y': `${rock.y}%`,
                  '--w': `${rock.size}px`,
                  '--dx': `${rock.dx}px`,
                  '--dy': `${rock.dy}px`,
                  '--turn': `${rock.turn}deg`,
                  '--time': `${rock.time}s`,
                } as Vars
              }
            />
          ))}
          <span className={styles.horizon} />
          <span className={styles.dust}>
            {DUST.map(([x, y, size, time, delay], i) => (
              <span key={i} style={{ '--x': `${x}%`, '--y': `${y}%`, '--s': `${size}px`, '--time': `${time}s`, '--delay': `${delay}s` } as Vars} />
            ))}
          </span>
        </div>

        <div className={styles.content}>
          <div className={styles.emblem}>
            <span className={styles.halo} aria-hidden="true" />
            <Orbits part="back" />
            <Image className={styles.logo} src={badge} alt="Averon Dev" loading="eager" fetchPriority="high" unoptimized />
            <span className={styles.shine} aria-hidden="true" />
            <Orbits part="front" />
            <span className={styles.sparks} aria-hidden="true">
              {SPARKS.map(([x, y, size, delay], i) => (
                <span key={i} style={{ '--x': x, '--y': y, '--s': `${size}px`, '--delay': `${delay}s` } as Vars} />
              ))}
            </span>
          </div>

          <div className={styles.copy}>
            <p className={styles.title}>
              <span className={styles.titleText}>Loading Your Next Adventure</span>
              <span className={styles.dots} aria-hidden="true">
                <span>.</span>
                <span>.</span>
                <span>.</span>
              </span>
            </p>
            <p className={styles.tagline}>Building a Smarter Tomorrow</p>
          </div>

          <div
            className={styles.hud}
            role="progressbar"
            aria-label="Loading the site"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={0}
            aria-valuetext={`0%, ${STAGES[0]}`}
            data-loading-bar=""
            suppressHydrationWarning
          >
            <span className={styles.frame} aria-hidden="true" />
            <span className={styles.track} aria-hidden="true">
              <span className={styles.fill} />
              <span className={styles.tip} />
            </span>
            <span className={styles.readout} aria-hidden="true">
              <span className={styles.figure} data-loading-pct="" suppressHydrationWarning>
                0
              </span>
              <span className={styles.unit}>%</span>
            </span>
          </div>
          <p className={styles.caption}>Asset loading progress</p>

          <ol className={styles.stages}>
            {STAGES.map((label, i) => (
              <li
                key={label}
                className={styles.step}
                data-loading-step=""
                data-state={i === 0 ? 'active' : 'pending'}
                suppressHydrationWarning
              >
                <span className={styles.dot}>
                  {STAGE_ICONS[i]}
                  <svg {...LINE} className={styles.check}>
                    <path d="m6 12.4 4 4 8-8.8" />
                  </svg>
                </span>
                <span className={styles.label}>{label}</span>
              </li>
            ))}
          </ol>

          <div className={styles.notice}>
            <p className={styles.message} role="alert" data-loading-message="" suppressHydrationWarning />
            <div className={styles.actions}>
              <button type="button" className={buttonClass('outline', 'sm')} data-loading-retry="">
                Try again
              </button>
              <button type="button" className={buttonClass('primary', 'sm')} data-loading-continue="">
                Continue to site
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Nothing can track loading without JavaScript: show the page straight away */}
      <noscript>
        <style dangerouslySetInnerHTML={{ __html: '[data-loading-screen]{display:none!important}:root{overflow:visible!important}' }} />
      </noscript>

      {children}

      <AppReady />
      <script dangerouslySetInnerHTML={{ __html: boot }} />
    </>
  );
}
