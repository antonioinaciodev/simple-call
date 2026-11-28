import type { AudioSettings, VideoCodec } from './mesh';
import type { NoiseLevel } from './micChain';
import type { AudioOutputId } from './native';
import { audioPreset, type AudioPresetId } from './presets';
import type { ScreenPresetId } from './screen';

export interface Prefs {
  name: string;
  micOn: boolean;
  camOn: boolean;
  audioPreset: AudioPresetId;
  echoCancellation: boolean;
  // Barulho de fundo: deixar, o do navegador (normal) ou o RNNoise (forte).
  noise: NoiseLevel;
  autoGainControl: boolean;
  dtx: boolean;
  screenPreset: ScreenPresetId;
  shareAudio: boolean;
  // Chamava videoCodec com padrão H.264; o nome mudou pra todo mundo começar no automático.
  screenCodec: VideoCodec;
  // 'system' segue o tema do sistema (claro ou escuro).
  theme: 'dark' | 'light' | 'system';
  // Aparência: luz ambiente em volta da transmissão, anel em quem fala e animações da interface.
  ambient: boolean;
  speakingRing: boolean;
  motion: boolean;
  // Sons de entrar, sair e mutar; volume do áudio das transmissões (0 a 1).
  sounds: boolean;
  streamVolume: number;
  // Volume geral da call (vozes, transmissões e sons) e do seu mic, de 0 a 2 (200%).
  callVolume: number;
  micGain: number;
  // Dispositivos escolhidos nos ajustes; vazio = padrão do sistema.
  micId: string;
  camId: string;
  speakerId: string;
  // No app do celular: alto-falante, ouvido ou fone; vazio = o que o sistema escolher.
  mobileOutput: AudioOutputId | '';
  // App desktop: áudio da transmissão (só do jogo, PC inteiro menos a call, nenhum).
  desktopAudio: 'app' | 'system' | 'none';
}

export const DEFAULT_PREFS: Prefs = {
  name: '',
  micOn: true,
  camOn: false,
  audioPreset: 'voice',
  echoCancellation: true,
  noise: 'normal',
  autoGainControl: true,
  dtx: true,
  screenPreset: 'game',
  shareAudio: true,
  screenCodec: 'auto',
  theme: 'dark',
  ambient: true,
  speakingRing: true,
  motion: true,
  sounds: true,
  streamVolume: 1,
  callVolume: 1,
  micGain: 1,
  micId: '',
  camId: '',
  speakerId: '',
  mobileOutput: '',
  desktopAudio: 'app',
};

const KEY = 'simplecall:prefs';

// localStorage pode falhar (aba anônima, bloqueio de cookies): nesse caso só usamos os padrões.
export function loadPrefs(): Prefs {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return DEFAULT_PREFS;
    const saved = JSON.parse(raw);
    // Até a v0.7 era um liga/desliga (noiseSuppression).
    if (!saved.noise && saved.noiseSuppression === false) saved.noise = 'off';
    delete saved.noiseSuppression;
    return { ...DEFAULT_PREFS, ...saved };
  } catch {
    return DEFAULT_PREFS;
  }
}

export function savePrefs(prefs: Prefs) {
  try {
    localStorage.setItem(KEY, JSON.stringify(prefs));
  } catch {
    /* sem persistência, tudo bem */
  }
}

export function micConstraints(p: Prefs): MediaTrackConstraints {
  return {
    deviceId: p.micId ? { exact: p.micId } : undefined,
    echoCancellation: p.echoCancellation,
    // No "Forte" quem limpa é o RNNoise; os dois juntos deixam a voz abafada.
    noiseSuppression: p.noise === 'normal',
    autoGainControl: p.autoGainControl,
    channelCount: audioPreset(p.audioPreset).stereo ? 2 : 1,
  };
}

export function cameraConstraints(p: Prefs): MediaTrackConstraints {
  return {
    deviceId: p.camId ? { exact: p.camId } : undefined,
    width: { ideal: 1280 },
    height: { ideal: 720 },
    frameRate: { ideal: 30 },
  };
}

export function audioSettings(p: Prefs): AudioSettings {
  const q = audioPreset(p.audioPreset);
  return { maxBitrate: q.kbps * 1000, dtx: p.dtx, stereo: q.stereo };
}

export function micOptions(p: Prefs) {
  return { gain: p.micGain, noise: p.noise, stereo: audioPreset(p.audioPreset).stereo };
}
