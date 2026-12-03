'use client';

import { useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import styles from './Skills.module.css';

interface SkillsGridProps {
  /** The tiles always shown. */
  children: ReactNode;
  /** The tiles the "More" tile reveals (`li` elements with the `extra` class), placed after it. */
  more: ReactNode;
  /** The toggle's icon while closed, and while open. */
  moreIcon: ReactNode;
  lessIcon: ReactNode;
}

const EASE = 'cubic-bezier(0.22, 0.7, 0.2, 1)';

/**
 * The skills grid, with a "More" tile that reveals further skills: they flow on after it (at any
 * width, with no gaps), rising in one after another while the grid eases open to its new height.
 * The same tile folds them away again. Closed, the extra tiles stay in the page for search engines
 * but are hidden from view and from assistive technology.
 */
export default function SkillsGrid({ children, more, moreIcon, lessIcon }: SkillsGridProps) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const listRef = useRef<HTMLUListElement>(null);
  const fromHeightRef = useRef<number | null>(null);

  const toggle = () => {
    fromHeightRef.current = listRef.current?.getBoundingClientRect().height ?? null;
    setOpen((o) => !o);
  };

  // Ease the grid from its old height to its new one (the tiles themselves appear at once).
  useLayoutEffect(() => {
    const list = listRef.current;
    const from = fromHeightRef.current;
    fromHeightRef.current = null;
    if (!list || from === null || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const to = list.getBoundingClientRect().height;
    if (Math.abs(to - from) < 1) return;
    list.style.overflow = 'clip';
    const animation = list.animate([{ height: `${from}px` }, { height: `${to}px` }], { duration: 520, easing: EASE });
    const done = () => {
      list.style.overflow = '';
    };
    animation.onfinish = done;
    animation.oncancel = done;
    return () => animation.cancel();
  }, [open]);

  return (
    <ul ref={listRef} id={id} className={`${styles.grid} ${styles.main}`} data-open={open ? '' : undefined}>
      {children}
      <li>
        <button type="button" className={`${styles.tile} ${styles.more}`} aria-expanded={open} aria-controls={id} onClick={toggle}>
          <span className={styles.dots}>{open ? lessIcon : moreIcon}</span>
          {open ? 'Show less' : 'More…'}
        </button>
      </li>
      {more}
    </ul>
  );
}
