import { useState } from 'react';
import { GAMES, type GameId } from '../../shared/games.ts';
import { ROOM_CODE_LENGTH } from '../../shared/protocol.ts';
import { createRoom } from '../createRoom.ts';
import { GAME_PATHS, navigate } from '../navigation.ts';
import { loadName, saveName } from '../storage.ts';
import { ChoiceGroup } from './ChoiceGroup.tsx';
import { Form } from './Form.tsx';
import { Icon } from './Icon.tsx';
import { MenuFrame } from './MenuFrame.tsx';
import { NameField } from './NameField.tsx';
import { PasskeyField } from './PasskeyField.tsx';
import { RoomList } from './RoomList.tsx';

type Access = 'public' | 'private';

export function OnlineLobby({ game }: { game: GameId }) {
  const [name, setName] = useState(loadName);
  const [access, setAccess] = useState<Access>('public');
  const [passkey, setPasskey] = useState('');
  const [code, setCode] = useState('');
  const [status, setStatus] = useState<'idle' | 'creating' | 'failed'>('idle');

  async function create() {
    saveName(name);
    setStatus('creating');
    try {
      await createRoom({ game, passkey: access === 'private' ? passkey : null, bots: null });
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
      title={`${GAMES[game].name} online`}
      backTo={GAME_PATHS[game]}
      game={game}
      className="menu-wide"
    >
      <div className="menu-column">
        <Form className="panel" onSubmit={create}>
          <h2>Bikin meja</h2>
          <NameField value={name} onChange={setName} />
          <ChoiceGroup
            legend="Jenis meja"
            name="access"
            value={access}
            onChange={setAccess}
            choices={[
              { value: 'public', label: 'Publik', detail: 'Siapa aja bisa langsung gabung.' },
              {
                value: 'private',
                label: <><Icon name="lock" /> Privat</>,
                detail: 'Tetap muncul di daftar, tapi masuknya pakai pass key.',
              },
            ]}
          />
          {access === 'private' && (
            <PasskeyField
              label="Pass key, 4 huruf, angka, atau simbol"
              value={passkey}
              onChange={setPasskey}
            />
          )}
          <button className="button button-primary" disabled={status === 'creating'}>
            {status === 'creating' ? 'Menyiapkan meja…' : 'Buka meja'}
          </button>
          {status === 'failed' && (
            <p role="alert">Meja gagal dibuat. Cek koneksi, lalu coba lagi.</p>
          )}
        </Form>
        <Form className="panel" onSubmit={() => join(code)}>
          <div className="field">
            <label htmlFor="code">Punya kode meja?</label>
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
              <button className="button">Gabung</button>
            </div>
            <span className="field-error">
              Kode meja itu {ROOM_CODE_LENGTH} huruf atau angka.
            </span>
          </div>
        </Form>
      </div>
      <RoomList game={game} onJoin={join} />
    </MenuFrame>
  );
}
