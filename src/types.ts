export interface Barber {
  id: string
  name: string
  initials: string
}

export interface PublicService {
  id: string
  barberId: Barber['id']
  name: string
  price: number
  durationMinutes: number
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
  serviceId: string | null
  dateIso: string | null
  time: string | null
  customer: CustomerData
  reservationCode: string | null
  cancellationToken: string | null
}

export interface PublicBusiness {
  id: string
  name: string
  slug: string
  whatsapp: string
  address: string
  logoUrl: string
  timezone: string
}

export type BookingView = 'selection' | 'customer' | 'confirmation'

export interface ToastNotice {
  message: string
  tone: 'success' | 'info' | 'error'
}
