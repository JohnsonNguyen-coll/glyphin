import Threads from './Threads'

export function SignalBackground({ tone }: { tone: 'forest' | 'paper' }) {
  const forest = tone === 'forest'
  return <div className="signal-background" data-tone={tone} aria-hidden="true">
    <Threads color={forest ? '#7ac49a' : '#65a285'}
      accentColor={forest ? '#e0ee96' : '#879f55'}
      lineCount={forest ? 36 : 25} amplitude={forest ? 1.2 : .9} distance={.54}
      angle={forest ? 13 : -16} speed={.7} softness={.25} thickness={.65}
      fade={.12} opacity={forest ? .84 : .68} enableMouseInteraction={false} />
  </div>
}
