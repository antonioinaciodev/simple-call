import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { Home } from './components/Home';
import { roomFromPath } from './lib/api';
import { loadPrefs, savePrefs, type Prefs } from './lib/prefs';

// A parte de chamada só é baixada quando alguém abre uma call, deixando a tela inicial leve.
const RoomPage = lazy(() => import('./components/RoomPage').then((m) => ({ default: m.RoomPage })));

export type SetPrefs = (patch: Partial<Prefs>) => void;

export function App() {
  const [prefs, setPrefsState] = useState(loadPrefs);
  const [path, setPath] = useState(() => location.pathname);

  const setPrefs = useCallback<SetPrefs>((patch) => {
    setPrefsState((prev) => {
      const next = { ...prev, ...patch };
      savePrefs(next);
      return next;
    });
  }, []);

  // Tema, animações e destaque de quem fala valem pra página toda (atributos no <html>).
  useEffect(() => {
    const root = document.documentElement;
    if (prefs.theme !== 'system') {
      root.dataset.theme = prefs.theme;
      return;
    }
    const mq = matchMedia('(prefers-color-scheme: light)');
    const apply = () => (root.dataset.theme = mq.matches ? 'light' : 'dark');
    apply();
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [prefs.theme]);

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.motion = prefs.motion ? 'on' : 'off';
    root.dataset.speaking = prefs.speakingRing ? 'on' : 'off';
  }, [prefs.motion, prefs.speakingRing]);

  useEffect(() => {
    const onPop = () => setPath(location.pathname);
    addEventListener('popstate', onPop);
    return () => removeEventListener('popstate', onPop);
  }, []);

  const navigate = useCallback((to: string) => {
    const [pathname, hash] = to.split('#');
    history.pushState(null, '', to);
    setPath(pathname);
    // Página nova começa do topo (ou na seção do link).
    if (hash) document.getElementById(hash)?.scrollIntoView();
    else scrollTo(0, 0);
  }, []);

  const room = roomFromPath(path);
  if (!room) return <Home navigate={navigate} />;
  return (
    <Suspense fallback={<div className="center-page muted">Carregando…</div>}>
      <RoomPage key={room} room={room} prefs={prefs} setPrefs={setPrefs} navigate={navigate} />
    </Suspense>
  );
}
