import type { Vehicle } from '../src/types'
// The demo markets share one time zone and use half-hour arrival slots.
export const SITES = [
  { id: 'central', name: 'Central Market', road: 'Market Road', city: 'Indore' },
  { id: 'noida-atta', name: 'Atta Market', road: 'Sector 27 Road', city: 'Noida' },
  { id: 'noida-sector18', name: 'Sector 18 Market', road: 'Sector 18 Road', city: 'Noida' },
  { id: 'chandigarh-sector17', name: 'Sector 17 Plaza', road: 'Jan Marg', city: 'Chandigarh' },
  { id: 'chandigarh-sector22', name: 'Sector 22 Market', road: 'Himalaya Marg', city: 'Chandigarh' },
  { id: 'patna-mauryalok', name: 'Maurya Lok Complex', road: 'Dak Bungalow Road', city: 'Patna' },
  { id: 'patna-boringroad', name: 'Boring Road Market', road: 'Boring Road', city: 'Patna' },
  { id: 'banaras-godowlia', name: 'Godowlia Market', road: 'Dashashwamedh Road', city: 'Banaras' },
  { id: 'station', name: 'Station Square', road: 'Station Road', city: 'Indore' },
  { id: 'garden', name: 'Garden Plaza', road: 'Garden Road', city: 'Indore' },
  { id: 'bhopal-newmarket', name: 'New Market', road: 'TT Nagar Road', city: 'Bhopal' },
  { id: 'prayagraj-civillines', name: 'Civil Lines Market', road: 'MG Marg', city: 'Prayagraj' },
  { id: 'jaipur-johari', name: 'Johari Bazaar', road: 'Johari Bazaar Road', city: 'Jaipur' },
  { id: 'lucknow-hazratganj', name: 'Hazratganj Market', road: 'MG Marg', city: 'Lucknow' },
  { id: 'nagpur-sitabuldi', name: 'Sitabuldi Market', road: 'Main Road', city: 'Nagpur' },
  { id: 'surat-chauta', name: 'Chauta Bazaar', road: 'Chauta Pul Road', city: 'Surat' },
]
export const HALF_HOUR = 1_800_000
export const HOUR = 2 * HALF_HOUR
export const DAY = 24 * HOUR
export const IST = 5.5 * HOUR
export const DURATIONS = [1, 2]
export const TYPES = ['car', 'bike'] as const
export const rate = (kind: Vehicle) => (kind === 'car' ? 20 : 10)
export const fee = (kind: Vehicle, hours: number) => Math.max(0, Math.ceil(hours - 2.25)) * rate(kind)
export const firstSlot = (now: number) => Math.ceil(now / HALF_HOUR) * HALF_HOUR
export const localDay = (time: number) => Math.floor((time + IST) / DAY) * DAY - IST
export const lastSlot = (now: number) => localDay(now) + 8 * DAY - HALF_HOUR
export const baysFor = (kind: Vehicle) =>
  (kind === 'car' ? ['A', 'B'] : ['C', 'D']).flatMap((row) =>
    Array.from({ length: 8 }, (_, i) => row + String(i + 1).padStart(2, '0')),
  )
export const siteFor = (id: string) => SITES.find((site) => site.id === id) ?? SITES[0]
