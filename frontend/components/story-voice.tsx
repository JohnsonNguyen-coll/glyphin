'use client'

import { useEffect, useRef, useState } from 'react'
import { Mic } from 'lucide-react'
import { Button } from '@/components/ui/primitives'
import { t } from '@/lib/i18n'

type Capture = {
  start(): void
  stop(): void
  abort(): void
  lang: string
  onresult?: (event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void
  onerror?: () => void
  onend?: () => void
}

export function StoryVoice({ onTranscript }: { onTranscript: (transcript: string) => void }) {
  const [recording, setRecording] = useState(false)
  const [notice, setNotice] = useState('')
  const active = useRef<Capture | undefined>(undefined)
  useEffect(() => () => { if (active.current) {
    active.current.onend = undefined
    active.current.onerror = undefined
    active.current.onresult = undefined
    active.current.abort()
  } }, [])

  function toggle() {
    if (active.current) { active.current.stop(); return }
    const globals = window as unknown as { SpeechRecognition?: new () => Capture; webkitSpeechRecognition?: new () => Capture }
    const Recognition = globals.SpeechRecognition ?? globals.webkitSpeechRecognition
    if (!Recognition) { setNotice(t.story.voiceUnavailable); return }
    const recording = new Recognition()
    recording.lang = navigator.language
    setNotice('')
    recording.onresult = event => {
      const transcript = Array.from(event.results).map(result => result[0]?.transcript ?? '').join(' ').trim()
      if (transcript) onTranscript(transcript)
    }
    recording.onend = () => { active.current = undefined; setRecording(false) }
    recording.onerror = () => { active.current = undefined; setRecording(false); setNotice(t.story.voiceFailed) }
    try {
      recording.start()
      active.current = recording
      setRecording(true)
    } catch { setNotice(t.story.voiceFailed) }
  }

  return <div className="assign-voice">
    <Button variant="secondary" onClick={toggle} aria-pressed={recording}><Mic size={16} aria-hidden="true" />{recording ? t.story.stopRecording : t.story.mic}</Button>
    {recording && <div className="voice-indicator" role="status"><span aria-hidden="true" className="voice-wave">{Array.from({ length: 5 }, (_, index) => <i key={index} />)}</span>{t.story.recording}</div>}
    {notice && <p role="status">{notice}</p>}
  </div>
}
