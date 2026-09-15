import type { Barber, TimeSlot } from '../types'

const morningTimes = ['09:00', '10:00', '11:00', '12:00']
const afternoonTimes = ['14:00', '15:00', '16:00', '17:00', '18:00', '19:00']

function dateSeed(dateIso: string): number {
  return dateIso.split('-').reduce((sum, part) => sum + Number(part), 0)
}

export function getTimeSlots(barberId: Barber['id'], dateIso: string): TimeSlot[] {
  const seed = dateSeed(dateIso) + (barberId === 'pedro' ? 2 : 5)

  return [...morningTimes, ...afternoonTimes].map((time, index) => ({
    time,
    period: index < morningTimes.length ? 'morning' : 'afternoon',
    available: (index + seed) % 4 !== 0 && (index * 2 + seed) % 7 !== 0,
  }))
}
