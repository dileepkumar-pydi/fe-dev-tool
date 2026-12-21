export function formatUuidBatch(values, { uppercase, compact, json }) {
  const formatted = values.map((value) => {
    const id = compact ? value.replaceAll('-', '') : value
    return uppercase ? id.toUpperCase() : id
  })
  return json ? JSON.stringify(formatted, null, 2) : formatted.join('\n')
}
