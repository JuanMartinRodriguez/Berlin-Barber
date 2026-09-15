import { CalendarDays, CheckCircle2, Clock3, Scissors } from 'lucide-react'
import type { Barber, BookingState, PublicBusiness } from '../types'
import { formatFullDate } from '../utils/dates'

interface BookingSummaryProps {
  booking: BookingState
  detailed?: boolean
  business: PublicBusiness
  barbers: Barber[]
}

export function BookingSummary({ booking, business, barbers, detailed = false }: BookingSummaryProps) {
  const barber = barbers.find((item) => item.id === booking.barberId)
  if (!barber || !booking.dateIso || !booking.time) return null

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
        <div className="summary-item"><CalendarDays size={17} /><span><small>Fecha</small>{formatFullDate(booking.dateIso)}</span></div>
        <div className="summary-item"><Clock3 size={17} /><span><small>Horario</small>{booking.time} hs</span></div>
      </div>
    </section>
  )
}
