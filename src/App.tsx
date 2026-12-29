import { useEffect, useRef, useState, type ReactNode } from 'react';
import { CONTACT, PERSON } from './data';
import { pcb } from './scenes/pcb';
import type { Board, Program } from './scenes/board';
import type { Flight } from './scenes/flight';
import type { Follower } from './scenes/follower';
import { Scope } from './Scope';
import { RealBoard } from './RealBoard';
import { Stage } from './Stage';
import { Backdrop, Pins } from './Backdrop';
import { Flyby, show } from './Flyby';

const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

/** A copper track that lights up as you reach the next part of the board */
function Track({ flip }: { flip?: boolean }) {
  const ref = useRef<SVGSVGElement>(null);
  useEffect(() => {
    const eye = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) ref.current!.dataset.on = '';
      ref.current!.toggleAttribute('data-run', e.isIntersecting);
    }, { rootMargin: '0px 0px -22% 0px' });
    eye.observe(ref.current!);
    return () => eye.disconnect();
  }, []);
  const d = ['M800 0V60L740 120H90L40 170V212', 'M822 0V68L754 136H98L64 170V212', 'M844 0V76L768 152H106L88 170V212'];
  return (
    <svg ref={ref} className={flip ? 'track track-flip' : 'track'} viewBox="0 0 1200 220" aria-hidden="true">
      {d.map((p) => (
        <g key={p}>
          <path d={p} />
          <path d={p} pathLength={1} className="live" />
          <path d={p} pathLength={1} className="flow" />
        </g>
      ))}
      {[40, 64, 88].map((x) => (
        <circle key={x} cx={x} cy={212} r={6} />
      ))}
    </svg>
  );
}

function Hero() {
  return (
    <header className="hero" id="top">
      <Stage
        first
        className="hero-board"
        label="A blue circuit board with Abu Talib's name in gold and his photo on its display"
        load={async () => {
          const [{ hero }, { TextureLoader, SRGBColorSpace }] = await Promise.all([import('./scenes/hero'), import('three')]);
          const photo = await new TextureLoader().loadAsync('/abu-talib.webp');
          photo.colorSpace = SRGBColorSpace;
          photo.anisotropy = 8;
          return hero(photo);
        }}
      />
      <div className="hero-text wrap">
        <h1>{PERSON.name}</h1>
        <img className="hero-photo" src="/abu-talib.webp" alt="" />
        <p>{PERSON.intro}</p>
        <a className="button" href="#projects">See what I've built</a>
      </div>
    </header>
  );
}

const KHOJ = [
  ['Kit from IIT Bombay', 'We were selected, so they sent our team the real hardware to build and fly.'],
  ['Nobody steers', 'There is no pilot. A computer does the flying and sends its commands over ELRS, a long-range radio link.'],
  ['Codes on the map', 'ArUco codes are black and white squares a camera can read. They tell it exactly where everything is.'],
  ['8.5 × 8.5 training map', 'Our practice arena, where the drone learns to fly the mission on its own.'],
];
/** e-Yantra, the robotics competition of IIT Bombay */
function KhojProject() {
  const status = useRef<HTMLParagraphElement>(null);
  return (
    <section className="khoj" id="projects">
      <div className="wrap khoj-top">
        <h2>Selected in <span className="whole">e-Yantra</span>, IIT Bombay's robotics competition</h2>
        <div>
          <p>My team is in <strong>Khoj-o-Drone</strong>, a theme of e-Yantra 2026-27. <i>Khoj</i> means search: a small drone has to find survivors in a disaster zone, all by itself.</p>
          <p>Try it. You can't steer this one either. Tap the map to call for help, and it works out its own way around the rubble.</p>
        </div>
      </div>
      <div className="khoj-stage">
        <Stage label="A small drone that finds its own way over a map with ArUco codes, rubble and survivors" load={async () => (await import('./scenes/khoj')).khoj((text) => { if (status.current) status.current.textContent = text; })} />
        <p className="khoj-status" ref={status} />
      </div>
      <dl className="wrap khoj-facts">
        {KHOJ.map(([name, text]) => <div key={name}><dt>{name}</dt><dd>{text}</dd></div>)}
      </dl>
    </section>
  );
}

