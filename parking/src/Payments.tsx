import { useEffect, useRef, useState } from 'react'
import { CreditCard, CheckCircle2, Clock3, Wallet, CircleAlert } from 'lucide-react'
import { scenarios, paymentLabel } from '../shared/scenarios'
import type { Scenario, PaymentStatus } from './types'

import type { Update } from '../gateway'
import { run } from './simulation'

export default function Payments({ useSockets }: { useSockets: boolean }) {
  const [scenario, select] = useState<Scenario>('success')
  const [type, setType] = useState<Scenario>()
  const [timeline, setTimeline] = useState<Update[]>([])
  const [busy, setBusy] = useState(false)
  const [issue, setIssue] = useState('')
  const activity = useRef<HTMLElement>(null)
  const active = useRef<AbortController | null>(null)
  const status: PaymentStatus = timeline.at(-1)?.status ?? 'pending'
  useEffect(() => () => active.current?.abort(), [])
  async function start(refund = false) {
    if (active.current || (refund && status !== 'paid')) return
    const controller = new AbortController()
    active.current = controller
    setIssue('')
    setBusy(true)
    if (window.matchMedia('(max-width: 700px)').matches) {
      activity.current?.scrollIntoView({ block: 'start' })
    }
    const offset = refund ? (timeline.at(-1)?.seconds ?? 0) : 0
    if (!refund) {
      setType(scenario)
      setTimeline([])
    }
    try {
      await run(refund ? 'refund' : scenario, useSockets, controller.signal, (event) => {
        if (!controller.signal.aborted)
          setTimeline((rows) => [...rows, { ...event, seconds: offset + event.seconds }])
      })
    } catch {
      if (!controller.signal.aborted)
        setIssue('Connection interrupted. Start a new simulation to try again.')
    } finally {
      if (!controller.signal.aborted) setBusy(false)
      active.current = null
    }
  }
  return (
    <>
      <div className="row title">
        <h1>Payments</h1>
        <span className="sim-label">Simulation</span>
      </div>
      <div className="simulation">
        <section className="panel">
          <h2>Try a payment</h2>
          <p>
            All parking stays in this demo are free. Try a separate ₹20 test order to see how
            payment updates work. No money moves.
          </p>
          <fieldset disabled={busy}>
            <legend>Gateway response</legend>
            {(Object.entries(scenarios) as [Scenario, [string, string]][]).map(
              ([key, [title, description]]) => (
                <label key={key} className="option">
                  <input
                    type="radio"
                    name="scenario"
                    checked={scenario === key}
                    onChange={() => select(key)}
                  />
                  <span>
                    <strong>{title}</strong>
                    <small>{description}</small>
                  </span>
                </label>
              ),
            )}
          </fieldset>
          <button className="primary full" onClick={() => void start()} disabled={busy}>
            <CreditCard size={18} />
            {busy ? 'Running simulation…' : 'Simulate ₹20 payment'}
          </button>
        </section>
        <section className="panel" ref={activity}>
          <h2>Payment activity</h2>
          {type ? (
            <div role="status" className="event-log">
              <div className="row">
                <strong>{scenarios[type][0]}</strong>
                <span
                  className={'badge ' + (status === 'failed' ? 'red' : busy ? 'yellow' : 'green')}
                >
                  {issue ? 'Interrupted' : paymentLabel[status]}
                </span>
              </div>
              {timeline.map(({ seconds: time, message, status: state }, i) => (
                <div className="event" key={i}>
                  {state === 'failed' ? (
                    <CircleAlert size={18} />
                  ) : state === 'paid' || state === 'refunded' ? (
                    <CheckCircle2 size={18} />
                  ) : (
                    <Clock3 size={18} />
                  )}
                  <span>{message}</span>
                  <small>+{Math.floor(time)}s</small>
                </div>
              ))}
              {issue && (
                <p role="alert" className="error">
                  {issue}
                </p>
              )}
              {!busy && !issue && status === 'paid' && (
                <button className="secondary" onClick={() => void start(true)}>
                  Simulate refund
                </button>
              )}
            </div>
          ) : (
            <div className="sim-empty">
              <Wallet size={36} />
              <p>Choose a response and start the simulation to follow each event here.</p>
            </div>
          )}
        </section>
      </div>
    </>
  )
}
