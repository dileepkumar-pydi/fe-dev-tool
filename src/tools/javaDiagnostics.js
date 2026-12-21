function linesOf(input) {
  if (input.length > 2_000_000) throw new Error('Paste a smaller excerpt (up to 2 million characters).')
  return input.split(/\r\n?|\n/)
}

function frameOf(line) {
  return line.trim().match(/^at\s+([^\s(]+\([^)]*\))/)?.[1]
}

export function analyzeTrace(input, prefix = '') {
  const causes = []
  let suppressedIndent = null
  for (const raw of linesOf(input)) {
    const line = raw.trim()
    if (!line) continue
    const indent = raw.length - raw.trimStart().length
    if (suppressedIndent !== null && indent >= suppressedIndent) continue
    suppressedIndent = null
    if (line.startsWith('Suppressed:')) {
      suppressedIndent = indent
      continue
    }
    const frame = frameOf(line)
    if (frame) {
      causes.at(-1)?.frames.push(frame)
      continue
    }
    const cause = line.match(/^Caused by:\s*(.+)/)
    const header = line.match(/(?:^|\s)((?:[\w$]+\.)*[\w$]*(?:Exception|Error|Throwable)(?::.*)?)$/)
    if (cause || (!causes.length && header)) {
      causes.push({ label: (cause || header)[1], frames: [] })
    } else if (causes.length && header) {
      break
    }
  }
  if (!causes.length) throw new Error('Paste one exception with its Java stack frames and Caused by lines.')
  const scope = prefix.trim().replace(/\.$/, '')
  const chain = causes.reverse()
  for (const cause of chain) {
    cause.location = cause.frames.find((frame) => {
      const method = frame.slice(frame.lastIndexOf('/') + 1)
      return !scope || method.startsWith(scope + '.')
    })
  }
  return chain
}

export function analyzeThreads(input) {
  const threads = []
  const owners = new Map()
  let current
  for (const line of linesOf(input)) {
    const header = line.match(/^"(.+)"(?:\s|$)/)
    if (header) {
      current = { name: header[1], frames: [], locks: [] }
      continue
    }
    if (!current) continue
    const state = line.match(/^\s*java\.lang\.Thread\.State:\s+([A-Z_]+)/)
    if (state && !current.state) {
      current.state = state[1]
      threads.push(current)
      continue
    }
    if (!current.state) continue
    if (!line.trim()) {
      current = null
      continue
    }
    const frame = frameOf(line)
    if (frame) current.frames.push(frame)
    const released = line.match(/-\s+waiting on <([^>]+)>/)
    if (released) current.released = released[1]
    const lock = line.match(/-\s+(locked|waiting to lock|waiting to re-lock in wait\(\))\s+<([^>]+)>/)
    if (lock?.[1] === 'locked') current.locks.push(lock[2])
    else if (lock) current.waiting = lock[2]
  }
  if (!threads.length) throw new Error('Paste a jstack or jcmd Thread.print dump with thread names and java.lang.Thread.State lines.')
  for (const thread of threads) {
    for (const id of thread.locks) {
      if (thread.waiting !== id && thread.released !== id) owners.set(id, thread.name)
    }
  }
  const groups = new Map()
  const counts = {}
  for (const thread of threads) {
    const { state, frames, waiting } = thread
    counts[state] = (counts[state] || 0) + 1
    const key = JSON.stringify([state, frames, waiting])
    if (!groups.has(key)) groups.set(key, { state, frames, waiting, owner: owners.get(waiting), names: [] })
    groups.get(key).names.push(thread.name)
  }
  return { total: threads.length, counts, groups: [...groups.values()].sort((a, b) => b.names.length - a.names.length) }
}
