import { ROOM_CODE_ALPHABET, ROOM_CODE_LENGTH } from '../shared/protocol.ts';
import { LOBBY_NAME, type Env } from './room.ts';

export { Lobby } from './lobby.ts';
export { Room } from './room.ts';

const SOCKET_PATH = /^\/api\/rooms\/([A-Z0-9]+)\/socket$/;
const CREATE_ATTEMPTS = 5;

function randomCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(ROOM_CODE_LENGTH));
  return Array.from(bytes, (byte) => ROOM_CODE_ALPHABET[byte % ROOM_CODE_ALPHABET.length]).join('');
}

async function createRoom(request: Request, env: Env): Promise<Response> {
  const body = await request.json<{ listed?: unknown } | null>().catch(() => null);
  const listed = body?.listed === true;
  for (let attempt = 0; attempt < CREATE_ATTEMPTS; attempt++) {
    const code = randomCode();
    if (await env.ROOMS.getByName(code).create(code, listed)) {
      return Response.json({ code }, { status: 201 });
    }
  }
  return Response.json({ error: 'no_code_available' }, { status: 503 });
}

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname === '/api/rooms') {
      if (request.method === 'POST') return createRoom(request, env);
      const rooms = await env.LOBBY.getByName(LOBBY_NAME).list();
      return Response.json(rooms, { headers: { 'Cache-Control': 'no-store' } });
    }

    const code = SOCKET_PATH.exec(pathname)?.[1];
    if (!code) return new Response('Not found', { status: 404 });
    if (request.headers.get('Upgrade') !== 'websocket') {
      return new Response('Expected a WebSocket upgrade', { status: 426 });
    }
    return env.ROOMS.getByName(code).fetch(request);
  },
} satisfies ExportedHandler<Env>;
