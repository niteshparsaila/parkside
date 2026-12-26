'use client'
import React, { useEffect, useState } from 'react'
import {
  CalendarDays,
  Car,
  CircleParking,
  Check,
  Ticket,
  Bike,
  Sparkles,
  Wallet,
  DoorOpen,
  UserRound,
} from 'lucide-react'
import {
  firstSlot,
  SITES,
  DURATIONS,
  lastSlot,
  TYPES,
  baysFor,
  HALF_HOUR,
  siteFor,
} from '../shared/parking'
import type { Booking, Filters } from './types'
import { api, Modal, vehicle, period, keyOf } from './ui'
import Find, { type Selection } from './Find'

import Assistant from './Assistant'
import Payments from './Payments'

type Page = 'find' | 'bookings' | 'payments'
type User = { name: string; email: string }
type Props = {
  useSockets: boolean
  user: User | null
  initialTime: number
  signIn: string
  signOut: string
}

function History({
  now,
  bookings,
  find,
  cancel,
}: {
  now: number
  bookings: Booking[] | null
  find: () => void
  cancel: (b: Booking) => void
}) {
  return (
    <>
      <div className="row title">
        <h1>My bookings</h1>
        <button className="primary" onClick={find}>
          Find parking
        </button>
      </div>
      {bookings === null ? (
        <div aria-live="polite" className="panel empty">
          Checking your reservations…
        </div>
      ) : bookings.length === 0 ? (
        <div className="panel empty">
          <Ticket />
          <h2>No bookings yet</h2>
          <p>Choose a time and bay for your first reservation.</p>
        </div>
      ) : (
        bookings.map((b) => {
          const upcoming = b.status === 'reserved' && b.start > now
          const status =
            b.status === 'cancelled'
              ? 'Cancelled'
              : upcoming
                ? 'Confirmed'
                : b.end > now
                  ? 'In use'
                  : 'Completed'
          const site = siteFor(b.site)
          return (
            <article key={b.id} className="panel booking">
              <div className="bay-id">
                <span>{vehicle(b.kind)} bay</span>
                <b>{b.bay}</b>
              </div>
              <div className="details">
                <h2>
                  {site.name}, {site.city}{' '}
                  <span className={'badge ' + (upcoming ? 'green' : '')}>{status}</span>
                </h2>
                <p>
                  <CalendarDays size={15} />
                  {period(b)} IST
                </p>
                <p>
                  {b.kind === 'car' ? <Car size={15} /> : <Bike size={15} />}
                  {b.plate} · Free
                </p>
              </div>
              {upcoming && (
                <button className="secondary" onClick={() => cancel(b)}>
                  Cancel booking
                </button>
              )}
            </article>
          )
        })
      )}
      <p className="note">Demo reservations only. Times are in IST.</p>
    </>
  )
}

