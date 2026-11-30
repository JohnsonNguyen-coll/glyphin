import { randomUUID } from 'node:crypto'
import { mkdir, readdir, readFile, rename, unlink, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { monitorEnds, type MonitorCommand, type MonitorState, type MonitorView } from './monitor-model'

export function monitorDirectory() {
  const configured = process.env.GLYPHIN_MONITOR_DIR?.trim()
  return configured ? resolve(configured) : undefined
}

export function monitorTaskDirectory(root: string, registry: string, id: string) {
  if (!/^0x[0-9a-f]{40}$/i.test(registry) || !/^[1-9]\d{0,77}$/.test(id)) throw new Error('Invalid monitor task')
  return join(root, registry.toLowerCase() + '_' + id)
}

async function files(directory: string) {
  return readdir(directory).catch((error: unknown) => {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return []
    throw error
  })
}

async function writeRecord(directory: string, name: string, value: unknown) {
  await mkdir(directory, { recursive: true })
  const temporary = join(directory, randomUUID() + '.tmp')
  try {
    await writeFile(temporary, JSON.stringify(value), { flag: 'wx' })
    await rename(temporary, join(directory, name))
  } finally { await unlink(temporary).catch(() => undefined) }
}

export async function currentMonitorCommand(taskDirectory: string) {
  const directory = join(taskDirectory, 'commands')
  const latest = (await files(directory)).filter(name => /^\d{13}\.json$/.test(name)).sort().at(-1)
  if (latest) return JSON.parse(await readFile(join(directory, latest), 'utf8')) as MonitorCommand
}

export async function saveMonitorCommand(taskDirectory: string, command: MonitorCommand) {
  await writeRecord(join(taskDirectory, 'commands'), command.issued + '.json', command)
}

export async function readMonitorState(taskDirectory: string, issued: number) {
  try { return JSON.parse(await readFile(join(taskDirectory, 'checks', issued + '.json'), 'utf8')) as MonitorState }
  catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error }
}

export async function saveMonitorState(taskDirectory: string, issued: number, state: MonitorState) {
  await writeRecord(join(taskDirectory, 'checks'), issued + '.json', state)
}

export async function monitorView(taskDirectory: string, now = Date.now()): Promise<MonitorView> {
  const command = await currentMonitorCommand(taskDirectory)
  if (!command) return { available: true }
  if (command.action === 'stop') {
    return { available: true, status: 'stopped',
      activity: command.previousRun ? await readMonitorState(taskDirectory, command.previousRun) : undefined }
  }
  const endsAt = monitorEnds(command)
  return { available: true, status: endsAt <= now ? 'ended' : 'running', endsAt,
    activity: await readMonitorState(taskDirectory, command.issued) }
}

export async function monitorTasks(root: string) {
  return (await files(root)).filter(name => /^0x[0-9a-f]{40}_[1-9]\d{0,77}$/.test(name)).map(name => join(root, name))
}
