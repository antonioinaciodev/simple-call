import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import type { SetPrefs } from '../App';
import { useSpeaking } from '../hooks/useSpeaking';
import { getIceServers, isNamedRoom } from '../lib/api';
import type { LogEntry } from '../lib/callLog';
import { startAppAudio } from '../lib/desktopAudio';
import { desktop, mobilePlatform, withCallAudio } from '../lib/native';
import { Mesh, type ChatMessage } from '../lib/mesh';
import { processMic, setMicGain } from '../lib/micChain';
import { audioSettings, cameraConstraints, micConstraints, micOptions, type Prefs } from '../lib/prefs';
import { screenPreset } from '../lib/screen';
import { playSound, setSoundOutput, type SoundKind } from '../lib/sounds';
import { useStreamVolumes, useVoiceVolumes } from '../lib/volumes';
import { Chat } from './Chat';
import { ControlBar } from './ControlBar';
import { CopyLinkButton } from './CopyLinkButton';
import { RemoteAudio } from './RemoteAudio';
import { Settings } from './Settings';
import { Stage } from './Stage';
import { Stats, type StatsTab } from './Stats';
import { ViewToggle, type WatchView } from './ViewToggle';

interface Props {
  room: string;
  // Nome da sala fixa ou o código da call rápida.
  title: string;
  prefs: Prefs;
  setPrefs: SetPrefs;
  // stayed: quem continuou na call depois que você saiu.
  onLeave: (reason?: string, stayed?: string[]) => void;
}

export type Panel = 'chat' | 'settings' | null;

// Ações de mídia usadas pela barra de controles e pelos ajustes.
export interface MediaActions {
  toggleMic: () => Promise<void>;
  // Desliga o som da call e o mic juntos; ao voltar, o mic volta como estava.
  toggleDeafen: () => Promise<void>;
  toggleCam: () => Promise<void>;
  // appAudio: no app desktop, o áudio do jogo vem à parte (sem as vozes da call).
  share: (opts?: { appAudio?: boolean }) => Promise<void>;
  stopShare: () => void;
  // Aplica ajustes novos na call; mic ou câmera são recapturados (dispositivo, cancelamento de eco...)
  // e trocados sem renegociar a conexão.
  applyPrefs: (next: Prefs, recapture: 'mic' | 'camera' | 'none') => Promise<void>;
}

const MAX_MESSAGES = 500;
const MAX_LOG = 500;

// Por que o áudio do jogo não foi junto (vem do app desktop).
const AUDIO_ERRORS: Record<string, string> = {
  'no-process': 'Não deu pra achar o programa dessa janela. A tela vai sem som; tente "PC inteiro".',
  missing: 'Esta instalação do app não tem a captura de áudio. A tela vai sem som.',
};

async function capture(kind: 'audio' | 'video', constraints: MediaTrackConstraints) {
  const stream = await navigator.mediaDevices.getUserMedia({ [kind]: constraints });
  return kind === 'audio' ? stream.getAudioTracks()[0] : stream.getVideoTracks()[0];
}

// O que dizer quando o mic não abre. Bloqueado de vez, o pedido não aparece mais: aí só
// resta mostrar onde liberar, que muda no navegador, no app do PC e no do celular.
function micError(e: unknown) {
  const name = e instanceof DOMException ? e.name : '';
  if (name === 'NotAllowedError') {
    if (mobilePlatform) return 'O microfone está bloqueado pro app. Libere em Configurações > Apps > Simple Call > Permissões.';
    if (desktop) return 'O Windows está bloqueando o microfone. Libere em Configurações > Privacidade > Microfone.';
    return 'O navegador bloqueou o microfone. Libere no cadeado ao lado do endereço e toque no mic de novo.';
  }
  if (name === 'NotFoundError') return 'Nenhum microfone encontrado.';
  if (name === 'NotReadableError') return 'O microfone está sendo usado por outro programa.';
  return 'Não deu pra acessar o microfone.';
}

// Mic já com o volume e a supressão escolhidos nos ajustes (veja micChain).
async function captureMic(p: Prefs) {
  return processMic(await capture('audio', micConstraints(p)), micOptions(p));
}

