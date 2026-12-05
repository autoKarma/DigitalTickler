import styles from './Cards.module.css';

/** A big choice in a dialog: what it does, and a line on what that means. */
export function ChoiceButton({
  label,
  detail,
  primary = false,
  pressed,
  onClick,
}: {
  label: string;
  detail: string;
  primary?: boolean;
  /** Marks the choice the cards already have. */
  pressed?: boolean | undefined;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className={styles.choice}
      data-primary={primary || undefined}
      aria-pressed={pressed}
      onClick={onClick}
    >
      <span className={styles.choiceLabel}>{label}</span>
      <span className={styles.choiceDetail}>{detail}</span>
    </button>
  );
}
