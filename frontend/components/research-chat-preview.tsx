'use client'

import { useEffect, useRef, useState } from 'react'
import { landing } from '@/locales/landing'
import { ResearchAgentLabel } from './ui/research-agent-label'

const chat = landing.chatPreview

export function ResearchChatPreview() {
  const preview = useRef<HTMLElement>(null)
  const [stage, setStage] = useState<'question' | 'checking' | 'answer'>('question')

  useEffect(() => {
    const element = preview.current
    if (!element) return
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    let checkingTimer: number | undefined
    let answerTimer: number | undefined

    const observer = new IntersectionObserver(([entry]) => {
      if (entry.intersectionRatio < .3) return
      observer.disconnect()
      if (motion.matches) {
        setStage('answer')
      } else {
        checkingTimer = window.setTimeout(() => setStage('checking'), 350)
        answerTimer = window.setTimeout(() => setStage('answer'), 2600)
      }
    }, { threshold: .3 })

    function reduceMotion() {
      if (!motion.matches) return
      window.clearTimeout(checkingTimer)
      window.clearTimeout(answerTimer)
      setStage('answer')
    }

    observer.observe(element)
    motion.addEventListener('change', reduceMotion)
    return () => {
      observer.disconnect()
      window.clearTimeout(checkingTimer)
      window.clearTimeout(answerTimer)
      motion.removeEventListener('change', reduceMotion)
    }
  }, [])

  return <section className="hero-monitor" ref={preview} aria-labelledby="hero-monitor-title">
    <div className="hero-monitor-screen">
      <header className="hero-monitor-heading">
        <h2 id="hero-monitor-title">{chat.title}</h2>
        <span>{chat.label}</span>
      </header>
      <div className="hero-monitor-dialog">
        <div className="hero-chat-question">
          <span>{chat.you}</span><p>{chat.question}</p>
        </div>
        <div className="hero-chat-response" data-stage={stage}>
          <ResearchAgentLabel>{chat.agent}</ResearchAgentLabel>
          {stage === 'answer' ? <>
            <p className="hero-chat-answer">{chat.answer}</p>
            <ul className="hero-chat-sources">
              {chat.sources.map(source => <li key={source.href}>
                <a href={source.href} target="_blank" rel="noreferrer">{source.label}</a>
              </li>)}
            </ul>
          </> : <p className="hero-chat-checking">{chat.working}</p>}
        </div>
      </div>
    </div>
  </section>
}
