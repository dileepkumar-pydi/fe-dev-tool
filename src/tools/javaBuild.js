function lines(input) {
  if (input.length > 1_000_000) throw new Error('Use a smaller excerpt (up to one million characters).')
  return input.split(/\r\n?|\n/)
}

export function mavenConflicts(input) {
  const conflicts = []
  let module = ''
  let dependencies = 0
  let path = []
  for (const raw of lines(input)) {
    // eslint-disable-next-line no-control-regex -- Maven console colors begin with ASCII ESC.
    const line = raw.replace(/\x1b\[[\d;]*m/g, '').replace(/^\[INFO\] ?/, '')
    const branch = line.match(/^((?:[| ] {2})*)(?:\+- |[\\]- )(.+)$/)
    if (!branch) {
      if (/^[\w.-]+:[\w.-]+:[\w.-]+:[^\s:]+$/.test(line.trim())) {
        module = line.trim()
        path = []
      }
      continue
    }
    const depth = branch[1].length / 3
    const coordinate = branch[2].replace(/^\(/, '').split(/[\s)]/, 1)[0]
    const parts = coordinate.split(':')
    if (parts.length !== 5 && parts.length !== 6) continue
    dependencies++
    const scope = parts.pop()
    const version = parts.pop()
    const artifact = parts.join(':')
    path.length = depth
    const omitted = branch[2].match(/omitted for conflict with ([^\s;)]+)/)
    if (omitted) {
      conflicts.push({ module, artifact, scope, version, selected: omitted[1], via: path.filter(Boolean) })
    }
    path.push(coordinate)
  }
  if (!dependencies) throw new Error('Paste the text output of mvn dependency:tree -Dverbose, including the tree branches.')
  return { dependencies, conflicts }
}

function unescapeProperty(text, line) {
  return text.replace(/\\(u[0-9a-fA-F]{4}|.)/gs, (_, escape) => {
    if (escape === 'u') throw new Error('Malformed Unicode escape on line ' + line)
    if (escape.startsWith('u')) return String.fromCharCode(parseInt(escape.slice(1), 16))
    return ({ t: '\t', r: '\r', n: '\n', f: '\f' })[escape] ?? escape
  })
}

function readProperties(input) {
  const rows = lines(input)
  const values = new Map()
  const duplicates = []
  for (let i = 0; i < rows.length; i++) {
    const number = i + 1
    let line = rows[i].replace(/^[ \t\f]+/, '')
    if (!line || /^[#!]/.test(line)) continue
    while (line.endsWith('\\')) {
      let j = line.length - 1
      while (j >= 0 && line[j] === '\\') j--
      if ((line.length - 1 - j) % 2 === 0) break
      line = line.slice(0, -1)
      if (++i >= rows.length) break
      line += rows[i].replace(/^[ \t\f]+/, '')
    }
    let end = 0
    while (end < line.length && !/[=:\t\f ]/.test(line[end])) {
      end += line[end] === '\\' ? 2 : 1
    }
    const key = unescapeProperty(line.slice(0, end), number)
    const value = unescapeProperty(line.slice(end).replace(/^[ \t\f]*[=:]?[ \t\f]*/, ''), number)
    if (values.has(key)) duplicates.push({ key, line: number })
    values.set(key, value)
  }
  return { values, duplicates }
}

export function compareProperties(original, updated) {
  const read = (input, label) => {
    try { return readProperties(input) }
    catch (error) { throw new Error(label + ' — ' + error.message, { cause: error }) }
  }
  const before = read(original, 'Original')
  const after = read(updated, 'Updated')
  const added = [...after.values.keys()].filter((key) => !before.values.has(key))
  const removed = [...before.values.keys()].filter((key) => !after.values.has(key))
  const changed = [...before.values.keys()].filter((key) => after.values.has(key) && before.values.get(key) !== after.values.get(key))
  return { added, removed, changed, originalDuplicates: before.duplicates, updatedDuplicates: after.duplicates }
}
