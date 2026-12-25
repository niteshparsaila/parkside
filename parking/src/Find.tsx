import type { Filters as Query, Availability, Booking } from './types'
import React, { useEffect, useState } from 'react'
import {
  UserRound,
  Bike,
  CalendarDays,
  Car,
  Clock3,
  Info,
  MapPin,
  Maximize2,
  Timer,
} from 'lucide-react'
import {
  SITES,
  siteFor,
  TYPES,
  HALF_HOUR,
  HOUR,
  DAY,
  DURATIONS,
  firstSlot,
  localDay,
} from '../shared/parking'
import { api, date, time, vehicle, Drop, Modal, keyOf } from './ui'
import Lot from './Lot'
import BayArt from './BayArt'

function Filters({
  filters,
  update,
  now,
}: {
  filters: Query
  update: (patch: Partial<Query>) => void
  now: number
}) {
  const { site, start, hours } = filters
  const first = firstSlot(now)
  const day = localDay(start)
  function dayLabel(d: number) {
    if (d === localDay(now)) return 'Today, ' + date(d).split(', ').pop()
    if (d === localDay(now) + DAY) return 'Tomorrow, ' + date(d).split(', ').pop()
    return date(d)
  }
  const dates = Array.from({ length: 8 }, (_, i) => localDay(now) + i * DAY).filter(
    (d) => d + DAY > first,
  )
  const times = Array.from({ length: 48 }, (_, i) => day + i * HALF_HOUR).filter((t) => t >= first)
  return (
    <div className="filters panel">
      <Drop
        label="Location"
        Icon={MapPin}
        value={site}
        choices={SITES.map((s) => [s.id, s.name + ', ' + s.city])}
        onChange={(site) => update({ site })}
      />
      <Drop
        label="Date"
        Icon={CalendarDays}
        value={day}
        choices={dates.map((d) => [d, dayLabel(d)])}
        onChange={(d) => update({ start: Math.max(first, +d + start - day) })}
      />
      <Drop
        label="Arrival time"
        Icon={Clock3}
        value={start}
        choices={times.map((t) => [t, time(t)])}
        onChange={(v) => update({ start: +v })}
      />
      <Drop
        label="Duration"
        Icon={Timer}
        value={hours}
        choices={DURATIONS.map((h) => [h, h + ' hour' + (h > 1 ? 's' : '')])}
        onChange={(v) => update({ hours: +v })}
      />
    </div>
  )
}

export type Selection = { id?: string; key: string | null }

