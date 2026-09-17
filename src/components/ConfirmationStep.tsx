import { CalendarCheck2, Check, Copy, RotateCcw, Scissors } from 'lucide-react'
import type { Barber, BookingState, PublicBusiness, PublicService } from '../types'
import { formatFullDate } from '../utils/dates'
import { PrimaryButton } from './PrimaryButton'
import { InstallBookingApp } from './InstallBookingApp'
import { WhatsAppIcon } from './WhatsAppIcon'

interface ConfirmationStepProps {
  booking: BookingState
  business: PublicBusiness
  barbers: Barber[]
  services: PublicService[]
  onCopy: () => void
  onWhatsApp: () => void
  onRestart: () => void
}

export function ConfirmationStep({ booking, business, barbers, services, onCopy, onWhatsApp, onRestart }: ConfirmationStepProps) {
  const barber = barbers.find((item) => item.id === booking.barberId)
  const service = services.find((item) => item.id === booking.serviceId)
  if (!booking.dateIso || !booking.time || !booking.reservationCode || !barber || !service) return null

  return (
    <main className="page-shell confirmation-page view-enter">
      <div className="confirmation-hero">
        <div className="success-icon"><Check size={34} strokeWidth={2.5} /></div>
        <p className="overline overline--success">Reserva registrada</p>
        <h1>¡Turno confirmado!</h1>
        <strong>{business.name}</strong>
        <p className="confirmation-date">{formatFullDate(booking.dateIso)} · {booking.time} hs</p>
        <p>La reserva ya está registrada. El turno ya figura en la agenda de la barbería.</p>
      </div>

      <section className="receipt" aria-labelledby="receipt-title">
        <div className="receipt__header">
          <div><CalendarCheck2 size={20} /><h2 id="receipt-title">Comprobante del turno</h2></div>
          <img src={business.logoUrl} alt="" />
        </div>
        <dl className="receipt__details">
          <div><dt>Cliente</dt><dd>{booking.customer.name}</dd></div>
          <div><dt>Barbero</dt><dd>{barber.name}</dd></div>
          <div><dt>Servicio</dt><dd>{service.name} · {service.durationMinutes} min</dd></div>
          <div><dt>Fecha</dt><dd>{formatFullDate(booking.dateIso)}</dd></div>
          <div><dt>Horario</dt><dd>{booking.time} hs</dd></div>
          <div className="receipt__code"><dt>Código de reserva</dt><dd>{booking.reservationCode}</dd></div>
        </dl>
      </section>

      <div className="cancellation-alert">
        <Scissors size={20} />
        <div><strong>Guardá tu enlace de cancelación.</strong><span>Lo vas a necesitar si no podés asistir.</span></div>
      </div>

      <InstallBookingApp prominent />

      <div className="confirmation-actions">
        <PrimaryButton type="button" className="whatsapp-button" onClick={onWhatsApp}><span className="whatsapp-button__icon"><WhatsAppIcon /></span> Avisar a la barbería por WhatsApp</PrimaryButton>
        <button type="button" className="secondary-button" onClick={onCopy}><Copy size={18} /> Copiar enlace de cancelación</button>
        <button type="button" className="tertiary-button" onClick={onRestart}><RotateCcw size={17} /> Reservar otro turno</button>
      </div>
    </main>
  )
}
