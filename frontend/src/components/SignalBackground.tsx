import Threads from './Threads'

export function SignalBackground({ tone }: { tone: 'orbit' | 'threads' }) {
  return <div className="signal-background" data-tone={tone} aria-hidden="true">
    {tone === 'orbit' ? <div className="signal-orbits"><span /><span /><span /></div> :
      <Threads color="#9b69b5" accentColor="#e9ad66" lineCount={25} amplitude={.9} distance={.54}
        angle={-16} speed={.55} softness={.25} thickness={.65} fade={.12} opacity={.68} enableMouseInteraction={false} />}
  </div>
}
