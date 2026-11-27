'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type ReactNode,
} from 'react';
import styles from './ComingSoon.module.css';

/** How long the message stays on screen. */
const TOAST_MS = 2200;

type Notify = (what: string) => void;

const NotifyContext = createContext<Notify>(() => {});

/**
 * Placeholder behaviour until the other sections exist: buttons that don't lead anywhere yet
 * show a short "… is not connected yet." message instead.
 */
export function ComingSoonProvider({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState('');
  const timer = useRef<number | undefined>(undefined);

  const notify = useCallback<Notify>((what) => {
    setMessage(`${what} is not connected yet.`);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setMessage(''), TOAST_MS);
  }, []);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  return (
    <NotifyContext.Provider value={notify}>
      {children}
      <div className={styles.toast} role="status" data-open={message ? '' : undefined}>
        {message}
      </div>
    </NotifyContext.Provider>
  );
}

type SoonButtonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'onClick' | 'type'> & {
  /** What isn't connected yet, e.g. "Projects section". */
  what: string;
};

/** A button for something that doesn't exist yet. Replace with a real link once it does. */
export function SoonButton({ what, ...props }: SoonButtonProps) {
  const notify = useContext(NotifyContext);
  return <button type="button" {...props} onClick={() => notify(what)} />;
}
