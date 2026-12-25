import { useCallback, useState } from 'react';

// Volume de cada pessoa (1 = 100%), um pra voz e outro pra transmissão dela, salvo pelo nome: o id
// muda a cada call, o nome não. Assim o amigo que fala baixo já entra no volume que você deixou.

export const MAX_VOICE_VOLUME = 2;

const keyOf = (name: string) => name.trim().toLowerCase();

function load(key: string): Record<string, number> {
  try {
    return JSON.parse(localStorage.getItem(key) ?? '{}') as Record<string, number>;
  } catch {
    return {};
  }
}

export const useVoiceVolumes = () => useVolumes('simplecall:volumes', true);
// Transmissão mutada vale só pra esta call: na próxima ela abriria sem som sem ninguém lembrar por quê.
export const useStreamVolumes = () => useVolumes('simplecall:stream-volumes', false);

function useVolumes(key: string, saveMuted: boolean) {
  const [volumes, setVolumes] = useState(() => load(key));

  const get = useCallback((name: string) => volumes[keyOf(name)] ?? 1, [volumes]);

  const set = useCallback((name: string, value: number) => {
    setVolumes((prev) => {
      const next = { ...prev, [keyOf(name)]: value };
      // 100% é o padrão: não precisa guardar.
      if (value === 1) delete next[keyOf(name)];
      try {
        const saved = saveMuted ? next : Object.fromEntries(Object.entries(next).filter(([, v]) => v > 0));
        localStorage.setItem(key, JSON.stringify(saved));
      } catch {
        /* sem persistência, tudo bem */
      }
      return next;
    });
  }, [key, saveMuted]);

  return { get, set };
}
