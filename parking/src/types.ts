import type { scenarios, paymentLabel } from '../shared/scenarios'
export type Vehicle = 'car' | 'bike'
export type Scenario = keyof typeof scenarios
export type PaymentStatus = keyof typeof paymentLabel
export interface Filters {
  site: string
  kind: Vehicle
  start: number
  hours: number
}
export interface Bay {
  id: string
  available: boolean
}
export interface Availability {
  bays: Bay[]
  amount: number
}
export interface Period {
  start: number
  end: number
}
export interface Booking extends Period {
  id: string
  site: string
  kind: Vehicle
  bay: string
  plate: string
  amount: number
  status: 'reserved' | 'cancelled' | 'failed'
  payment: PaymentStatus | null
}
export interface Payment extends Period {
  id: string
  booking: string
  site: string
  kind: Vehicle
  bay: string
  amount: number
  scenario: Scenario | 'razorpay'
  provider: 'mock' | 'razorpay_test' | 'razorpay_live'
  reference?: string
  expires?: number
  refund?: string
  status: PaymentStatus
  activity: { seq: number; message: string; created: number }[]
}
export interface Passage {
  file: string
  document: string
  title: string
  text: string
}
export interface Reply {
  answer: string
  source?: Passage
  mode?: 'model' | 'passage' | 'fallback' | 'unmatched'
}
