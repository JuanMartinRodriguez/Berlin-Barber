export interface AvailabilitySchedule {
  barberId: string
  interval: number
  workdays: number[]
  start: string
  end: string
  breakStart?: string
  breakEnd?: string
}

export interface AvailabilityException {
  barberId: string
  dateIso: string
  type: 'custom' | 'closed'
  start?: string
  end?: string
  breakStart?: string
  breakEnd?: string
}

function timeToMinutes(time: string): number {
  const [hours, minutes] = time.split(':').map(Number)
  return hours * 60 + minutes
}

function minutesToTime(minutes: number): string {
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`
}

export function createAvailableTimes(schedule: AvailabilitySchedule, dateIso: string, exceptions: AvailabilityException[]): string[] {
  const dateException = exceptions.find((item) => item.barberId === schedule.barberId && item.dateIso === dateIso)
  if (dateException?.type === 'closed') return []
  const [year, month, day] = dateIso.split('-').map(Number)
  if (!dateException && !schedule.workdays.includes(new Date(year, month - 1, day).getDay())) return []
  const start = timeToMinutes(dateException?.start ?? schedule.start)
  const end = timeToMinutes(dateException?.end ?? schedule.end)
  const customBreak = Boolean(dateException?.breakStart && dateException?.breakEnd)
  const breakStart = dateException ? (customBreak ? timeToMinutes(dateException.breakStart!) : null) : schedule.breakStart ? timeToMinutes(schedule.breakStart) : null
  const breakEnd = dateException ? (customBreak ? timeToMinutes(dateException.breakEnd!) : null) : schedule.breakEnd ? timeToMinutes(schedule.breakEnd) : null
  const times: string[] = []
  for (let current = start; current + schedule.interval <= end; current += schedule.interval) {
    const finishesAt = current + schedule.interval
    if (breakStart === null || breakEnd === null || finishesAt <= breakStart || current >= breakEnd) times.push(minutesToTime(current))
  }
  return times
}
