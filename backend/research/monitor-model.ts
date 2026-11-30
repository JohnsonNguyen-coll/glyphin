import { z } from 'zod'
import type { EvidenceSnapshot } from './evidence'
import { compareSource } from './source-diff'

export const MONITOR_INTERVAL = 60 * 60_000
export const monitorIntent = z.object({
  action: z.enum(['start', 'stop']),
  source: z.string().url().max(2048),
  days: z.union([z.literal(7), z.literal(14), z.literal(30)]),
  issued: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
})
export type MonitorIntent = z.infer<typeof monitorIntent>
export type MonitorCommand = MonitorIntent & { owner: string; previousRun?: number }
export type MonitorState = {
  checkedAt: number
  failed: boolean
  history: EvidenceSnapshot[]
}
export type MonitorView = {
  available: boolean
  status?: 'running' | 'stopped' | 'ended'
  endsAt?: number
  activity?: MonitorState
}

export function monitorMessage(origin: string, registry: string, task: string, owner: string, intent: MonitorIntent) {
  return [
    'Glyphin: ' + intent.action + ' public source monitoring', origin, registry.toLowerCase(), task,
    owner.toLowerCase(), intent.source, String(intent.days), String(intent.issued),
  ].join('\n')
}

export function monitorEnds(command: MonitorCommand) { return command.issued + command.days * 86_400_000 }

export function updateMonitor(state: MonitorState | undefined, checkedAt: number, snapshot?: EvidenceSnapshot): MonitorState {
  const history = state?.history ?? []
  const latest = history.at(-1)
  const changed = snapshot && (!latest || compareSource(latest, snapshot).length > 0)
  return { checkedAt, failed: !snapshot, history: changed ? [...history, snapshot].slice(-12) : history }
}
