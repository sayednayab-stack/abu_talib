import { useEffect, useRef } from 'react';
import type { View } from './scenes/engine';

type Engine = typeof import('./scenes/engine');
interface StageProps<V extends View> {
  /** Loads the scene; runs shortly before the stage scrolls into view */
  load: () => Promise<V>;
  label: string;
  className?: string;
  onReady?: (view: V) => void;
  /** The first screen starts at once; the others wait until it is running */
  first?: boolean;
}

/** Scenes start one after another: two at once would make the page stutter */
let queue: Promise<unknown> = Promise.resolve();

/** A canvas with a 3D scene in it. Without 3D support it stays empty and the text still tells the story. */
export function Stage<V extends View>({ load, label, className, onReady, first }: StageProps<V>) {
  const ref = useRef<HTMLCanvasElement>(null);
  const args = useRef({ load, onReady });
  useEffect(() => {
    const canvas = ref.current!;
    let stop: (() => void) | undefined;
    let gone = false;
    let begun = false;
    const begin = () => {
      if (begun || gone) return;
      begun = true;
      near.disconnect();
      const engine: Promise<Engine> = import('./scenes/engine');
      queue = queue
        .then(() => (gone ? null : Promise.all([engine, args.current.load(), document.fonts.load('600 20px "Saira Variable"')])))
        .then((ready) => {
          if (gone || !ready) return;
          const [{ mount }, view] = ready;
          const stage = mount(canvas, view);
          stop = stage.stop;
          args.current.onReady?.(view);
          canvas.dataset.on = '';
          return stage.ready;
        })
        .catch((e) => {
          console.warn('3D scene not available:', e);
          document.documentElement.dataset.flat = '';
        });
    };
    const near = new IntersectionObserver(([e]) => e.isIntersecting && begin(), { rootMargin: '100% 0px' });
    // Everything else is prepared while the first screen is being read, or as soon as somebody scrolls
    const watch = () => near.observe(canvas);
    const timer = setTimeout(begin, first ? 0 : 5200);
    if (!first) addEventListener('scroll', watch, { once: true, passive: true });
    if (scrollY > 0) watch();
    return () => {
      gone = true;
      clearTimeout(timer);
      removeEventListener('scroll', watch);
      near.disconnect();
      stop?.();
    };
  }, [first]);
  return <canvas ref={ref} className={className} role="img" aria-label={label} />;
}
