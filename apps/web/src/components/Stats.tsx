import { useEffect, useRef, useState } from 'react';
import type { Peer } from '../lib/mesh';
import { logText, type LogEntry } from '../lib/callLog';
import { readStats, type PeerStats } from '../lib/stats';

export type StatsTab = 'connection' | 'log';

interface Props {
  peers: Peer[];
  log: LogEntry[];
  tab: StatsTab;
  setTab: (t: StatsTab) => void;
}

// Painel discreto por cima da call: números da conexão e o log do que aconteceu nela.
export function Stats({ peers, log, tab, setTab }: Props) {
  return (
    <div className="stats" aria-live="off">
      <div className="tabs" role="tablist" aria-label="Conexão e eventos">
        <button role="tab" aria-selected={tab === 'connection'} className={tab === 'connection' ? 'selected' : ''} onClick={() => setTab('connection')}>
          Conexão
        </button>
        <button role="tab" aria-selected={tab === 'log'} className={tab === 'log' ? 'selected' : ''} onClick={() => setTab('log')}>
          Eventos
        </button>
      </div>
      <div className="stats-body" role="tabpanel">
        {tab === 'connection' ? <Connection peers={peers} /> : <Log log={log} />}
      </div>
    </div>
  );
}

const time = (ts: number) => new Date(ts).toLocaleTimeString('pt-BR');

// O mais recente em cima, pra não precisar rolar.
function Log({ log }: { log: LogEntry[] }) {
  return (
    <ol className="log">
      {[...log].reverse().map((e) => (
        <li key={e.id}>
          <time>{time(e.at)}</time>
          <span>
            <strong>{e.who ?? 'Você'}</strong> {logText(e)}
          </span>
        </li>
      ))}
    </ol>
  );
}

// Só lê as estatísticas (uma vez por segundo) com esta aba aberta.
function Connection({ peers }: { peers: Peer[] }) {
  const [stats, setStats] = useState<Record<string, PeerStats>>({});
  const peersRef = useRef(peers);
  peersRef.current = peers;

  useEffect(() => {
    let alive = true;
    async function tick() {
      const entries = await Promise.all(peersRef.current.map(async (p) => [p.id, await readStats(p)] as const));
      if (alive) setStats(Object.fromEntries(entries));
    }
    void tick();
    const id = setInterval(tick, 1000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, []);

  return (
    <>
      {peers.map((p) => {
        const s = stats[p.id];
        return (
          <div key={p.id} className="stats-row col">
            <span>
              {p.name} · {s?.rtt !== undefined ? `${Math.round(s.rtt * 1000)} ms` : '—'} · {s?.route ?? 'conectando'}
            </span>
            {s?.lines.map((l) => (
              <strong key={l}>{l}</strong>
            ))}
          </div>
        );
      })}
      {peers.length === 0 && <p className="muted small">Ninguém conectado ainda.</p>}
    </>
  );
}
