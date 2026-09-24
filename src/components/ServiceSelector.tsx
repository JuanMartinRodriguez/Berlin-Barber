import { Check, Clock3 } from 'lucide-react'
import type { PublicService } from '../types'

interface ServiceSelectorProps {
  services: PublicService[]
  selectedId: string | null
  disabled: boolean
  onSelect: (serviceId: string) => void
}

function formatPrice(value: number): string {
  return new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 }).format(value)
}

export function ServiceSelector({ services, selectedId, disabled, onSelect }: ServiceSelectorProps) {
  return (
    <section className={`booking-section${disabled ? ' is-disabled' : ''}`} aria-labelledby="service-title">
      <div className="section-heading">
        <span className="section-number">2</span>
        <h2 id="service-title">Elegí el servicio</h2>
      </div>
      {disabled ? <p className="section-hint">Primero seleccioná un barbero.</p> : services.length === 0 ? <p className="section-hint">Este barbero no tiene servicios disponibles.</p> : (
        <div className="service-option-grid">
          {services.map((service) => {
            const selected = service.id === selectedId
            return <button key={service.id} type="button" className={`service-option${selected ? ' is-selected' : ''}`} onClick={() => onSelect(service.id)} aria-pressed={selected}>
              <span><strong>{service.name}</strong><small><Clock3 size={14} /> {service.durationMinutes} min</small></span>
              <b>{formatPrice(service.price)}</b>
              <i className="selection-mark" aria-hidden="true"><Check size={14} strokeWidth={3} /></i>
            </button>
          })}
        </div>
      )}
    </section>
  )
}
