/** The page powers up before it opens: every scene is prepared behind the loading screen, so nothing is being built
 *  any more once somebody scrolls. On a slow machine it opens anyway and the rest follows quietly. */
const LONGEST = 9000;
const waiting = new Set<object>();
const then: (() => void)[] = [];
const root = document.documentElement;
let done = 0;
let first = false;
let opened = false;

export const isOpen = () => opened;
export const whenOpen = (go: () => void) => void (opened ? go() : then.push(go));

function open() {
  if (opened) return;
  opened = true;
  root.style.setProperty('--loaded', '1');
  // The last stretch of the track is seen to fill before the page opens
  setTimeout(() => {
    root.dataset.open = '';
    then.splice(0).forEach((go) => go());
  }, 260);
}
function check() {
  if (opened) return;
  root.style.setProperty('--loaded', (done / Math.max(1, done + waiting.size)).toFixed(3));
  if (root.dataset.flat !== undefined || (done && !waiting.size) || (first && performance.now() > LONGEST)) open();
}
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
