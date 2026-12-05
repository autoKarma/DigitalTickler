import { useState, type CSSProperties } from 'react';
import { hrefFor } from '@app/router';
import { Button } from '@ui/Button/Button';
import { CardSlot, CardSlotGrid } from '@ui/CardSlotGrid/CardSlotGrid';
import { CheckIcon, PencilIcon, PlusIcon, SkipIcon } from '@ui/icons/icons';
import { IndexCard } from '@ui/IndexCard/IndexCard';
import { MiniCard } from '@ui/MiniCard/MiniCard';
import { tallBox } from '@ui/MiniCardBox/layout';
import { MiniCardBox } from '@ui/MiniCardBox/MiniCardBox';
import { TabDivider } from '@ui/TabDivider/TabDivider';
import { useTheme } from '@ui/theme/useTheme';
import { ToastRegion, Toast } from '@ui/Toast/Toast';
import { BUILT_IN_CATEGORY_IDS, neutrals, TAB_COLOR_IDS } from '@ui/tokens/palette';
import { fontFamily, fontSize, shadow, space } from '@ui/tokens/tokens';
import { CATEGORY_LABELS, SAMPLE_BOX, SAMPLE_TABS, sampleDays, TAB_LABELS } from './demoData';
import { MotionDemo } from './MotionDemo';
import { SampleMetrics, SampleSkipCount } from './SampleMetrics';
import styles from './StyleguidePage.module.css';

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className={styles.section} aria-label={title}>
      <h2 className={styles.sectionTitle}>{title}</h2>
      {children}
    </section>
  );
}

function Chip({ color, name }: { color: string; name: string }) {
  return (
    <span className={styles.chip}>
      <span className={styles.chipColor} style={{ background: color }} />
      <span>
        {name}
        <br />
        <code>{color}</code>
      </span>
    </span>
  );
}

function Checklist({ items }: { items: { label: string; done?: boolean }[] }) {
  return (
    <ul className={styles.checklist}>
      {items.map((item) => (
        <li key={item.label}>
          <label>
            <input type="checkbox" defaultChecked={item.done ?? false} /> {item.label}
          </label>
        </li>
      ))}
    </ul>
  );
}

const noop = () => undefined;

