import { hrefFor } from '@app/router';
import { Page } from '@ui/Page/Page';

/** Settings (part 7.3). For now it only links to the style guide. */
export default function SettingsPage() {
  return (
    <Page title="Settings">
      <p>Coming soon.</p>
      <p>
        <a href={hrefFor('styleguide')}>Style guide</a>
      </p>
    </Page>
  );
}
