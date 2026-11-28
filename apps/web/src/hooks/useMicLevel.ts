import { useEffect, useRef } from 'react';

// Nível do microfone ao vivo, pra barrinha que mostra se ele está pegando a sua voz.
// Escreve direto na variável --level (0 a 1) do elemento, sem re-renderizar o React.
export function useMicLevel<T extends HTMLElement>(track: MediaStreamTrack | null | undefined) {
  const ref = useRef<T>(null);

  useEffect(() => {
    const el = ref.current;
    if (!track || !el) return;
    const ctx = new AudioContext();
    void ctx.resume();
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 512;
    const source = ctx.createMediaStreamSource(new MediaStream([track]));
    source.connect(analyser);
    const samples = new Float32Array(analyser.fftSize);
    const id = setInterval(() => {
      analyser.getFloatTimeDomainData(samples);
      let sum = 0;
      for (const v of samples) sum += v * v;
      // Raiz da média dos quadrados, esticada pra fala normal encher uns dois terços.
      el.style.setProperty('--level', Math.min(1, Math.sqrt(sum / samples.length) * 6).toFixed(2));
    }, 80);
    return () => {
      clearInterval(id);
      source.disconnect();
      void ctx.close();
      el.style.setProperty('--level', '0');
    };
  }, [track]);

  return ref;
}
