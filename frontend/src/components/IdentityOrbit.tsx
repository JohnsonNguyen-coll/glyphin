import { apps } from '../content'
import { Glyph } from '../Glyph'

export function IdentityOrbit({ paused, onIdentity }: { paused: boolean; onIdentity: () => void }) {
  return <section className="identity-orbit" aria-label="Apps connected to Agent ID">
    <div className="orbit-track orbit-track-outer" aria-hidden="true" />
    <div className="orbit-track orbit-track-inner" aria-hidden="true" />
    <div className="orbit-signal orbit-signal-gold" aria-hidden="true" />
    <div className="orbit-signal orbit-signal-blue" aria-hidden="true" />
    <div className="orbit-signal orbit-signal-outer" aria-hidden="true" />
    <div className="orbit-core">
      <Glyph paused={paused} />
      <button className="orbit-identity" type="button" onClick={onIdentity}>Agent ID</button>
    </div>
    {apps.map(app => <a className="orbit-app" data-app={app.key} href={`/app/${app.key}`} key={app.key}>{app.label}</a>)}
  </section>
}
