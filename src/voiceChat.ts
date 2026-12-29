import type { TableSeats } from '../shared/protocol.ts';
import type { VoiceState } from '../shared/seating.ts';
import { gameAudio } from './audio/gameAudio.ts';
import type { RoomConnection } from './roomConnection.ts';

export interface VoiceSnapshot {
  state: VoiceState;
  problem: string | null;
  speaking: ReadonlySet<string>;
}

interface Signal {
  description?: RTCSessionDescriptionInit;
  candidate?: RTCIceCandidateInit;
}

interface Peer {
  connection: RTCPeerConnection;
  audio: HTMLAudioElement;
  isMakingOffer: boolean;
  ignoresOffer: boolean;
}

const METER_INTERVAL_MS = 100;
const SPEAKING_LEVEL = 0.02;
const SPEAKING_HOLD_MS = 500;
const MICROPHONE: MediaTrackConstraints = {
  echoCancellation: true,
  noiseSuppression: true,
  autoGainControl: true,
};

export class VoiceChat {
  private readonly room: RoomConnection;
  private readonly listeners = new Set<() => void>();
  private readonly peers = new Map<string, Peer>();
  private snapshot: VoiceSnapshot = { state: 'off', problem: null, speaking: new Set() };
  private iceServers: RTCIceServer[] = [];
  private microphone: MediaStream | null = null;
  private microphoneMeter: AnalyserNode | null = null;
  private view: TableSeats | null = null;
  private readonly lastHeardAt = new Map<string, number>();
  private meterTimer: number | undefined;
  private unsubscribe: (() => void) | undefined;

  constructor(room: RoomConnection) {
    this.room = room;
  }

  readonly getSnapshot = (): VoiceSnapshot => this.snapshot;

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  attach(): void {
    this.unsubscribe = this.room.onEvent((event) => {
      if (event.type === 'signal') void this.receive(event.from, JSON.parse(event.data) as Signal);
    });
  }

  detach(): void {
    this.unsubscribe?.();
    this.leave();
  }

  async join(): Promise<void> {
    if (this.snapshot.state !== 'off') return;
    let problem: string | null = null;
    try {
      this.microphone = await navigator.mediaDevices.getUserMedia({ audio: MICROPHONE });
      this.microphoneMeter = this.createMeter(this.microphone);
    } catch {
      problem = 'Mic tidak bisa dipakai. Kamu tetap bisa dengar yang lain.';
    }
    this.iceServers = await this.room.fetchIceServers().catch((error: unknown) => {
      console.warn('Voice chat continues without relay servers', error);
      return [];
    });

    this.meterTimer = window.setInterval(() => this.measure(), METER_INTERVAL_MS);
    gameAudio.setVoiceActive(true);
    this.setState(this.microphone ? 'live' : 'muted', problem);
  }

  toggleMute(): void {
    const track = this.microphone?.getAudioTracks()[0];
    if (!track) return;
    track.enabled = !track.enabled;
    this.setState(track.enabled ? 'live' : 'muted', null);
  }

  leave(): void {
    if (this.snapshot.state === 'off') return;
    this.microphone?.getTracks().forEach((track) => track.stop());
    this.microphone = null;
    this.microphoneMeter = null;
    window.clearInterval(this.meterTimer);
    this.closePeers();
    gameAudio.setVoiceActive(false);
    this.setState('off', null);
  }

  sync(view: TableSeats, isOnline: boolean): void {
    this.view = view;
    const { state } = this.snapshot;
    if (state === 'off') return;
    if (!isOnline) {
      this.closePeers();
      return;
    }
    const you = view.players.find(({ id }) => id === view.youId);
    if (you?.voice === 'off') {
      this.closePeers();
      this.room.send({ type: 'voice', state });
      return;
    }
    const callers = view.players.filter(({ id, voice }) => id !== view.youId && voice !== 'off');
    const callerIds = new Set(callers.map(({ id }) => id));
    for (const id of this.peers.keys()) if (!callerIds.has(id)) this.closePeer(id);
    for (const id of callerIds) if (!this.peers.has(id)) this.openPeer(id);
  }

  private setState(state: VoiceState, problem: string | null): void {
    const speaking = state === 'off' ? new Set<string>() : this.snapshot.speaking;
    this.publish({ state, problem, speaking });
    this.room.send({ type: 'voice', state });
  }

