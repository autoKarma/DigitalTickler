import type { ReactNode } from 'react';
import styles from './Page.module.css';

/** The main area of a screen, with its heading. */
export function Page({
  title,
  subtitle,
  actions,
  back,
  children,
}: {
  title: string;
  /** A link back to the screen this one was opened from, above the heading. */
  back?: { href: string; label: string };
  subtitle?: string;
  /** Buttons beside the heading, on the right (e.g. Condense on Today). */
  actions?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <main className={styles.page}>
      <div className={styles.headingRow}>
        <div className={styles.heading}>
          {back !== undefined && (
            <a href={back.href} className={styles.back}>
              <span aria-hidden="true">{'‹\u00a0'}</span>
              {back.label}
            </a>
          )}
          <h1>{title}</h1>
          {subtitle !== undefined && <p className={styles.subtitle}>{subtitle}</p>}
        </div>
        {actions !== undefined && <div className={styles.actions}>{actions}</div>}
      </div>
      {children}
    </main>
  );
}
