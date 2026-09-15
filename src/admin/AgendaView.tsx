import { CalendarDays, ChevronLeft, ChevronRight, Clock3, MessageCircle, Plus, Repeat2, Share2, UserRound, X } from 'lucide-react'
import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { formatFullDate, toLocalIso } from '../utils/dates'
import type { AdminAppointment, AdminRole, AdminTeamMember, AppointmentStatus, ScheduleException, ScheduleSettings } from './types'

interface AgendaViewProps {
  currentUserId: string
  role: AdminRole
  members: AdminTeamMember[]
  appointments: AdminAppointment[]
  schedules: ScheduleSettings[]
  exceptions: ScheduleException[]
  onAppointmentsChange: (appointments: AdminAppointment[]) => void
  onNotice: (message: string, tone?: 'success' | 'info' | 'error') => void
  onOpenShare: () => void
}

function timeToMinutes(time: string): number {
  const [hours, minutes] = time.split(':').map(Number)
  return hours * 60 + minutes
}

function minutesToTime(minutes: number): string {
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`
}

function createAvailableTimes(schedule: ScheduleSettings, dateIso: string, exceptions: ScheduleException[]): string[] {
  const dateException = exceptions.find((item) => item.barberId === schedule.barberId && item.dateIso === dateIso)
  if (dateException?.type === 'closed') return []
  const [year, month, day] = dateIso.split('-').map(Number)
  if (!dateException && !schedule.workdays.includes(new Date(year, month - 1, day).getDay())) return []
  const start = timeToMinutes(dateException?.start ?? schedule.start)
  const end = timeToMinutes(dateException?.end ?? schedule.end)
  const hasCustomBreak = Boolean(dateException?.breakStart && dateException?.breakEnd)
  const breakStart = dateException ? (hasCustomBreak ? timeToMinutes(dateException.breakStart!) : null) : timeToMinutes(schedule.breakStart)
  const breakEnd = dateException ? (hasCustomBreak ? timeToMinutes(dateException.breakEnd!) : null) : timeToMinutes(schedule.breakEnd)
  const times: string[] = []
  for (let current = start; current + schedule.interval <= end; current += schedule.interval) {
    const finishesAt = current + schedule.interval
    if (breakStart === null || breakEnd === null || finishesAt <= breakStart || current >= breakEnd) times.push(minutesToTime(current))
  }
  return times
}

const statusLabels: Record<AppointmentStatus, string> = {
  confirmed: 'Confirmado',
  completed: 'Completado',
  cancelled: 'Cancelado',
  'no-show': 'No asistió',
}

const weekdayNames = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado']

function addDays(dateIso: string, amount: number): string {
  const [year, month, day] = dateIso.split('-').map(Number)
  const date = new Date(year, month - 1, day)
  date.setDate(date.getDate() + amount)
  return toLocalIso(date)
}

function weekdayName(dateIso: string): string {
  const [year, month, day] = dateIso.split('-').map(Number)
  return weekdayNames[new Date(year, month - 1, day).getDay()]
}

export function AgendaView({ currentUserId, role, members, appointments, schedules, exceptions, onAppointmentsChange, onNotice, onOpenShare }: AgendaViewProps) {
  const availableMembers = useMemo(() => members.filter((member) => member.active && (role === 'owner' || member.profileUserId === currentUserId)), [currentUserId, members, role])
  const [dateIso, setDateIso] = useState(toLocalIso(new Date()))
  const [selectedBarberId, setSelectedBarberId] = useState('')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [showNew, setShowNew] = useState(false)
  const [showCloseTurn, setShowCloseTurn] = useState(false)
  const [checkout, setCheckout] = useState({ service: 'Corte clásico', amount: '15000', paymentMethod: 'Efectivo' as 'Efectivo' | 'Transferencia' | 'Tarjeta' })
  const [newAppointment, setNewAppointment] = useState<{ customer: string; phone: string; time: string; barberId: string; recurring: boolean; recurrenceEnd: 'rolling' | 'date'; endDate: string }>({ customer: '', phone: '', time: '09:00', barberId: '', recurring: false, recurrenceEnd: 'rolling', endDate: addDays(toLocalIso(new Date()), 84) })

  const barberFilter = availableMembers.some((member) => member.id === selectedBarberId) ? selectedBarberId : availableMembers[0]?.id ?? ''

  useEffect(() => {
    if (!showNew) return
    const scrollPosition = window.scrollY
    const previous = {
      position: document.body.style.position,
      top: document.body.style.top,
      width: document.body.style.width,
      overflow: document.body.style.overflow,
    }
    document.body.style.position = 'fixed'
    document.body.style.top = `-${scrollPosition}px`
    document.body.style.width = '100%'
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.position = previous.position
      document.body.style.top = previous.top
      document.body.style.width = previous.width
      document.body.style.overflow = previous.overflow
      window.scrollTo(0, scrollPosition)
    }
  }, [showNew])

  const visibleAppointments = useMemo(() => appointments
    .filter((appointment) => appointment.dateIso === dateIso)
    .filter((appointment) => appointment.barberId === barberFilter)
    .sort((a, b) => a.time.localeCompare(b.time)), [appointments, barberFilter, dateIso])
  const activeSchedule = schedules.find((schedule) => schedule.barberId === barberFilter)
  const availableTimes = useMemo(() => activeSchedule ? createAvailableTimes(activeSchedule, dateIso, exceptions) : [], [activeSchedule, dateIso, exceptions])
  const timelineTimes = useMemo(() => [...new Set([...availableTimes, ...visibleAppointments.map((appointment) => appointment.time)])].sort(), [availableTimes, visibleAppointments])
  const availableCount = timelineTimes.filter((time) => !visibleAppointments.some((appointment) => appointment.time === time && appointment.status !== 'cancelled')).length
  const reservedCount = visibleAppointments.filter((appointment) => appointment.status === 'confirmed').length
  const selected = appointments.find((appointment) => appointment.id === selectedId)
  const selectedSeries = selected?.recurringSeriesId
    ? appointments.filter((appointment) => appointment.recurringSeriesId === selected.recurringSeriesId)
    : []

  const moveDay = (amount: number) => {
    const [year, month, day] = dateIso.split('-').map(Number)
    const date = new Date(year, month - 1, day)
    date.setDate(date.getDate() + amount)
    setDateIso(toLocalIso(date))
    setSelectedId(null)
  }

  const openNewAppointment = (time?: string) => {
    setNewAppointment((current) => ({ ...current, time: time ?? current.time, barberId: barberFilter, endDate: addDays(dateIso, 84) }))
    setShowNew(true)
  }

  const updateStatus = (status: AppointmentStatus) => {
    if (!selected) return
    onAppointmentsChange(appointments.map((appointment) => appointment.id === selected.id ? {
      ...appointment,
      status,
      ...(status === 'completed' && !appointment.amount ? { service: 'Corte clásico', amount: 15000, paymentMethod: 'Efectivo' as const } : {}),
    } : appointment))
    onNotice(`Turno marcado como ${statusLabels[status].toLowerCase()}.`, status === 'cancelled' ? 'error' : 'success')
    setSelectedId(null)
  }

  const completeAppointment = (event: FormEvent) => {
    event.preventDefault()
    if (!selected || Number(checkout.amount) <= 0) return
    onAppointmentsChange(appointments.map((appointment) => appointment.id === selected.id ? {
      ...appointment,
      status: 'completed',
      service: checkout.service,
      amount: Number(checkout.amount),
      paymentMethod: checkout.paymentMethod,
    } : appointment))
    onNotice('Turno completado y movimiento enviado a Caja.', 'success')
    setShowCloseTurn(false)
    setSelectedId(null)
  }

  const createAppointment = (event: FormEvent) => {
    event.preventDefault()
    if (!newAppointment.customer.trim() || !newAppointment.phone.trim()) return
    const seriesId = newAppointment.recurring ? `series-${Date.now()}` : undefined
    const lastDate = newAppointment.recurring
      ? (newAppointment.recurrenceEnd === 'rolling' ? addDays(dateIso, 90) : newAppointment.endDate)
      : dateIso
    if (lastDate < dateIso) {
      onNotice('La fecha final no puede ser anterior al primer turno.', 'error')
      return
    }

    const requestedDates: string[] = []
    for (let occurrenceDate = dateIso; occurrenceDate <= lastDate; occurrenceDate = addDays(occurrenceDate, 7)) requestedDates.push(occurrenceDate)
    const recurringSchedule = schedules.find((schedule) => schedule.barberId === newAppointment.barberId)
    const freeDates = requestedDates.filter((occurrenceDate) => {
      const isWorkingTime = !newAppointment.recurring || Boolean(recurringSchedule && createAvailableTimes(recurringSchedule, occurrenceDate, exceptions).includes(newAppointment.time))
      const isOccupied = appointments.some((appointment) =>
        appointment.dateIso === occurrenceDate
        && appointment.time === newAppointment.time
        && appointment.barberId === newAppointment.barberId
        && appointment.status !== 'cancelled',
      )
      return isWorkingTime && !isOccupied
    })
    if (freeDates.length === 0) {
      onNotice('Ese horario ya está ocupado. Elegí otro para crear el turno.', 'error')
      return
    }

    const createdAt = Date.now()
    const createdAppointments: AdminAppointment[] = freeDates.map((occurrenceDate, index) => ({
      id: `manual-${createdAt}-${index}`,
      dateIso: occurrenceDate,
      time: newAppointment.time,
      customer: newAppointment.customer.trim(),
      phone: newAppointment.phone.trim(),
      barberId: newAppointment.barberId,
      status: 'confirmed',
      source: 'Manual',
      recurringSeriesId: seriesId,
      recurringUntil: seriesId ? lastDate : undefined,
    }))
    onAppointmentsChange([...appointments, ...createdAppointments])
    setShowNew(false)
    setNewAppointment((current) => ({ ...current, customer: '', phone: '', recurring: false, recurrenceEnd: 'rolling' }))
    const omitted = requestedDates.length - freeDates.length
    onNotice(newAppointment.recurring
      ? `Turno fijo creado: ${createdAppointments.length} fechas${omitted ? ` (${omitted} ocupadas se omitieron)` : ''}.`
      : 'Turno manual agregado a la agenda.', 'success')
  }

  const removeRecurringAppointments = (scope: 'one' | 'future' | 'all') => {
    if (!selected?.recurringSeriesId) return
    const shouldRemove = (appointment: AdminAppointment) => {
      if (appointment.recurringSeriesId !== selected.recurringSeriesId) return false
      if (scope === 'one') return appointment.id === selected.id
      if (scope === 'future') return appointment.dateIso >= selected.dateIso && appointment.status !== 'completed'
      return appointment.status !== 'completed'
    }
    const removed = appointments.filter(shouldRemove).length
    onAppointmentsChange(appointments.filter((appointment) => !shouldRemove(appointment)))
    setSelectedId(null)
    onNotice(scope === 'one' ? 'Se liberó esta fecha del turno fijo.' : `${removed} turnos futuros fueron liberados.`, 'success')
  }

  return (
    <section className="admin-view">
      <div className="admin-view__header"><div><p className="admin-overline">Jornada de trabajo</p><h1>{role === 'owner' ? 'Agenda' : 'Mi agenda'}</h1><p>Visualizá todos los horarios disponibles y reservados.</p></div><div className="admin-header-actions"><button className="admin-secondary admin-secondary--fit" type="button" onClick={onOpenShare}><Share2 size={18} /> Compartir reservas</button><button className="admin-primary admin-primary--fit" type="button" onClick={() => openNewAppointment()}><Plus size={18} /> Nuevo turno</button></div></div>

      <div className="agenda-toolbar admin-card">
        <div className="agenda-date-control"><button type="button" onClick={() => moveDay(-1)} aria-label="Día anterior"><ChevronLeft /></button><label><CalendarDays size={18} /><input type="date" value={dateIso} onChange={(event) => setDateIso(event.target.value)} /></label><button type="button" onClick={() => moveDay(1)} aria-label="Día siguiente"><ChevronRight /></button></div>
        {role === 'owner' && <div className="admin-segmented admin-segmented--barbers">{availableMembers.map((barber) => <button key={barber.id} type="button" className={barberFilter === barber.id ? 'is-active' : ''} onClick={() => { setSelectedBarberId(barber.id); setSelectedId(null) }}>{barber.name.split(' ')[0]}</button>)}</div>}
      </div>

      <div className="agenda-summary">
        <article><span className="agenda-summary__icon agenda-summary__icon--reserved"><CalendarDays size={18} /></span><div><strong>{reservedCount}</strong><small>reservados</small></div></article>
        <article><span className="agenda-summary__icon agenda-summary__icon--available"><Clock3 size={18} /></span><div><strong>{availableCount}</strong><small>disponibles</small></div></article>
      </div>

      <div className="agenda-heading"><div><h2>{formatFullDate(dateIso)}</h2><span>{availableMembers.find((barber) => barber.id === barberFilter)?.name} · {timelineTimes.length} horarios</span></div><div className="agenda-legend"><span><i className="is-available" /> Disponible</span><span><i className="is-confirmed" /> Confirmado</span><span><i className="is-completed" /> Completado</span></div></div>

      <div className="agenda-list agenda-timeline">
        {timelineTimes.length === 0 && <div className="admin-empty"><CalendarDays /><strong>No hay jornada configurada</strong><span>Revisá el horario habitual o las excepciones de esta fecha.</span></div>}
        {timelineTimes.map((time) => {
          const appointment = visibleAppointments.find((item) => item.time === time && item.status !== 'cancelled')
          if (!appointment) return <button type="button" key={time} className="agenda-item agenda-item--available" onClick={() => openNewAppointment(time)}><time>{time}</time><span className="agenda-item__line" /><span className="agenda-item__availability"><strong>Disponible</strong><small>Agregar un turno en este horario</small></span><ChevronRight className="agenda-item__chevron" size={18} /></button>
          const barber = availableMembers.find((item) => item.id === appointment.barberId)
          return (
            <button type="button" key={appointment.id} className={`agenda-item agenda-item--${appointment.status}`} onClick={() => { setSelectedId(appointment.id); setShowCloseTurn(false) }}>
              <time>{appointment.time}</time><span className="agenda-item__line" /><span className="agenda-item__avatar">{barber?.initials}</span>
              <span className="agenda-item__customer"><strong>{appointment.customer}</strong><small>{barber?.name} · {appointment.source}{appointment.recurringSeriesId && <span className="recurring-inline"><Repeat2 size={12} /> Turno fijo</span>}</small></span>
              <span className={`status-badge status-badge--${appointment.status}`}>{statusLabels[appointment.status]}</span>
            </button>
          )
        })}
      </div>

      {selected && (
        <div className="admin-modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && setSelectedId(null)}>
          <aside className="admin-drawer" role="dialog" aria-modal="true" aria-labelledby="appointment-title">
            <button className="admin-icon-button admin-drawer__close" type="button" onClick={() => setSelectedId(null)} aria-label="Cerrar"><X /></button>
            <p className="admin-overline">Detalle del turno</p><h2 id="appointment-title">{selected.time} · {selected.customer}</h2>
            {selected.recurringSeriesId && <div className="recurring-banner"><span><Repeat2 size={18} /></span><div><strong>Turno fijo semanal</strong><small>Todos los {weekdayName(selected.dateIso)} a las {selected.time} · {selectedSeries.length} fechas en agenda</small></div></div>}
            <div className="appointment-contact"><span><UserRound size={18} /></span><div><strong>{selected.customer}</strong><small>+54 {selected.phone}</small></div></div>
            <button className="admin-whatsapp" type="button" onClick={() => onNotice('WhatsApp pendiente de configurar.', 'info')}><MessageCircle size={18} /> Contactar por WhatsApp</button>
            <dl className="appointment-data"><div><dt>Barbero</dt><dd>{availableMembers.find((item) => item.id === selected.barberId)?.name}</dd></div><div><dt>Origen</dt><dd>{selected.source}</dd></div><div><dt>Estado</dt><dd>{statusLabels[selected.status]}</dd></div></dl>
            {selected.status === 'completed' ? <div className="completed-payment"><span>Registrado en Caja</span><strong>{selected.service}</strong><small>${selected.amount?.toLocaleString('es-AR')} · {selected.paymentMethod}</small></div> : showCloseTurn ? (
              <form className="admin-form close-turn" onSubmit={completeAppointment}><h3>Cerrar turno</h3><label>Corte realizado<select value={checkout.service} onChange={(event) => setCheckout({ ...checkout, service: event.target.value })}><option>Corte clásico</option><option>Corte y barba</option><option>Barba</option><option>Otro</option></select></label><div className="admin-form__row"><label>Importe<input type="number" min="1" value={checkout.amount} onChange={(event) => setCheckout({ ...checkout, amount: event.target.value })} /></label><label>Método<select value={checkout.paymentMethod} onChange={(event) => setCheckout({ ...checkout, paymentMethod: event.target.value as typeof checkout.paymentMethod })}><option>Efectivo</option><option>Transferencia</option><option>Tarjeta</option></select></label></div><button className="admin-primary" type="submit">Confirmar y enviar a Caja</button><button className="admin-secondary" type="button" onClick={() => setShowCloseTurn(false)}>Volver</button></form>
            ) : <><div className="appointment-actions"><button type="button" className="admin-primary" onClick={() => setShowCloseTurn(true)}>Marcar completado</button><button type="button" className="admin-secondary" onClick={() => updateStatus('no-show')}>No asistió</button>{!selected.recurringSeriesId && <button type="button" className="admin-danger" onClick={() => updateStatus('cancelled')}>Cancelar turno</button>}</div>{selected.recurringSeriesId && <div className="recurring-actions"><h3>Administrar turno fijo</h3><p>Elegí qué fechas querés liberar. Los turnos ya completados se conservan en Caja.</p><button type="button" onClick={() => removeRecurringAppointments('one')}>Solo esta fecha</button><button type="button" onClick={() => removeRecurringAppointments('future')}>Esta fecha y las siguientes</button><button type="button" className="is-danger" onClick={() => removeRecurringAppointments('all')}>Finalizar toda la serie</button></div>}</>}
          </aside>
        </div>
      )}

      {showNew && (
        <div className="admin-modal-backdrop admin-modal-backdrop--appointment" onMouseDown={(event) => event.target === event.currentTarget && setShowNew(false)}><div className="admin-modal admin-modal--appointment" role="dialog" aria-modal="true" aria-labelledby="new-title">
          <div className="admin-modal__header"><div><p className="admin-overline">Carga manual</p><h2 id="new-title">Nuevo turno</h2></div><button className="admin-icon-button" type="button" onClick={() => setShowNew(false)} aria-label="Cerrar"><X /></button></div>
          <form className="admin-form" onSubmit={createAppointment}>
            <label>Cliente<input value={newAppointment.customer} onChange={(event) => setNewAppointment({ ...newAppointment, customer: event.target.value })} placeholder="Nombre y apellido" required /></label>
            <label>Teléfono<input value={newAppointment.phone} onChange={(event) => setNewAppointment({ ...newAppointment, phone: event.target.value })} placeholder="11 2345 6789" required /></label>
            <div className="admin-form__row"><label>Horario<input type="time" value={newAppointment.time} onChange={(event) => setNewAppointment({ ...newAppointment, time: event.target.value })} /></label><label>Barbero<select value={newAppointment.barberId} onChange={(event) => setNewAppointment({ ...newAppointment, barberId: event.target.value })}>{availableMembers.map((barber) => <option key={barber.id} value={barber.id}>{barber.name}</option>)}</select></label></div>
            <label className="recurring-toggle"><input type="checkbox" checked={newAppointment.recurring} onChange={(event) => setNewAppointment({ ...newAppointment, recurring: event.target.checked })} /><span className="recurring-toggle__icon"><Repeat2 size={20} /></span><span><strong>Convertir en turno fijo</strong><small>Se repetirá todos los {weekdayName(dateIso)} a las {newAppointment.time}.</small></span><i /></label>
            {newAppointment.recurring && <div className="recurring-config"><p><CalendarDays size={16} /> ¿Hasta cuándo se repite?</p><label className="recurring-option"><input type="radio" name="recurrence-end" checked={newAppointment.recurrenceEnd === 'rolling'} onChange={() => setNewAppointment({ ...newAppointment, recurrenceEnd: 'rolling' })} /><span><strong>Sin fecha de fin</strong><small>Para esta demo se crean los próximos 90 días.</small></span></label><label className="recurring-option"><input type="radio" name="recurrence-end" checked={newAppointment.recurrenceEnd === 'date'} onChange={() => setNewAppointment({ ...newAppointment, recurrenceEnd: 'date' })} /><span><strong>Elegir una fecha final</strong><small>El último turno se creará antes de esta fecha.</small></span></label>{newAppointment.recurrenceEnd === 'date' && <label className="recurring-end-date">Fecha final<input type="date" min={dateIso} value={newAppointment.endDate} onChange={(event) => setNewAppointment({ ...newAppointment, endDate: event.target.value })} required /></label>}</div>}
            <button className="admin-primary" type="submit">{newAppointment.recurring ? 'Crear turno fijo' : 'Guardar turno'}</button>
          </form>
        </div></div>
      )}
    </section>
  )
}
