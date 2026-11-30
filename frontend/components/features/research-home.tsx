'use client'

import Link from 'next/link'
import { ResearchHistory } from './research-history'
import { ResearchDataTools } from './research-data-tools'
import { Tabs } from '@/components/ui/overlays'
import { Card, buttonStyles } from '@/components/ui/primitives'
import { researchWorkspace as copy } from '@/locales/research-workspace'
import { t } from '@/locales'
import { landing } from '@/locales/landing'

export function ResearchHome() {
  return <div className="research-home">
    <header className="page-heading section-heading">
      <div><h1>{t.nav.research}</h1><p>{t.sections.research.subtitle}</p></div>
      <Link className={buttonStyles()} href="/feed">{landing.browseFeed}</Link>
    </header>
    <Tabs label={t.nav.research} items={[
      { id: 'history', label: copy.history, content: <Card className="feature-card research-home-history"><ResearchHistory /></Card> },
      { id: 'data', label: copy.tools, content: <ResearchDataTools /> },
    ]} />
  </div>
}
