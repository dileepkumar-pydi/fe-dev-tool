import { useState } from 'react'
import { SurfaceCard } from '../components/SurfaceCard'
import { previewSpringCron } from '../services/devToolApi'
import { compareProperties, mavenConflicts } from '../tools/javaBuild'

const examples = {
  maven: `[INFO] com.shop:orders:jar:1.0
[INFO] +- com.shop:client:jar:2.0:compile
[INFO] |  \\- (org.example:codec:jar:1.2:compile - omitted for conflict with 2.1)
[INFO] \\- org.example:codec:jar:2.1:compile`,
  properties: 'server.port=8080\nfeature.cache=true\nhttp.timeout=5s',
  updated: 'server.port=8090\nserver.port=9090\nfeature.cache=true\nhttp.retries=3',
  cron: '0 30 9 * * MON-FRI',
}

function MavenReport({ result }) {
  return <>
    <p>{result.dependencies} dependency entries · {result.conflicts.length} explicit conflicts</p>
    {!result.conflicts.length && <p>Check that the tree was generated with <code>-Dverbose</code>. Only explicit conflict markers are counted.</p>}
    {result.conflicts.map((item, index) => <article key={index} className="java-entry">
      <strong>{item.artifact}</strong>
      <p>Omitted {item.version} → Selected {item.selected} · {item.scope}</p>
      <code>{[item.module, ...item.via].filter(Boolean).join(' → ') || 'Direct dependency'}</code>
    </article>)}
  </>
}

function PropertyReport({ result }) {
  return Object.entries({
    added: 'Added', removed: 'Removed', changed: 'Changed',
    originalDuplicates: 'Overrides in original', updatedDuplicates: 'Overrides in updated',
  }).map(([key, label]) => <article key={key} className="java-entry">
    <strong>{label} · {result[key].length}</strong>
    {result[key].length > 0 && <pre>{result[key].map((item) => typeof item === 'string'
      ? item || '(empty key)' : (item.key || '(empty key)') + ' · line ' + item.line).join('\n')}</pre>}
  </article>)
}

function CronReport({ result, zone }) {
  return <ol className="java-runs">{result.map((run) => <li className="java-entry" key={run.utc}>
    <strong>{run.local.replace('T', ' ')} · {zone}</strong>
    <div>{run.utc.replace('T', ' ').replace('Z', ' UTC')}</div>
  </li>)}</ol>
}

export function JavaBuildTools({ mode }) {
  const cron = mode === 'cron'
  const properties = mode === 'properties'
  const [input, setInput] = useState(examples[mode])
  const [updated, setUpdated] = useState(properties ? examples.updated : '')
  const [zone, setZone] = useState(Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC')
  const [start, setStart] = useState('')
  const [count, setCount] = useState('5')
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const action = cron ? 'Preview runs' : properties ? 'Compare keys' : 'Find conflicts'
  const hasInput = Boolean(input.trim() || (properties && updated.trim()))

  function reset() {
    setResult(null)
    setError('')
  }

  function fill(example) {
    reset()
    setInput(example ? examples[mode] : '')
    setUpdated(properties && example ? examples.updated : '')
    setStart('')
    setCount('5')
  }

  async function submit(event) {
    event.preventDefault()
    reset()
    setBusy(true)
    try {
      if (cron) setResult((await previewSpringCron(input, zone, start, Number(count))).data)
      else if (properties) setResult(compareProperties(input, updated))
      else setResult(mavenConflicts(input))
    } catch (failure) {
      setError(failure.message)
    } finally {
      setBusy(false)
    }
  }

  return <div className="tool-grid">
    <SurfaceCard title={cron ? 'Schedule' : properties ? 'Configuration files' : 'Dependency tree'}
      actions={<button type="button" className="tool-action tool-action--compact" disabled={busy} onClick={() => fill(true)}>Example</button>}>
      <form onSubmit={submit} onChange={reset} className="form-fields java-build">
        {cron ? <>
          <label>Spring cron expression
            <input required className="tool-input code-input" value={input} disabled={busy} maxLength={256}
              onChange={(event) => setInput(event.target.value)} />
          </label>
          <small>Second · Minute · Hour · Day of month · Month · Day of week</small>
          <label>Time zone
            <input required className="tool-input" list="cron-zones" disabled={busy} value={zone} onChange={(event) => setZone(event.target.value)} />
            <datalist id="cron-zones">{['UTC', ...(Intl.supportedValuesOf?.('timeZone') || [])].map((id) => <option key={id} value={id} />)}</datalist>
          </label>
          <label>Start after (local time, defaults to now)
            <input className="tool-input" type="datetime-local" step="1" value={start} disabled={busy} onChange={(event) => setStart(event.target.value)} />
          </label>
          <label>Runs (1–50)
            <input className="tool-input" type="number" min="1" max="50" required disabled={busy} value={count} onChange={(event) => setCount(event.target.value)} />
          </label>
        </> : <>
          <label>{properties ? 'Original .properties' : 'mvn dependency:tree -Dverbose'}
            <textarea className="tool-textarea code-input" value={input} spellCheck={false} placeholder={properties ? 'Paste the original properties here.' : 'Paste the verbose Maven dependency tree here.'}
              onChange={(event) => setInput(event.target.value)} />
          </label>
          {properties && <label>Updated .properties
            <textarea className="tool-textarea code-input" value={updated} spellCheck={false} placeholder="Paste the updated properties here."
              onChange={(event) => setUpdated(event.target.value)} />
          </label>}
        </>}
        <small>{cron ? 'The configured API calculates run times. No job is scheduled.' :
          properties ? 'Compared locally. The last definition of each key wins.' : 'Analyzed locally. No build data is uploaded.'}</small>
        <div className="action-row">
          <button className="tool-action tool-action--primary" type="submit" disabled={busy || !hasInput}>
            {busy ? 'Working…' : action}
          </button>
          <button className="tool-action" type="button" disabled={busy} onClick={() => fill(false)}>Clear</button>
        </div>
        {error && <p className="status-message status-message--error" role="alert">{error}</p>}
      </form>
    </SurfaceCard>
    <SurfaceCard title={cron ? 'Upcoming runs' : properties ? 'Key changes' : 'Version conflicts'}>
      {result ? <div className="java-report">
        {cron ? <CronReport result={result} zone={zone} /> : properties ? <PropertyReport result={result} /> : <MavenReport result={result} />}
      </div> : <div className="output-empty">{hasInput ? 'Select ' + action + ' to see the result.' : 'Paste input or load the example to get started.'}</div>}
    </SurfaceCard>
  </div>
}
