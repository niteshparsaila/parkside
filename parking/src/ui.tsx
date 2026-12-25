import type { LucideIcon } from 'lucide-react'
import { localDay } from '../shared/parking'
import type { Period, Vehicle, Filters } from './types'
import React, { useEffect, useRef } from 'react'
import { ChevronDown, X } from 'lucide-react'

export const pretty = (ms: number, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', ...options }).format(ms)
export const date = (ms: number) => pretty(ms, { day: 'numeric', month: 'short', weekday: 'short' })
export const time = (ms: number) =>
  pretty(ms, { hour: 'numeric', minute: '2-digit', hour12: true }).toUpperCase()
export const period = (b: Period) =>
  date(b.start) +
  ' · ' +
  time(b.start) +
  ' – ' +
  time(b.end) +
  (localDay(b.end) > localDay(b.start) ? ' (+1 day)' : '')
export const vehicle = (kind: Vehicle) => (kind === 'car' ? 'Car' : 'Bike')
export const keyOf = (f: Filters) =>
  new URLSearchParams(Object.entries(f).map(([k, v]) => [k, String(v)])).toString()

export async function api<T = unknown>(path: string, body?: unknown): Promise<T> {
  let result: Response
  try {
    result = await fetch('/api/' + path, {
      credentials: 'same-origin',
      cache: 'no-store',
      ...(body === undefined
        ? {}
        : {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'X-Parkside': 'booking-demo' },
            body: JSON.stringify(body),
          }),
    })
  } catch {
    throw new Error('Could not reach Parkside. Check the connection and try again.')
  }
  if (result.status === 401) window.dispatchEvent(new Event('session-expired'))
  const data = await result.json().catch(() => {
    throw new Error('Parkside did not return a valid response. Check the server and try again.')
  })
  if (!result.ok)
    throw Object.assign(new Error((data as { error?: string })?.error || 'Request failed.'), {
      status: result.status,
    })
  return data as T
}

export function Drop({
  label,
  Icon,
  value,
  choices,
  onChange,
}: {
  label: string
  Icon: LucideIcon
  value: string | number
  choices: [string | number, string][]
  onChange: (value: string) => void
}) {
  return (
    <label className="drop">
      <Icon size={21} className="drop-icon" />
      <span>
        <small>{label}</small>
        <strong>{choices.find((item) => item[0] === value)?.[1]}</strong>
      </span>
      <ChevronDown size={17} />
      <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}>
        {choices.map(([key, name]) => (
          <option key={key} value={key}>
            {name}
          </option>
        ))}
      </select>
    </label>
  )
}

export function Modal({
  title,
  onClose,
  children,
  variant = '',
}: {
  title: string
  onClose: () => void
  children: React.ReactNode
  variant?: string
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = dialog.current!
    el.showModal()
    return () => el.close()
  }, [])
  return (
    <dialog
      ref={dialog}
      className={variant}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      onClick={(e) => {
        if (e.target === dialog.current) onClose()
      }}
    >
      <div className="modal-body">
        <div className="row">
          <h2>{title}</h2>
          <button className="icon" aria-label="Close" onClick={onClose}>
            <X size={20} />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}
