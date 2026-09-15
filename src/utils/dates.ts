import type { AvailableDay } from '../types'

const shortDayFormatter = new Intl.DateTimeFormat('es-AR', { weekday: 'short' })
const fullDateFormatter = new Intl.DateTimeFormat('es-AR', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
})

export function toLocalIso(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function getNextDays(amount = 14): AvailableDay[] {
  const today = new Date()
  today.setHours(12, 0, 0, 0)

  return Array.from({ length: amount }, (_, index) => {
    const date = new Date(today)
    date.setDate(today.getDate() + index)
    return {
      iso: toLocalIso(date),
      date,
      shortWeekday: shortDayFormatter.format(date).replace('.', ''),
      dayNumber: String(date.getDate()),
      isToday: index === 0,
    }
  })
}

export function formatFullDate(dateIso: string): string {
  const [year, month, day] = dateIso.split('-').map(Number)
  const date = new Date(year, month - 1, day, 12)
  const formatted = fullDateFormatter.format(date)
  return formatted.charAt(0).toUpperCase() + formatted.slice(1)
}
