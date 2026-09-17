import { CalendarDays, CheckCircle2, Clock3, Scissors } from 'lucide-react'
import type { Barber, BookingState, PublicBusiness, PublicService } from '../types'
import { formatFullDate } from '../utils/dates'

interface BookingSummaryProps {
  booking: BookingState
  detailed?: boolean
  business: PublicBusiness
  barbers: Barber[]
  services: PublicService[]
}

export function BookingSummary({ booking, business, barbers, services, detailed = false }: BookingSummaryProps) {
  const barber = barbers.find((item) => item.id === booking.barberId)
  const service = services.find((item) => item.id === booking.serviceId)
  if (!barber || !service || !booking.dateIso || !booking.time) return null

  return (
    <section className={`booking-summary${detailed ? ' booking-summary--detailed' : ''}`} aria-label="Resumen del turno">
      {!detailed && <div className="summary-ready"><CheckCircle2 size={15} /> Tu selección está lista</div>}
      {detailed && (
        <div className="summary-brand">
          <img src={business.logoUrl} alt="" />
          <div><span>Tu turno en</span><strong>{business.name}</strong></div>
        </div>
      )}
      <div className="summary-items">
        <div className="summary-item"><Scissors size={17} /><span><small>Barbero</small>{barber.name}</span></div>
        <div className="summary-item"><Scissors size={17} /><span><small>Servicio</small>{service.name} · {service.durationMinutes} min</span></div>
        <div className="summary-item"><CalendarDays size={17} /><span><small>Fecha</small>{formatFullDate(booking.dateIso)}</span></div>
        <div className="summary-item"><Clock3 size={17} /><span><small>Horario</small>{booking.time} hs</span></div>
      </div>
    </section>
  )
}