export default function StyleguidePage() {
  const theme = useTheme();
  const [handwriting, setHandwriting] = useState(false);
  const [activeTab, setActiveTab] = useState('Monday');
  const [toastId, setToastId] = useState<number | null>(null);
  const pageStyle = {
    '--font-card': handwriting ? fontFamily.hand : fontFamily.sans,
  } as CSSProperties;

  return (
    <main className={styles.page} style={pageStyle}>
      <header className={styles.header}>
        <h1>Style guide</h1>
        <p className={styles.lede}>
          The building blocks of Digital Tickler: colors, type, cards, tabs and motion.
        </p>
        <div className={styles.headerRow}>
          <label className={styles.toggle}>
            <input
              type="checkbox"
              role="switch"
              checked={handwriting}
              onChange={(e) => {
                setHandwriting(e.target.checked);
              }}
            />
            Handwritten card text
          </label>
          <a className={styles.back} href={hrefFor('settings')}>
            Back to the app
          </a>
        </div>
      </header>

      <Section title="Card colors">
        <div className={styles.swatchGrid}>
          {BUILT_IN_CATEGORY_IDS.map((id) => {
            const swatch = theme.categories[id];
            return (
              <div key={id} className={styles.swatch} data-testid={`swatch-${id}`}>
                <div
                  className={styles.swatchCard}
                  style={{ background: swatch.paper, borderColor: swatch.edge }}
                >
                  {CATEGORY_LABELS[id]}
                </div>
                <Chip color={swatch.paper} name="Card" />
                <Chip color={swatch.edge} name="Edge" />
                <Chip color={swatch.metric} name="Completed" />
                <Chip color={swatch.skip} name="Skipped" />
              </div>
            );
          })}
        </div>
        <h3 className={styles.subTitle}>Tab colors</h3>
        <div className={styles.swatchGrid}>
          {TAB_COLOR_IDS.map((id) => {
            const swatch = theme.tabs[id];
            return (
              <div key={id} className={styles.swatch}>
                <div
                  className={styles.swatchCard}
                  style={{ background: swatch.paper, borderColor: swatch.edge }}
                >
                  {TAB_LABELS[id]}
                </div>
                <Chip color={swatch.paper} name="Tab" />
                <Chip color={swatch.edge} name="Edge" />
              </div>
            );
          })}
        </div>
        <h3 className={styles.subTitle}>Neutrals</h3>
        <div className={styles.chips}>
          <Chip color={neutrals.table} name="Table" />
          <Chip color={neutrals.surface} name="Surface" />
          <Chip color={neutrals.ink} name="Ink" />
          <Chip color={neutrals.inkMuted} name="Muted ink" />
          <Chip color={neutrals.line} name="Line" />
          <Chip color={neutrals.skip} name="Skipped" />
          <Chip color={neutrals.box} name="Card box" />
          <Chip color={neutrals.focus} name="Focus" />
          <Chip color={neutrals.danger} name="Danger" />
        </div>
      </Section>

      <Section title="Type">
        <div className={styles.typeSamples}>
          {(['xxl', 'xl', 'lg', 'md', 'sm', 'xs'] as const).map((size) => (
            <p key={size} style={{ fontSize: fontSize[size] }}>
              <code>{size}</code> Make the bed before breakfast
            </p>
          ))}
          <p className={styles.handSample}>Handwritten option: Make the bed before breakfast</p>
        </div>
      </Section>

      <Section title="Index cards">
        <div className={styles.cardRow}>
          <IndexCard
            categoryId="daily"
            categoryLabel={CATEGORY_LABELS.daily}
            zone="Kitchen"
            title="Empty the dishwasher"
            onEdit={noop}
            metrics={<SampleMetrics days={sampleDays('DDSDDD.DDSDDDDDDSDDDDD.DDDDDDDST')} />}
          />
          <IndexCard
            categoryId="recurring"
            categoryLabel={CATEGORY_LABELS.recurring}
            zone="Whole house"
            title="Change the furnace filter"
            onEdit={noop}
            metrics={<SampleMetrics days={sampleDays('DDDSDD')} />}
          >
            <p>Every 3 months · 16×25×1</p>
          </IndexCard>
          <IndexCard
            categoryId="oneTime"
            categoryLabel={CATEGORY_LABELS.oneTime}
            title="Call the plumber about the drip"
            onEdit={noop}
            metrics={<SampleSkipCount skips={1} />}
          >
            <p>Ask about the upstairs bathroom too.</p>
          </IndexCard>
          <IndexCard
            categoryId="idea"
            categoryLabel={CATEGORY_LABELS.idea}
            title="Learn to make sourdough"
            onEdit={noop}
          >
            <p>Ask Grandma for her starter.</p>
          </IndexCard>
          <IndexCard
            categoryId="project"
            categoryLabel={CATEGORY_LABELS.project}
            zone="Garage"
            title="Clear out the garage"
            onEdit={noop}
          >
            <Checklist
              items={[
                { label: 'Sort the shelves', done: true },
                { label: 'Donate run (Sat)' },
                { label: 'Sweep' },
              ]}
            />
          </IndexCard>
          <IndexCard
            categoryId="oneTime"
            categoryLabel={CATEGORY_LABELS.oneTime}
            title="New card (not finished yet: no pencil)"
          />
        </div>
      </Section>

      <Section title="Cards on the table">
        <p className={styles.note}>
          Card slots: 2 across on phones, 3 on tablets, 4 on wide screens. Routine cards can fill 2
          or 3 slots. A dashed slot is the space a completed card leaves behind.
        </p>
        <CardSlotGrid label="Sample day">
          <CardSlot span={2}>
            <IndexCard
              fill
              categoryId="daily"
              categoryLabel={CATEGORY_LABELS.daily}
              zone="Morning routine"
              title="Up and dressed"
              onEdit={noop}
              metrics={<SampleMetrics days={sampleDays('DDDDSDT')} />}
            >
              <Checklist
                items={[
                  { label: 'Make the bed', done: true },
                  { label: 'Shower' },
                  { label: 'Get dressed' },
                  { label: 'Start laundry' },
                  { label: 'Plan dinner' },
                ]}
              />
            </IndexCard>
          </CardSlot>
          <CardSlot>
            <IndexCard
              categoryId="daily"
              categoryLabel={CATEGORY_LABELS.daily}
              title="Water the plants"
              onEdit={noop}
              metrics={<SampleMetrics days={sampleDays('DDDDDDD')} />}
            />
          </CardSlot>
          <CardSlot />
          <CardSlot>
            <IndexCard
              categoryId="recurring"
              categoryLabel={CATEGORY_LABELS.recurring}
              title="Take out recycling"
              onEdit={noop}
              metrics={<SampleMetrics days={sampleDays('DDSD')} />}
            />
          </CardSlot>
          <CardSlot>
            <IndexCard
              categoryId="oneTime"
              categoryLabel={CATEGORY_LABELS.oneTime}
              title="Return library books"
              onEdit={noop}
              metrics={<SampleSkipCount skips={0} />}
            />
          </CardSlot>
          <CardSlot>
            <IndexCard
              categoryId="oneTime"
              categoryLabel={CATEGORY_LABELS.oneTime}
              title="Book the dentist"
              onEdit={noop}
              metrics={<SampleSkipCount skips={2} />}
            />
          </CardSlot>
          <CardSlot>
            <IndexCard
              categoryId="recurring"
              categoryLabel={CATEGORY_LABELS.recurring}
              zone="Bathroom"
              title="Clean the shower"
              onEdit={noop}
              metrics={<SampleMetrics days={sampleDays('DSDD')} />}
            />
          </CardSlot>
        </CardSlotGrid>
      </Section>

      <Section title="Tab dividers">
        <div className={styles.tabs}>
          {/* Back of the box at the top, front (the days) at the bottom. */}
          {[...SAMPLE_TABS].reverse().map((tab, index, all) => (
            <TabDivider
              key={tab.label}
              label={tab.label}
              colorId={tab.colorId}
              position={(all.length - 1 - index) % 5}
              positions={5}
              active={activeTab === tab.label}
              onSelect={() => {
                setActiveTab(tab.label);
              }}
            />
          ))}
        </div>
      </Section>

      <Section title="Mini cards and the card box">
        <div className={styles.minis}>
          {BUILT_IN_CATEGORY_IDS.map((id) => (
            <MiniCard key={id} categoryId={id} title={CATEGORY_LABELS[id]} />
          ))}
          <MiniCard
            categoryId="daily"
            title="Up and dressed"
            underneath={['oneTime', 'oneTime', 'oneTime']}
          />
          <MiniCard categoryId="project" title="Garage" underneath={['oneTime', 'oneTime']} />
          <MiniCard categoryId="recurring" title="Big mini" width={120} />
        </div>
        <div className={styles.boxes}>
          <figure>
            <MiniCardBox label="Card box" sections={SAMPLE_BOX} />
            <figcaption>Card box icon</figcaption>
          </figure>
          <figure>
            <MiniCardBox
              label="Card box"
              sections={SAMPLE_BOX}
              width={340}
              geometry={tallBox(SAMPLE_BOX.length, 340, {
                cardCount: SAMPLE_BOX.reduce((n, s) => n + s.cards.length, 0),
              })}
            />
            <figcaption>
              Card box, opened: short tabs, a sliver of each divider, card edges between them,
              darker toward the back (D-130)
            </figcaption>
          </figure>
        </div>
      </Section>

      <Section title="Buttons">
        <div className={styles.buttons}>
          <Button variant="primary">File</Button>
          <Button>Cancel</Button>
          <Button variant="quiet">Not now</Button>
          <Button variant="danger">Delete card</Button>
          <Button variant="primary" disabled>
            File
          </Button>
          <Button size="small" icon={<CheckIcon />}>
            Done
          </Button>
          <Button size="small" icon={<SkipIcon />}>
            Skip
          </Button>
          <Button icon={<PlusIcon />} aria-label="New card" />
          <Button variant="quiet" icon={<PencilIcon />} aria-label="Edit" />
        </div>
      </Section>

      <Section title="Toast">
        <div className={styles.toastDemo}>
          <Toast message="Filed in Monday" actionLabel="Undo" onDismiss={noop} duration={0} />
          <Button
            onClick={() => {
              setToastId((n) => (n ?? 0) + 1);
            }}
          >
            Show a toast
          </Button>
        </div>
        <ToastRegion
          toast={
            toastId === null
              ? null
              : {
                  id: toastId,
                  message: 'Card filed in Next week',
                  actionLabel: 'Undo',
                  onDismiss: () => {
                    setToastId(null);
                  },
                }
          }
        />
      </Section>

      <Section title="Motion">
        <MotionDemo />
      </Section>

      <Section title="Spacing and shadows">
        <div className={styles.spacing}>
          {Object.entries(space)
            .filter(([key]) => key !== '0')
            .map(([key, value]) => (
              <span key={key} className={styles.spaceItem}>
                <span className={styles.spaceBar} style={{ width: value }} />
                <code>
                  {key} · {value}
                </code>
              </span>
            ))}
        </div>
        <div className={styles.shadows}>
          {Object.entries(shadow).map(([key, value]) => (
            <span key={key} className={styles.shadowItem} style={{ boxShadow: value }}>
              {key}
            </span>
          ))}
        </div>
      </Section>
    </main>
  );
}