export default function Parkside({ useSockets, user, initialTime, signIn, signOut }: Props) {
  const [now, setNow] = useState(initialTime)
  const [page, setPage] = useState<Page>('find')
  const [assistant, openAssistant] = useState(false)
  const [profile, openProfile] = useState(false)
  const [filters, setFilters] = useState<Filters>({
    site: SITES[0].id,
    kind: 'car',
    start: firstSlot(initialTime),
    hours: 2,
  })
  const [selection, select] = useState<Selection>({ key: null })
  const [refresh, setRefresh] = useState(0)
  const [bookings, setBookings] = useState<Booking[] | null>(null)
  const [confirm, setConfirm] = useState<Booking | null>(null)
  const [busy, setBusy] = useState(false)
  const [message, notify] = useState('')
  const [issue, setIssue] = useState('')
  const [expired, setExpired] = useState(false)
  const [cancelError, showCancelError] = useState('')
  const signedIn = user && !expired
  const reload = () => setRefresh((i) => i + 1)
  function rememberChoice() {
    // Keep the return destination and parking choice in this tab, never the plate.
    const bay = selection.key === keyOf(filters) ? selection.id : undefined
    try {
      sessionStorage.setItem('parking-choice', JSON.stringify({ page, ...filters, bay }))
    } catch {
      // Sign-in can continue even when the browser blocks tab storage.
    }
  }
  const initials = user?.name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((n) => n[0])
    .join('')
    .toUpperCase()
  useEffect(() => {
    if (user)
      try {
        const saved = JSON.parse(sessionStorage.getItem('parking-choice') || 'null')
        sessionStorage.removeItem('parking-choice')
        if (saved?.page === 'bookings' || saved?.page === 'payments') setPage(saved.page)
        if (
          saved &&
          SITES.some((s) => s.id === saved.site) &&
          TYPES.includes(saved.kind) &&
          DURATIONS.includes(saved.hours) &&
          Number.isSafeInteger(saved.start) &&
          saved.start % HALF_HOUR === 0 &&
          saved.start >= firstSlot(Date.now()) &&
          saved.start <= lastSlot(Date.now())
        ) {
          const { site, kind, hours, start, bay } = saved
          const restored = { site, kind, hours, start }
          setFilters(restored)
          if (baysFor(kind).includes(bay)) select({ id: bay, key: keyOf(restored) })
        }
      } catch {}
    function tick() {
      const stamp = Date.now()
      setNow(stamp)
      setFilters((f) => (f.start < stamp ? { ...f, start: firstSlot(stamp) } : f))
    }
    function renew() {
      if (!document.hidden) {
        tick()
        reload()
      }
    }
    function stale() {
      setExpired(true)
      setBookings(null)
      setConfirm(null)
      openProfile(false)
    }
    const timer = setInterval(renew, 10000)
    window.addEventListener('focus', renew)
    window.addEventListener('session-expired', stale)
    document.addEventListener('visibilitychange', renew)
    return () => {
      clearInterval(timer)
      window.removeEventListener('focus', renew)
      window.removeEventListener('session-expired', stale)
      document.removeEventListener('visibilitychange', renew)
    }
  }, [user])
  useEffect(() => {
    if (!signedIn || page !== 'bookings') return
    let active = true
    api<Booking[]>('bookings')
      .then((rows) => {
        if (active) {
          setBookings(rows)
          setIssue('')
        }
      })
      .catch(() => {
        if (active) setIssue('Could not update your bookings.')
      })
    return () => {
      active = false
    }
  }, [refresh, page, signedIn])
  useEffect(() => {
    if (!message) return
    const timeout = setTimeout(() => notify(''), 4000)
    return () => clearTimeout(timeout)
  }, [message])
  function go(p: Page) {
    setIssue('')
    setPage(p)
    reload()
    window.scrollTo(0, 0)
  }
  function booked(item: Booking) {
    select({ key: null })
    setBookings((prev) => [item, ...(prev || []).filter((b) => b.id !== item.id)])
    go('bookings')
    notify('Bay ' + item.bay + ' booked successfully')
  }
  async function cancel() {
    if (!confirm || busy) return
    setBusy(true)
    showCancelError('')
    try {
      await api('bookings/' + confirm.id + '/cancel', {})
      setBookings(
        (prev) =>
          prev?.map((b) => (b.id === confirm.id ? { ...b, status: 'cancelled' } : b)) ?? null,
      )
      notify('Booking cancelled')
      setConfirm(null)
    } catch (err) {
      showCancelError(err instanceof Error ? err.message : 'Could not cancel your booking.')
    } finally {
      setBusy(false)
      reload()
    }
  }
  return (
    <>
      <header>
        <div className="wrap bar">
          <button className="brand" onClick={() => go('find')}>
            <img alt="" src="/mark.svg" width="37" height="37" />
            Parkside
          </button>
          <nav aria-label="Parking">
            {(
              [
                ['find', CircleParking, 'Find parking'],
                ['bookings', CalendarDays, 'My bookings'],
                ['payments', Wallet, 'Payments'],
              ] as const
            ).map(([key, Icon, title]) => (
              <button
                key={key}
                onClick={() => go(key)}
                aria-current={page === key ? 'page' : undefined}
              >
                <Icon size={18} />
                {title}
              </button>
            ))}
          </nav>
          <div className="account">
            <button
              className="assistant-button"
              aria-label="Policy assistant"
              onClick={() => openAssistant(true)}
            >
              <Sparkles size={17} />
              <span>Policy assistant</span>
            </button>
            {signedIn ? (
              <button
                className="avatar"
                title={user.name}
                aria-label="Your account"
                onClick={() => openProfile(true)}
              >
                {initials}
              </button>
            ) : (
              <a className="primary login" target="_top" href={signIn} onClick={rememberChoice}>
                Sign in
              </a>
            )}
          </div>
        </div>
      </header>
      <main className="wrap">
        {expired && (
          <p role="alert" className="error">
            Your session ended.{' '}
            <a href={signIn} onClick={rememberChoice} target="_top">
              Sign in again
            </a>
          </p>
        )}
        {issue && (
          <p role="alert" className="error">
            {issue} <button onClick={reload}>Retry</button>
          </p>
        )}
        {page === 'find' && (
          <Find
            {...{ now, filters, setFilters, selection, select, refresh, rememberChoice }}
            signIn={signedIn ? null : signIn}
            onBooked={booked}
          />
        )}
        {page === 'bookings' &&
          (signedIn ? (
            <History
              {...{ now, bookings }}
              find={() => go('find')}
              cancel={(item) => {
                showCancelError('')
                setConfirm(item)
              }}
            />
          ) : (
            <>
              <div className="row title">
                <h1>My bookings</h1>
              </div>
              <section className="panel empty">
                <Ticket />
                <h2>Keep track of your stays</h2>
                <p>Sign in to view or cancel your demo reservations.</p>
                <a className="primary" target="_top" href={signIn} onClick={rememberChoice}>
                  <UserRound size={17} />
                  Sign in to view bookings
                </a>
              </section>
            </>
          ))}
        {page === 'payments' && <Payments useSockets={useSockets} />}
      </main>
      {profile && signedIn && (
        <Modal title="Your account" onClose={() => openProfile(false)}>
          <section className="account-info">
            <strong>{user.name}</strong>
            <p>{user.email}</p>
            <p>Your demo bookings are connected to this account.</p>
            <a className="secondary" href={signOut} target="_top">
              <DoorOpen size={17} />
              Sign out
            </a>
          </section>
        </Modal>
      )}
      <Assistant open={assistant} close={() => openAssistant(false)} />
      {message && (
        <div className="toast" role="status">
          <Check size={17} />
          {message}
        </div>
      )}
      {confirm && (
        <Modal
          title={'Cancel bay ' + confirm.bay + '?'}
          onClose={() => {
            if (!busy) setConfirm(null)
          }}
        >
          <p>
            {siteFor(confirm.site).name} · {period(confirm)}
          </p>
          <p>This will release the bay immediately.</p>
          {cancelError && (
            <p className="error" role="alert">
              {cancelError}
            </p>
          )}
          <div className="actions">
            <button className="secondary" disabled={busy} onClick={() => setConfirm(null)}>
              Keep booking
            </button>
            <button className="primary danger" disabled={busy} onClick={cancel}>
              {busy ? 'Cancelling…' : 'Yes, cancel'}
            </button>
          </div>
        </Modal>
      )}
    </>
  )
}
