import type { TableSeats } from '../shared/protocol.ts';
import type { VoiceState } from '../shared/seating.ts';
import { gameAudio, type VoiceActivity } from './audio/gameAudio.ts';
import type { RoomConnection } from './roomConnection.ts';

export interface VoiceSnapshot {
  state: VoiceState;
  hasMicProblem: boolean;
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
  pendingSignals: Promise<void>;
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
  private snapshot: VoiceSnapshot = { state: 'off', hasMicProblem: false, speaking: new Set() };
  private iceServers: RTCIceServer[] = [];
  private microphone: MediaStream | null = null;
  private microphoneMeter: AnalyserNode | null = null;
  private hasMicProblem = false;
  private wasLiveBeforeDeafen = false;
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
      if (event.type === 'signal') this.receive(event.from, JSON.parse(event.data) as Signal);
    });
  }

  detach(): void {
    this.unsubscribe?.();
    this.leave();
  }

  async toggleMicrophone(): Promise<void> {
    const { state } = this.snapshot;
    if (state === 'off') {
      await this.openMicrophone();
      await this.connect();
      return;
    }
    if (!this.microphone) await this.openMicrophone();
    this.setDeafened(false);
    this.setMicrophoneEnabled(state !== 'live');
  }

  async toggleDeafen(): Promise<void> {
    const { state } = this.snapshot;
    if (state === 'off') {
      await this.connect();
      return;
    }
    if (state === 'deafened') {
      this.setDeafened(false);
      this.setMicrophoneEnabled(this.wasLiveBeforeDeafen);
      return;
    }
    this.wasLiveBeforeDeafen = state === 'live';
    this.setMicrophoneEnabled(false);
    this.setDeafened(true);
    this.setState('deafened');
  }

  private async openMicrophone(): Promise<void> {
    try {
      const microphone = await navigator.mediaDevices.getUserMedia({ audio: MICROPHONE });
      this.microphone = microphone;
      this.microphoneMeter = this.createMeter(microphone);
      this.hasMicProblem = false;
      for (const { connection } of this.peers.values()) {
        for (const track of microphone.getAudioTracks()) connection.addTrack(track, microphone);
      }
    } catch (error) {
      console.warn('The microphone is not available', error);
      this.hasMicProblem = true;
    }
  }

  private setMicrophoneEnabled(isEnabled: boolean): void {
    for (const track of this.microphone?.getAudioTracks() ?? []) track.enabled = isEnabled;
    this.setState(this.microphone && isEnabled ? 'live' : 'muted');
  }

  private setDeafened(isDeafened: boolean): void {
    for (const { audio } of this.peers.values()) audio.muted = isDeafened;
  }

  private async connect(): Promise<void> {
    this.iceServers = await this.room.fetchIceServers().catch((error: unknown) => {
      console.warn('Voice chat continues without relay servers', error);
      return [];
    });

    this.meterTimer = window.setInterval(() => this.measure(), METER_INTERVAL_MS);
    this.setState(this.microphone ? 'live' : 'muted');
  }

  leave(): void {
    if (this.snapshot.state === 'off') return;
    this.microphone?.getTracks().forEach((track) => track.stop());
    this.microphone = null;
    this.microphoneMeter = null;
    this.hasMicProblem = false;
    window.clearInterval(this.meterTimer);
    this.closePeers();
    this.setState('off');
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

  private setState(state: VoiceState): void {
    const speaking = state === 'off' ? new Set<string>() : this.snapshot.speaking;
    this.publish({ state, hasMicProblem: this.hasMicProblem, speaking });
    this.room.send({ type: 'voice', state });
  }

  private openPeer(id: string): Peer {
    const connection = new RTCPeerConnection({ iceServers: this.iceServers });
    const peer: Peer = {
      connection,
      audio: new Audio(),
      isMakingOffer: false,
      ignoresOffer: false,
      pendingSignals: Promise.resolve(),
    };
    this.peers.set(id, peer);
    peer.audio.autoplay = true;
    peer.audio.muted = this.snapshot.state === 'deafened';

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

  private receive(from: string, signal: Signal): void {
    if (this.snapshot.state === 'off' || !this.view) return;
    const peer = this.peers.get(from) ?? this.openPeer(from);
    const isPolite = this.view.youId < from;
    peer.pendingSignals = peer.pendingSignals
      .then(() => this.applySignal(from, peer, isPolite, signal))
      .catch((error: unknown) => console.warn('A voice signal could not be applied', error));
  }

  private async applySignal(
    from: string,
    peer: Peer,
    isPolite: boolean,
    { description, candidate }: Signal,
  ): Promise<void> {
    const { connection } = peer;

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

  private get activity(): VoiceActivity {
    const { state, speaking } = this.snapshot;
    if (state === 'off') return 'off';
    const isFriendSpeaking = [...speaking].some((id) => id !== this.view?.youId);
    return isFriendSpeaking && state !== 'deafened' ? 'speaking' : 'connected';
  }

  private publish(snapshot: VoiceSnapshot): void {
    this.snapshot = snapshot;
    gameAudio.setVoiceActivity(this.activity);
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
