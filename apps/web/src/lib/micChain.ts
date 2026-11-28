// Caminho do seu microfone até a call. No caso comum (volume em 100% e supressão do próprio
// navegador) a faixa do mic vai direto, sem passar por nada: latência e CPU zero.
// Com volume diferente ou supressão "Forte", o som passa pelo Web Audio:
//   mic → RNNoise (opcional) → ganho → faixa nova que vai pra call.
// O RNNoise é uma rede neural pequena (a mesma do Jitsi) que roda no próprio aparelho, em
// blocos de 10 ms. Os arquivos dele (~150 KB) só baixam na primeira vez que alguém escolhe "Forte".

export type NoiseLevel = 'off' | 'normal' | 'strong';

// O RNNoise só funciona a 48 kHz; o navegador converte o mic pra essa taxa sozinho.
const SAMPLE_RATE = 48000;

// Dois contextos: o do RNNoise a 48 kHz e um na taxa do aparelho, pra quando só o volume muda
// (o Firefox não mistura taxas diferentes e daria erro com o mic).
const contexts: Partial<Record<'rnnoise' | 'plain', AudioContext>> = {};
let rnnoiseReady: Promise<ArrayBuffer> | null = null;
// Ganho da faixa que está na call agora, pra mexer no volume sem recapturar o mic.
let liveGain: GainNode | null = null;

function context(kind: 'rnnoise' | 'plain') {
  const ctx = (contexts[kind] ??= new AudioContext(
    kind === 'rnnoise' ? { sampleRate: SAMPLE_RATE, latencyHint: 'interactive' } : { latencyHint: 'interactive' },
  ));
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

async function rnnoiseNode(ac: AudioContext, channels: number) {
  const lib = await import('@sapphi-red/web-noise-suppressor');
  rnnoiseReady ??= (async () => {
    const [{ default: worklet }, { default: url }, { default: simdUrl }] = await Promise.all([
      import('@sapphi-red/web-noise-suppressor/rnnoiseWorklet.js?url'),
      import('@sapphi-red/web-noise-suppressor/rnnoise.wasm?url'),
      import('@sapphi-red/web-noise-suppressor/rnnoise_simd.wasm?url'),
    ]);
    const [wasm] = await Promise.all([lib.loadRnnoise({ url, simdUrl }), ac.audioWorklet.addModule(worklet)]);
    return wasm;
  })();
  // Se falhar (sem rede, por exemplo), a próxima tentativa começa do zero.
  const wasmBinary = await rnnoiseReady.catch((e) => {
    rnnoiseReady = null;
    throw e;
  });
  return new lib.RnnoiseWorkletNode(ac, { wasmBinary, maxChannels: channels });
}

// Se a faixa que vai pra call passa pelo Web Audio (dá pra mudar o volume na hora).
export const micChainActive = () => liveGain !== null;

export function setMicGain(gain: number) {
  if (liveGain) liveGain.gain.setTargetAtTime(gain, liveGain.context.currentTime, 0.02);
}

type MicOptions = { gain: number; noise: NoiseLevel; stereo: boolean };

// Recebe a faixa crua do getUserMedia e devolve a que vai pra call. Parar a devolvida (trocar
// de mic, sair da call) também para a crua e desmonta o caminho. Se algo falhar no caminho, o
// mic segue cru: melhor sem filtro do que sem voz.
export async function processMic(raw: MediaStreamTrack, opts: MicOptions) {
  if (opts.gain === 1 && opts.noise !== 'strong') {
    liveGain = null;
    return raw;
  }
  try {
    return await build(raw, opts);
  } catch (e) {
    console.warn('Não deu pra montar o caminho do mic; ele vai sem volume nem filtro.', e);
    liveGain = null;
    return raw;
  }
}

async function build(raw: MediaStreamTrack, opts: MicOptions) {
  const strong = opts.noise === 'strong';
  const ac = context(strong ? 'rnnoise' : 'plain');
  const channels = opts.stereo ? 2 : 1;
  const source = ac.createMediaStreamSource(new MediaStream([raw]));
  const gain = ac.createGain();
  gain.gain.value = opts.gain;
  const dest = ac.createMediaStreamDestination();
  dest.channelCount = channels;

  let rnnoise: Awaited<ReturnType<typeof rnnoiseNode>> | null = null;
  if (strong) {
    try {
      rnnoise = await rnnoiseNode(ac, channels);
    } catch (e) {
      console.warn('RNNoise não carregou; seguindo sem ele.', e);
    }
  }
  if (rnnoise) source.connect(rnnoise).connect(gain);
  else source.connect(gain);
  gain.connect(dest);

  const out = dest.stream.getAudioTracks()[0];
  const stop = out.stop.bind(out);
  out.stop = () => {
    stop();
    raw.stop();
    source.disconnect();
    rnnoise?.disconnect();
    rnnoise?.destroy();
    gain.disconnect();
    if (liveGain === gain) liveGain = null;
  };
  // Mic desconectado: a faixa da call acaba junto.
  raw.addEventListener('ended', () => out.stop());
  liveGain = gain;
  return out;
}
