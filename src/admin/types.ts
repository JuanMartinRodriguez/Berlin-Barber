import type { Barber } from '../types'

export type AdminRole = 'owner' | 'barber'
export type AdminSection = 'agenda' | 'cash' | 'schedule' | 'services' | 'barbers' | 'settings'
export type AppointmentStatus = 'confirmed' | 'completed' | 'cancelled' | 'no-show'

export interface AdminProfile {
  userId: string
  businessId: string
  fullName: string
  role: AdminRole
}

export interface AdminAppointment {
  id: string
  dateIso: string
  time: string
  customer: string
  phone: string
  barberId: Barber['id']
  status: AppointmentStatus
  source: 'Online' | 'Manual'
  service?: string
  serviceId?: string
  amount?: number
  paymentMethod?: 'Efectivo' | 'Transferencia' | 'Tarjeta'
  recurringSeriesId?: string
  recurringUntil?: string
}

export interface AdminService {
  id: string
  name: string
  price: number
}

export interface ScheduleSettings {
  barberId: Barber['id']
  interval: 30 | 45 | 60
  workdays: number[]
  start: string
  end: string
  breakStart: string
  breakEnd: string
}

export interface ScheduleException {
  id: string
  barberId: Barber['id']
  dateIso: string
  type: 'custom' | 'closed'
  start?: string
  end?: string
  breakStart?: string
  breakEnd?: string
}

export interface AdminTeamMember {
  id: string
  profileUserId?: string
  name: string
  initials: string
  email: string
  role: 'Dueño' | 'Barbero'
  active: boolean
  inviteStatus: 'active' | 'pending'
}

export interface BusinessSettings {
  name: string
  whatsapp: string
  address: string
  logoUrl: string
}
