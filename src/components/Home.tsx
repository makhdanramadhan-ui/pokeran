import { useState, type FormEvent } from 'react';
import { MAX_NAME_LENGTH, ROOM_CODE_LENGTH } from '../../shared/protocol.ts';
import { GAMES, type GameId } from '../../shared/games.ts';
import { navigate } from '../navigation.ts';
import { loadLastRoom, loadName, saveGame, saveName } from '../storage.ts';
import { GamePicker } from './GamePicker.tsx';
import { InstallButton } from './InstallButton.tsx';
import { RoomList } from './RoomList.tsx';
import { SoundSettings } from './SoundSettings.tsx';
import { TutorialButton } from './Tutorial.tsx';

export function Home({ initialGame }: { initialGame: GameId }) {
  const [game, setGame] = useState(initialGame);
  const [name, setName] = useState(loadName);
  const [lastRoom] = useState(loadLastRoom);
  const [code, setCode] = useState('');
  const [listed, setListed] = useState(true);
  const [creating, setCreating] = useState(false);
  const [failed, setFailed] = useState(false);

  async function createRoom(event: FormEvent) {
    event.preventDefault();
    saveName(name);
    setCreating(true);
    setFailed(false);
    try {
      const response = await fetch('/api/rooms', {
        method: 'POST',
        body: JSON.stringify({ listed, game }),
      });
      if (!response.ok) throw new Error(`Room creation failed with ${response.status}`);
      const room = (await response.json()) as { code: string };
      navigate(`/meja/${room.code}`, { autoJoin: true });
    } catch {
      setFailed(true);
      setCreating(false);
    }
  }

  function chooseGame(chosen: GameId) {
    saveGame(chosen);
    setGame(chosen);
  }

  function joinRoom(roomCode: string) {
    const hasName = name.trim() !== '';
    if (hasName) saveName(name);
    navigate(`/meja/${roomCode}`, { autoJoin: hasName });
  }

  function joinByCode(event: FormEvent) {
    event.preventDefault();
    joinRoom(code);
  }

  return (
    <main className="home">
      <div className="home-tools"><SoundSettings /><TutorialButton game={game} /></div>
      <div className="home-main">
        <h1>Pokeran Yuk!</h1>
        <p className="home-intro">
          Main kartu bareng teman. Tanpa login, tanpa uang asli.
        </p>
        <div className="home-forms">
          {lastRoom && (
            <button
              type="button"
              className="button button-call"
              onClick={() => navigate(`/meja/${lastRoom}`)}
            >
              Balik ke meja {lastRoom}
            </button>
          )}
          <form onSubmit={createRoom}>
            <GamePicker selected={game} onSelect={chooseGame} />
            <label htmlFor="name">Nama kamu</label>
            <input
              id="name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              maxLength={MAX_NAME_LENGTH}
              pattern=".*\S.*"
              autoComplete="nickname"
              required
            />
            <label className="checkbox">
              <input
                type="checkbox"
                checked={listed}
                onChange={(event) => setListed(event.target.checked)}
              />
              Tampilkan di daftar meja
            </label>
            <button className="button button-primary" disabled={creating}>
              {creating ? 'Menyiapkan meja…' : `Buat meja ${GAMES[game].name}`}
            </button>
            {failed && <p role="alert">Meja gagal dibuat. Cek koneksi, lalu coba lagi.</p>}
          </form>
          <form onSubmit={joinByCode}>
            <label htmlFor="code">Punya kode meja?</label>
            <div className="code-row">
              <input
                id="code"
                value={code}
                onChange={(event) => setCode(event.target.value.toUpperCase())}
                maxLength={ROOM_CODE_LENGTH}
                pattern={`[A-Z0-9]{${ROOM_CODE_LENGTH}}`}
                title={`${ROOM_CODE_LENGTH} huruf atau angka`}
                autoCapitalize="characters"
                autoComplete="off"
                spellCheck={false}
                required
              />
              <button className="button">Gabung</button>
            </div>
          </form>
          <InstallButton />
          <p className="haram-note">
            Bandarnya sengaja iblis, biar inget: <strong>judi beneran itu haram.</strong>
          </p>
        </div>
      </div>
      <RoomList onJoin={joinRoom} />
    </main>
  );
}
