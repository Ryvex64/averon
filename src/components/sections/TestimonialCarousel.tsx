'use client';

import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { ChevronLeftIcon, ChevronRightIcon } from '@/components/ui/icons';
import type { Testimonial } from '@/content/site';
import styles from './Testimonials.module.css';

/** How far a swipe must travel, in CSS pixels, to change the slide. */
const SWIPE_PX = 40;

const initials = (name: string) =>
  name
    .split(/\s+/)
    .map((word) => word[0])
    .slice(0, 2)
    .join('');

/**
 * One testimonial at a time, in a glass card. Changes only when asked: the arrows, the dots, a
 * swipe, or the arrow keys while focus is inside. No autoplay.
 */
export default function TestimonialCarousel({ items }: { items: readonly Testimonial[] }) {
  const [index, setIndex] = useState(0);
  const swipeFrom = useRef<number | null>(null);
  const count = items.length;
  const go = (step: number) => setIndex((i) => (i + step + count) % count);

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'ArrowLeft') go(-1);
    else if (e.key === 'ArrowRight') go(1);
  };
  const onPointerDown = (e: PointerEvent) => {
    swipeFrom.current = e.clientX;
  };
  const onPointerUp = (e: PointerEvent) => {
    if (swipeFrom.current === null) return;
    const dx = e.clientX - swipeFrom.current;
    swipeFrom.current = null;
    if (Math.abs(dx) >= SWIPE_PX) go(dx < 0 ? 1 : -1);
  };

  return (
    <div className={styles.carousel} role="region" aria-roledescription="carousel" aria-label="Testimonials" onKeyDown={onKeyDown}>
      <div className={styles.card}>
        <div
          className={styles.slides}
          onPointerDown={onPointerDown}
          onPointerUp={onPointerUp}
          onPointerCancel={() => (swipeFrom.current = null)}
        >
          {items.map((item, i) => (
            <figure
              key={item.name}
              className={styles.slide}
              data-active={i === index ? '' : undefined}
              role="group"
              aria-roledescription="slide"
              aria-label={`${i + 1} of ${count}`}
              aria-hidden={i !== index}
            >
              <div className={styles.avatar} aria-hidden="true">
                {initials(item.name)}
              </div>
              <div>
                <span className={styles.mark} aria-hidden="true">
                  &ldquo;
                </span>
                <blockquote className={styles.quote}>{item.quote}</blockquote>
                <figcaption className={styles.who}>
                  <span className={styles.name}>{item.name}</span>
                  <span className={styles.role}>{item.role}</span>
                </figcaption>
              </div>
            </figure>
          ))}
        </div>
        {count > 1 && (
          <>
            <button type="button" className={styles.prev} onClick={() => go(-1)} aria-label="Previous testimonial">
              <ChevronLeftIcon />
            </button>
            <button type="button" className={styles.next} onClick={() => go(1)} aria-label="Next testimonial">
              <ChevronRightIcon />
            </button>
          </>
        )}
      </div>
      {count > 1 && (
        <div className={styles.dots}>
          {items.map((item, i) => (
            <button
              key={item.name}
              type="button"
              className={styles.dot}
              onClick={() => setIndex(i)}
              aria-label={`Show testimonial ${i + 1} of ${count}`}
              aria-current={i === index ? 'true' : undefined}
            />
          ))}
        </div>
      )}
      <p className={styles.status} aria-live="polite">
        {`Testimonial ${index + 1} of ${count}`}
      </p>
    </div>
  );
}
