import { Component, type ErrorInfo, type ReactNode } from 'react';
import { Button } from '@ui/Button/Button';
import styles from './App.module.css';

interface Props {
  children: ReactNode;
  /** When this changes (e.g. the user goes to another screen), the screen is tried again. */
  resetKey?: string;
}

interface State {
  error: Error | null;
  resetKey: string | undefined;
}

/**
 * Catches an error while a screen is drawn, so it never leaves a blank page: it says
 * something went wrong, offers Reload, and shows the error's message for a bug report.
 * The cards are saved as they change, so nothing is lost.
 */
export class ErrorBoundary extends Component<Props, State> {
  override state: State = { error: null, resetKey: this.props.resetKey };

  static getDerivedStateFromError(error: unknown): Partial<State> {
    return { error: error instanceof Error ? error : new Error(String(error)) };
  }

  static getDerivedStateFromProps(props: Props, state: State): Partial<State> | null {
    return props.resetKey === state.resetKey ? null : { error: null, resetKey: props.resetKey };
  }

  override componentDidCatch(error: unknown, info: ErrorInfo): void {
    console.error('Digital Tickler screen error', error, info.componentStack);
  }

  override render(): ReactNode {
    const { error } = this.state;
    if (error === null) return this.props.children;
    return (
      <main className={styles.message}>
        <h1>Something went wrong</h1>
        <p role="alert">This screen couldn’t be shown. Your cards are safe.</p>
        <div>
          <Button
            onClick={() => {
              window.location.reload();
            }}
          >
            Reload
          </Button>
        </div>
        <details className={styles.detail}>
          <summary>Details</summary>
          <p>{error.message}</p>
        </details>
      </main>
    );
  }
}
