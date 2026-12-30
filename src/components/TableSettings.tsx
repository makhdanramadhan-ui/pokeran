import { useState } from 'react';
import type { RoomView } from '../../shared/protocol.ts';
import { seatsTaken } from '../../shared/seating.ts';
import type { GameSetup } from '../../shared/settings.ts';
import { closeDialog } from '../dialogs.ts';
import { messages } from '../i18n/language.ts';
import type { RoomConnection } from '../roomConnection.ts';
import { DialogButton } from './DialogButton.tsx';
import { SettingsFields } from './SettingsFields.tsx';

interface TableSettingsProps {
  view: RoomView;
  connection: RoomConnection;
}

export function TableSettings({ view, connection }: TableSettingsProps) {
  const { game, settings } = view;
  const [setup, setSetup] = useState({ game, settings } as GameSetup);
  const t = messages().tableSettings;

  return (
    <DialogButton
      className="button button-small"
      label={t.title}
      title={t.title}
      trigger={t.button}
    >
      <div className="dialog-form">
        <SettingsFields setup={setup} seatedCount={seatsTaken(view.players)} onChange={setSetup} />
        <button
          type="button"
          className="button button-primary"
          onClick={(event) => {
            connection.send({ type: 'configure', settings: setup.settings });
            closeDialog(event);
          }}
        >
          {t.save}
        </button>
      </div>
    </DialogButton>
  );
}
