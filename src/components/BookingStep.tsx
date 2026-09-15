import type { AvailableDay, Barber, BookingState, TimeSlot } from '../types'
import { AppHeader } from './AppHeader'
import { BarberSelector } from './BarberSelector'
import { BookingSummary } from './BookingSummary'
import { DateSelector } from './DateSelector'
import { PrimaryButton } from './PrimaryButton'
import { TimeSlotGrid } from './TimeSlotGrid'

interface BookingStepProps {
  booking: BookingState
  days: AvailableDay[]
  slots: TimeSlot[]
  availabilityLoading: boolean
  onBarberSelect: (id: Barber['id']) => void
  onDateSelect: (iso: string) => void
  onTimeSelect: (time: string) => void
  onContinue: () => void
}

export function BookingStep({ booking, days, slots, availabilityLoading, onBarberSelect, onDateSelect, onTimeSelect, onContinue }: BookingStepProps) {
  const complete = Boolean(booking.barberId && booking.dateIso && booking.time)

  return (
    <main className="page-shell page-shell--with-dock view-enter">
      <AppHeader step="Paso 1 de 2" />
      <div className="title-block">
        <p className="overline">Agendá en pocos pasos</p>
        <h1>Reservá tu turno</h1>
        <p>Elegí quién te atiende y cuándo querés venir.</p>
      </div>

      <BarberSelector selectedId={booking.barberId} onSelect={onBarberSelect} />
      <DateSelector days={days} selectedIso={booking.dateIso} disabled={!booking.barberId} onSelect={onDateSelect} />
      <TimeSlotGrid slots={slots} selectedTime={booking.time} disabled={!booking.dateIso} loading={availabilityLoading} onSelect={onTimeSelect} />

      <div className="bottom-dock">
        <div className="bottom-dock__content">
          {complete && <BookingSummary booking={booking} />}
          <PrimaryButton onClick={onContinue} disabled={!complete}>Continuar</PrimaryButton>
        </div>
      </div>
    </main>
  )
}
