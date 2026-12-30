import { useState } from 'react';
import { closeDialog } from '../dialogs.ts';
import { messages } from '../i18n/language.ts';
import { rotateTo, useOrientation } from '../orientation.ts';
import { Icon } from './Icon.tsx';
import { PopupCard } from './PopupCard.tsx';

export function OrientationButton() {
  const [needsHelp, setNeedsHelp] = useState(false);
  const next = useOrientation() === 'landscape' ? 'portrait' : 'landscape';
  const t = messages().orientation;

  return (
    <>
      <button
        type="button"
        className="button button-small orientation-button"
        aria-label={t[next]}
        onClick={async () => setNeedsHelp(!(await rotateTo(next)))}
      >
        <Icon name="rotate" />
        <span>{t[next]}</span>
      </button>
      {needsHelp && (
        <PopupCard
          art={<Icon name="rotate" />}
          title={t.helpTitle}
          onClose={() => setNeedsHelp(false)}
        >
          <p>{t.help}</p>
          <div className="popup-actions">
            <button
              type="button"
              className="button button-primary"
              data-autofocus
              onClick={closeDialog}
            >
              {t.understood}
            </button>
          </div>
        </PopupCard>
      )}
    </>
  );
}
