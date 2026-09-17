import { Check } from 'lucide-react'
import type { TimeSlot } from '../types'

interface TimeSlotGridProps {
  slots: TimeSlot[]
  selectedTime: string | null
  disabled: boolean
  loading: boolean
  onSelect: (time: string) => void
}

function Period({ title, slots, selectedTime, onSelect }: Omit<TimeSlotGridProps, 'disabled' | 'loading'> & { title: string }) {
  return (
    <div className="time-period">
      <h3>{title}</h3>
      <div className="time-grid">
        {slots.map((slot) => {
          const selected = slot.time === selectedTime
          return (
            <button
              key={slot.time}
              type="button"
              className={`time-slot${selected ? ' is-selected' : ''}`}
              disabled={!slot.available}
              onClick={() => onSelect(slot.time)}
              aria-pressed={selected}
              aria-label={`${slot.time}, ${slot.available ? 'disponible' : 'ocupado'}`}
            >
              {selected && <Check size={14} strokeWidth={3} aria-hidden="true" />}
              <span>{slot.time}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

function TimeSlotSkeleton() {
  return (
    <div className="time-skeleton">
      <span className="sr-only">Actualizando horarios disponibles</span>
      <div aria-hidden="true"><span /><span /><span /></div>
      <div aria-hidden="true"><span /><span /><span /><span /><span /></div>
    </div>
  )
}

export function TimeSlotGrid({ slots, selectedTime, disabled, loading, onSelect }: TimeSlotGridProps) {
  const morning = slots.filter((slot) => slot.period === 'morning')
  const afternoon = slots.filter((slot) => slot.period === 'afternoon')
  const selectedTimeExpired = Boolean(selectedTime && !slots.some((slot) => slot.time === selectedTime && slot.available))

  return (
    <section className={`booking-section${disabled ? ' is-disabled' : ''}`} aria-labelledby="time-title" aria-busy={loading}>
      <div className="section-heading">
        <span className="section-number">4</span>
        <h2 id="time-title">Elegí el horario</h2>
      </div>
      {disabled ? (
        <p className="section-hint">Seleccioná un día para ver los horarios.</p>
      ) : loading ? (
        <TimeSlotSkeleton />
      ) : (
        <div className="time-periods">
          {selectedTimeExpired && <p className="section-hint" role="status">Ese horario acaba de ocuparse. Elegí otro disponible.</p>}
          <Period title="Turnos de la mañana" slots={morning} selectedTime={selectedTime} onSelect={onSelect} />
          <Period title="Turnos de la tarde" slots={afternoon} selectedTime={selectedTime} onSelect={onSelect} />
        </div>
      )}
    </section>
  )
}
