import {
  Activity,
  HeadphoneOff,
  Headphones,
  MessageSquare,
  Mic,
  MicOff,
  MonitorOff,
  MonitorUp,
  MoreHorizontal,
  PhoneOff,
  Settings as SettingsIcon,
  Video,
  VideoOff,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import type { SetPrefs } from '../App';
import type { Mesh } from '../lib/mesh';
import { desktop } from '../lib/native';
import type { Prefs } from '../lib/prefs';
import type { MediaActions, Panel } from './Call';
import { ShareMenu } from './ShareMenu';
import { SourcePicker } from './SourcePicker';

interface Props {
  mesh: Mesh;
  actions: MediaActions;
  prefs: Prefs;
  setPrefs: SetPrefs;
  panel: Panel;
  setPanel: (p: Panel) => void;
  unread: boolean;
  showStats: boolean;
  toggleStats: () => void;
  onLeave: () => void;
  toast: string;
  // Som curtinho de clique (os botões que já têm som próprio não usam).
  tap: () => void;
}

// Celular (navegador ou app) não tem como transmitir a tela: o botão nem aparece.
const canShareScreen = typeof navigator.mediaDevices?.getDisplayMedia === 'function';

const isTyping = (el: EventTarget | null) =>
  el instanceof HTMLElement && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable);

