/** The page powers up before it opens: every scene is prepared behind the loading screen, so nothing is being built
 *  any more once somebody scrolls. On a slow machine it opens anyway and the rest follows quietly.
 *  The splash screen itself is in index.html, so that it is there from the first moment. */
const LONGEST = 5000;
/** Opening any sooner would look like a flash */
const SHORTEST = 1300;
/** The current sets off right away and covers this much before the first scene is ready */
const START = 0.4;
const waiting = new Set<object>();
const then: (() => void)[] = [];
const root = document.documentElement;
let done = 0;
let first = false;
let opened = false;

let free: () => void;
let opening: Promise<void> | null = null;
/** Resolves at once, except while the page is opening: then everything that can wait does */
export const quietly = () => opening ?? Promise.resolve();
export const isOpen = () => opened;
export const whenOpen = (go: () => void) => void (opened ? go() : then.push(go));

function open() {
  if (opened) return;
  opened = true;
  opening = new Promise((go) => (free = go));
  // The current reaches the chip, the name lights up, and then the page opens
  setTimeout(() => {
    root.style.setProperty('--loaded', '1');
    setTimeout(() => (root.dataset.lit = ''), 260);
    setTimeout(() => {
      root.dataset.open = '';
      then.splice(0).forEach((go) => go());
      setTimeout(() => {
        document.querySelector('.splash')?.remove();
        opening = null;
        free();
      }, 1100);
    }, 720);
  }, Math.max(0, SHORTEST - performance.now()));
}
function check() {
  if (opened) return;
  root.style.setProperty('--loaded', (START + (1 - START) * (done / Math.max(1, done + waiting.size))).toFixed(3));
  if (root.dataset.flat !== undefined || (done && !waiting.size) || (first && performance.now() > LONGEST)) open();
}
root.style.setProperty('--loaded', String(START));
// The name appears in its own letters or not yet
const named = () => (root.dataset.named = '');
document.fonts.load('750 20px "Saira Variable"').then(named, named);
setTimeout(check, LONGEST + 50);
// Whatever happens, nobody is left in front of a closed door
setTimeout(open, LONGEST * 2);

/** Announces a scene; call the result when it is ready, or with `false` when it is not coming after all */
export function announce(isFirst = false) {
  const ticket = {};
  waiting.add(ticket);
  return (ready = true) => {
    if (!waiting.delete(ticket)) return;
    if (ready) {
      done++;
      if (isFirst) first = true;
      check();
    }
  };
}
