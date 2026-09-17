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

export interface OccupiedInterval {
  time: string
  durationMinutes: number
}

function timeToMinutes(time: string): number {
  const [hours, minutes] = time.split(':').map(Number)
  return hours * 60 + minutes
}

function minutesToTime(minutes: number): string {
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`
}

export function createAvailableTimes(schedule: AvailabilitySchedule, dateIso: string, exceptions: AvailabilityException[], durationMinutes = schedule.interval, stepMinutes = schedule.interval): string[] {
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
  for (let current = start; current + durationMinutes <= end; current += stepMinutes) {
    const finishesAt = current + durationMinutes
    if (breakStart === null || breakEnd === null || finishesAt <= breakStart || current >= breakEnd) times.push(minutesToTime(current))
  }
  return times
}

export function createDynamicAvailableTimes(
  schedule: AvailabilitySchedule,
  dateIso: string,
  exceptions: AvailabilityException[],
  occupied: OccupiedInterval[],
  durationMinutes: number,
  stepMinutes = 30,
): string[] {
  const dateException = exceptions.find((item) => item.barberId === schedule.barberId && item.dateIso === dateIso)
  if (dateException?.type === 'closed') return []
  const [year, month, day] = dateIso.split('-').map(Number)
  if (!dateException && !schedule.workdays.includes(new Date(year, month - 1, day).getDay())) return []

  const start = timeToMinutes(dateException?.start ?? schedule.start)
  const end = timeToMinutes(dateException?.end ?? schedule.end)
  const customBreak = Boolean(dateException?.breakStart && dateException?.breakEnd)
  const breakStart = dateException ? (customBreak ? timeToMinutes(dateException.breakStart!) : null) : schedule.breakStart ? timeToMinutes(schedule.breakStart) : null
  const breakEnd = dateException ? (customBreak ? timeToMinutes(dateException.breakEnd!) : null) : schedule.breakEnd ? timeToMinutes(schedule.breakEnd) : null
  const workBlocks: Array<[number, number]> = breakStart !== null && breakEnd !== null
    ? [[start, Math.min(breakStart, end)], [Math.max(breakEnd, start), end]]
    : [[start, end]]
  const occupiedRanges = occupied
    .map((item) => [timeToMinutes(item.time), timeToMinutes(item.time) + item.durationMinutes] as [number, number])
    .sort((a, b) => a[0] - b[0])
  const available: string[] = []

  for (const [blockStart, blockEnd] of workBlocks) {
    if (blockStart >= blockEnd) continue
    const freeBlocks: Array<[number, number]> = []
    let cursor = blockStart
    for (const [occupiedStart, occupiedEnd] of occupiedRanges) {
      if (occupiedEnd <= cursor || occupiedStart >= blockEnd) continue
      if (occupiedStart > cursor) freeBlocks.push([cursor, Math.min(occupiedStart, blockEnd)])
      cursor = Math.max(cursor, Math.min(occupiedEnd, blockEnd))
      if (cursor >= blockEnd) break
    }
    if (cursor < blockEnd) freeBlocks.push([cursor, blockEnd])

    for (const [freeStart, freeEnd] of freeBlocks) {
      for (let current = freeStart; current + durationMinutes <= freeEnd; current += stepMinutes) {
        available.push(minutesToTime(current))
      }
    }
  }

  return [...new Set(available)].sort()
}