  private openPeer(id: string): Peer {
    const connection = new RTCPeerConnection({ iceServers: this.iceServers });
    const peer: Peer = {
      connection,
      audio: new Audio(),
      isMakingOffer: false,
      ignoresOffer: false,
    };
    this.peers.set(id, peer);
    peer.audio.autoplay = true;

    connection.onicecandidate = ({ candidate }) => {
      if (candidate) this.signal(id, { candidate: candidate.toJSON() });
    };
    connection.onnegotiationneeded = async () => {
      try {
        peer.isMakingOffer = true;
        await connection.setLocalDescription();
        if (connection.localDescription) {
          this.signal(id, { description: connection.localDescription.toJSON() });
        }
      } finally {
        peer.isMakingOffer = false;
      }
    };
    connection.onconnectionstatechange = () => {
      if (connection.connectionState === 'failed') connection.restartIce();
    };
    connection.ontrack = ({ track }) => {
      peer.audio.srcObject = new MediaStream([track]);
      void peer.audio.play().catch(() => undefined);
    };

    const track = this.microphone?.getAudioTracks()[0];
    if (track && this.microphone) connection.addTrack(track, this.microphone);
    else connection.addTransceiver('audio', { direction: 'recvonly' });
    return peer;
  }

  private async receive(from: string, { description, candidate }: Signal): Promise<void> {
    if (this.snapshot.state === 'off' || !this.view) return;
    const peer = this.peers.get(from) ?? this.openPeer(from);
    const { connection } = peer;
    const isPolite = this.view.youId < from;

    if (candidate) {
      await connection.addIceCandidate(candidate).catch((error: unknown) => {
        if (!peer.ignoresOffer) console.warn('Voice candidate was rejected', error);
      });
      return;
    }
    if (!description) return;
    const collides =
      description.type === 'offer' && (peer.isMakingOffer || connection.signalingState !== 'stable');
    peer.ignoresOffer = collides && !isPolite;
    if (peer.ignoresOffer) return;

    await connection.setRemoteDescription(description);
    if (description.type !== 'offer') return;
    await connection.setLocalDescription();
    if (connection.localDescription) {
      this.signal(from, { description: connection.localDescription.toJSON() });
    }
  }

  private signal(to: string, signal: Signal): void {
    this.room.send({ type: 'signal', to, data: JSON.stringify(signal) });
  }

  private closePeer(id: string): void {
    const peer = this.peers.get(id);
    if (!peer) return;
    peer.connection.close();
    peer.audio.srcObject = null;
    this.peers.delete(id);
  }

  private closePeers(): void {
    for (const id of [...this.peers.keys()]) this.closePeer(id);
  }

  private createMeter(stream: MediaStream): AnalyserNode {
    const context = gameAudio.getContext();
    const meter = context.createAnalyser();
    meter.fftSize = 2048;
    context.createMediaStreamSource(stream).connect(meter);
    return meter;
  }

  private measure(): void {
    const now = performance.now();
    if (this.view && this.snapshot.state === 'live' && isLoud(this.microphoneMeter)) {
      this.lastHeardAt.set(this.view.youId, now);
    }
    for (const [id, { connection }] of this.peers) {
      const isHeard = connection
        .getReceivers()
        .flatMap((receiver) => receiver.getSynchronizationSources())
        .some(({ audioLevel = 0 }) => audioLevel > SPEAKING_LEVEL);
      if (isHeard) this.lastHeardAt.set(id, now);
    }
    const speaking = new Set(
      [...this.lastHeardAt].filter(([, at]) => now - at < SPEAKING_HOLD_MS).map(([id]) => id),
    );
    const before = this.snapshot.speaking;
    if (speaking.size === before.size && [...speaking].every((id) => before.has(id))) return;
    this.publish({ ...this.snapshot, speaking });
  }

  private publish(snapshot: VoiceSnapshot): void {
    this.snapshot = snapshot;
    for (const listener of this.listeners) listener();
  }
}

function isLoud(meter: AnalyserNode | null): boolean {
  if (!meter) return false;
  const samples = new Float32Array(meter.fftSize);
  meter.getFloatTimeDomainData(samples);
  const energy = samples.reduce((sum, sample) => sum + sample * sample, 0) / samples.length;
  return Math.sqrt(energy) > SPEAKING_LEVEL;
}
