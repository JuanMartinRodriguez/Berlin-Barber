import { CalendarClock, CalendarOff, Clock3, Plus, Trash2 } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { businessConfig } from '../config'
import { toLocalIso } from '../utils/dates'
import type { AdminRole, ScheduleException, ScheduleSettings } from './types'

interface ScheduleViewProps {
  role: AdminRole
  schedules: ScheduleSettings[]
  exceptions: ScheduleException[]
  onSchedulesChange: (schedules: ScheduleSettings[]) => void
  onExceptionsChange: (exceptions: ScheduleException[]) => void
  onNotice: (message: string, tone?: 'success' | 'info' | 'error') => void
}

const weekdays = [{ value: 1, label: 'Lun' }, { value: 2, label: 'Mar' }, { value: 3, label: 'Mié' }, { value: 4, label: 'Jue' }, { value: 5, label: 'Vie' }, { value: 6, label: 'Sáb' }, { value: 0, label: 'Dom' }]
const timeOptions = Array.from({ length: 96 }, (_, index) => `${String(Math.floor(index / 4)).padStart(2, '0')}:${String((index % 4) * 15).padStart(2, '0')}`)

function TimeSelect({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return <select className="admin-time-select" value={value} onChange={(event) => onChange(event.target.value)}>{timeOptions.map((time) => <option value={time} key={time}>{time}</option>)}</select>
}

export function ScheduleView({ role, schedules, exceptions, onSchedulesChange, onExceptionsChange, onNotice }: ScheduleViewProps) {
  const [barberId, setBarberId] = useState<'pedro' | 'gonzalo'>(role === 'barber' ? 'gonzalo' : 'pedro')
  const [exception, setException] = useState({ dateIso: toLocalIso(new Date()), type: 'custom' as 'custom' | 'closed', start: '09:00', end: '14:00', hasBreak: false, breakStart: '13:00', breakEnd: '14:00' })
  const schedule = schedules.find((item) => item.barberId === barberId) ?? schedules[0]
  const barberExceptions = exceptions.filter((item) => item.barberId === barberId)

  const updateSchedule = (changes: Partial<ScheduleSettings>) => onSchedulesChange(schedules.map((item) => item.barberId === barberId ? { ...item, ...changes } : item))
  const toggleDay = (day: number) => updateSchedule({ workdays: schedule.workdays.includes(day) ? schedule.workdays.filter((item) => item !== day) : [...schedule.workdays, day] })

  const addException = (event: FormEvent) => {
    event.preventDefault()
    if (exception.type === 'custom' && exception.start >= exception.end) {
      onNotice('El horario de cierre debe ser posterior al de apertura.', 'error')
      return
    }
    if (exception.type === 'custom' && exception.hasBreak && (exception.breakStart >= exception.breakEnd || exception.breakStart < exception.start || exception.breakEnd > exception.end)) {
      onNotice('La pausa debe estar dentro de la jornada especial.', 'error')
      return
    }
    const next: ScheduleException = {
      id: `exception-${Date.now()}`,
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

  return (
    <section className="admin-view">
      <div className="admin-view__header"><div><p className="admin-overline">Disponibilidad</p><h1>{role === 'owner' ? 'Horarios' : 'Mi disponibilidad'}</h1><p>Definí el horario habitual y las excepciones de cada fecha.</p></div></div>
      {role === 'owner' && <div className="admin-tabs">{businessConfig.barbers.map((barber) => <button key={barber.id} type="button" className={barberId === barber.id ? 'is-active' : ''} onClick={() => setBarberId(barber.id)}><span>{barber.initials}</span>{barber.name}</button>)}</div>}

      <div className="schedule-layout">
        <div className="admin-card schedule-card">
          <div className="admin-card__header"><div><h2>Horario habitual</h2><span>Se repite todas las semanas</span></div><Clock3 /></div>
          <div className="schedule-block"><label className="admin-label">Duración de cada turno</label><div className="interval-selector">{([30, 45, 60] as const).map((interval) => <button type="button" key={interval} className={schedule.interval === interval ? 'is-active' : ''} onClick={() => updateSchedule({ interval })}><strong>{interval}</strong><span>minutos</span></button>)}</div></div>
          <div className="schedule-block"><label className="admin-label">Días de trabajo</label><div className="weekday-selector">{weekdays.map((day) => <button type="button" key={day.value} className={schedule.workdays.includes(day.value) ? 'is-active' : ''} onClick={() => toggleDay(day.value)}>{day.label}</button>)}</div></div>
          <div className="schedule-block"><label className="admin-label">Jornada</label><div className="admin-time-row"><label>Desde<TimeSelect value={schedule.start} onChange={(start) => updateSchedule({ start })} /></label><label>Hasta<TimeSelect value={schedule.end} onChange={(end) => updateSchedule({ end })} /></label></div></div>
          <div className="schedule-block"><label className="admin-label">Pausa</label><div className="admin-time-row"><label>Desde<TimeSelect value={schedule.breakStart} onChange={(breakStart) => updateSchedule({ breakStart })} /></label><label>Hasta<TimeSelect value={schedule.breakEnd} onChange={(breakEnd) => updateSchedule({ breakEnd })} /></label></div></div>
          <button className="admin-primary" type="button" onClick={() => onNotice('Horario habitual guardado.', 'success')}>Guardar horario habitual</button>
        </div>

        <div>
          <form className="admin-card exception-card" onSubmit={addException}>
            <div className="admin-card__header"><div><h2>Fecha específica</h2><span>Trabajá más, menos o cerrá ese día</span></div><CalendarClock /></div>
            <label className="admin-label">Elegí la fecha<input type="date" value={exception.dateIso} onChange={(event) => setException({ ...exception, dateIso: event.target.value })} /></label>
            <div className="exception-types"><button type="button" className={exception.type === 'custom' ? 'is-active' : ''} onClick={() => setException({ ...exception, type: 'custom' })}><Clock3 /> Horario especial</button><button type="button" className={exception.type === 'closed' ? 'is-active is-closed' : ''} onClick={() => setException({ ...exception, type: 'closed' })}><CalendarOff /> Día cerrado</button></div>
            {exception.type === 'custom' && <div className="exception-schedule"><div className="admin-time-row"><label>Desde<TimeSelect value={exception.start} onChange={(start) => setException({ ...exception, start })} /></label><label>Hasta<TimeSelect value={exception.end} onChange={(end) => setException({ ...exception, end })} /></label></div><label className="optional-break"><input type="checkbox" checked={exception.hasBreak} onChange={(event) => setException({ ...exception, hasBreak: event.target.checked })} /><span className="optional-break__check" aria-hidden="true" /><span><strong>Incluir una pausa</strong><small>Opcional para esta fecha</small></span></label>{exception.hasBreak && <div className="exception-break"><span className="admin-label">Horario de pausa</span><div className="admin-time-row"><label>Desde<TimeSelect value={exception.breakStart} onChange={(breakStart) => setException({ ...exception, breakStart })} /></label><label>Hasta<TimeSelect value={exception.breakEnd} onChange={(breakEnd) => setException({ ...exception, breakEnd })} /></label></div></div>}</div>}
            <button className="admin-primary" type="submit"><Plus size={18} /> Agregar excepción</button>
          </form>

          <div className="admin-card exception-list"><div className="admin-card__header"><div><h2>Próximas excepciones</h2><span>{barberExceptions.length} configuradas</span></div></div>{barberExceptions.map((item) => <div className="exception-item" key={item.id}><span className={item.type === 'closed' ? 'is-closed' : ''}>{item.type === 'closed' ? <CalendarOff /> : <CalendarClock />}</span><div><strong>{item.dateIso.split('-').reverse().join('/')}</strong><small>{item.type === 'closed' ? 'Día no disponible' : `${item.start} a ${item.end}${item.breakStart && item.breakEnd ? ` · Pausa ${item.breakStart}–${item.breakEnd}` : ' · Sin pausa'}`}</small></div><button type="button" onClick={() => onExceptionsChange(exceptions.filter((exceptionItem) => exceptionItem.id !== item.id))} aria-label="Eliminar excepción"><Trash2 size={17} /></button></div>)}{barberExceptions.length === 0 && <p className="admin-muted">No hay excepciones para este barbero.</p>}</div>
        </div>
      </div>
    </section>
  )
}
