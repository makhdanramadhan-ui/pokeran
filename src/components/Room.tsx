import { useEffect, useState, useSyncExternalStore, type FormEvent } from 'react';
import { MAX_NAME_LENGTH } from '../../shared/protocol.ts';
import { navigate } from '../navigation.ts';
import { RoomConnection } from '../roomConnection.ts';
import { loadName, saveName } from '../storage.ts';
import { BantingTable } from './BantingTable.tsx';
import { HoldemTable } from './HoldemTable.tsx';

export function Room({ code }: { code: string }) {
  const [connection] = useState(
    () =>
      new RoomConnection(
        code,
        (window.history.state as { autoJoin?: boolean } | null)?.autoJoin === true,
      ),
  );
  const snapshot = useSyncExternalStore(connection.subscribe, connection.getSnapshot);

  useEffect(() => {
    connection.resume();
    return () => connection.suspend();
  }, [connection]);

  switch (snapshot.status) {
    case 'playing': {
      const { view, revision, online } = snapshot;
      const room = { code, revision, online, connection };
      return view.game === 'banting' ? (
        <BantingTable {...room} view={view} />
      ) : (
        <HoldemTable {...room} view={view} />
      );
    }
    case 'connecting':
      return <main className="notice" aria-busy="true"><p>Menuju meja {code}…</p></main>;
    case 'needs_name':
      return <NameForm code={code} onSubmit={() => connection.connect()} />;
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
            Buat meja baru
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
        <label htmlFor="player-name">Nama kamu</label>
        <input
          id="player-name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          maxLength={MAX_NAME_LENGTH}
          pattern=".*\S.*"
          autoComplete="nickname"
          autoFocus
          required
        />
        <button className="button button-primary">Duduk</button>
      </form>
    </main>
  );
}