export default function Find({
  now,
  filters,
  setFilters,
  refresh,
  onBooked,
  signIn,
  selection,
  select,
  rememberChoice,
}: {
  now: number
  filters: Query
  setFilters: (f: Query) => void
  refresh: number
  onBooked: (b: Booking) => void
  signIn: string | null
  selection: Selection
  select: React.Dispatch<React.SetStateAction<Selection>>
  rememberChoice: () => void
}) {
  const { site, kind, start, hours } = filters

  const [plate, setPlate] = useState('')
  const [result, setResult] = useState<(Availability & { key: string }) | null>(null)
  const [large, enlarge] = useState(false)
  const [availabilityError, setAvailabilityError] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [retry, setRetry] = useState(0)
  const query = keyOf(filters)
  const bays = result?.key === query ? result.bays : null
  const count = bays?.filter((b) => b.available).length
  const bay = bays?.find((b) => b.id === selection.id && b.available)?.id
  const end = start + hours * HOUR

  function update(patch: Partial<Query>) {
    setError('')
    setAvailabilityError('')
    setFilters({ ...filters, ...patch })
  }
  function choose(id: string) {
    setError('')
    select({ id, key: query })
    enlarge(false)
  }
  useEffect(() => {
    let current = true
    api<Availability>('availability?' + query)
      .then((data) => {
        if (!current) return
        setAvailabilityError('')
        setResult({ key: query, ...data })
        select((previous) => {
          // A live update must never silently switch a driver to a different bay.
          if (previous.key === query && previous.id) return previous
          const same = data.bays.find((b) => b.id === previous.id && b.available)
          return { key: query, id: same?.id || data.bays.find((b) => b.available)?.id }
        })
      })
      .catch((e) => {
        if (current) {
          setAvailabilityError(e instanceof Error ? e.message : 'Could not complete the request.')
          setResult(null)
        }
      })
    return () => {
      current = false
    }
  }, [query, refresh, retry, select])

  function book(e: React.FormEvent) {
    e.preventDefault()
    if (!bay) return
    if (signIn) return
    void submit()
  }
  async function submit() {
    if (busy || !bay || signIn) return
    setBusy(true)
    setError('')
    try {
      const booking = await api<Booking>('bookings', { ...filters, bay, plate })
      onBooked(booking)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not complete the request.')
      setRetry((i) => i + 1)
    } finally {
      setBusy(false)
    }
  }
  const lot = (
    <Lot site={siteFor(site)} kind={kind} bays={bays || []} selected={bay} onSelect={choose} />
  )
  return (
    <>
      <div className="row title">
        <h1>Find parking</h1>
        <div className="switch" aria-label="Vehicle type">
          {TYPES.map((id) => (
            <button key={id} aria-pressed={id === kind} onClick={() => update({ kind: id })}>
              {id === 'car' ? <Car size={19} /> : <Bike size={19} />}
              {vehicle(id)}
            </button>
          ))}
        </div>
      </div>
      <Filters filters={filters} update={update} now={now} />
      <div className="columns">
        <section className="panel map-panel">
          <div className="row map-top">
            <h2>Choose a bay</h2>
            <span aria-live="polite" className="live">
              <i className={bays ? 'dot' : 'dot offline'} />
              {!bays ? 'Loading' : count + ' available'}
            </span>
            <button aria-label="Expand parking map" className="icon" onClick={() => enlarge(true)}>
              <Maximize2 size={18} />
            </button>
          </div>
          {lot}
          <div className="legend">
            <span>
              <i />
              Available
            </span>
            <span>
              <i />
              Selected
            </span>
            <span>
              <i />
              Occupied
            </span>
          </div>
        </section>
        <form className="panel summary" onSubmit={book}>
          <h2>Booking summary</h2>
          <div className="pass">
            <div>
              <span>{vehicle(kind)} bay</span>
              <b>{bay || '—'}</b>
            </div>
            <BayArt kind={kind} />
          </div>
          {signIn ? (
            <div className="guest-info">
              <strong>Free for up to 2 hours</strong>
              <p>Sign in to reserve this bay and manage your bookings.</p>
            </div>
          ) : (
            <label className="plate">
              Fictional vehicle number
              <input
                value={plate}
                onChange={(e) => setPlate(e.target.value.toUpperCase())}
                required
                maxLength={16}
                placeholder="e.g. DEMO 1234"
                autoComplete="off"
              />
            </label>
          )}
          <div className="row meta">
            <span>Parking time</span>
            <strong>
              {time(start)} – {time(end)}
              {localDay(end) > localDay(start) ? ' (+1 day)' : ''}
            </strong>
          </div>
          <div className="row total">
            Total <strong>Free</strong>
          </div>
          {(availabilityError || error || (bays && !bay)) && (
            <p className="error" role="alert">
              {availabilityError ||
                error ||
                (count
                  ? 'That bay was just taken. Please choose another.'
                  : 'No bays left. Try a different time or location.')}
              {!bays && (
                <button
                  type="button"
                  onClick={() => {
                    setError('')
                    setRetry((i) => i + 1)
                  }}
                >
                  Retry
                </button>
              )}
            </p>
          )}
          {signIn && bay ? (
            <a className="primary full" target="_top" href={signIn} onClick={rememberChoice}>
              <UserRound size={18} /> Sign in to book
            </a>
          ) : (
            <button className="primary full" disabled={busy || !bay}>
              {busy ? 'Booking…' : 'Book bay'}
            </button>
          )}
        </form>
      </div>
      <div className="note">
        <Info size={16} />
        <span>
          Demo only. Use a fictional vehicle number. Times are in IST. Reservations do not hold real
          street parking.
        </span>
      </div>
      {large && (
        <Modal
          title={'Choose a bay · ' + siteFor(site).name}
          onClose={() => enlarge(false)}
          variant="large"
        >
          {lot}
        </Modal>
      )}
    </>
  )
}
