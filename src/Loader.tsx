const PATHS = ['M0 96H250L300 146H470', 'M0 122H240L282 164H470', 'M0 182H470', 'M0 242H240L282 200H470', 'M0 268H250L300 218H470'];

function Copper() {
  return (
    <svg viewBox="0 0 1200 364" preserveAspectRatio="xMidYMid slice">
      {[0, 1].map((side) => (
        <g key={side} transform={side ? 'matrix(-1 0 0 1 1200 0)' : undefined}>
          {PATHS.map((d) => <path key={d} d={d} />)}
        </g>
      ))}
    </svg>
  );
}
/** Current runs in along the copper, to the chip and out again, as far as the page has been prepared */
export function Loader() {
  return (
    <div className="loader" role="status" aria-label="Loading">
      <div className="loader-board">
        <div className="loader-copper"><Copper /></div>
        <div className="loader-live"><div><Copper /></div></div>
        <div className="loader-chip"><i /><span>ABU TALIB</span></div>
      </div>
    </div>
  );
}
