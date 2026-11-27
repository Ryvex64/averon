import type { AnchorHTMLAttributes } from 'react';
import styles from './Button.module.css';

export type ButtonVariant = 'primary' | 'outline' | 'plain';

/**
 * Class names for a pill button. Use them on links, on `SoonButton`s and on plain buttons alike,
 * so the button styles are defined (and imported) in one place only.
 */
export function buttonClass(variant: ButtonVariant = 'plain', size: 'md' | 'sm' = 'md'): string {
  return [styles.btn, variant !== 'plain' && styles[variant], size === 'sm' && styles.sm].filter(Boolean).join(' ');
}

type ButtonLinkProps = AnchorHTMLAttributes<HTMLAnchorElement> & {
  href: string;
  variant?: ButtonVariant;
  size?: 'md' | 'sm';
};

/** A link that looks like a pill button, e.g. to a section on this page (`href="#projects"`). */
export function ButtonLink({ variant = 'plain', size = 'md', className, ...props }: ButtonLinkProps) {
  return <a {...props} className={className ? `${buttonClass(variant, size)} ${className}` : buttonClass(variant, size)} />;
}