export function Call({ room, title, prefs, setPrefs, onLeave }: Props) {
  const [mesh, setMesh] = useState<Mesh | null>(null);
  const [, rerender] = useReducer((n: number) => n + 1, 0);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');
  const [panel, setPanel] = useState<Panel>(null);
  const panelRef = useRef<Panel>(null);
  panelRef.current = panel;
  const [showStats, setShowStats] = useState(false);
  const [statsTab, setStatsTab] = useState<StatsTab>('connection');
  const [log, setLog] = useState<LogEntry[]>([]);
  const logId = useRef(0);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const prefsRef = useRef(prefs);
  prefsRef.current = prefs;
  const onLeaveRef = useRef(onLeave);
  onLeaveRef.current = onLeave;
  const volumes = useVoiceVolumes();
  const streamVolumes = useStreamVolumes();
  const [view, setView] = useState<WatchView>('grid');
  const meshRef = useRef<Mesh | null>(null);
  meshRef.current = mesh;
  // Se o mic estava ligado quando o som da call foi desligado.
  const micBeforeDeafen = useRef(false);

  // Sons dos outros um pouco mais baixos que os seus; com o som da call desligado, nenhum.
  const sound = useCallback((kind: SoundKind, mine = false) => {
    if (!prefsRef.current.sounds) return;
    if (!mine && meshRef.current?.deafened) return;
    playSound(kind, (mine ? 1 : 0.7) * prefsRef.current.callVolume);
  }, []);

  useEffect(() => setSoundOutput(prefs.speakerId), [prefs.speakerId]);

  // No app do celular: mantém a call viva com o app em segundo plano e usa a saída de áudio escolhida.
  useEffect(() => {
    void withCallAudio(async (plugin) => {
      await plugin.startCall();
      const output = prefsRef.current.mobileOutput;
      if (output) await plugin.setOutput({ id: output });
    }).catch(() => {});
    return () => void withCallAudio((plugin) => plugin.endCall()).catch(() => {});
  }, []);

  const toastTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const flash = useCallback((msg: string) => {
    setToast(msg);
    clearTimeout(toastTimer.current);
    // Instrução comprida (onde liberar o mic) fica mais tempo na tela.
    toastTimer.current = setTimeout(() => setToast(''), msg.length > 60 ? 8000 : 4000);
  }, []);

  useEffect(() => {
    let m: Mesh | null = null;
    let cancelled = false;
    const p = prefsRef.current;
    getIceServers()
      .then(async (iceServers) => {
        if (cancelled) return;
        m = new Mesh({
          room,
          name: p.name.trim(),
          iceServers,
          codec: p.screenCodec,
          audio: audioSettings(p),
          onChange: rerender,
          onChat: (msg) => {
            setMessages((prev) => [...prev, msg].slice(-MAX_MESSAGES));
            // Com o chat aberto a mensagem já aparece na tela: som só com ele fechado.
            if (!msg.isLocal && panelRef.current !== 'chat') sound('message');
          },
          onPeerEvent: (e) => sound(e),
          onLog: (e) => {
            const entry = { ...e, id: logId.current++, at: Date.now() };
            setLog((prev) => [...prev, entry].slice(-MAX_LOG));
          },
          onClose: (reason) => onLeaveRef.current(reason),
        });
        setMesh(m);
        // Mic e câmera em paralelo; se um falhar (permissão negada), o outro segue.
        const [mic, cam] = await Promise.allSettled([
          p.micOn ? captureMic(p) : null,
          p.camOn ? capture('video', cameraConstraints(p)) : null,
        ]);
        if (cancelled) return;
        if (mic.status === 'fulfilled') m.setMic(mic.value, true);
        else flash(micError(mic.reason));
        if (cam.status === 'fulfilled') m.setCamera(cam.value, true);
        else flash('Não deu pra acessar a câmera.');
      })
      .catch((e: Error) => !cancelled && setError(`Não foi possível conectar: ${e.message}`));
    return () => {
      cancelled = true;
      m?.leave();
    };
    // Conecta uma vez por entrada na call.
  }, [room, flash, sound]);

  const actions = useMemo<MediaActions | null>(() => {
    if (!mesh) return null;
    const run = async (fn: () => Promise<unknown> | unknown, fail: string | ((e: unknown) => string)) => {
      try {
        await fn();
      } catch (e) {
        if (typeof fail === 'function') return flash(fail(e));
        // Cancelar o seletor de tela do navegador não é erro.
        if (e instanceof Error && e.name === 'NotAllowedError' && fail.includes('tela')) return;
        flash(fail);
      }
    };
    return {
      toggleMic: () =>
        run(async () => {
          const on = !mesh.mic;
          const track = on ? await captureMic(prefsRef.current) : null;
          // Só depois de abrir: se o mic estiver bloqueado, a próxima call não tenta de novo.
          setPrefs({ micOn: on });
          // Ligar o mic com o som da call desligado religa o som também, como no Discord.
          if (on && mesh.deafened) {
            mesh.setDeafened(false, track);
            sound('undeafen', true);
          } else {
            mesh.setMic(track);
            sound(on ? 'unmute' : 'mute', true);
          }
        }, micError),
      toggleDeafen: () =>
        run(async () => {
          if (!mesh.deafened) {
            micBeforeDeafen.current = !!mesh.mic;
            mesh.setDeafened(true, null);
            sound('deafen', true);
          } else {
            const track = micBeforeDeafen.current ? await captureMic(prefsRef.current) : null;
            mesh.setDeafened(false, track);
            sound('undeafen', true);
          }
        }, micError),
      toggleCam: () =>
        run(async () => {
          const on = !mesh.camera;
          setPrefs({ camOn: on });
          mesh.setCamera(on ? await capture('video', cameraConstraints(prefsRef.current)) : null);
          sound(on ? 'camOn' : 'camOff', true);
        }, 'Não deu pra acessar a câmera.'),
      share: (opts) =>
        run(async () => {
          const p = prefsRef.current;
          const preset = screenPreset(p.screenPreset);
          // No app desktop novo o getDisplayMedia só pega a imagem; o áudio vem do app.
          const viaApp = !!desktop?.startAudio;
          const { audioError } = await mesh.startScreen(
            preset,
            viaApp ? false : p.shareAudio,
            opts?.appAudio ? startAppAudio : undefined,
          );
          sound('shareOn', true);
          if (audioError) flash(AUDIO_ERRORS[audioError] ?? 'Não deu pra pegar o áudio do jogo. A tela vai sem som.');
        }, 'Não deu pra transmitir a tela.'),
      stopShare: () => {
        mesh.stopScreen();
        sound('shareOff', true);
      },
      applyPrefs: (next, recapture) =>
        run(async () => {
          mesh.setAudio(audioSettings(next));
          mesh.setCodec(next.screenCodec);
          setMicGain(next.micGain);
          if (recapture === 'mic' && mesh.mic) mesh.setMic(await captureMic(next));
          if (recapture === 'camera' && mesh.camera) mesh.setCamera(await capture('video', cameraConstraints(next)));
        }, 'Não deu pra aplicar o ajuste.'),
    };
  }, [mesh, setPrefs, flash, sound]);

  const speaking = useSpeaking(mesh);

  // Voltou a ter uma transmissão só (ou nenhuma): a próxima vez começa na grade de novo.
  const manyStreams = (mesh?.openStreams.length ?? 0) > 1;
  useEffect(() => {
    if (!manyStreams) setView('grid');
  }, [manyStreams]);

  const [seen, setSeen] = useState(0);
  useEffect(() => {
    if (panel === 'chat') setSeen(messages.length);
  }, [panel, messages.length]);
  const unread = panel !== 'chat' && messages.length > seen;

  if (error) {
    return (
      <div className="center-page">
        <div className="home">
          <h1>Ops.</h1>
          <p className="muted">{error}</p>
          <button className="btn" onClick={() => onLeave()}>
            Voltar
          </button>
        </div>
      </div>
    );
  }

  if (!mesh || !actions) return <div className="center-page muted">Conectando…</div>;

  const peers = [...mesh.peers.values()];
  const leave = () => onLeave(undefined, peers.map((p) => p.name));
  // Um ponto por pessoa na call; acende quem está falando.
  const dots = ['local', ...peers.map((p) => p.id)];

  return (
    <div className={`call ${panel ? `with-panel panel-${panel}` : ''}`}>
      <header className="call-top">
        <div className="call-title">
          <span className={isNamedRoom(room) ? 'room-title' : 'code'}>{title}</span>
          <span className="call-meta">
            <span className="pdots" aria-hidden>
              {dots.map((id) => (
                <i key={id} className={speaking.has(id) ? 'on' : ''} />
              ))}
            </span>
            {dots.length} na call
            {mesh.serverDown && <span className="server-down">· reconectando ao servidor…</span>}
          </span>
        </div>
        {manyStreams && <ViewToggle view={view} setView={setView} />}
        <CopyLinkButton label="Convidar" onCopy={() => sound('tap', true)} />
      </header>
      <main className="stage-wrap">
        <Stage
          mesh={mesh}
          speaking={speaking}
          voiceVolume={volumes.get}
          setVoiceVolume={volumes.set}
          streamVolume={streamVolumes.get}
          setStreamVolume={streamVolumes.set}
          view={view}
          setView={setView}
          ambient={prefs.ambient}
        />
        {showStats && <Stats peers={peers} log={log} tab={statsTab} setTab={setStatsTab} />}
      </main>
      {panel && (
        <aside className="panel">
          {panel === 'chat' ? (
            <Chat messages={messages} send={(text) => mesh.sendChat(text)} onClose={() => setPanel(null)} />
          ) : (
            <Settings prefs={prefs} setPrefs={setPrefs} actions={actions} mic={mesh.mic} onClose={() => setPanel(null)} />
          )}
        </aside>
      )}
      <ControlBar
        mesh={mesh}
        actions={actions}
        prefs={prefs}
        setPrefs={setPrefs}
        panel={panel}
        setPanel={setPanel}
        unread={unread}
        showStats={showStats}
        toggleStats={() => setShowStats((s) => !s)}
        onLeave={leave}
        toast={toast}
        tap={() => sound('tap', true)}
      />
      {peers.map((p) => (
        <RemoteAudio
          key={p.id}
          mesh={mesh}
          peer={p}
          speakerId={prefs.speakerId}
          voiceVolume={volumes.get(p.name) * prefs.callVolume}
          streamVolume={streamVolumes.get(p.name) * prefs.callVolume}
          deafened={mesh.deafened}
        />
      ))}
    </div>
  );
}
