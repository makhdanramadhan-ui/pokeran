import { useState } from 'react';
import type { GameId } from '../../shared/games.ts';
import { ROOM_CODE_LENGTH } from '../../shared/protocol.ts';
import { DEFAULT_SETUPS, type GameSetup } from '../../shared/settings.ts';
import { createRoom } from '../createRoom.ts';
import { messages } from '../i18n/language.ts';
import { GAME_PATHS, navigate } from '../navigation.ts';
import { loadName, saveName } from '../storage.ts';
import { ChoiceGroup } from './ChoiceGroup.tsx';
import { Form } from './Form.tsx';
import { Icon } from './Icon.tsx';
import { MenuFrame } from './MenuFrame.tsx';
import { NameField } from './NameField.tsx';
import { PasskeyField } from './PasskeyField.tsx';
import { RoomList } from './RoomList.tsx';
import { SettingsFields } from './SettingsFields.tsx';

type Access = 'public' | 'private';

export function OnlineLobby({ game }: { game: GameId }) {
  const { games, setup: t } = messages();
  const [name, setName] = useState(loadName);
  const [access, setAccess] = useState<Access>('public');
  const [setup, setSetup] = useState<GameSetup>(DEFAULT_SETUPS[game]);
  const [passkey, setPasskey] = useState('');
  const [code, setCode] = useState('');
  const [status, setStatus] = useState<'idle' | 'creating' | 'failed'>('idle');

  async function create() {
    saveName(name);
    setStatus('creating');
    try {
      await createRoom({ setup, passkey: access === 'private' ? passkey : null, bots: null });
    } catch {
      setStatus('failed');
    }
  }

  function join(roomCode: string) {
    const hasName = name.trim() !== '';
    if (hasName) saveName(name);
    navigate(`/meja/${roomCode}`, { autoJoin: hasName });
  }

  return (
    <MenuFrame
      title={t.onlineTitle(games[game].name)}
      backTo={GAME_PATHS[game]}
      game={game}
      className="menu-wide"
    >
      <div className="menu-column">
        <Form className="panel" onSubmit={create}>
          <h2>{t.createTable}</h2>
          <NameField value={name} onChange={setName} />
          <ChoiceGroup
            legend={t.tableType}
            name="access"
            value={access}
            onChange={setAccess}
            choices={[
              { value: 'public', label: t.public, detail: t.publicDetail },
              {
                value: 'private',
                label: <><Icon name="lock" /> {t.private}</>,
                detail: t.privateDetail,
              },
            ]}
          />
          {access === 'private' && (
            <PasskeyField
              label={t.choosePasskey}
              value={passkey}
              onChange={setPasskey}
            />
          )}
          <SettingsFields setup={setup} onChange={setSetup} />
          <button className="button button-primary" disabled={status === 'creating'}>
            {status === 'creating' ? t.preparing : t.open}
          </button>
          {status === 'failed' && (
            <p role="alert">{t.failed}</p>
          )}
        </Form>
        <Form className="panel" onSubmit={() => join(code)}>
          <div className="field">
            <label htmlFor="code">{t.haveCode}</label>
            <div className="code-row">
              <input
                id="code"
                value={code}
                onChange={(event) => setCode(event.target.value.toUpperCase())}
                maxLength={ROOM_CODE_LENGTH}
                pattern={`[A-Z0-9]{${ROOM_CODE_LENGTH}}`}
                autoCapitalize="characters"
                autoComplete="off"
                spellCheck={false}
                required
              />
              <button className="button">{t.join}</button>
            </div>
            <span className="field-error">
              {t.codeInvalid(ROOM_CODE_LENGTH)}
            </span>
          </div>
        </Form>
      </div>
      <RoomList game={game} onJoin={join} />
    </MenuFrame>
  );
}