/** What is on the flight controller, in the order the scene points at it */
const LEFT = [
  ['ESP32-WROOM-32', 'The processor, with Wi-Fi and Bluetooth'],
  ['GPS port', 'Tells it where it is'],
  ['Voltage regulator', 'Keeps the supply steady'],
  ['Power inductor', 'Smooths the battery current'],
  ['MPU6050', 'Feels every tilt and turn'],
  ['M1 to M4', 'One output for each motor'],
  ['BOOT button', 'Gets it ready for new code'],
];
const RIGHT = [
  ['Capacitors and resistors', 'Filter noise and set levels'],
  ['BMP280', 'Reads height from air pressure'],
  ['HMC5883L', 'The compass'],
  ['CH340C', 'Translates USB for the processor'],
  ['RST button', 'Starts it over'],
  ['USB-C', 'Power and programming'],
];
const STORY = 21000;

function FlightProject() {
  const meters = useRef<HTMLElement[]>([]);
  const tags = useRef<HTMLElement[]>([]);
  const lines = useRef<SVGElement[]>([]);
  const stage = useRef<HTMLDivElement>(null);
  const view = useRef<Flight>();
  const [brain, setBrain] = useState(false);
  const now = useRef(brain);
  now.current = brain;
  const play = (on: boolean) => {
    view.current?.brain(on);
    setBrain(on);
    // Nothing falls through the picture while the names are being read
    show.quiet(on ? STORY : 0);
    if (on) stage.current!.scrollIntoView({ block: 'center' });
  };
  return (
    <section className="flight" id="flight">
      <Track flip />
      <div className="wrap flight-top">
        <h2>Modular flight controller</h2>
        <div>
          <p>The brain of a drone, split into modules that stack, so one part can change without redoing the rest. Sweep across the drone to give it a push, and watch its four motors bring it back level. Then look at the board that does the thinking.</p>
          <button type="button" className="button" onClick={() => play(true)}>See brain</button>
        </div>
      </div>
      <div className="flight-stage" ref={stage}>
        <Stage<Flight>
          label={brain ? 'The flight controller board: its parts drop into place, it turns around, and every part lifts off to show its name' : 'A drone that levels itself after every push'}
          load={async () => (await import('./scenes/flight')).flight(meters.current, tags.current, lines.current)}
          onReady={(v) => { view.current = v; if (now.current) v.brain(true); }}
        />
        <div className="names" aria-hidden={!brain}>
          <svg aria-hidden="true">
            {[...LEFT, ...RIGHT].map(([n], i) => <polyline key={n} ref={(e) => { if (e) lines.current[i] = e; }} />)}
          </svg>
          {[LEFT, RIGHT].map((side, s) => (
            <ul key={s}>
              {side.map(([n, text], i) => (
                <li key={n} ref={(e) => { if (e) tags.current[s * LEFT.length + i] = e; }}><strong>{n}</strong><span>{text}</span></li>
              ))}
            </ul>
          ))}
        </div>
        {brain && (
          <div className="replay">
            <button type="button" className="button" onClick={() => play(false)}>Back to the drone</button>
          </div>
        )}
        <div className="meters" data-off={brain || undefined} aria-hidden="true">
          <div>{[0, 1, 2, 3].map((i) => <i key={i}><b ref={(e) => { if (e) meters.current[i] = e; }} /></i>)}</div>
          Motor power
        </div>
      </div>
    </section>
  );
}

const SKETCHES: Record<Program, { name: string; label: string; min: number; max: number; step: number; start: number; code: (ms: number, word: string) => ReactNode[] }> = {
  blink: {
    name: 'Blink', label: 'Delay', min: 60, max: 1200, step: 20, start: 500,
    code: (ms) => ['void loop() {', <>  digitalWrite(<b>13</b>, HIGH);</>, <>  delay(<b>{ms}</b>);</>, <>  digitalWrite(<b>13</b>, LOW);</>, <>  delay(<b>{ms}</b>);</>, '}'],
  },
  morse: {
    name: 'Morse', label: 'Length of a dot', min: 60, max: 300, step: 10, start: 130,
    code: (ms, word) => [<>String word = <b>"{word}"</b>;</>, 'void loop() {', <>  for (char c : word) morse(c, <b>{ms}</b>);</>, <>  delay(<b>{ms * 7}</b>);</>, '}'],
  },
  servo: {
    name: 'Servo', label: 'Delay per degree', min: 2, max: 16, step: 1, start: 5,
    code: (ms) => ['#include <Servo.h>', 'void loop() {', <>  for (int a = 0; a {'<'} <b>360</b>; a++) {'{'}</>, '    arm.write(abs(a - 180));', <>    delay(<b>{ms}</b>);</>, '  }', '}'],
  },
};
const POWER = ['Power in', 'AMS1117 5.0 makes 5 V', 'AMS1117 3.3 makes 3.3 V', 'ATmega328P-U'];

