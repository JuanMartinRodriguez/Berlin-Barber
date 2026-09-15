import { CalendarClock, CalendarDays, CalendarOff, Clock3, LoaderCircle, Plus, Trash2 } from 'lucide-react'
import { useMemo, useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import { toLocalIso } from '../utils/dates'
import type { AdminRole, AdminTeamMember, ScheduleException, ScheduleSettings } from './types'

interface ScheduleViewProps {
  businessId: string
  currentUserId: string
  role: AdminRole
  members: AdminTeamMember[]
  loading: boolean
  schedules: ScheduleSettings[]
  exceptions: ScheduleException[]
  onSchedulesChange: (schedules: ScheduleSettings[]) => void
  onExceptionsChange: (exceptions: ScheduleException[]) => void
  onNotice: (message: string, tone?: 'success' | 'info' | 'error') => void
}

const weekdays = [{ value: 1, label: 'Lun' }, { value: 2, label: 'Mar' }, { value: 3, label: 'Mié' }, { value: 4, label: 'Jue' }, { value: 5, label: 'Vie' }, { value: 6, label: 'Sáb' }, { value: 0, label: 'Dom' }]
const timeOptions = Array.from({ length: 48 }, (_, index) => `${String(Math.floor(index / 2)).padStart(2, '0')}:${String((index % 2) * 30).padStart(2, '0')}`)

function TimeSelect({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return <select className="admin-time-select" value={value} onChange={(event) => onChange(event.target.value)}>{timeOptions.map((time) => <option value={time} key={time}>{time}</option>)}</select>
}

export function ScheduleView({ businessId, currentUserId, role, members, loading, schedules, exceptions, onSchedulesChange, onExceptionsChange, onNotice }: ScheduleViewProps) {
  const availableMembers = useMemo(() => members.filter((member) => member.active && (role === 'owner' || member.profileUserId === currentUserId)), [currentUserId, members, role])
  const [selectedBarberId, setSelectedBarberId] = useState('')
  const [savingSchedule, setSavingSchedule] = useState(false)
  const [savingException, setSavingException] = useState(false)
  const [deletingExceptionId, setDeletingExceptionId] = useState<string | null>(null)
  const [exception, setException] = useState({ dateIso: toLocalIso(new Date()), type: 'custom' as 'custom' | 'closed', start: '09:00', end: '14:00', hasBreak: false, breakStart: '13:00', breakEnd: '14:00' })

  const barberId = availableMembers.some((member) => member.id === selectedBarberId) ? selectedBarberId : availableMembers[0]?.id ?? ''
  const schedule = schedules.find((item) => item.barberId === barberId)
  const barberExceptions = exceptions.filter((item) => item.barberId === barberId && item.dateIso >= toLocalIso(new Date()))
  const updateSchedule = (changes: Partial<ScheduleSettings>) => onSchedulesChange(schedules.map((item) => item.barberId === barberId ? { ...item, ...changes } : item))
  const toggleDay = (day: number) => schedule && updateSchedule({ workdays: schedule.workdays.includes(day) ? schedule.workdays.filter((item) => item !== day) : [...schedule.workdays, day] })

  const saveSchedule = async () => {
    if (!supabase || !schedule) return
    const client = supabase
    if (schedule.start >= schedule.end) {
      onNotice('El horario de cierre debe ser posterior al de apertura.', 'error')
      return
    }
    if (schedule.breakStart >= schedule.breakEnd || schedule.breakStart < schedule.start || schedule.breakEnd > schedule.end) {
      onNotice('La pausa debe estar dentro de la jornada.', 'error')
      return
    }

    setSavingSchedule(true)
    const { error: intervalError } = await client.from('barbers').update({ slot_interval_minutes: schedule.interval }).eq('id', schedule.barberId)
    if (intervalError) {
      setSavingSchedule(false)
      onNotice(intervalError.message, 'error')
      return
    }

    const weekdayResults = await Promise.all(Array.from({ length: 7 }, (_, weekday) => {
      const isWorking = schedule.workdays.includes(weekday)
      return client.from('weekly_schedules').update({
        is_working: isWorking,
        start_time: isWorking ? schedule.start : null,
        end_time: isWorking ? schedule.end : null,
        break_start: isWorking ? schedule.breakStart : null,
        break_end: isWorking ? schedule.breakEnd : null,
      }).eq('barber_id', schedule.barberId).eq('weekday', weekday)
    }))
    setSavingSchedule(false)
    const scheduleError = weekdayResults.find((result) => result.error)?.error
    if (scheduleError) {
      onNotice(scheduleError.message, 'error')
      return
    }
    onNotice('Horario habitual guardado.', 'success')
  }

  const addException = async (event: FormEvent) => {
    event.preventDefault()
    if (!supabase || !barberId) return
    if (exception.type === 'custom' && exception.start >= exception.end) {
      onNotice('El horario de cierre debe ser posterior al de apertura.', 'error')
      return
    }
    if (exception.type === 'custom' && exception.hasBreak && (exception.breakStart >= exception.breakEnd || exception.breakStart < exception.start || exception.breakEnd > exception.end)) {
      onNotice('La pausa debe estar dentro de la jornada especial.', 'error')
      return
    }

    setSavingException(true)
    const { data, error } = await supabase.from('schedule_exceptions').upsert({
      business_id: businessId,
      barber_id: barberId,
      exception_date: exception.dateIso,
      is_closed: exception.type === 'closed',
      start_time: exception.type === 'custom' ? exception.start : null,
      end_time: exception.type === 'custom' ? exception.end : null,
      break_start: exception.type === 'custom' && exception.hasBreak ? exception.breakStart : null,
      break_end: exception.type === 'custom' && exception.hasBreak ? exception.breakEnd : null,
    }, { onConflict: 'barber_id,exception_date' }).select('id').single()
    setSavingException(false)
    if (error || !data) {
      onNotice(error?.message ?? 'No pudimos guardar la excepción.', 'error')
      return
    }

    const next: ScheduleException = {
      id: data.id,
      barberId,
      dateIso: exception.dateIso,
      type: exception.type,
      ...(exception.type === 'custom' ? {
        start: exception.start,
        end: exception.end,
        ...(exception.hasBreak ? { breakStart: exception.breakStart, breakEnd: exception.breakEnd } : {}),
      } : {}),
    }
    onExceptionsChange([...exceptions.filter((item) => !(item.barberId === barberId && item.dateIso === exception.dateIso)), next])
    onNotice(exception.type === 'closed' ? 'Día marcado como no disponible.' : 'Horario especial guardado.', 'success')
  }

  const deleteException = async (item: ScheduleException) => {
    if (!supabase) return
    setDeletingExceptionId(item.id)
    const { error } = await supabase.from('schedule_exceptions').delete().eq('id', item.id)
    setDeletingExceptionId(null)
    if (error) {
      onNotice(error.message, 'error')
      return
    }
    onExceptionsChange(exceptions.filter((exceptionItem) => exceptionItem.id !== item.id))
    onNotice('Excepción eliminada.', 'success')
  }

  return (
    <section className="admin-view">
      <div className="admin-view__header"><div><p className="admin-overline">Disponibilidad</p><h1>{role === 'owner' ? 'Horarios' : 'Mi disponibilidad'}</h1><p>Definí el horario habitual y las excepciones de cada fecha.</p></div></div>
      {role === 'owner' && <div className="admin-tabs">{availableMembers.map((member) => <button key={member.id} type="button" className={barberId === member.id ? 'is-active' : ''} onClick={() => setSelectedBarberId(member.id)}><span>{member.initials}</span>{member.name}</button>)}</div>}

      {loading && <div className="admin-card team-loading"><LoaderCircle className="admin-auth-state__spinner" /><span>Cargando horarios…</span></div>}
      {!loading && !schedule && <div className="admin-empty"><CalendarClock /><strong>No encontramos un horario</strong><span>Comprobá que el barbero tenga un perfil activo.</span></div>}

      {!loading && schedule && <div className="schedule-layout">
        <div className="admin-card schedule-card">
          <div className="admin-card__header"><div><h2>Horario habitual</h2><span>Se repite todas las semanas</span></div><Clock3 /></div>
          <div className="schedule-block"><label className="admin-label">Duración de cada turno</label><div className="interval-selector">{([30, 45, 60] as const).map((interval) => <button type="button" key={interval} className={schedule.interval === interval ? 'is-active' : ''} onClick={() => updateSchedule({ interval })}><strong>{interval}</strong><span>minutos</span></button>)}</div></div>
          <div className="schedule-block"><label className="admin-label">Días de trabajo</label><div className="weekday-selector">{weekdays.map((day) => <button type="button" key={day.value} className={schedule.workdays.includes(day.value) ? 'is-active' : ''} onClick={() => toggleDay(day.value)}>{day.label}</button>)}</div></div>
          <div className="schedule-block"><label className="admin-label">Jornada</label><div className="admin-time-row"><label>Desde<TimeSelect value={schedule.start} onChange={(start) => updateSchedule({ start })} /></label><label>Hasta<TimeSelect value={schedule.end} onChange={(end) => updateSchedule({ end })} /></label></div></div>
          <div className="schedule-block"><label className="admin-label">Pausa</label><div className="admin-time-row"><label>Desde<TimeSelect value={schedule.breakStart} onChange={(breakStart) => updateSchedule({ breakStart })} /></label><label>Hasta<TimeSelect value={schedule.breakEnd} onChange={(breakEnd) => updateSchedule({ breakEnd })} /></label></div></div>
          <button className="admin-primary" type="button" disabled={savingSchedule} onClick={() => void saveSchedule()}>{savingSchedule ? <LoaderCircle className="admin-auth-state__spinner" size={18} /> : <Clock3 size={18} />} {savingSchedule ? 'Guardando…' : 'Guardar horario habitual'}</button>
        </div>

        <div>
          <form className="admin-card exception-card" onSubmit={addException}>
            <div className="admin-card__header"><div><h2>Fecha específica</h2><span>Trabajá más, menos o cerrá ese día</span></div><CalendarClock /></div>
            <label className="admin-label">Elegí la fecha<span className="exception-date-picker"><span>{exception.dateIso.split('-').reverse().join('/')}</span><CalendarDays size={19} /><input aria-label="Elegí la fecha de la excepción" type="date" min={toLocalIso(new Date())} value={exception.dateIso} onChange={(event) => setException({ ...exception, dateIso: event.target.value })} /></span></label>
            <div className="exception-types"><button type="button" className={exception.type === 'custom' ? 'is-active' : ''} onClick={() => setException({ ...exception, type: 'custom' })}><Clock3 /> Horario especial</button><button type="button" className={exception.type === 'closed' ? 'is-active is-closed' : ''} onClick={() => setException({ ...exception, type: 'closed' })}><CalendarOff /> Día cerrado</button></div>
            {exception.type === 'custom' && <div className="exception-schedule"><div className="admin-time-row"><label>Desde<TimeSelect value={exception.start} onChange={(start) => setException({ ...exception, start })} /></label><label>Hasta<TimeSelect value={exception.end} onChange={(end) => setException({ ...exception, end })} /></label></div><label className="optional-break"><input type="checkbox" checked={exception.hasBreak} onChange={(event) => setException({ ...exception, hasBreak: event.target.checked })} /><span className="optional-break__check" aria-hidden="true" /><span><strong>Incluir una pausa</strong><small>Opcional para esta fecha</small></span></label>{exception.hasBreak && <div className="exception-break"><span className="admin-label">Horario de pausa</span><div className="admin-time-row"><label>Desde<TimeSelect value={exception.breakStart} onChange={(breakStart) => setException({ ...exception, breakStart })} /></label><label>Hasta<TimeSelect value={exception.breakEnd} onChange={(breakEnd) => setException({ ...exception, breakEnd })} /></label></div></div>}</div>}
            <button className="admin-primary" type="submit" disabled={savingException}>{savingException ? <LoaderCircle className="admin-auth-state__spinner" size={18} /> : <Plus size={18} />} {savingException ? 'Guardando…' : 'Agregar excepción'}</button>
          </form>

          <div className="admin-card exception-list"><div className="admin-card__header"><div><h2>Próximas excepciones</h2><span>{barberExceptions.length} configuradas</span></div></div>{barberExceptions.map((item) => <div className="exception-item" key={item.id}><span className={item.type === 'closed' ? 'is-closed' : ''}>{item.type === 'closed' ? <CalendarOff /> : <CalendarClock />}</span><div><strong>{item.dateIso.split('-').reverse().join('/')}</strong><small>{item.type === 'closed' ? 'Día no disponible' : `${item.start} a ${item.end}${item.breakStart && item.breakEnd ? ` · Pausa ${item.breakStart}–${item.breakEnd}` : ' · Sin pausa'}`}</small></div><button type="button" disabled={deletingExceptionId === item.id} onClick={() => void deleteException(item)} aria-label="Eliminar excepción">{deletingExceptionId === item.id ? <LoaderCircle className="admin-auth-state__spinner" size={17} /> : <Trash2 size={17} />}</button></div>)}{barberExceptions.length === 0 && <p className="admin-muted">No hay excepciones para este barbero.</p>}</div>
        </div>
      </div>}
    </section>
  )
}
