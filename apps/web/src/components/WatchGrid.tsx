import { HeadphoneOff, MicOff, MonitorUp, WifiOff } from 'lucide-react';
import { useLayoutEffect, useRef, useState } from 'react';
import { Tile, VolumeControl, viewersText, type TileItem } from './Tile';

const GAP = 8;

// Largura de cada quadro 16:9 pra caber n deles no espaço: testa cada número de colunas e fica com
// o que dá o maior quadro. Assim serve pra tela larga, janela estreita e chat aberto.
function tileWidth(n: number, w: number, h: number) {
  let best = 0;
  for (let cols = 1; cols <= n; cols++) {
    const rows = Math.ceil(n / cols);
    best = Math.max(best, Math.min((w - GAP * (cols - 1)) / cols, (((h - GAP * (rows - 1)) / rows) * 16) / 9));
  }
  return Math.floor(best);
}

interface Props {
  screens: TileItem[];
  people: TileItem[];
  // Transmitindo também: vai na etiqueta de "Você".
  viewers?: number;
  // Celular em pé: quadros na largura toda, e a lista rola se não couber.
  tall: boolean;
  onFocus: (key: string) => void;
}

// Várias transmissões abertas, todas do mesmo tamanho. As pessoas ficam numa linha embaixo.
export function WatchGrid({ screens, people, viewers, tall, onFocus }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const n = screens.length;

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => {
      const { clientWidth: w, clientHeight: h } = el;
      // Fora da tela (painel aberto no celular): mantém o tamanho de antes.
      if (w && h) setWidth(tall && n > 3 ? w : tileWidth(n, w, h));
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [n, tall]);

  return (
    <>
      <div ref={ref} className="watch-grid">
        {screens.map((t) => (
          <div key={t.key} className="watch-cell" style={{ width }}>
            <Tile item={t} fit="contain" onClick={() => onFocus(t.key)} />
          </div>
        ))}
      </div>
      <div className="people-row">
        {people.map((t) =>
          t.track ? <Tile key={t.key} item={t} fit="cover" /> : <Person key={t.key} item={t} viewers={t.isLocal ? viewers : undefined} />,
        )}
      </div>
    </>
  );
}

// Quem está sem câmera: uma etiqueta em vez de um quadro. Clicar abre o volume da pessoa.
function Person({ item, viewers }: { item: TileItem; viewers?: number }) {
  const [open, setOpen] = useState(false);
  const { name, isLocal, volume } = item;
  const content = (
    <>
      <i aria-hidden>{name.charAt(0).toUpperCase()}</i>
      <span>{isLocal ? 'Você' : name}</span>
      {item.deafened ? (
        <HeadphoneOff size={13} aria-label="Som da call desligado" />
      ) : (
        item.micOff && <MicOff size={13} aria-label="Microfone desligado" />
      )}
      {item.badSignal && <WifiOff size={13} aria-label="Reconectando" />}
      {viewers !== undefined && (
        <span className="person-live" title={`Você está transmitindo, ${viewersText(viewers)}`}>
          <MonitorUp size={13} aria-hidden /> {viewers}
        </span>
      )}
    </>
  );
  return (
    <div className={`person ${item.speaking ? 'speaking' : ''}`}>
      {volume ? (
        <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} title={`Volume de ${name}`}>
          {content}
        </button>
      ) : (
        <div>{content}</div>
      )}
      {open && volume && <VolumeControl {...volume} label={`Volume de ${name}`} />}
    </div>
  );
}
