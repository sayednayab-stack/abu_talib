import { useEffect, useRef } from 'react';
import type { View } from './scenes/engine';
import { announce, isOpen, quietly } from './boot';

type Engine = typeof import('./scenes/engine');
interface StageProps<V extends View> {
  /** Loads the scene */
  load: () => Promise<V>;
  label: string;
  className?: string;
  onReady?: (view: V) => void;
  /** The page can open as soon as this one is ready, if the others take too long */
  first?: boolean;
}

/** Scenes start one after another, because two at once would make the page stutter. The one nearest to the screen goes first. */
const waiting: { canvas: HTMLCanvasElement; run: () => Promise<unknown> }[] = [];
let working = false;
async function work() {
  if (working) return;
  working = true;
  const away = (c: HTMLCanvasElement) => {
    const b = c.getBoundingClientRect();
    return Math.abs(b.top + b.height / 2 - innerHeight / 2);
  };
  while (waiting.length) {
    waiting.sort((a, b) => away(a.canvas) - away(b.canvas));
    const run = waiting.shift()!.run();
    // Before the page opens they may overlap: the graphics chip can then prepare several at once
    await run;
    await quietly();
  }
  working = false;
}

/** A canvas with a 3D scene in it. Without 3D support it stays empty and the text still tells the story. */
export function Stage<V extends View>({ load, label, className, onReady, first }: StageProps<V>) {
  const ref = useRef<HTMLCanvasElement>(null);
  const args = useRef({ load, onReady });
  useEffect(() => {
    const canvas = ref.current!;
    let stop: (() => void) | undefined;
    let gone = false;
    let begun = false;
    const ready = announce(first);
    const begin = () => {
      if (begun || gone) return;
      begun = true;
      const engine: Promise<Engine> = import('./scenes/engine');
      const run = () => Promise.resolve()
        // A breath between two scenes keeps the one on screen moving
        .then(() => new Promise((go) => setTimeout(go, isOpen() ? 120 : 0)))
        .then(() => (gone ? null : Promise.all([engine, args.current.load(), document.fonts.load('600 20px "Saira Variable"')])))
        .then((parts) => {
          if (gone || !parts) return;
          const [{ mount }, view] = parts;
          const stage = mount(canvas, view);
          stop = stage.stop;
          args.current.onReady?.(view);
          const ready3d = stage.ready.then(() => {
            canvas.dataset.on = '';
            ready();
          });
          return isOpen() ? ready3d : null;
        })
        .catch((e) => {
          console.warn('3D scene not available:', e);
          document.documentElement.dataset.flat = '';
          ready();
        });
      waiting.push({ canvas, run });
      work();
    };
    begin();
    return () => {
      gone = true;
      ready(false);
      stop?.();
    };
  }, [first]);
  return <canvas ref={ref} className={className} role="img" aria-label={label} />;
}
