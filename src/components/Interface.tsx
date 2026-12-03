function Wordmark() {
  return <span className="wordmark" aria-hidden="true">STILL<span className="word-slash">/</span>MOTION</span>
}
export function Icon({ name, size = 16 }: { name: 'close' | 'prev' | 'next'; size?: number }) {
  const paths = {
    close: 'm5 5 14 14M19 5 5 19',
    prev: 'm10 5-7 7 7 7M3 12h18',
    next: 'm14 5 7 7-7 7M21 12H3',
  }
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="square" aria-hidden="true"><path d={paths[name]} /></svg>
}
export function ModeControls({ mode, available, setMode }: {
  mode: 'canvas' | 'index'; available: boolean; setMode(value: 'canvas' | 'index'): void
}) {
  return <div className="floating-bar mode-controls">
    <h1 aria-label="Still / Motion"><Wordmark /></h1>
    <div className="mode-switch" role="group" aria-label="Gallery view">
      {available && <button aria-pressed={mode === 'canvas'} onClick={() => setMode('canvas')}>Canvas</button>}
      <button aria-pressed={mode === 'index'} onClick={() => setMode('index')}>Index</button>
    </div>
  </div>
}
export function Loader({ value }: { value: number }) {
  return <div className={'loader ' + (value >= 100 ? 'is-ready' : '')} aria-hidden={value >= 100}>
    <Wordmark /><span role="progressbar" aria-label="Loading opening photographs" aria-valuemin={0} aria-valuemax={100} aria-valuenow={value}>{value}%</span>
  </div>
}