export function ControlBar({ mesh, actions, prefs, setPrefs, panel, setPanel, unread, showStats, toggleStats, onLeave, toast, tap }: Props) {
  const [shareOpen, setShareOpen] = useState(false);
  // No app desktop a tela ou janela é escolhida no seletor do próprio app.
  const [pickerOpen, setPickerOpen] = useState(false);
  // Celular: estatísticas e ajustes ficam num menu "mais", pra barra caber numa linha só.
  const [moreOpen, setMoreOpen] = useState(false);
  const { toggleMic, toggleDeafen, toggleCam, share, stopShare } = actions;
  const isMicrophoneEnabled = !!mesh.mic;
  const isDeafened = mesh.deafened;
  const isCameraEnabled = !!mesh.camera;
  const isScreenShareEnabled = !!mesh.screen;

  const togglePanel = (p: Exclude<Panel, null>) => {
    tap();
    setPanel(panel === p ? null : p);
  };

  // Atalhos: M mic, D som da call, V câmera, S tela, C chat. Ignorados enquanto digita.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isTyping(e.target) || e.ctrlKey || e.metaKey || e.altKey) return;
      const k = e.key.toLowerCase();
      if (k === 'm') toggleMic();
      else if (k === 'd') toggleDeafen();
      else if (k === 'v') toggleCam();
      else if (k === 's' && canShareScreen) isScreenShareEnabled ? stopShare() : setShareOpen((o) => !o);
      else if (k === 'c') togglePanel('chat');
      else if (k === 'escape') {
        setShareOpen(false);
        setMoreOpen(false);
      }
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  });

  return (
    <footer className="controls">
      <div className="controls-side">
        {mesh.screenPreset && <span className="muted small live-tag">AO VIVO · {mesh.screenPreset.label}</span>}
      </div>

      <div className="controls-main dock">
        <button
          className={`icon-btn ctl-mic ${isMicrophoneEnabled ? 'accent' : 'off'}`}
          onClick={toggleMic}
          title={`${isMicrophoneEnabled ? 'Desligar' : 'Ligar'} microfone (M)`}
          aria-pressed={isMicrophoneEnabled}
        >
          {isMicrophoneEnabled ? <Mic size={20} /> : <MicOff size={20} />}
        </button>
        <button
          className={`icon-btn ctl-deafen ${isDeafened ? 'off' : ''}`}
          onClick={toggleDeafen}
          title={`${isDeafened ? 'Ligar' : 'Desligar'} o som da call (D)`}
          aria-pressed={isDeafened}
        >
          {isDeafened ? <HeadphoneOff size={20} /> : <Headphones size={20} />}
        </button>
        <button
          className={`icon-btn ctl-cam ${isCameraEnabled ? 'active' : ''}`}
          onClick={toggleCam}
          title={`${isCameraEnabled ? 'Desligar' : 'Ligar'} câmera (V)`}
          aria-pressed={isCameraEnabled}
        >
          {isCameraEnabled ? <Video size={20} /> : <VideoOff size={20} />}
        </button>
        {canShareScreen && (
          <div className="popover-anchor ctl-share">
            <button
              className={`icon-btn ${isScreenShareEnabled ? 'active' : ''}`}
              onClick={() => {
                if (isScreenShareEnabled) return stopShare();
                tap();
                setShareOpen((o) => !o);
              }}
              title={isScreenShareEnabled ? 'Parar transmissão (S)' : 'Transmitir tela (S)'}
              aria-pressed={isScreenShareEnabled}
            >
              {isScreenShareEnabled ? <MonitorOff size={20} /> : <MonitorUp size={20} />}
            </button>
            {shareOpen && !isScreenShareEnabled && (
              <ShareMenu
                prefs={prefs}
                setPrefs={setPrefs}
                onClose={() => setShareOpen(false)}
                onStart={() => {
                  setShareOpen(false);
                  if (desktop) setPickerOpen(true);
                  else void share();
                }}
              />
            )}
          </div>
        )}
        <button className="icon-btn leave ctl-leave" onClick={onLeave} title="Sair da call">
          <PhoneOff size={20} />
        </button>
      </div>

      <div className="controls-side right">
        <button
          className={`icon-btn small desk-only ${showStats ? 'active' : ''}`}
          onClick={() => {
            tap();
            toggleStats();
          }}
          title="Estatísticas da conexão"
          aria-pressed={showStats}
        >
          <Activity size={18} />
        </button>
        <button
          className={`icon-btn small ctl-chat ${panel === 'chat' ? 'active' : ''}`}
          onClick={() => togglePanel('chat')}
          title="Chat (C)"
          aria-pressed={panel === 'chat'}
        >
          <MessageSquare size={18} />
          {unread && <span className="badge" aria-label="Mensagens novas" />}
        </button>
        <button
          className={`icon-btn small desk-only ${panel === 'settings' ? 'active' : ''}`}
          onClick={() => togglePanel('settings')}
          title="Ajustes"
          aria-pressed={panel === 'settings'}
        >
          <SettingsIcon size={18} />
        </button>
        <div className="popover-anchor ctl-more">
          <button
            className={`icon-btn small ${moreOpen || panel === 'settings' || showStats ? 'active' : ''}`}
            onClick={() => {
              tap();
              setMoreOpen((o) => !o);
            }}
            title="Mais"
            aria-expanded={moreOpen}
          >
            <MoreHorizontal size={18} />
          </button>
          {moreOpen && (
            <div className="popover menu" role="menu">
              <button
                role="menuitem"
                className={showStats ? 'selected' : ''}
                onClick={() => {
                  setMoreOpen(false);
                  toggleStats();
                }}
              >
                <Activity size={16} /> Estatísticas da conexão
              </button>
              <button
                role="menuitem"
                className={panel === 'settings' ? 'selected' : ''}
                onClick={() => {
                  setMoreOpen(false);
                  setPanel(panel === 'settings' ? null : 'settings');
                }}
              >
                <SettingsIcon size={16} /> Ajustes
              </button>
            </div>
          )}
        </div>
      </div>

      {toast && <div className="toast">{toast}</div>}
      {pickerOpen && desktop && (
        <SourcePicker
          prefs={prefs}
          setPrefs={setPrefs}
          onClose={() => setPickerOpen(false)}
          onPick={async (source, audio) => {
            setPickerOpen(false);
            await desktop!.selectSource(source.id, source.name, audio);
            // Escolha nova (objeto): o áudio vem à parte, só do jogo. true/false: app antigo.
            void share({ appAudio: typeof audio === 'object' && audio.mode !== 'none' });
          }}
        />
      )}
    </footer>
  );
}
