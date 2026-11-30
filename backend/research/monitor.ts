import { setTimeout } from 'node:timers/promises'
import { captureEvidence, type EvidenceSnapshot } from './evidence'
import { MONITOR_INTERVAL, monitorEnds, updateMonitor } from './monitor-model'
import { currentMonitorCommand, monitorDirectory, monitorTasks, readMonitorState, saveMonitorState } from './monitor-store'

async function checkTask(directory: string) {
  const command = await currentMonitorCommand(directory)
  const now = Date.now()
  if (!command || command.action === 'stop' || monitorEnds(command) <= now) return
  const state = await readMonitorState(directory, command.issued)
  if (state && now - state.checkedAt < MONITOR_INTERVAL) return
  let observation: EvidenceSnapshot | undefined
  try { observation = await captureEvidence(command.source) }
  catch { /* Persist a failed check without discarding the last valid observations. */ }
  const current = await currentMonitorCommand(directory)
  if (current?.issued === command.issued && Date.now() < monitorEnds(command)) {
    await saveMonitorState(directory, command.issued, updateMonitor(state, now, observation))
  }
}

const root = monitorDirectory()
if (!root) throw new Error('Set GLYPHIN_MONITOR_DIR to the absolute data directory shared with the web server.')
const once = process.argv.includes('--once')
do {
  const tasks = await monitorTasks(root)
  for (let index = 0; index < tasks.length; index += 4) {
    const checked = await Promise.allSettled(tasks.slice(index, index + 4).map(checkTask))
    for (const result of checked) if (result.status === 'rejected') process.stderr.write('A source monitor could not read or save a check.\n')
  }
  if (!once) await setTimeout(60_000)
} while (!once)
