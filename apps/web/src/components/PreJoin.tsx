import { ArrowLeft, Mic, MicOff, Video, VideoOff } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { SetPrefs } from '../App';
import { isNamedRoom, type RoomStatus } from '../lib/api';
import { appLink, detectOs, inApp } from '../lib/native';
import { micConstraints, type Prefs } from '../lib/prefs';
import { CopyLinkButton } from './CopyLinkButton';

interface Props {
  room: string;
  // Nome pra mostrar: o da sala fixa ou o código da call rápida.
  title: string;
  status?: RoomStatus;
  // Link de sala fixa que ninguém criou ainda.
  missing: boolean;
  onCreate: () => Promise<void>;
  prefs: Prefs;
  setPrefs: SetPrefs;
  onJoin: () => Promise<void>;
  onBack: () => void;
}

function mediaError(err: unknown, what: string) {
  const name = err instanceof DOMException ? err.name : '';
  if (name === 'NotAllowedError') return `Sem permissão pro ${what}. Libere no cadeado ao lado do endereço do site.`;
  if (name === 'NotFoundError') return `Nenhum ${what} encontrado.`;
  if (name === 'NotReadableError') return `O ${what} está sendo usado por outro programa.`;
  return `Não deu pra abrir o ${what}.`;
}

const stopAll = (s: MediaStream) => s.getTracks().forEach((t) => t.stop());

// Quem já está lá dentro, pra saber se vale entrar agora.
function whoIsThere(status?: RoomStatus) {
  if (!status) return '';
  const { count, names, max } = status;
  if (count === 0) return 'Ninguém na call agora.';
  if (count >= max) return `A call está cheia (${count} de ${max}).`;
  const list = names.length <= 1 ? names[0] : `${names.slice(0, -1).join(', ')} e ${names[names.length - 1]}`;
  return count === 1 ? `${list} está na call.` : `${list} estão na call.`;
}

