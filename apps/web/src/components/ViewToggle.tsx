import { LayoutGrid, Square } from 'lucide-react';
import { useEffect } from 'react';
import { isTyping } from '../lib/keys';

// Como as transmissões abertas aparecem: todas do mesmo tamanho ou uma grande e o resto na faixa.
export type WatchView = 'grid' | 'focus';

export function ViewToggle({ view, setView }: { view: WatchView; setView: (v: WatchView) => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isTyping(e.target) || e.ctrlKey || e.metaKey || e.altKey || e.key.toLowerCase() !== 'g') return;
      setView(view === 'grid' ? 'focus' : 'grid');
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [view, setView]);

  return (
    <div className="view-toggle" role="group" aria-label="Como ver as transmissões">
      <button type="button" aria-pressed={view === 'grid'} aria-label="Grade" title="Grade (G)" onClick={() => setView('grid')}>
        <LayoutGrid size={15} aria-hidden />
        <span>Grade</span>
      </button>
      <button type="button" aria-pressed={view === 'focus'} aria-label="Destaque" title="Destaque (G)" onClick={() => setView('focus')}>
        <Square size={15} aria-hidden />
        <span>Destaque</span>
      </button>
    </div>
  );
}