function BoardProject() {
  const view = useRef<Board>();
  const code = useRef<HTMLPreElement>(null);
  const out = useRef<HTMLOutputElement>(null);
  const tags = useRef<HTMLElement[]>([]);
  const [program, setProgram] = useState<Program>('blink');
  const [speeds, setSpeeds] = useState({ blink: SKETCHES.blink.start, morse: SKETCHES.morse.start, servo: SKETCHES.servo.start });
  const [word, setWord] = useState('ABU');
  const [power, setPower] = useState(false);
  const [real, setReal] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  const { label, min, max, step, code: lines } = SKETCHES[program];
  const ms = speeds[program];
  // The board follows whatever is on the page, also when it is ready later than the page
  const tell = () => {
    view.current?.delay(ms);
    view.current?.load(program);
    view.current?.power(power);
  };
  const latest = useRef(tell);
  latest.current = tell;
  useEffect(() => latest.current(), [ms, program, power]);
  useEffect(() => view.current?.word(word), [word]);
  return (
    <section id="board">
      <div className="split split-left">
        <Track />
        <div className="wrap">
          <div className="words">
            <h2>Custom Arduino board</h2>
            <p>I designed and built my own Arduino Uno. This version has no USB, so every program goes in through an external programmer. Pick one and watch. Drag the board to turn it.</p>
            <div className="sketch">
              <div className="programs" role="group" aria-label="Program">
                {(Object.keys(SKETCHES) as Program[]).map((p) => <button key={p} type="button" aria-pressed={p === program} onClick={() => { setProgram(p); setReal(false); }}>{SKETCHES[p].name}</button>)}
              </div>
              <pre key={program} ref={code} aria-hidden="true">
                {lines(ms, word).map((l, i) => <span key={i}>{l}</span>)}
              </pre>
              <p className="serial"><span>Board says</span> <output ref={out} aria-live="off" /></p>
              {program === 'morse' && (
                <label>
                  Your word
                  <input type="text" value={word} maxLength={10} autoComplete="off" spellCheck={false} onChange={(e) => setWord(e.target.value.toUpperCase().replace(/[^A-Z0-9 ]/g, ''))} />
                </label>
              )}
              <label>
                {label}: {ms} ms
                <input type="range" min={min} max={max} step={step} value={ms} onChange={(e) => setSpeeds({ ...speeds, [program]: Number(e.target.value) })} />
              </label>
            </div>
            <div className="row">
              <button type="button" className="button" onClick={() => { setPower(!power); setReal(false); }}>{power ? 'Hide the power' : 'Follow the power'}</button>
              <button type="button" className="button" onClick={() => { setReal(!real); setPower(false); }}>{real ? 'Back to 3D' : 'See the real board'}</button>
            </div>
          </div>
        </div>
        <div className="stage-side" ref={stage}>
          <Stage<Board>
            label="His black Arduino-style board with a screw terminal, two regulators and an ATmega328P-U, running the chosen program"
            load={async () => (await import('./scenes/board')).board({
              say: (text) => { if (out.current) out.current.textContent = text; },
              line: (n) => [...(code.current?.children ?? [])].forEach((l, i) => l.toggleAttribute('data-now', i === n)),
              tags: tags.current,
            })}
            onReady={(v) => { view.current = v; v.word(word); latest.current(); }}
          />
          <RealBoard on={real} model={() => stage.current?.querySelector('canvas')} />
          {POWER.map((n, i) => <span key={n} className="volt" aria-hidden={!power} ref={(e) => { if (e) tags.current[i] = e; }}>{n}</span>)}
        </div>
      </div>
    </section>
  );
}

function FollowerProject() {
  const view = useRef<Follower>();
  // Remembered here too, for a tap that comes before the scene has loaded
  const wanted = useRef(false);
  const [pen, setPen] = useState(false);
  const [drawn, setDrawn] = useState(false);
  return (
    <section className="follower" id="follower">
      <Track flip />
      <div className="wrap follower-top">
        <h2>Line follower robot</h2>
        <div>
          <p>Five sensors look for the line, and the robot steers by what they see. {drawn ? 'That is your line it is following now.' : 'Draw any line on the mat, a loop or a squiggle, and it will follow it.'}</p>
          <button type="button" className="button touch-only" aria-pressed={pen} onClick={() => { wanted.current = !pen; view.current?.pen(!pen); setPen(!pen); }}>
            {pen ? 'Done drawing' : 'Draw a line'}
          </button>
        </div>
      </div>
      <div className="follower-stage" data-pen={pen || undefined}>
        <Stage<Follower>
          label="A small robot following a black line on a white mat; you can draw it a new one"
          load={async () => (await import('./scenes/follower')).follower(() => { setDrawn(true); setPen(false); if (!matchMedia('(hover: hover)').matches) view.current?.pen(false); })}
          onReady={(v) => { view.current = v; if (wanted.current) v.pen(true); }}
        />
      </div>
    </section>
  );
}

