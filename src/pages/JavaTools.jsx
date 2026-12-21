import { useState } from 'react'
import { SurfaceCard } from '../components/SurfaceCard'
import { generateJavaRecord } from '../services/devToolApi'
import { analyzeThreads, analyzeTrace } from '../tools/javaDiagnostics'
import { APP_ROUTES, toHash } from '../utils/appRouter'
import { JavaBuildTools } from './JavaBuildTools'
import '../styles/java.css'

const examples = {
  trace: `java.util.concurrent.CompletionException: Order lookup failed
    at java.base/java.util.concurrent.CompletableFuture.join(CompletableFuture.java:2118)
    at com.shop.OrderController.fetch(OrderController.java:35)
Caused by: java.lang.IllegalArgumentException: Missing SKU
    at com.shop.Inventory.reserve(Inventory.java:72)
    at com.shop.OrderService.submit(OrderService.java:48)
    ... 2 more`,
  threads: `"worker-1" #21
   java.lang.Thread.State: BLOCKED (on object monitor)
    at com.shop.Stock.reserve(Stock.java:45)
    - waiting to lock <0x0abc>

"worker-2" #22
   java.lang.Thread.State: BLOCKED (on object monitor)
    at com.shop.Stock.reserve(Stock.java:45)
    - waiting to lock <0x0abc>

"writer" #23
   java.lang.Thread.State: RUNNABLE
    at com.shop.Stock.update(Stock.java:31)
    - locked <0x0abc>`,
  record: `{
  "order-id": 1042,
  "customer": { "name": "Asha" },
  "items": [
    { "sku": "AC-2", "price": 49.95 },
    { "sku": "BT-3", "quantity": 2 }
  ]
}`,
}

function ThreadReport({ result }) {
  const [filter, setFilter] = useState('')
  const groups = result.groups.filter((group) => !filter || group.state === filter)
  return <>
    <div className="java-states">
      {Object.entries({ All: result.total, ...result.counts }).map(([state, count]) => {
        const value = state === 'All' ? '' : state
        return <button key={state} type="button" aria-pressed={filter === value} onClick={() => setFilter(value)}>
          {state} · {count}
        </button>
      })}
    </div>
    <p>{groups.length} matching stack groups</p>
    {groups.map((group, i) => <details key={filter + i} className="java-entry" open={i === 0}>
      <summary>{group.names.length} × {group.state} · {group.frames[0] || 'No frame'}</summary>
      <p>{group.names.join(', ')}</p>
      {group.waiting && <strong>Monitor {group.waiting} · {group.owner ? 'Held by ' + group.owner : 'Owner unknown'}</strong>}
      <pre>{group.frames.join('\n')}</pre>
    </details>)}
  </>
}

function TraceReport({ result }) {
  return result.map((cause, index) => <article className="java-entry" key={index}>
    <strong>{index === 0 ? 'Deepest cause' : 'Wrapped by'}</strong>
    <p>{cause.label}</p>
    <code>{cause.location || 'No matching frame in this section'}</code>
    {!!cause.frames.length && <details>
      <summary>{cause.frames.length} explicit frames</summary>
      <pre>{cause.frames.join('\n')}</pre>
    </details>}
  </article>)
}

export function JavaTools({ page, operation }) {
  const mode = operation || 'trace'
  const active = page.operations.find((item) => item.id === mode)
  return <>
    <nav className="java-modes" aria-label="Java tools">
      {page.operations.map(({ id, label }) => <a key={id} href={toHash(APP_ROUTES.java + '/' + id)}
        aria-current={mode === id ? 'page' : undefined}>{label}</a>)}
    </nav>
    <p className="java-description">{active.description}</p>
    {['cron', 'properties', 'maven'].includes(mode)
      ? <JavaBuildTools mode={mode} />
      : <JavaInspector mode={mode} active={active} />}
  </>
}

function JavaInspector({ mode, active }) {
  const record = mode === 'record'
  const [input, setInput] = useState(examples[mode])
  const action = record ? 'Generate record' : 'Analyze'
  const [name, setName] = useState('OrderDto')
  const [prefix, setPrefix] = useState('')
  const [result, setResult] = useState(null)
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  function reset() {
    setResult(null)
    setMessage('')
  }

  async function run() {
    reset()
    setBusy(true)
    try {
      if (record) setResult((await generateJavaRecord(input, name)).data.result)
      else if (mode === 'threads') setResult(analyzeThreads(input))
      else setResult(analyzeTrace(input, prefix))
    } catch (error) {
      setMessage(error.message)
    } finally {
      setBusy(false)
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(result)
      setMessage('Source copied.')
    } catch {
      setMessage('Copy failed. Select the source to copy manually.')
    }
  }

  return (
    <div className="tool-grid">
      <SurfaceCard title={record ? 'JSON object' : active.label} actions={
        <button type="button" disabled={busy} className="tool-action tool-action--compact"
          onClick={() => { reset(); setInput(examples[mode]); setPrefix(''); setName('OrderDto') }}>Example</button>
      }>
        {mode === 'trace' && <label className="form-field__label">Application package (optional)
          <input className="tool-input" placeholder="com.shop" value={prefix}
            onChange={(event) => { reset(); setPrefix(event.target.value) }} />
        </label>}
        {record && <label className="form-field__label">Record name
          <input className="tool-input" value={name} disabled={busy}
            onChange={(event) => { reset(); setName(event.target.value) }} />
        </label>}
        <textarea className="tool-textarea code-input" aria-label={active.label + ' input'} spellCheck={false}
          value={input} disabled={busy} placeholder={record ? 'Paste a JSON object here or select Example.' : 'Paste a ' + active.label.toLowerCase() + ' or select Example.'} onChange={(event) => { reset(); setInput(event.target.value) }} />
        <p className="processing-note">{record ? 'Sample sent to the configured API. Remove sensitive data first.' : 'Analyzed in your browser. No log data is uploaded.'}</p>
        <div className="action-row">
          <button type="button" className="tool-action tool-action--primary" disabled={busy || !input.trim()} onClick={run}>
            {busy ? 'Working…' : action}
          </button>
          <button type="button" className="tool-action" disabled={busy} onClick={() => { reset(); setInput('') }}>Clear</button>
        </div>
        {message && <p className="status-message" role="status">{message}</p>}
      </SurfaceCard>
      <SurfaceCard title={record ? name + '.java' : mode === 'trace' ? 'Cause chain' : 'Thread groups'}
        actions={record && result && <button className="tool-action tool-action--compact" type="button" onClick={copy}>Copy</button>}>
        {!result ? <div className="output-empty">
          {input.trim() ? 'Select ' + action + ' to see the result.' : 'Paste your sample or load the example to get started.'}
        </div> :
          <div className="java-report">
            {mode === 'trace' && <TraceReport result={result} />}
            {mode === 'threads' && <ThreadReport result={result} />}
            {record && <>
              <pre className="output-panel output-panel--code">{result}</pre>
              <a download={name + '.java'} href={'data:text/plain;charset=utf-8,' + encodeURIComponent(result)}>Download .java</a>
            </>}
          </div>}
      </SurfaceCard>
    </div>
  )
}
