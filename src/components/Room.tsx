import { useEffect, useState, useSyncExternalStore } from 'react';
import type { RejectedPasskey } from '../../shared/protocol.ts';
import { messages } from '../i18n/language.ts';
import { navigate, roomEntry } from '../navigation.ts';
import { RoomConnection } from '../roomConnection.ts';
import { loadName, saveName } from '../storage.ts';
import { BantingTable } from './BantingTable.tsx';
import { Form } from './Form.tsx';
import { HoldemTable } from './HoldemTable.tsx';
import { HonestyTable } from './HonestyTable.tsx';
import { LanguageSwitch } from './LanguageSwitch.tsx';
import { NameField } from './NameField.tsx';
import { PasskeyField } from './PasskeyField.tsx';

export function Room({ code }: { code: string }) {
  const t = messages().entry;
  const [connection] = useState(() => new RoomConnection(code, roomEntry()));
  const snapshot = useSyncExternalStore(connection.subscribe, connection.getSnapshot);

  useEffect(() => {
    connection.resume();
    return () => connection.suspend();
  }, [connection]);

  switch (snapshot.status) {
    case 'playing': {
      const { view, access, revision, online, passkey, chat } = snapshot;
      const room = { code, access, revision, online, passkey, chat, connection };
      switch (view.game) {
        case 'holdem':
          return <HoldemTable {...room} view={view} />;
        case 'banting':
          return <BantingTable {...room} view={view} />;
        case 'honesty':
          return <HonestyTable {...room} view={view} />;
      }
      break;
    }
    case 'connecting':
      return <main className="notice" aria-busy="true"><p>{t.connecting(code)}</p></main>;
    case 'needs_name':
      return <NameForm code={code} onSubmit={() => connection.connect()} />;
    case 'needs_passkey':
      return (
        <PasskeyForm
          code={code}
          problem={snapshot.problem}
          onSubmit={(passkey) => connection.enterPasskey(passkey)}
        />
      );
    case 'replaced':
      return (
        <main className="notice">
          <h1>{t.replacedTitle}</h1>
          <p>{t.replacedDetail}</p>
          <button className="button button-primary" onClick={() => connection.connect()}>
            {t.playHere}
          </button>
        </main>
      );
    case 'removed':
      return (
        <main className="notice">
          <h1>{t.removedTitle}</h1>
          <p>{t.removedDetail}</p>
          <button className="button button-primary" onClick={() => connection.connect()}>
            {t.joinAgain}
          </button>
        </main>
      );
    case 'rejected':
      return (
        <main className="notice">
          <h1>{snapshot.reason === 'full' ? t.fullTitle : t.missingTitle}</h1>
          <p>{snapshot.reason === 'full' ? t.fullDetail : t.missingDetail(code)}</p>
          <button className="button button-primary" onClick={() => navigate('/')}>
            {t.home}
          </button>
        </main>
      );
  }
}

function NameForm({ code, onSubmit }: { code: string; onSubmit: () => void }) {
  const t = messages().entry;
  const [name, setName] = useState(loadName);

  function submit() {
    saveName(name);
    onSubmit();
  }

  return (
    <main className="notice">
      <LanguageSwitch />
      <h1>{t.joinTable(code)}</h1>
      <Form onSubmit={submit}>
        <NameField value={name} onChange={setName} autoFocus />
        <button className="button button-primary">{t.sit}</button>
      </Form>
    </main>
  );
}

const PASSKEY_MESSAGES = {
  passkey_required: 'passkeyRequired',
  passkey_wrong: 'passkeyWrong',
  passkey_locked: 'passkeyLocked',
} as const satisfies Record<RejectedPasskey, string>;

interface PasskeyFormProps {
  code: string;
  problem: RejectedPasskey;
  onSubmit: (passkey: string) => void;
}

function PasskeyForm({ code, problem, onSubmit }: PasskeyFormProps) {
  const { cancel, entry: t, setup } = messages();
  const [passkey, setPasskey] = useState('');

  return (
    <main className="notice">
      <h1>{t.privateTable(code)}</h1>
      <p role={problem === 'passkey_required' ? undefined : 'alert'}>{t[PASSKEY_MESSAGES[problem]]}</p>
      <Form onSubmit={() => onSubmit(passkey)}>
        <PasskeyField label={setup.passkey} value={passkey} onChange={setPasskey} autoFocus />
        <button className="button button-primary">{t.enter}</button>
        <button type="button" className="button" onClick={() => navigate('/')}>
          {cancel}
        </button>
      </Form>
    </main>
  );
}
