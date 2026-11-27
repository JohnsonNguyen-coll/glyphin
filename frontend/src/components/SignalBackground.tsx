import Threads from './Threads'

export function SignalBackground({ paused, tone }: { paused: boolean; tone: 'forest' | 'paper' }) {
  const forest = tone === 'forest'
  return <div className="signal-background" data-tone={tone} aria-hidden="true">
    <Threads paused={paused} color={forest ? '#7ac49a' : '#65a285'}
      accentColor={forest ? '#e0ee96' : '#879f55'}
      lineCount={forest ? 36 : 25} amplitude={forest ? 1.2 : .9} distance={.54}
      angle={forest ? 13 : -16} speed={.7} softness={.25} thickness={.65}
      fade={.12} opacity={forest ? .84 : .68} enableMouseInteraction={false} />
  </div>
}

export function MotionControl({ paused, onToggle }: { paused: boolean; onToggle: () => void }) {
  return <button className="motion-toggle" type="button" onClick={onToggle}>
    {paused ? 'Resume motion' : 'Pause motion'}
  </button>
}
