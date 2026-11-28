import { X } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useMicLevel } from '../hooks/useMicLevel';
import { micChainActive, setMicGain, type NoiseLevel } from '../lib/micChain';
import type { SetPrefs } from '../App';
import { mobilePlatform, withCallAudio, type AudioOutput, type AudioOutputId } from '../lib/native';
import type { Prefs } from '../lib/prefs';
import { AUDIO_PRESETS, CODECS } from '../lib/presets';
import type { MediaActions } from './Call';

interface Props {
  prefs: Prefs;
  setPrefs: SetPrefs;
  actions: MediaActions;
  // O seu mic na call agora (com o volume aplicado), pro medidor.
  mic: MediaStreamTrack | null;
  onClose: () => void;
}

function useDevices() {
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  useEffect(() => {
    const load = () => navigator.mediaDevices.enumerateDevices().then(setDevices, () => {});
    load();
    navigator.mediaDevices.addEventListener('devicechange', load);
    return () => navigator.mediaDevices.removeEventListener('devicechange', load);
  }, []);
  return devices;
}

function DeviceSelect({
  devices,
  kind,
  label,
  value,
  onChange,
}: {
  devices: MediaDeviceInfo[];
  kind: MediaDeviceKind;
  label: string;
  value: string;
  onChange: (id: string) => void;
}) {
  const list = devices.filter((d) => d.kind === kind && d.deviceId);
  if (list.length === 0) return null;
  return (
    <label className="field">
      <span>{label}</span>
      <select className="input" value={list.some((d) => d.deviceId === value) ? value : ''} onChange={(e) => onChange(e.target.value)}>
        <option value="">Padrão do sistema</option>
        {list.map((d) => (
          <option key={d.deviceId} value={d.deviceId}>
            {d.label || 'Dispositivo sem nome'}
          </option>
        ))}
      </select>
    </label>
  );
}

