import { ArrowRight, ArrowUpRight, ChevronRight, Clock, Hash, Link2, Pin, PinOff, Plus, X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { useRoomsStatus } from '../hooks/useRoomsStatus';
import {
  createNamedRoom,
  createRoom,
  getRoomsStatus,
  isNamedRoom,
  isSlug,
  parseRoomInput,
  RoomTakenError,
  roomSlug,
  slugify,
  type RoomStatus,
} from '../lib/api';
import { inApp, SITE_URL } from '../lib/native';
import { loadPrefs } from '../lib/prefs';
import { forgetRoom, loadRecent, rememberRoom, setPinned, type RecentRoom } from '../lib/recent';
import { UpdateNotice } from './UpdateNotice';

// Início do app: criar uma call rápida ou uma sala fixa, entrar numa, ou voltar pra uma das
// recentes. Fica na raiz; a apresentação e os downloads ficam na landing (outro site).
// Tudo numa coluna só: barra pra colar o link, salas fixadas em cartões (a que tem gente acende)
// e as recentes agrupadas. No celular o "Nova call" fica embaixo, no alcance do polegar.
export function Home({ navigate }: { navigate: (to: string) => void }) {
  const [input, setInput] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [recent, setRecent] = useState(loadRecent);
  const [fixedOpen, setFixedOpen] = useState(false);
  const [myName] = useState(() => loadPrefs().name.trim());
  const { status, loaded } = useRoomsStatus(recent.map((r) => r.room));

  async function newCall() {
    setBusy(true);
    setError('');
    try {
      navigate(`/${await createRoom()}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível criar a call.');
      setBusy(false);
    }
  }

  async function join(e: FormEvent) {
    e.preventDefault();
    const room = parseRoomInput(input);
    if (!room) return setError('Não reconheci. Cole o link, o código (abc-defg-hij) ou o nome de uma sala fixa.');
    // "campeonato" tem 10 letras e também parece um código sem hífens: se existir uma sala
    // fixa com esse nome, é ela.
    const word = input.trim().toLowerCase();
    if (!isNamedRoom(room) && /^[a-z]{10}$/.test(word)) {
      const named = `sala/${word}`;
      const found = await getRoomsStatus([named]).catch(() => ({}) as Record<string, RoomStatus>);
      if (found[named]?.exists) return navigate(`/${named}`);
    }
    navigate(`/${room}`);
  }

  function remove(room: string) {
    forgetRoom(room);
    setRecent(loadRecent());
  }

  function pin(room: string, pinned: boolean) {
    setPinned(room, pinned);
    setRecent(loadRecent());
  }

  const pinned = recent.filter((r) => r.pinned);
  const others = recent.filter((r) => !r.pinned);

  return (
    <div className="home-page">
      <header className="home-top">
        <span className="wordmark">
          <span className="dot" /> simplecall
        </span>
        {myName && (
          <span className="name-chip" title="Seu nome nas calls">
            <span className="avatar tiny">{myName.charAt(0).toUpperCase()}</span>
            {myName}
          </span>
        )}
      </header>

      <main className="home-main">
        <div className="home-bar">
          <form className="join-bar" onSubmit={join}>
            <Link2 size={18} aria-hidden />
            <input
              placeholder="Link, código ou nome da sala"
              value={input}
              onChange={(e) => {
                setInput(e.target.value);
                setError('');
              }}
              aria-label="Link, código ou nome da sala"
            />
            <button className="btn small" type="submit" disabled={!input.trim()}>
              Entrar
            </button>
          </form>
          <button className="btn primary new-call" onClick={newCall} disabled={busy}>
            <Plus size={18} /> {busy ? 'Criando…' : 'Nova call'}
          </button>
        </div>
        {error && <p className="error">{error}</p>}

        <section className="home-section" aria-label="Fixos">
          <div className="section-head">
            <h2>Fixos</h2>
            {pinned.length > 0 && <span className="muted small">{pinned.length === 1 ? '1 sala' : `${pinned.length} salas`}</span>}
          </div>
          <div className="room-tiles">
            {pinned.map((r) => (
              <RoomTile
                key={r.room}
                recent={r}
                status={status[r.room]}
                loaded={loaded}
                open={() => navigate(`/${r.room}`)}
                unpin={() => pin(r.room, false)}
              />
            ))}
            <button type="button" className={`room-tile add ${pinned.length % 2 === 0 ? 'wide' : ''}`} onClick={() => setFixedOpen(true)}>
              <Plus size={18} /> Nova sala fixa
            </button>
          </div>
          {pinned.length === 0 && others.length > 0 && (
            <p className="muted small section-hint">
              Toque no <Pin size={12} aria-label="alfinete" /> de uma sala recente pra ela ficar aqui em cima.
            </p>
          )}
        </section>

        {others.length > 0 && (
          <section className="home-section" aria-label="Recentes">
            <div className="section-head">
              <h2>Recentes</h2>
            </div>
            <ul className="group">
              {others.map((r) => (
                <RecentRow
                  key={r.room}
                  recent={r}
                  status={status[r.room]}
                  loaded={loaded}
                  open={() => navigate(`/${r.room}`)}
                  remove={() => remove(r.room)}
                  pin={() => pin(r.room, true)}
                />
              ))}
            </ul>
          </section>
        )}

        {!inApp && (
          <p className="home-back muted small">
            <a href={SITE_URL}>
              Sobre o Simple Call e downloads <ArrowUpRight size={14} />
            </a>
          </p>
        )}
      </main>

      {fixedOpen && <NewFixedRoom navigate={navigate} onClose={() => setFixedOpen(false)} />}
      <UpdateNotice />
    </div>
  );
}

// Sala fixa: link com nome que vale pra sempre (/sala/galera), pro grupo saber onde entrar.
function NewFixedRoom({ navigate, onClose }: { navigate: (to: string) => void; onClose: () => void }) {
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [taken, setTaken] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const slug = slugify(name);
  const valid = isSlug(slug);

  async function create(e: FormEvent) {
    e.preventDefault();
    if (!valid) return;
    setBusy(true);
    setError('');
    setTaken(null);
    try {
      const created = await createNamedRoom(name.trim());
      rememberRoom(created.room, created.name);
      navigate(`/${created.room}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível criar a sala.');
      if (err instanceof RoomTakenError) setTaken(`sala/${slug}`);
      setBusy(false);
    }
  }

  // Esc fecha, como qualquer janela.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="modal-backdrop sheet-backdrop" onClick={onClose}>
      <form className="modal sheet fixed-form" onSubmit={create} onClick={(e) => e.stopPropagation()} aria-label="Nova sala fixa">
        <div className="sheet-grip" aria-hidden />
        <div className="sheet-head">
          <h2>Nova sala fixa</h2>
          <button type="button" className="icon-btn small ghost" onClick={onClose} aria-label="Fechar">
            <X size={16} />
          </button>
        </div>
        <label className="field">
          <span>Nome da sala</span>
          <input
            className="input"
            autoFocus
            maxLength={32}
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setError('');
              setTaken(null);
            }}
            placeholder="Ex.: Galera do LoL"
          />
        </label>
        <p className="muted small fixed-link">
          {valid ? (
            <>
              O link vai ser <span className="code fixed-url">{location.host}/sala/{slug}</span> e fica valendo pra sempre.
            </>
          ) : (
            'Pelo menos 3 letras ou números. Quem tiver o link entra, então evite nomes óbvios demais.'
          )}
        </p>
        {error && (
          <p className="error">
            {error}{' '}
            {taken && (
              <a href={`/${taken}`} onClick={(e) => (e.preventDefault(), navigate(`/${taken}`))}>
                Entrar nela
              </a>
            )}
          </p>
        )}
        <button className="btn primary full" type="submit" disabled={busy || !valid}>
          {busy ? 'Criando…' : 'Criar sala'}
        </button>
      </form>
    </div>
  );
}

