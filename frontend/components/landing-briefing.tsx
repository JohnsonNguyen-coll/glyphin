import Link from 'next/link'
import { briefingTopics, getFeedBriefing } from '../../backend/research/news'
import { locale, t } from '@/locales'
import { landing } from '@/locales/landing'

const date = new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric', timeZone: 'UTC' })

export async function LandingBriefing() {
  const briefing = await getFeedBriefing().catch(() => undefined)
  const highlights = briefing?.highlights ?? briefingTopics.map(topic => ({ topic, story: undefined }))
  return <aside className="landing-briefing" aria-labelledby="landing-briefing-title">
    <div className="landing-briefing-heading">
      <h2 id="landing-briefing-title">{landing.briefing}</h2>
      {!!briefing?.sources && <span>{t.home.sourceCount.replace('{count}', String(briefing.sources))}</span>}
    </div>
    {highlights.map(({ topic, story }) => <div className="landing-briefing-row" data-topic={topic} key={topic}>
      <Link className="landing-briefing-topic" href={'/app/feed?category=' + topic}>{t.home.categories[topic]}</Link>
      {story ? <>
        <Link className="landing-briefing-story" href={'/app/story/' + story.id}>{story.title}</Link>
        <div className="landing-briefing-meta"><span>{story.source}</span>
          <time dateTime={story.publishedAt}>{date.format(new Date(story.publishedAt))}</time></div>
      </> : <span className="landing-briefing-meta">{landing.briefingUnavailable}</span>}
    </div>)}
  </aside>
}

export function LandingBriefingSkeleton() {
  return <div className="landing-briefing" role="status">
    <div className="landing-briefing-heading"><h2>{landing.briefing}</h2><span>{t.common.loading}</span></div>
    {briefingTopics.map(topic => <div className="landing-briefing-row" data-topic={topic} key={topic}>
      <Link className="landing-briefing-topic" href={'/app/feed?category=' + topic}>{t.home.categories[topic]}</Link>
      <div className="landing-briefing-placeholder" aria-hidden="true" />
    </div>)}
  </div>
}