// Saída do som no app do celular: alto-falante, ouvido (como numa ligação) ou fone.
function MobileOutputSelect({ value, onChange }: { value: AudioOutputId | ''; onChange: (id: AudioOutputId) => void }) {
  const [outputs, setOutputs] = useState<AudioOutput[]>([]);
  const [current, setCurrent] = useState<AudioOutputId | null>(null);
  useEffect(() => {
    let alive = true;
    let remove: (() => Promise<void>) | undefined;
    void withCallAudio(async (plugin) => {
      const load = () =>
        plugin.getOutputs().then((r) => {
          if (!alive) return;
          setOutputs(r.outputs);
          setCurrent(r.current);
        });
      await load();
      const handle = await plugin.addListener('outputsChanged', () => void load().catch(() => {}));
      if (alive) remove = () => handle.remove();
      else await handle.remove();
    }).catch(() => {});
    return () => {
      alive = false;
      void remove?.();
    };
  }, []);
  if (outputs.length < 2) return null;
  const selected = outputs.some((o) => o.id === value) ? value : (current ?? '');
  return (
    <label className="field">
      <span>Saída de áudio</span>
      <select
        className="input"
        value={selected}
        onChange={(e) => {
          const id = e.target.value as AudioOutputId;
          setCurrent(id);
          onChange(id);
        }}
      >
        {outputs.map((o) => (
          <option key={o.id} value={o.id}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

// Liga e desliga. tech: o nome técnico, menor, pra quem procura por ele.
function Toggle({
  label,
  hint,
  tech,
  checked,
  onChange,
}: {
  label: string;
  hint: string;
  tech?: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label className="switch-row">
      <span>
        {label}
        <small>
          {hint}
          {tech && <span className="tech"> · {tech}</span>}
        </small>
      </span>
      <input type="checkbox" role="switch" className="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} />
    </label>
  );
}

// Volume de 0 a 200%, com o número ao lado do nome.
function Slider({ label, value, onChange, children }: { label: string; value: number; onChange: (v: number) => void; children?: ReactNode }) {
  const pct = Math.round(value * 100);
  return (
    <label className="slider-row">
      <span className="slider-head">
        {label}
        <span className="muted">{pct}%</span>
      </span>
      <input type="range" min={0} max={200} step={5} value={pct} onChange={(e) => onChange(Number(e.target.value) / 100)} />
      {children}
    </label>
  );
}

const NOISE: { id: NoiseLevel; label: string }[] = [
  { id: 'off', label: 'Deixar' },
  { id: 'normal', label: 'Normal' },
  { id: 'strong', label: 'Forte' },
];

const NOISE_HINT: Record<NoiseLevel, string> = {
  off: 'Sem filtro: o som do jeito que o mic pega. Bom pra música e microfone bom.',
  normal: 'O filtro do próprio navegador. Corta ventilador e barulho constante.',
  strong: 'Uma IA pequena (RNNoise) roda no seu aparelho e corta também teclado, cachorro e conversa ao fundo.',
};

type Tab = 'audio' | 'stream' | 'look';
const TABS: { id: Tab; label: string }[] = [
  { id: 'audio', label: 'Áudio' },
  { id: 'stream', label: 'Transmissão' },
  { id: 'look', label: 'Aparência' },
];

export function Settings({ prefs, setPrefs, actions, mic, onClose }: Props) {
  const devices = useDevices();
  const meterRef = useMicLevel<HTMLSpanElement>(mic);
  const gainTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [applying, setApplying] = useState(false);
  const [tab, setTab] = useState<Tab>('audio');

  async function update(patch: Partial<Prefs>, recapture: 'mic' | 'camera' | 'none' = 'none') {
    setPrefs(patch);
    setApplying(true);
    await actions.applyPrefs({ ...prefs, ...patch }, recapture);
    setApplying(false);
  }

  // Volume do mic: com o caminho do Web Audio montado muda na hora; senão (estava em 100%)
  // o mic é reaberto uma vez, quando você para de arrastar.
  function changeMicGain(v: number) {
    setPrefs({ micGain: v });
    clearTimeout(gainTimer.current);
    if (micChainActive()) setMicGain(v);
    else gainTimer.current = setTimeout(() => void update({ micGain: v }, 'mic'), 300);
  }

  return (
    <div className="panel-inner">
      <div className="panel-head">
        <h2>Ajustes {applying && <span className="muted small">aplicando…</span>}</h2>
        <button className="icon-btn small ghost" onClick={onClose} aria-label="Fechar ajustes">
          <X size={16} />
        </button>
      </div>
      <div className="tabs" role="tablist" aria-label="Ajustes">
        {TABS.map((t) => (
          <button key={t.id} role="tab" aria-selected={tab === t.id} className={tab === t.id ? 'selected' : ''} onClick={() => setTab(t.id)}>
            {t.label}
          </button>
        ))}
      </div>
      <div className="settings" role="tabpanel">
        {tab === 'audio' && (
          <>
            <section>
              <h3>Dispositivos</h3>
              <DeviceSelect devices={devices} kind="audioinput" label="Microfone" value={prefs.micId} onChange={(id) => update({ micId: id }, 'mic')} />
              {mobilePlatform ? (
                <MobileOutputSelect
                  value={prefs.mobileOutput}
                  onChange={(id) => {
                    setPrefs({ mobileOutput: id });
                    void withCallAudio((p) => p.setOutput({ id })).catch(() => {});
                  }}
                />
              ) : (
                <DeviceSelect devices={devices} kind="audiooutput" label="Saída de áudio" value={prefs.speakerId} onChange={(id) => setPrefs({ speakerId: id })} />
              )}
              <DeviceSelect devices={devices} kind="videoinput" label="Câmera" value={prefs.camId} onChange={(id) => update({ camId: id }, 'camera')} />
            </section>

            <section>
              <h3>Volume</h3>
              <Slider label="Volume da call" value={prefs.callVolume} onChange={(v) => setPrefs({ callVolume: v })} />
              <Slider label="Volume do seu microfone" value={prefs.micGain} onChange={changeMicGain}>
                <span className="mic-level" ref={meterRef} aria-hidden>
                  <span className="mic-meter-bar" />
                </span>
              </Slider>
              <p className="option-hint">O da call vale pra todas as vozes, transmissões e sons juntos, por cima do volume de cada pessoa.</p>
            </section>

            <section>
              <h3>Barulho de fundo</h3>
              <div className="segmented">
                {NOISE.map(({ id, label }) => (
                  <button key={id} className={prefs.noise === id ? 'selected' : ''} onClick={() => update({ noise: id }, 'mic')}>
                    {label}
                  </button>
                ))}
              </div>
              <p className="option-hint">{NOISE_HINT[prefs.noise]}</p>
            </section>

            <section>
              <h3>Qualidade da sua voz</h3>
              <div className="options">
                {AUDIO_PRESETS.map((q) => (
                  <label key={q.id} className={`option ${prefs.audioPreset === q.id ? 'selected' : ''}`}>
                    <input
                      type="radio"
                      name="audio-preset"
                      checked={prefs.audioPreset === q.id}
                      onChange={() => update({ audioPreset: q.id }, 'mic')}
                    />
                    <span className="option-main">{q.label}</span>
                    <span className="option-hint">
                      {q.kbps} kbps{q.stereo ? ' · estéreo' : ''}
                    </span>
                  </label>
                ))}
              </div>
            </section>

            <section>
              <h3>Microfone</h3>
              <Toggle
                label="Eco"
                hint="Desligue se usa fone e quer o som mais natural."
                tech="cancelamento de eco"
                checked={prefs.echoCancellation}
                onChange={(v) => update({ echoCancellation: v }, 'mic')}
              />
              <Toggle
                label="Volume automático"
                hint="Ajusta o volume do mic sozinho."
                tech="ganho automático"
                checked={prefs.autoGainControl}
                onChange={(v) => update({ autoGainControl: v }, 'mic')}
              />
              <Toggle
                label="Economizar no silêncio"
                hint="Não envia nada enquanto você está calado."
                tech="DTX"
                checked={prefs.dtx}
                onChange={(v) => update({ dtx: v })}
              />
            </section>

            <section>
              <h3>Sons</h3>
              <Toggle
                label="Sons da call"
                hint="Quando alguém entra, sai, muta, transmite ou manda mensagem, e um toque leve nos botões."
                checked={prefs.sounds}
                onChange={(v) => setPrefs({ sounds: v })}
              />
            </section>
          </>
        )}

        {tab === 'stream' && (
          <section>
            <h3>Formato do vídeo</h3>
            <div className="options">
              {CODECS.map((c) => (
                <label key={c.id} className={`option ${prefs.screenCodec === c.id ? 'selected' : ''}`}>
                  <input type="radio" name="codec" checked={prefs.screenCodec === c.id} onChange={() => update({ screenCodec: c.id })} />
                  <span className="option-main">{c.label}</span>
                  <span className="option-hint">{c.hint}</span>
                </label>
              ))}
            </div>
            <p className="option-hint">O codec da transmissão. Vale na próxima vez que você transmitir.</p>
          </section>
        )}

        {tab === 'look' && (
          <>
            <section>
              <h3>Tema</h3>
              <div className="segmented">
                {(
                  [
                    ['dark', 'Escuro'],
                    ['light', 'Claro'],
                    ['system', 'Do sistema'],
                  ] as const
                ).map(([id, label]) => (
                  <button key={id} className={prefs.theme === id ? 'selected' : ''} onClick={() => setPrefs({ theme: id })}>
                    {label}
                  </button>
                ))}
              </div>
            </section>
            <section>
              <h3>Efeitos</h3>
              <Toggle
                label="Luz ambiente na transmissão"
                hint="As cores do jogo vazam de leve em volta da tela."
                checked={prefs.ambient}
                onChange={(v) => setPrefs({ ambient: v })}
              />
              <Toggle
                label="Destacar quem fala"
                hint="Anel pulsando em volta de quem está falando."
                checked={prefs.speakingRing}
                onChange={(v) => setPrefs({ speakingRing: v })}
              />
              <Toggle
                label="Animações"
                hint="Desligue em PC ou celular mais fraco."
                checked={prefs.motion}
                onChange={(v) => setPrefs({ motion: v })}
              />
            </section>
          </>
        )}
      </div>
    </div>
  );
}
