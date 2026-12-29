import { useEffect, useRef, useState } from 'react';
import { CONTACT, PERSON } from './data';
import { pcb } from './scenes/pcb';
import type { Board } from './scenes/board';
import type { Flight } from './scenes/flight';
import type { Follower } from './scenes/follower';
import { Scope } from './Scope';
import { Loader } from './Loader';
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

function BoardProject() {
  const view = useRef<Board>();
  const [ms, setMs] = useState(500);
  const now = useRef(ms);
  now.current = ms;
  return (
    <section className="split split-left" id="board">
      <Track />
      <div className="wrap">
        <div className="words">
          <h2>Custom Arduino board</h2>
          <p>I know the Arduino Uno well enough to make my own. This is the first program everyone runs on one. Slide the delay and the light on the board follows. Drag the board to turn it.</p>
          <div className="sketch">
            <pre aria-hidden="true">
              <span>void loop() {'{'}</span>
              <span>  digitalWrite(<b>13</b>, HIGH);</span>
              <span className="hot">  delay(<b>{ms}</b>);</span>
              <span>  digitalWrite(<b>13</b>, LOW);</span>
              <span className="hot">  delay(<b>{ms}</b>);</span>
              <span>{'}'}</span>
            </pre>
            <label>
              Delay: {ms} ms
              <input type="range" min={60} max={1200} step={20} value={ms} onChange={(e) => { const v = Number(e.target.value); setMs(v); view.current?.delay(v); }} />
            </label>
          </div>
        </div>
      </div>
      <Stage<Board> className="stage-side" label="A black Arduino-style board with gold contacts and a blinking light" load={async () => (await import('./scenes/board')).board()} onReady={(v) => { view.current = v; v.delay(now.current); }} />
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
      <Loader />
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
        <section className="kojo" id="projects">
          <Stage label="A line drawing of a drone that draws itself and takes off" load={async () => (await import('./scenes/kojo')).kojo()} />
          <div className="wrap">
            <h2>My drone idea was selected by IIT Bombay</h2>
            <p>It's called the Kojo Drone. Every build starts on the drawing board, so watch this one leave it.</p>
          </div>
        </section>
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