const STEPS = [
  ['Circuit', 'Draw what connects to what.'],
  ['Placement', 'Find every part its spot on the board.'],
  ['Routing', 'Lead the copper tracks from pin to pin without crossing.'],
  ['Finished board', 'Add the blue coating, the print and the parts.'],
];
function Pcb() {
  const ref = useRef<HTMLCanvasElement>(null);
  const demo = useRef<ReturnType<typeof pcb>>();
  const [step, setStep] = useState(0);
  useEffect(() => {
    demo.current = pcb(ref.current!, setStep, still);
    return () => demo.current?.stop();
  }, []);
  return (
    <section className="pcb" id="pcb">
      <Track flip />
      <div className="wrap">
        <h2>From circuit to board</h2>
        <p>I design PCBs, and this is the path every one of them takes. Your browser is routing this board live.</p>
        <div className="pcb-grid">
          <canvas ref={ref} role="img" aria-label="A circuit turning into a finished circuit board" />
          <ol>
            {STEPS.map(([name, text], i) => (
              <li key={name}>
                <button type="button" aria-pressed={i === step} onClick={() => demo.current?.jump(i)}>
                  <strong>{name}</strong>
                  <span>{text}</span>
                </button>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}

const LINKS = [
  CONTACT.email && ['Email', `mailto:${CONTACT.email}`, CONTACT.email],
  CONTACT.phone && ['Phone', `tel:${CONTACT.phone.replace(/\s/g, '')}`, CONTACT.phone],
  CONTACT.github && ['GitHub', CONTACT.github, 'GitHub'],
  CONTACT.linkedin && ['LinkedIn', CONTACT.linkedin, 'LinkedIn'],
  CONTACT.instagram && ['Instagram', CONTACT.instagram, 'Instagram'],
].filter(Boolean) as string[][];

export function App() {
  return (
    <>
      <Backdrop />
      <Flyby />
      <Pins />
      <nav className="nav" aria-label="Main">
        <div className="wrap">
          <a href="#projects">Projects</a>
          <a href="#pcb">PCB design</a>
          <a href="#education">Education</a>
          {LINKS.length > 0 && <a href="#contact">Contact</a>}
        </div>
      </nav>
      <Hero />
      <main>
        <KhojProject />
        <FlightProject />
        <BoardProject />
        <FollowerProject />
        <section className="split" id="arm">
          <Track />
          <div className="wrap">
            <div className="words">
              <h2>Robotic arm</h2>
              <p>Point anywhere and it reaches for you. Press and hold to close the gripper, and try to steal the chip from its tray.</p>
              <p>The arm only knows where its hand should be. It works backwards from there to the angle of every joint.</p>
            </div>
          </div>
          <Stage className="stage-side" label="A robotic arm that reaches for the pointer and carries a chip between two trays" load={async () => (await import('./scenes/arm')).arm()} />
        </section>
        <Pcb />
        <section className="education" id="education">
          <Track />
          <div className="wrap">
            <h2>Where I've studied</h2>
            <Scope />
          </div>
        </section>
      </main>
      <footer className="end" id="contact">
        <div className="wrap">
          {LINKS.length > 0 && (
            <>
              <h2>Let's build something</h2>
              <ul>{LINKS.map(([n, href, text]) => <li key={n}><a className="button" href={href}>{text}</a></li>)}</ul>
            </>
          )}
          {!still && (
            <div className="again">
              <h2>One more flight?</h2>
              <p>Send the drone around again, or drop another handful of parts and knock them about.</p>
              <button type="button" className="button" onClick={() => show.drone()}>Fly the drone</button>
              <button type="button" className="button" onClick={() => show.parts()}>Drop the parts</button>
            </div>
          )}
          <a href="#top">Back to top</a>
        </div>
        <p className="sign">{PERSON.name}</p>
      </footer>
    </>
  );
}
