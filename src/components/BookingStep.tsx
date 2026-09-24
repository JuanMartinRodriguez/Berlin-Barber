import type { AvailableDay, Barber, BookingState, PublicBusiness, PublicService, TimeSlot } from '../types'
import { AppHeader } from './AppHeader'
import { BarberSelector } from './BarberSelector'
import { BookingSummary } from './BookingSummary'
import { DateSelector } from './DateSelector'
import { InstallBookingApp } from './InstallBookingApp'
import { PrimaryButton } from './PrimaryButton'
import { ServiceSelector } from './ServiceSelector'
import { TimeSlotGrid } from './TimeSlotGrid'

interface BookingStepProps {
  booking: BookingState
  business: PublicBusiness
  barbers: Barber[]
  services: PublicService[]
  days: AvailableDay[]
  slots: TimeSlot[]
  availabilityLoading: boolean
  onBarberSelect: (id: Barber['id']) => void
  onServiceSelect: (id: string) => void
  onDateSelect: (iso: string) => void
  onTimeSelect: (time: string) => void
  onContinue: () => void
}

export function BookingStep({ booking, business, barbers, services, days, slots, availabilityLoading, onBarberSelect, onServiceSelect, onDateSelect, onTimeSelect, onContinue }: BookingStepProps) {
  const complete = Boolean(booking.barberId && booking.serviceId && booking.dateIso && booking.time && slots.some((slot) => slot.time === booking.time && slot.available))

  return (
    <main className="page-shell page-shell--with-dock view-enter">
      <AppHeader step="Paso 1 de 2" business={business} />
      <div className="title-block">
        <p className="overline">Agendá en pocos pasos</p>
        <h1>Reservá tu turno</h1>
        <p>Elegí quién te atiende, el servicio y cuándo querés venir.</p>
      </div>

      <InstallBookingApp />

      <BarberSelector selectedId={booking.barberId} barbers={barbers} disabled={availabilityLoading} onSelect={onBarberSelect} />
      <ServiceSelector selectedId={booking.serviceId} services={services} disabled={!booking.barberId || availabilityLoading} onSelect={onServiceSelect} />
      <DateSelector days={days} selectedIso={booking.dateIso} disabled={!booking.serviceId} onSelect={onDateSelect} />
      <TimeSlotGrid slots={slots} selectedTime={booking.time} disabled={!booking.dateIso} loading={availabilityLoading} onSelect={onTimeSelect} />

      <div className="bottom-dock">
        <div className="bottom-dock__content">
          {complete && <BookingSummary booking={booking} business={business} barbers={barbers} services={services} />}
          <PrimaryButton onClick={onContinue} disabled={!complete}>Continuar</PrimaryButton>
        </div>
      </div>
    </main>
  )
}
