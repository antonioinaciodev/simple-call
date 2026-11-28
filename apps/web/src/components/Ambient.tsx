import { useEffect, useRef } from 'react';

// Luz ambiente: as cores da transmissão vazam de leve em volta dela, como as TVs com LED atrás.
// Em vez de desfocar uma cópia do vídeo (pesado), a cada meio segundo o quadro é desenhado num
// canvas de 8x4 pixels; a média de cada borda vira um degradê atrás da imagem. As cores mudam
// devagar por transição de CSS.
const W = 8;
const H = 4;
const EVERY_MS = 500;

export function Ambient({ track }: { track?: MediaStreamTrack }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!track || !el) return;
    const video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.srcObject = new MediaStream([track]);
    void video.play().catch(() => {});
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });

    // Média das cores de um retângulo do canvas.
    const avg = (data: Uint8ClampedArray, x0: number, y0: number, w: number, h: number) => {
      let r = 0;
      let g = 0;
      let b = 0;
      for (let y = y0; y < y0 + h; y++)
        for (let x = x0; x < x0 + w; x++) {
          const i = (y * W + x) * 4;
          r += data[i];
          g += data[i + 1];
          b += data[i + 2];
        }
      const n = w * h;
      return `rgb(${Math.round(r / n)} ${Math.round(g / n)} ${Math.round(b / n)})`;
    };

    const id = setInterval(() => {
      if (document.hidden || !ctx || video.readyState < 2) return;
      ctx.drawImage(video, 0, 0, W, H);
      const { data } = ctx.getImageData(0, 0, W, H);
      el.style.setProperty('--amb-l', avg(data, 0, 0, 2, H));
      el.style.setProperty('--amb-r', avg(data, W - 2, 0, 2, H));
      el.style.setProperty('--amb-t', avg(data, 2, 0, W - 4, 1));
      el.style.setProperty('--amb-b', avg(data, 2, H - 1, W - 4, 1));
      el.classList.add('lit');
    }, EVERY_MS);

    return () => {
      clearInterval(id);
      video.srcObject = null;
      el.classList.remove('lit');
    };
  }, [track]);

  return <div ref={ref} className="ambient" aria-hidden />;
}
