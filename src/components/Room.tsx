import { useEffect, useState, useSyncExternalStore, type FormEvent } from 'react';
import type { RejectedPasskey } from '../../shared/protocol.ts';
import { navigate, roomEntry } from '../navigation.ts';
import { RoomConnection } from '../roomConnection.ts';
import { loadName, saveName } from '../storage.ts';
import { BantingTable } from './BantingTable.tsx';
import { HoldemTable } from './HoldemTable.tsx';
import { HonestyTable } from './HonestyTable.tsx';
import { NameField } from './NameField.tsx';
import { PasskeyField } from './PasskeyField.tsx';

export function Room({ code }: { code: string }) {
  const [connection] = useState(() => new RoomConnection(code, roomEntry()));
  const snapshot = useSyncExternalStore(connection.subscribe, connection.getSnapshot);

  useEffect(() => {
    connection.resume();
    return () => connection.suspend();
  }, [connection]);

  switch (snapshot.status) {
    case 'playing': {
      const { view, revision, online, passkey } = snapshot;
      const room = { code, revision, online, passkey, connection };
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
      return <main className="notice" aria-busy="true"><p>Menuju meja {code}…</p></main>;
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
          <h1>Meja dibuka di tab lain</h1>
          <p>Kursi kamu sekarang dipakai di tab itu.</p>
          <button className="button button-primary" onClick={() => connection.connect()}>
            Main di sini
          </button>
        </main>
      );
    case 'rejected':
      return (
        <main className="notice">
          <h1>{snapshot.reason === 'full' ? 'Mejanya penuh' : 'Meja nggak ketemu'}</h1>
          <p>
            {snapshot.reason === 'full'
              ? 'Semua kursi di meja ini keisi. Coba lagi nanti atau buat meja baru.'
              : `Kode ${code} salah atau mejanya sudah ditutup.`}
          </p>
          <button className="button button-primary" onClick={() => navigate('/')}>
            Ke halaman utama
          </button>
        </main>
      );
  }
}

function NameForm({ code, onSubmit }: { code: string; onSubmit: () => void }) {
  const [name, setName] = useState(loadName);

  function submit(event: FormEvent) {
    event.preventDefault();
    saveName(name);
    onSubmit();
  }

  return (
    <main className="notice">
      <h1>Gabung ke meja {code}</h1>
      <form onSubmit={submit}>
        <NameField value={name} onChange={setName} autoFocus />
        <button className="button button-primary">Duduk</button>
      </form>
    </main>
  );
}

const PASSKEY_MESSAGES: Record<RejectedPasskey, string> = {
  passkey_required: 'Minta pass key ke yang punya meja.',
  passkey_wrong: 'Pass key salah. Coba lagi.',
  passkey_locked: 'Kebanyakan salah. Tunggu 1 menit, lalu coba lagi.',
};

interface PasskeyFormProps {
  code: string;
  problem: RejectedPasskey;
  onSubmit: (passkey: string) => void;
}

function PasskeyForm({ code, problem, onSubmit }: PasskeyFormProps) {
  const [passkey, setPasskey] = useState('');

  function submit(event: FormEvent) {
    event.preventDefault();
    onSubmit(passkey);
  }

  return (
    <main className="notice">
      <h1>Meja {code} privat</h1>
      <p role={problem === 'passkey_required' ? undefined : 'alert'}>{PASSKEY_MESSAGES[problem]}</p>
      <form onSubmit={submit}>
        <PasskeyField label="Pass key" value={passkey} onChange={setPasskey} autoFocus />
        <button className="button button-primary">Masuk</button>
        <button type="button" className="button" onClick={() => navigate('/')}>
          Batal
        </button>
      </form>
    </main>
  );
}
