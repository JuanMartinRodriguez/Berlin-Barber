import type { AdminAppointment, ScheduleException, ScheduleSettings } from './types'
import { toLocalIso } from '../utils/dates'

function dateFromToday(offset: number): string {
  const date = new Date()
  date.setDate(date.getDate() + offset)
  return toLocalIso(date)
}

export const initialAppointments: AdminAppointment[] = [
  { id: 'a1', dateIso: dateFromToday(0), time: '09:00', customer: 'Martín López', phone: '11 4567 8821', barberId: 'pedro', status: 'confirmed', source: 'Online', serviceId: 'demo-combo', service: 'Corte y barba', durationMinutes: 45 },
  { id: 'a2', dateIso: dateFromToday(0), time: '10:00', customer: 'Lucas Díaz', phone: '11 2256 9012', barberId: 'gonzalo', status: 'completed', source: 'Manual', serviceId: 'demo-beard', service: 'Barba', durationMinutes: 30, amount: 10000, paymentMethod: 'Efectivo' },
  { id: 'a3', dateIso: dateFromToday(0), time: '11:00', customer: 'Franco Ruiz', phone: '11 6678 2201', barberId: 'pedro', status: 'confirmed', source: 'Online', serviceId: 'demo-cut', service: 'Corte clásico', durationMinutes: 30 },
  { id: 'a4', dateIso: dateFromToday(0), time: '14:00', customer: 'Nicolás Vera', phone: '11 3122 8760', barberId: 'gonzalo', status: 'confirmed', source: 'Online', serviceId: 'demo-beard', service: 'Barba', durationMinutes: 30 },
  { id: 'a5', dateIso: dateFromToday(0), time: '16:00', customer: 'Tomás Silva', phone: '11 7831 4402', barberId: 'pedro', status: 'cancelled', source: 'Online', durationMinutes: 30 },
  { id: 'a6', dateIso: dateFromToday(-1), time: '12:00', customer: 'Santiago Paz', phone: '11 2091 4433', barberId: 'pedro', status: 'completed', source: 'Online', serviceId: 'demo-combo', service: 'Corte y barba', durationMinutes: 45, amount: 21000, paymentMethod: 'Transferencia' },
  { id: 'a7', dateIso: dateFromToday(-2), time: '17:00', customer: 'Diego Luna', phone: '11 8761 9922', barberId: 'gonzalo', status: 'completed', source: 'Manual', serviceId: 'demo-beard', service: 'Barba', durationMinutes: 30, amount: 10000, paymentMethod: 'Efectivo' },
  { id: 'a8', dateIso: dateFromToday(-8), time: '15:00', customer: 'Matías León', phone: '11 3409 1220', barberId: 'pedro', status: 'completed', source: 'Online', serviceId: 'demo-cut', service: 'Corte clásico', durationMinutes: 30, amount: 15000, paymentMethod: 'Tarjeta' },
]

export const initialSchedules: ScheduleSettings[] = [
  { barberId: 'pedro', interval: 30, workdays: [1, 2, 3, 4, 5, 6], start: '09:00', end: '19:00', breakStart: '13:00', breakEnd: '14:00' },
  { barberId: 'gonzalo', interval: 30, workdays: [2, 3, 4, 5, 6], start: '10:00', end: '20:00', breakStart: '14:00', breakEnd: '15:00' },
]

export const initialExceptions: ScheduleException[] = [
  { id: 'e1', barberId: 'pedro', dateIso: dateFromToday(4), type: 'custom', start: '10:00', end: '14:00' },
]
