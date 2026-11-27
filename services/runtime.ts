import { readFile } from 'node:fs/promises'
import { createGlyphin, deployment } from '../sdk/index.js'

export async function connect() {
  const file = process.env.GLYPHIN_DEPLOYMENT || 'public/deployment.local.json'
  const api = createGlyphin(deployment(JSON.parse(await readFile(file, 'utf8'))))
  await api.verify()
  return api
}

export const stringify = (value: unknown) => JSON.stringify(value, (_, item) => typeof item === 'bigint' ? item.toString() : item)
