import type { LoadingPlan } from './plan';
import type { createLoadingTracker, LoadingSnapshot, LoadingTracker } from './tracker';

type Phase = 'loading' | 'stalled' | 'failed' | 'complete' | 'leaving' | 'done';

/**
 * The loading screen's controller. It runs inline at the end of the page's HTML: after the
 * document is parsed but before any of the page's own scripts have run, so it can count the page's
 * code arriving and keeps working even if that code never does.
 *
 * It publishes the tracker as `window[plan.global]` for the page to report to, adds the page's own
 * script and style files and first-screen images to the plan, and settles the web font and the
 * final frame itself. It then drives the screen through attributes (data-live, data-phase and
 * data-stage on `[data-loading-screen]`, data-state on each stage) and the --progress custom
 * property, and writes the percentage, easing the shown value towards the measured one without
 * ever passing it or going back. It lets the visitor in once everything has settled, or offers to
 * when loading stalls or the site's code fails. Nothing here ever makes React re-render.
 *
 * Its source is copied into the page as text, so it must stay self-contained: no imports and no
 * references to anything outside the function, only browser globals and its parameters.
 */
export function runLoadingScreen(createTracker: typeof createLoadingTracker, plan: LoadingPlan): void {
  const found = document.querySelector<HTMLElement>('[data-loading-screen]');
  const host = window as unknown as Record<string, LoadingTracker | undefined>;
  if (!found || host[plan.global]) return;
  const root: HTMLElement = found;

  const tracker = createTracker(plan.stages.length);
  host[plan.global] = tracker;
  root.setAttribute('data-live', '');

  const STALLED =
    'This is taking longer than usual. You can keep waiting, or continue now and let the rest load in the background.';
  const FAILED = "Part of the site didn't load, so some of it may not work. Try again, or continue without it.";

  let phase: Phase = 'loading';
  const setPhase = (next: Phase) => {
    phase = next;
    root.setAttribute('data-phase', next);
  };
  const pathOf = (url: string) => {
    try {
      return new URL(url, location.href).pathname;
    } catch {
      return url;
    }
  };

  for (const task of plan.tasks) tracker.add(task.id, task.stage, task.weight, task.critical);

  // The page's style sheets. This script waited for the ones above it, so they have all settled. A
  // sheet that failed has no rules to read (or none at all, if an error page came back instead).
  const hasRules = (link: HTMLLinkElement) => {
    try {
      return (link.sheet?.cssRules.length ?? 0) > 0;
    } catch {
      return false;
    }
  };
  let unstyled = false;
  document.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"][href]').forEach((link) => {
    if (new URL(link.href, location.href).origin !== location.origin) return;
    const id = `css ${pathOf(link.href)}`;
    tracker.add(id, 0, plan.step, true);
    if (hasRules(link)) tracker.done(id);
    else {
      unstyled = true;
      tracker.fail(id, 'did not load');
    }
  });
  if (unstyled) {
    // Without its styles the screen can't cover the page, so show the page as it is.
    root.style.display = 'none';
    setPhase('done');
    tracker.release();
    return;
  }

  // The page's own scripts, as the server sent them: each counts once it has downloaded.
  const scripts = new Map<string, string>();
  document.querySelectorAll<HTMLScriptElement>('script[src]').forEach((script) => {
    if (script.noModule || new URL(script.src, location.href).origin !== location.origin) return;
    const id = `js ${pathOf(script.src)}`;
    scripts.set(script.src, id);
    tracker.add(id, 0, plan.step, true);
  });
  // Resource Timing has an entry for every request that ended, failed ones included (with no status
  // and no bytes, where the browser reports statuses), even if it ended before this script ran.
  const downloaded = (entry: PerformanceEntry) => {
    const id = scripts.get(entry.name);
    if (!id) return;
    const { responseStatus: status, encodedBodySize: size } = entry as PerformanceResourceTiming & { responseStatus?: number };
    if (typeof status === 'number' && (status >= 400 || (status === 0 && !size))) tracker.fail(id, status ? `HTTP ${status}` : 'did not load');
    else tracker.done(id);
  };
  let observer: PerformanceObserver | null = null;
  try {
    observer = new PerformanceObserver((list) => list.getEntries().forEach(downloaded));
    observer.observe({ type: 'resource', buffered: true });
  } catch {
    performance.getEntriesByType('resource').forEach(downloaded);
  }
  const onError = (event: Event) => {
    const target = event.target;
    if (target instanceof HTMLScriptElement && scripts.has(target.src)) tracker.fail(scripts.get(target.src) as string, 'did not load');
  };
  window.addEventListener('error', onError, true);

  // The first screen's images, each counted once by its size.
  const images = new Map<string, string>();
  document.querySelectorAll<HTMLImageElement>(plan.images).forEach((img) => {
    const url = img.currentSrc || img.src;
    if (!url) return;
    let id = images.get(url);
    if (!id) {
      const key = pathOf(url);
      id = `img ${key}`;
      images.set(url, id);
      tracker.add(id, 0, plan.sizes[key] || plan.step);
    }
    const task = id;
    const settle = () => (img.naturalWidth > 0 ? tracker.done(task) : tracker.fail(task, 'did not load'));
    if (img.complete) settle();
    else {
      img.addEventListener('load', settle, { once: true });
      img.addEventListener('error', settle, { once: true });
    }
  });

  // The web font: whatever the page's text is set in, then anything else still loading.
  const fonts = document.fonts;
  if (fonts && typeof fonts.load === 'function') {
    fonts
      .load(`400 1em ${getComputedStyle(document.body).fontFamily}`)
      .then(() => fonts.ready)
      .then(
        () => tracker.done(plan.fonts),
        (error: unknown) => tracker.fail(plan.fonts, error),
      );
  } else {
    tracker.done(plan.fonts);
  }

  const bar = root.querySelector<HTMLElement>('[data-loading-bar]');
  const digits = root.querySelector<HTMLElement>('[data-loading-pct]');
  const message = root.querySelector<HTMLElement>('[data-loading-message]');
  const steps = Array.from(root.querySelectorAll<HTMLElement>('[data-loading-step]'));
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  const lastStage = plan.stages.length;

  let shown = 0;
  let percentShown = -1;
  let stageShown = -1;
  let raf = 0;
  let last = 0;

  const paint = (snapshot: LoadingSnapshot) => {
    // 100% (and the last stage's tick) only once everything has settled and the count has got there
    const percent = shown >= 1 ? 100 : Math.min(99, Math.floor(shown * 100));
    const stage = shown >= 1 ? snapshot.stage : Math.min(snapshot.stage, lastStage - 1);
    // rounded down like the figure, so the bar can't look full while the figure says 99
    root.style.setProperty('--progress', String(Math.floor(shown * 10000) / 10000));
    if (percent === percentShown && stage === stageShown) return;
    if (stage !== stageShown) {
      root.setAttribute('data-stage', String(stage));
      steps.forEach((step, i) => step.setAttribute('data-state', i < stage ? 'done' : i === stage ? 'active' : 'pending'));
    }
    percentShown = percent;
    stageShown = stage;
    if (digits) digits.textContent = String(percent);
    if (bar) {
      bar.setAttribute('aria-valuenow', String(percent));
      bar.setAttribute('aria-valuetext', `${percent}%, ${stage < lastStage ? plan.stages[stage] : 'ready'}`);
    }
  };

  const frame = (now: number) => {
    raf = 0;
    if (phase === 'leaving' || phase === 'done') return;
    const snapshot = tracker.snapshot();
    const target = snapshot.complete ? 1 : Math.min(snapshot.progress, 0.999);
    const dt = last ? Math.min(0.1, (now - last) / 1000) : 1 / 60;
    last = now;
    if (calm.matches) shown = Math.max(shown, target);
    else if (shown < target) {
      // Ease towards the measured value, with a floor on the speed so it always arrives.
      shown = Math.min(target, shown + (target - shown) * (1 - Math.exp(-dt / 0.14)) + dt * 0.05);
    }
    paint(snapshot);
    if (shown < target) raf = requestAnimationFrame(frame);
    else last = 0;
    if (snapshot.complete && shown >= 1 && (phase === 'loading' || phase === 'stalled')) complete();
  };
  const schedule = () => {
    if (!raf && phase !== 'leaving' && phase !== 'done') raf = requestAnimationFrame(frame);
  };

  // While the screen is up, keep keyboard focus and assistive technology out of the page behind it.
  // Only once React has hydrated, so the attribute can't trip up hydration.
  const held: Element[] = [];
  const holdPage = () => {
    Array.from(root.parentElement?.children ?? []).forEach((el) => {
      if (el === root || el.hasAttribute('inert') || /^(SCRIPT|STYLE|NOSCRIPT|LINK)$/.test(el.tagName)) return;
      el.setAttribute('inert', '');
      held.push(el);
    });
  };
  const releasePage = () => held.splice(0).forEach((el) => el.removeAttribute('inert'));

  const settled = (id: string) => tracker.tasks().some((task) => task.id === id && task.state !== 'pending');
  let hydrated = false;
  let framing = false;
  let lastActivity = performance.now();

  const unsubscribe = tracker.subscribe(() => {
    lastActivity = performance.now();
    if (!hydrated && settled(plan.app)) {
      hydrated = true;
      // Hydration ran the page's code, so every script it needed has arrived.
      scripts.forEach((id) => tracker.done(id));
      if (phase === 'loading' || phase === 'stalled') holdPage();
    }
    const snapshot = tracker.snapshot();
    if (snapshot.failed.length > 0 && (phase === 'loading' || phase === 'stalled')) notice('failed', FAILED);
    // Everything else has settled: count the next frame the browser draws as the finished one.
    if (!framing) {
      const open = tracker.tasks().filter((task) => task.state === 'pending');
      if (open.length === 1 && open[0].id === plan.frame) {
        framing = true;
        requestAnimationFrame(() => requestAnimationFrame(() => tracker.done(plan.frame)));
      }
    }
    schedule();
  });

  function notice(kind: 'stalled' | 'failed', text: string) {
    setPhase(kind);
    if (message) message.textContent = text;
    const button = root.querySelector<HTMLElement>('[data-loading-continue]');
    if (button && (!document.activeElement || document.activeElement === document.body)) button.focus({ preventScroll: true });
  }

  function complete() {
    setPhase('complete');
    if (plan.debug) {
      console.groupCollapsed(`Loading screen: everything in at ${Math.round(performance.now())} ms`);
      console.table(
        tracker.tasks().map((task) => ({
          task: task.id,
          stage: plan.stages[task.stage],
          state: task.state,
          KB: Math.round(task.weight / 102.4) / 10,
          'settled at (ms)': task.at,
          reason: task.reason ?? '',
        })),
      );
      console.groupEnd();
    }
    // Hold 100% for a moment, and never show the screen for less than the minimum.
    const hold = calm.matches ? plan.hold / 2 : plan.hold;
    window.setTimeout(leave, Math.max(hold, plan.minShow - performance.now()));
  }

  function leave() {
    if (phase === 'leaving' || phase === 'done') return;
    setPhase('leaving');
    releasePage();
    window.setTimeout(() => {
      setPhase('done');
      stop();
      // Only now let the work the first screen doesn't need begin (the About scene's three.js, the
      // nebulae further down), so its main-thread work can't stall the 100% or the exit.
      tracker.release();
    }, calm.matches ? 350 : 1000);
  }

  // Never trap anyone: with no progress for a while, offer a way on (loading carries on behind it).
  const watchdog = window.setInterval(() => {
    if (document.hidden) lastActivity = performance.now();
    else if (phase === 'loading' && performance.now() - lastActivity > plan.stall) notice('stalled', STALLED);
  }, 1000);

  // The notice's buttons are handled at the window, on the way down: until React has hydrated the
  // page it holds back clicks on it (to replay them once it has), and if hydration fails, as when
  // the site's code didn't load, it holds them back for good.
  const onClick = (event: Event) => {
    const target = event.target instanceof Element && root.contains(event.target) ? event.target : null;
    if (target?.closest('[data-loading-continue]')) leave();
    else if (target?.closest('[data-loading-retry]')) location.reload();
  };
  window.addEventListener('click', onClick, true);
  document.addEventListener('visibilitychange', schedule);

  function stop() {
    cancelAnimationFrame(raf);
    window.clearInterval(watchdog);
    observer?.disconnect();
    unsubscribe();
    window.removeEventListener('error', onError, true);
    window.removeEventListener('click', onClick, true);
    document.removeEventListener('visibilitychange', schedule);
  }

  schedule();
}
