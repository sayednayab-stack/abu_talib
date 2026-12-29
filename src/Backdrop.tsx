import { useEffect, useRef, useState } from 'react';
import { boardTile } from './scenes/route';

/** Every part of the page, with the coating its board has. Real boards come in these colors too. */
const SECTIONS = [
  ['top', 'Start', '#0b2f80'],
  ['projects', 'Khoj-o-Drone', '#081330'],
  ['flight', 'Flight controller', '#33207f'],
  ['board', 'Arduino board', '#045158'],
  ['follower', 'Line follower', '#0c4a33'],
  ['arm', 'Robotic arm', '#66172b'],
  ['pcb', 'PCB design', '#0b2f80'],
  ['education', 'Education', '#081330'],
  ['contact', 'The end', '#081330'],
] as const;

/** Which part of the page is in the middle of the screen */
function useHere() {
  const [here, setHere] = useState(0);
  useEffect(() => {
    const parts = SECTIONS.map(([id]) => document.getElementById(id)!);
    const eye = new IntersectionObserver((all) => all.forEach((e) => e.isIntersecting && setHere(parts.indexOf(e.target as HTMLElement))), { rootMargin: '-50% 0px -50% 0px' });
    parts.forEach((p) => eye.observe(p));
    return () => eye.disconnect();
  }, []);
  return here;
}

/** The board the page is made of. Its copper lights up around the pointer. */
export function Backdrop() {
  const color = SECTIONS[useHere()][2];
  const copper = useRef<HTMLDivElement>(null);
  const probe = useRef<HTMLDivElement>(null);
  useEffect(() => document.querySelector('meta[name="theme-color"]')?.setAttribute('content', color), [color]);
  useEffect(() => {
    boardTile().then(([faint, full]) => {
      copper.current?.style.setProperty('--tracks', faint);
      copper.current?.style.setProperty('--copper', full);
    });
    if (!matchMedia('(hover: hover)').matches) return;
    let raf = 0, x = 0, y = 0;
    const paint = () => {
      raf = 0;
      const p = probe.current!;
      const [left, top] = [x - p.offsetWidth / 2, y + scrollY - p.offsetHeight / 2];
      p.style.transform = `translate(${left}px, ${top}px)`;
      // The mask is shifted back, so the lit copper lies exactly on the copper of the page
      p.style.setProperty('--at', `${(copper.current!.offsetWidth - 1440) / 2 - left}px ${-top}px`);
      p.dataset.on = '';
    };
    const ask = () => { raf ||= requestAnimationFrame(paint); };
    const move = (e: PointerEvent) => { x = e.clientX; y = e.clientY; ask(); };
    const scroll = () => { if (probe.current!.dataset.on !== undefined) ask(); };
    addEventListener('pointermove', move, { passive: true });
    addEventListener('scroll', scroll, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      removeEventListener('pointermove', move);
      removeEventListener('scroll', scroll);
    };
  }, []);
  return (
    <>
      <div className="coats" aria-hidden="true">
        {[...new Set(SECTIONS.map((s) => s[2]))].map((c) => <i key={c} style={{ background: c }} data-on={c === color || undefined} />)}
      </div>
      <div ref={copper} className="copper" aria-hidden="true"><div ref={probe} className="probe" /></div>
    </>
  );
}

/** The way around the page, as the pins of a chip along the edge */
export function Pins() {
  const here = useHere();
  return (
    <nav className="pins" aria-label="Sections" data-on={here > 0 || undefined}>
      {SECTIONS.map(([id, name], i) => (
        <a key={id} href={`#${id}`} aria-current={i === here || undefined}><span>{name}</span></a>
      ))}
    </nav>
  );
}