export function PreJoin({ room, title, status, missing, onCreate, prefs, setPrefs, onJoin, onBack }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [camError, setCamError] = useState('');
  const [micError, setMicError] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  // O pedido de permissão do microfone é feito uma vez só aqui, pra não aparecer no meio da call.
  const micAsked = useRef(false);
  // Enquanto a câmera pede as duas permissões juntas, a barrinha do mic espera (senão o
  // navegador mostraria dois pedidos). O estado só serve pra ela tentar de novo depois.
  const camAsking = useRef(false);
  const [camAsked, setCamAsked] = useState(0);

  // Câmera: prévia ao vivo, fechada ao desligar ou sair da tela. Na primeira vez já pede o
  // microfone junto, pra que o navegador mostre um pedido de permissão só.
  useEffect(() => {
    if (!prefs.camOn) return;
    const withMic = prefs.micOn && !micAsked.current;
    if (withMic) micAsked.current = camAsking.current = true;
    const done = () => {
      if (!withMic) return;
      camAsking.current = false;
      setCamAsked((n) => n + 1);
    };
    let stream: MediaStream | undefined;
    let cancelled = false;
    navigator.mediaDevices
      .getUserMedia({ video: { width: { ideal: 1280 }, height: { ideal: 720 } }, audio: withMic })
      .then((s) => {
        // O microfone só precisava da permissão; a barrinha abre o dela logo em seguida.
        s.getAudioTracks().forEach((t) => t.stop());
        done();
        if (cancelled) return stopAll(s);
        stream = s;
        if (videoRef.current) videoRef.current.srcObject = s;
        setCamError('');
        if (withMic) setMicError('');
      })
      .catch((err) => {
        if (withMic) micAsked.current = false;
        done();
        setCamError(mediaError(err, withMic ? 'microfone e câmera' : 'câmera'));
      });
    return () => {
      cancelled = true;
      if (stream) stopAll(stream);
    };
    // O estado do microfone só importa no primeiro pedido; mudar o mic não deve reabrir a câmera.
  }, [prefs.camOn]);

  // Microfone ligado: fica aberto enquanto você está aqui, só pra barrinha mostrar que ele
  // está pegando a sua voz. Quem captura de verdade é a call, que abre o seu próprio.
  const meterRef = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!prefs.micOn || camAsking.current) return;
    micAsked.current = true;
    let cancelled = false;
    let stream: MediaStream | undefined;
    let ctx: AudioContext | undefined;
    let timer: ReturnType<typeof setInterval> | undefined;
    navigator.mediaDevices
      .getUserMedia({ audio: micConstraints(prefs) })
      .then((s) => {
        if (cancelled) return stopAll(s);
        stream = s;
        setMicError('');
        ctx = new AudioContext();
        void ctx.resume();
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 512;
        ctx.createMediaStreamSource(s).connect(analyser);
        const samples = new Float32Array(analyser.fftSize);
        timer = setInterval(() => {
          analyser.getFloatTimeDomainData(samples);
          let sum = 0;
          for (const v of samples) sum += v * v;
          // Raiz da média dos quadrados, esticada pra fala normal encher uns dois terços.
          const level = Math.min(1, Math.sqrt(sum / samples.length) * 6);
          meterRef.current?.style.setProperty('--level', level.toFixed(2));
        }, 80);
      })
      .catch((err) => {
        micAsked.current = false;
        setMicError(mediaError(err, 'microfone'));
      });
    return () => {
      cancelled = true;
      clearInterval(timer);
      void ctx?.close();
      if (stream) stopAll(stream);
    };
    // Reabre só se trocar de microfone; os outros ajustes valem na call.
  }, [prefs.micOn, prefs.micId, camAsked]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await onJoin();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível entrar.');
      setBusy(false);
    }
  }

  async function create() {
    setBusy(true);
    setError('');
    try {
      await onCreate();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível criar a sala.');
    }
    setBusy(false);
  }

  const initial = prefs.name.trim().charAt(0).toUpperCase() || '?';
  const named = isNamedRoom(room);
  const full = !!status && status.count >= status.max;
  const who = whoIsThere(status);

  return (
    <div className="center-page">
      <div className="prejoin">
        <div className="preview">
          {prefs.camOn && !camError ? (
            <video ref={videoRef} className="mirror" autoPlay muted playsInline />
          ) : (
            <div className="avatar large">{initial}</div>
          )}
          {prefs.micOn && !micError && (
            <span className="mic-meter" ref={meterRef} title="Nível do seu microfone">
              <Mic size={12} />
              <span className="mic-meter-bar" />
            </span>
          )}
          <div className="preview-controls">
            <button
              type="button"
              className={`icon-btn ${prefs.micOn ? 'accent' : 'off'}`}
              onClick={() => setPrefs({ micOn: !prefs.micOn })}
              aria-label={prefs.micOn ? 'Desligar microfone' : 'Ligar microfone'}
              title={prefs.micOn ? 'Microfone ligado' : 'Microfone desligado'}
            >
              {prefs.micOn ? <Mic size={18} /> : <MicOff size={18} />}
            </button>
            <button
              type="button"
              className={`icon-btn ${prefs.camOn ? 'active' : ''}`}
              onClick={() => setPrefs({ camOn: !prefs.camOn })}
              aria-label={prefs.camOn ? 'Desligar câmera' : 'Ligar câmera'}
              title={prefs.camOn ? 'Câmera ligada' : 'Câmera desligada'}
            >
              {prefs.camOn ? <Video size={18} /> : <VideoOff size={18} />}
            </button>
          </div>
        </div>

        <form className="prejoin-form" onSubmit={submit}>
          <p className="muted small">{named ? 'Entrando na sala fixa' : 'Entrando em'}</p>
          <div className="code-row">
            <span className={named ? 'room-title' : 'code'}>{title}</span>
            <CopyLinkButton />
          </div>
          {missing ? (
            <p className="who muted small">Essa sala fixa ainda não existe. Quer criar ela agora? O link fica valendo pra sempre.</p>
          ) : (
            who && (
              <p className="who muted small">
                {status!.count > 0 && <span className="presence-dot" />}
                {who}
              </p>
            )
          )}
          <label className="field">
            <span>Seu nome</span>
            <input
              className="input"
              autoFocus
              maxLength={32}
              value={prefs.name}
              onChange={(e) => setPrefs({ name: e.target.value })}
              placeholder="Como seus amigos te chamam"
            />
          </label>
          {missing ? (
            <button className="btn primary" type="button" onClick={create} disabled={busy}>
              {busy ? 'Criando…' : 'Criar a sala'}
            </button>
          ) : (
            <button className="btn primary" type="submit" disabled={busy || full || !prefs.name.trim()}>
              {busy ? 'Entrando…' : 'Entrar na call'}
            </button>
          )}
          <button className="btn ghost" type="button" onClick={onBack}>
            <ArrowLeft size={16} />
            Voltar ao início
          </button>
          {!inApp && detectOs() && (
            <p className="open-in-app muted small">
              Tem o app? <a href={appLink(room)}>Abrir no app</a>
            </p>
          )}
          {camError && <p className="error">{camError}</p>}
          {micError && <p className="error">{micError}</p>}
          {error && <p className="error">{error}</p>}
        </form>
      </div>
    </div>
  );
}
