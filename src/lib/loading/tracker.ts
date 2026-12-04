/**
 * The loading tracker: the record of what the first screen needs and how far each part has got.
 *
 * `createLoadingTracker` runs inline, inside the loading screen's script, before any of the page's
 * own scripts (see ./screen.ts). Its source is copied into the page as text, so it must stay
 * self-contained: no imports and no references to anything outside the function, only browser globals.
 */

export type TaskState = 'pending' | 'done' | 'failed' | 'skipped';

export interface TaskRecord {
  id: string;
  /** Index of the stage the task belongs to. */
  stage: number;
  /** How much the task counts toward the percentage: bytes for a download, a step for anything else. */
  weight: number;
  /** Share done, 0 to 1. Moves with the bytes for a download; jumps to 1 when anything else settles. */
  share: number;
  state: TaskState;
  /** The site can't work without it. */
  critical: boolean;
  /** When it settled, in ms since the start of the navigation. */
  at: number | null;
  /** Why it failed or was skipped. */
  reason: string | null;
}

export interface LoadingSnapshot {
  /** Share of the planned work done, 0 to 1: weighted, with downloads counted by bytes received. */
  progress: number;
  /** How many stages are complete, counted in order from the first (0 to the number of stages). */
  stage: number;
  /** Every task has settled (done, failed or skipped). */
  complete: boolean;
  /** Critical tasks that failed. */
  failed: TaskRecord[];
}

export interface LoadingTracker {
  /** Plans a task. Adding an id twice keeps the first, so nothing is counted twice. */
  add(id: string, stage: number, weight: number, critical?: boolean): void;
  /** Bytes received so far for a download. A known total becomes the task's weight. */
  bytes(id: string, received: number, total: number): void;
  done(id: string): void;
  /** Settles a task as failed; it no longer holds anything up. Logged. */
  fail(id: string, reason?: unknown): void;
  /** Settles a task that won't happen (e.g. no WebGL, so no textures). */
  skip(id: string, reason?: string): void;
  snapshot(): LoadingSnapshot;
  /** A copy of every task, in the order planned. */
  tasks(): TaskRecord[];
  /** Calls `listener` after every change. Returns a function that unsubscribes. */
  subscribe(listener: () => void): () => void;
  /**
   * Settles once the loading screen has gone (everything loaded, or the visitor chose to continue):
   * the moment to start work the first screen doesn't need.
   */
  released: Promise<void>;
  /** Resolves `released`. Called by the screen. */
  release(): void;
}

export function createLoadingTracker(stageCount: number): LoadingTracker {
  const tasks = new Map<string, TaskRecord>();
  const listeners = new Set<() => void>();
  let resolveReleased = () => {};
  const released = new Promise<void>((resolve) => {
    resolveReleased = resolve;
  });

  const notify = () => {
    listeners.forEach((listener) => {
      try {
        listener();
      } catch (error) {
        console.error(error);
      }
    });
  };

  const settle = (id: string, state: TaskState, reason?: string) => {
    const task = tasks.get(id);
    if (!task || task.state !== 'pending') return;
    task.state = state;
    task.share = 1;
    task.at = Math.round(performance.now());
    task.reason = reason || null;
    if (state === 'failed') console.warn(`Loading: "${id}" failed${reason ? `: ${reason}` : ''}`);
    notify();
  };

  return {
    add(id, stage, weight, critical = false) {
      if (tasks.has(id)) return;
      tasks.set(id, { id, stage, weight: Math.max(1, weight), share: 0, state: 'pending', critical, at: null, reason: null });
      notify();
    },

    bytes(id, received, total) {
      const task = tasks.get(id);
      if (!task || task.state !== 'pending' || !(total > 0)) return;
      task.weight = total;
      task.share = Math.min(1, Math.max(task.share, received / total));
      notify();
    },

    done: (id) => settle(id, 'done'),
    fail: (id, reason) => settle(id, 'failed', reason instanceof Error ? reason.message : reason == null ? '' : String(reason)),
    skip: (id, reason) => settle(id, 'skipped', reason),

    snapshot() {
      let planned = 0;
      let got = 0;
      let open = 0;
      const pendingByStage: number[] = [];
      for (let i = 0; i < stageCount; i++) pendingByStage.push(0);
      const failed: TaskRecord[] = [];
      tasks.forEach((task) => {
        planned += task.weight;
        got += task.weight * task.share;
        if (task.state === 'pending') {
          open++;
          pendingByStage[task.stage]++;
        } else if (task.state === 'failed' && task.critical) {
          failed.push({ ...task });
        }
      });
      let stage = 0;
      while (stage < stageCount && pendingByStage[stage] === 0) stage++;
      return { progress: planned > 0 ? got / planned : 0, stage, complete: tasks.size > 0 && open === 0, failed };
    },

    tasks: () => Array.from(tasks.values(), (task) => ({ ...task })),

    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },

    released,
    release: () => resolveReleased(),
  };
}
