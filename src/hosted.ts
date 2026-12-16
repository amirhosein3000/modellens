export const spaceURL: string = ''
export async function hosted(penalty: number, signal: AbortSignal) {
  if (!/^https:\/\/[a-z0-9-]+\.hf\.space$/.test(spaceURL)) throw Error()
  const settings = { signal, credentials: 'omit', referrerPolicy: 'no-referrer' } as const
  let response = await fetch(spaceURL + '/optimize', {
    ...settings,
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ penalty }),
  })
  while (response.ok) {
    const job = await response.json()
    if (job.state === 'done' && job.run?.penalty === penalty) return job.run
    if (job.state !== 'running') throw Error()
    await new Promise((resolve) => setTimeout(resolve, 4000))
    response = await fetch(spaceURL + '/status/' + penalty, { ...settings, cache: 'no-store' })
  }
  throw Error()
}
