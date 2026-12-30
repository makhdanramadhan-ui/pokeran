import { closeDialog } from '../dialogs.ts';
import { messages } from '../i18n/language.ts';
import { appLink, dismissInstalled, isAndroid, promptInstall, useInstall } from '../install.ts';
import { DialogButton } from './DialogButton.tsx';
import { Icon } from './Icon.tsx';
import { PopupCard } from './PopupCard.tsx';

function OpenAppLink({ className, onClick }: { className: string; onClick?: () => void }) {
  return (
    <a
      className={className}
      href={appLink}
      target={isAndroid ? undefined : '_blank'}
      rel="noopener"
      data-autofocus
      onClick={onClick}
    >
      {messages().install.open}
    </a>
  );
}

export function InstallButton() {
  const { state } = useInstall();
  const t = messages().install;
  if (state === 'standalone') return null;
  if (state === 'installed') return <OpenAppLink className="button" />;

  const content = (
    <>
      <Icon name="download" />
      {state === 'installing' ? t.installing : t.button}
    </>
  );
  if (state === 'manual') {
    return (
      <DialogButton className="button" label={t.button} title={t.guideTitle} trigger={content}>
        {t.guides.map(([device, steps]) => (
          <section key={device}>
            <h3>{device}</h3>
            <p>{steps}</p>
          </section>
        ))}
      </DialogButton>
    );
  }
  return (
    <button
      type="button"
      className="button"
      disabled={state === 'installing'}
      onClick={promptInstall}
    >
      {content}
    </button>
  );
}

export function InstalledPopup() {
  const { state, isJustInstalled } = useInstall();
  const t = messages().install;
  if (!isJustInstalled || state === 'standalone') return null;

  return (
    <PopupCard
      art={<img src="/icon.svg" alt="" width="72" height="72" />}
      title={t.doneTitle}
      onClose={dismissInstalled}
    >
      <p><strong>{t.doneQuestion}</strong></p>
      <p>{isAndroid ? t.doneAndroid : t.doneDesktop}</p>
      <div className="popup-actions">
        <button type="button" className="button" data-sound="back" onClick={closeDialog}>
          {t.later}
        </button>
        <OpenAppLink
          className="button button-primary"
          onClick={isAndroid ? undefined : dismissInstalled}
        />
      </div>
    </PopupCard>
  );
}
