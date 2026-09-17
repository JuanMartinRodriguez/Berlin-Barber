import { Check } from 'lucide-react'
import type { Barber } from '../types'

interface BarberSelectorProps {
  selectedId: Barber['id'] | null
  barbers: Barber[]
  disabled: boolean
  onSelect: (barberId: Barber['id']) => void
}

export function BarberSelector({ selectedId, barbers, disabled, onSelect }: BarberSelectorProps) {
  return (
    <section className={`booking-section${disabled ? ' is-disabled' : ''}`} aria-labelledby="barber-title">
      <div className="section-heading">
        <span className="section-number">2</span>
        <h2 id="barber-title">Elegí tu barbero</h2>
      </div>
      {disabled ? <p className="section-hint">Primero seleccioná un servicio.</p> : barbers.length === 0 ? <p className="section-hint">No hay barberos disponibles para este servicio.</p> : <div className="barber-grid">
        {barbers.map((barber) => {
          const selected = barber.id === selectedId
          return (
            <button
              key={barber.id}
              type="button"
              className={`barber-card${selected ? ' is-selected' : ''}`}
              onClick={() => onSelect(barber.id)}
              aria-pressed={selected}
            >
              <span className="barber-avatar" aria-hidden="true">{barber.initials}</span>
              <span className="barber-name">{barber.name}</span>
              <span className="selection-mark" aria-hidden="true"><Check size={14} strokeWidth={3} /></span>
            </button>
          )
        })}
      </div>}
    </section>
  )
}
