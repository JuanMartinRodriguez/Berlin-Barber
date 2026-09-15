export interface Barber {
  id: 'pedro' | 'gonzalo'
  name: string
  initials: string
}

export interface AvailableDay {
  iso: string
  date: Date
  shortWeekday: string
  dayNumber: string
  isToday: boolean
}

export interface TimeSlot {
  time: string
  period: 'morning' | 'afternoon'
  available: boolean
}

export interface CustomerData {
  name: string
  phone: string
}

export interface BookingState {
  barberId: Barber['id'] | null
  dateIso: string | null
  time: string | null
  customer: CustomerData
  reservationCode: string | null
}

export type BookingView = 'selection' | 'customer' | 'confirmation'

export interface ToastNotice {
  message: string
  tone: 'success' | 'info' | 'error'
}
