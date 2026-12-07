import Link from 'next/link'
import type { ReactNode } from 'react'
import { briefingTopics, getFeedBriefing } from '../../backend/research/news'
import { locale, t } from '@/locales'
import { landing } from '@/locales/landing'

const date = new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric', timeZone: 'UTC' })
type Highlight = Awaited<ReturnType<typeof getFeedBriefing>>['highlights'][number]

function BriefingFrame({ children, status, loading }: { children: ReactNode; status?: string; loading?: boolean }) {
  return <aside className="landing-briefing" aria-labelledby="landing-briefing-title" aria-busy={loading}>
    <header className="landing-briefing-heading">
      <h2 id="landing-briefing-title">{landing.briefing}</h2>
      {status && <span>{status}</span>}
    </header>
    {children}
    <Link className="landing-briefing-feed" href="/app/feed">{landing.browseFeed}</Link>
  </aside>
}

function BriefingStory({ topic, story, featured, loading }: Highlight & { featured?: boolean; loading?: boolean }) {
  return <article className="landing-briefing-row" data-topic={topic} data-featured={featured || undefined}>
    <Link className="landing-briefing-topic" href={`/app/feed?category=${topic}`}>{t.home.categories[topic]}</Link>
    {story ? <>
      <h3><Link className="landing-briefing-story" href={`/app/story/${story.id}`}>{story.title}</Link></h3>
      <div className="landing-briefing-meta"><span>{story.source}</span>
        <time dateTime={story.publishedAt}>{date.format(new Date(story.publishedAt))}</time></div>
    </> : loading
      ? <div className="landing-briefing-placeholder" aria-hidden="true" />
      : <span className="landing-briefing-meta">{landing.briefingUnavailable}</span>}
  </article>
}

export async function LandingBriefing() {
  const briefing = await getFeedBriefing().catch(() => undefined)
  const highlights = briefing?.highlights ?? briefingTopics.map(topic => ({ topic, story: undefined }))
  const featured = highlights.find(({ story }) => story) ?? highlights[0]
  return <BriefingFrame status={briefing?.sources ? t.home.sourceCount.replace('{count}', String(briefing.sources)) : undefined}>
    <BriefingStory {...featured} featured />
    {highlights.filter(item => item !== featured).map(item => <BriefingStory {...item} key={item.topic} />)}
  </BriefingFrame>
}

export function LandingBriefingSkeleton() {
  return <BriefingFrame status={t.common.loading} loading>
    {briefingTopics.map((topic, index) => <BriefingStory key={topic} topic={topic} story={undefined} featured={index === 0} loading />)}
  </BriefingFrame>
}
