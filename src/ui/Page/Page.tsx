import type { ReactNode } from 'react';
import styles from './Page.module.css';

/** The main area of a screen, with its heading. */
export function Page({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children?: ReactNode;
}) {
  return (
    <main className={styles.page}>
      <div className={styles.heading}>
        <h1>{title}</h1>
        {subtitle !== undefined && <p className={styles.subtitle}>{subtitle}</p>}
      </div>
      {children}
    </main>
  );
}