function ago(at: number) {
  const min = Math.round((Date.now() - at) / 60_000);
  if (min < 1) return 'agora';
  if (min < 60) return `há ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `há ${h} h`;
  const d = Math.round(h / 24);
  return d === 1 ? 'ontem' : `há ${d} dias`;
}

// "Ana", "Ana e Beto", "Ana, Beto e Caio".
function joinNames(names: string[]) {
  if (names.length <= 1) return names[0] ?? '';
  return `${names.slice(0, -1).join(', ')} e ${names[names.length - 1]}`;
}

// Texto de quem está na sala: "2 na call", "cheia", "vazia".
function presenceText(status: RoomStatus | undefined, loaded: boolean) {
  if (!status) return loaded ? '' : '…';
  const count = status.count;
  return count === 0 ? 'vazia' : count >= status.max ? 'cheia' : `${count} na call`;
}

const roomLabel = (recent: RecentRoom, status?: RoomStatus) =>
  isNamedRoom(recent.room) ? (status?.name ?? recent.name ?? roomSlug(recent.room)) : recent.room;

// Sala fixada: cartão grande. Com gente dentro, ele acende em azul e mostra quem está lá.
function RoomTile({
  recent,
  status,
  loaded,
  open,
  unpin,
}: {
  recent: RecentRoom;
  status?: RoomStatus;
  loaded: boolean;
  open: () => void;
  unpin: () => void;
}) {
  const named = isNamedRoom(recent.room);
  const label = roomLabel(recent, status);
  const count = status?.count ?? 0;
  const live = count > 0;
  return (
    <div className={`room-tile ${live ? 'live' : ''}`}>
      <button type="button" className="room-tile-open" onClick={open} aria-label={`Entrar em ${label}`} />
      <div className="room-tile-top">
        <span className="room-icon" aria-hidden>
          {named ? <Hash size={18} /> : <Clock size={18} />}
        </span>
        {live && (
          <span className="live-pill" title={joinNames(status!.names)}>
            <span className="presence-dot" />
            {presenceText(status, loaded)}
          </span>
        )}
      </div>
      <span className={`room-tile-name ${named ? '' : 'code'}`}>{label}</span>
      <span className="room-tile-sub">
        {live ? (
          <>
            <span className="avatar-stack" aria-hidden>
              {status!.names.slice(0, 3).map((n, i) => (
                <span key={i} className="avatar tiny">
                  {n.charAt(0).toUpperCase()}
                </span>
              ))}
            </span>
            <span className="room-tile-names">{joinNames(status!.names)}</span>
            <ArrowRight size={16} className="room-tile-go" aria-hidden />
          </>
        ) : (
          <span className="muted">{status ? (status.count >= status.max ? 'cheia' : 'ninguém agora') : loaded ? `/${recent.room}` : '…'}</span>
        )}
      </span>
      <button
        type="button"
        className="icon-btn small ghost room-tile-action"
        onClick={unpin}
        title="Tirar dos fixos"
        aria-label={`Tirar ${label} dos fixos`}
      >
        <PinOff size={14} />
      </button>
    </div>
  );
}

// Sala recente: uma linha do grupo, com quem está nela agora.
function RecentRow({
  recent,
  status,
  loaded,
  open,
  remove,
  pin,
}: {
  recent: RecentRoom;
  status?: RoomStatus;
  loaded: boolean;
  open: () => void;
  remove: () => void;
  pin: () => void;
}) {
  const named = isNamedRoom(recent.room);
  const label = roomLabel(recent, status);
  const count = status?.count ?? 0;
  const sub = count > 0 ? joinNames(status!.names) : named ? `/${recent.room}` : `Call rápida · ${ago(recent.at)}`;

  return (
    <li className="recent-row">
      <button type="button" className="recent-open" onClick={open}>
        <span className="recent-icon" aria-hidden>
          {named ? <Hash size={16} /> : <Clock size={16} />}
        </span>
        <span className="recent-text">
          <span className={`recent-name ${named ? '' : 'code'}`}>{label}</span>
          <span className="recent-sub muted small">{sub}</span>
        </span>
        <span className={`presence small ${count > 0 ? 'on' : ''}`}>
          {count > 0 && <span className="presence-dot" />}
          {presenceText(status, loaded)}
        </span>
        <ChevronRight size={16} className="recent-chevron" aria-hidden />
      </button>
      <button type="button" className="icon-btn small ghost recent-action" onClick={pin} title="Fixar no topo" aria-label={`Fixar ${label} no topo`}>
        <Pin size={14} />
      </button>
      <button type="button" className="icon-btn small ghost recent-action" onClick={remove} title="Tirar da lista" aria-label={`Tirar ${label} da lista`}>
        <X size={14} />
      </button>
    </li>
  );
}
