import { useMemo, useState } from 'react';
import type { ModeSwitchGroup, ModeSwitchPlan } from '@domain/advance';
import type { LocalDate, ModeId, Settings, Tab } from '@domain/model';
import { recurrenceSummary } from '@domain/recurrence';
import { tabLayout } from '@domain/tabs';
import { formatShortDate } from '@features/cardEditor/formatShortDate';
import { MODE_OPTIONS } from '@features/firstRun/modeOptions';
import { useAppStore } from '@state/index';
import { Button } from '@ui/Button/Button';
import { Sheet } from '@ui/Sheet/Sheet';
import styles from './Settings.module.css';

/** The heading's id; `#/settings/layout` scrolls to it. */
export const LAYOUT_SECTION = 'layout';

const modeName = (mode: ModeId) => MODE_OPTIONS.find((o) => o.id === mode)?.name ?? mode;
const staying = (n: number) =>
  n === 0 ? '' : n === 1 ? '1 card stays where it is.' : `${String(n)} cards stay where they are.`;

/**
 * Card box layout (part 10.3, D-176): the three layouts, as on first run. Picking another
 * shows which cards would move, and nothing changes until "Switch". Undo puts it all back.
 */
export function LayoutSettingsSection() {
  const mode = useAppStore((s) => s.settings.mode);
  const planModeSwitch = useAppStore((s) => s.planModeSwitch);
  const switchMode = useAppStore((s) => s.switchMode);
  const undoModeSwitch = useAppStore((s) => s.undoModeSwitch);
  const showToast = useAppStore((s) => s.showToast);
  const [picked, setPicked] = useState<ModeId | null>(null);
  const [busy, setBusy] = useState(false);
  // Planned when a layout is picked; the cards can't change while the sheet is open.
  const plan = useMemo(
    () => (picked === null ? null : planModeSwitch(picked)),
    [picked, planModeSwitch],
  );

  const confirm = async () => {
    if (picked === null || busy) return;
    setBusy(true);
    try {
      const change = await switchMode(picked);
      setPicked(null);
      if (!change) return;
      showToast({
        message: `Switched to ${modeName(change.to)}`,
        actionLabel: 'Undo',
        onAction: () => void undoModeSwitch(change),
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className={styles.section} aria-labelledby={`settings-${LAYOUT_SECTION}`}>
      <h2 id={`settings-${LAYOUT_SECTION}`} className={styles.heading} tabIndex={-1}>
        Card box layout
      </h2>
      <div className={styles.group} role="radiogroup" aria-label="Card box layout">
        {MODE_OPTIONS.map((option) => (
          <label key={option.id} className={styles.toggle}>
            <input
              type="radio"
              name="card-box-layout"
              value={option.id}
              checked={mode === option.id}
              onChange={() => {
                setPicked(option.id);
              }}
            />
            <span>
              {`${option.name} (${option.detail})`}
              <span className={styles.hint}>{option.description}</span>
            </span>
          </label>
        ))}
      </div>
      {picked !== null && plan && (
        <SwitchSheet
          to={picked}
          plan={plan}
          busy={busy}
          onSwitch={() => void confirm()}
          onCancel={() => {
            setPicked(null);
          }}
        />
      )}
    </section>
  );
}

function SwitchSheet({
  to,
  plan,
  busy,
  onSwitch,
  onCancel,
}: {
  to: ModeId;
  plan: ModeSwitchPlan;
  busy: boolean;
  onSwitch: () => void;
  onCancel: () => void;
}) {
  const settings = useAppStore((s) => s.settings);
  const today = useAppStore((s) => s.today);
  const moving = plan.moves.length;
  const label = useGroupLabel(settings, to, today);
  return (
    <Sheet
      title={`Switch to ${modeName(to)}?`}
      text={
        moving === 0
          ? `${staying(plan.stay)} Nothing needs to move.`.trim()
          : `${staying(plan.stay)} ${moving === 1 ? '1 card moves:' : `${String(moving)} cards move:`}`.trim()
      }
      onClose={onCancel}
    >
      {moving > 0 && (
        <ul className={styles.moves} aria-label="Cards that move">
          {plan.groups.map((group) => (
            <li key={label(group)}>
              <details>
                <summary>
                  {label(group)} ({String(group.cards.length)})
                </summary>
                <ul>
                  {group.cards.map((card) => (
                    <li key={card.id}>{card.title}</li>
                  ))}
                </ul>
              </details>
            </li>
          ))}
        </ul>
      )}
      <div className={styles.choiceRow}>
        <Button variant="primary" onClick={onSwitch} disabled={busy}>
          Switch to {modeName(to)}
        </Button>
        <Button variant="quiet" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </Sheet>
  );
}

/** "Next week → Weekly", "Weekly → Weekly on Sat", "Winter → Fri, Jan 1". */
function useGroupLabel(settings: Settings, to: ModeId, today: LocalDate) {
  return useMemo(() => {
    // A month tab behind its season (Jan–Dec turned off) is still named by its month.
    const before = [
      ...tabLayout(today, settings).tabs,
      ...tabLayout(today, { ...settings, showMonthTabs: true }).tabs,
    ];
    const after = tabLayout(today, { ...settings, mode: to }).tabs;
    const tabName = (tabs: readonly Tab[], id: string) =>
      tabs.find((t) => t.id === id)?.label ?? id;
    return (group: ModeSwitchGroup) => {
      const target =
        'repeats' in group.to
          ? recurrenceSummary(group.to.repeats)
          : 'date' in group.to
            ? formatShortDate(group.to.date)
            : tabName(after, group.to.tabId);
      return `${tabName(before, group.from)} → ${target}`;
    };
  }, [settings, to, today]);
}
