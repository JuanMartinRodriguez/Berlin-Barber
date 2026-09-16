import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { AppToast } from './components/AppToast'
import { BookingStep } from './components/BookingStep'
import { ConfirmationStep } from './components/ConfirmationStep'
import { CustomerDataStep } from './components/CustomerDataStep'
import { businessConfig } from './config'
import { isDemoMode, supabase } from './lib/supabase'
import { initialAppointments, initialExceptions, initialSchedules } from './admin/mockData'
import type { ScheduleException, ScheduleSettings } from './admin/types'
import type { Barber, BookingState, BookingView, CustomerData, PublicBusiness, ToastNotice } from './types'
import { createAvailableTimes } from './utils/availability'
import { formatFullDate, getNextDays } from './utils/dates'
import { toArgentinaWhatsAppNumber } from './utils/whatsapp'

const initialBooking: BookingState = {
  barberId: null,
  dateIso: null,
  time: null,
  customer: { name: '', phone: '' },
  reservationCode: null,
  cancellationToken: null,
}

const fallbackBusiness: PublicBusiness = { id: '', name: businessConfig.name, slug: 'berlin-barber', whatsapp: '', address: '', logoUrl: businessConfig.logoPath, timezone: 'America/Argentina/Cordoba' }
const demoBusiness: PublicBusiness = { ...fallbackBusiness, id: 'demo-business', whatsapp: '11 2345 6789', address: 'Av. Siempre Viva 123' }
const demoOccupied = initialAppointments.filter((item) => item.status === 'confirmed' || item.status === 'completed').map((item) => ({ barberId: item.barberId, dateIso: item.dateIso, time: item.time }))

function initialServerTime() {
  if (!isDemoMode) return { today: '', time: '' }
  const now = new Date()
  return { today: now.toLocaleDateString('en-CA'), time: now.toTimeString().slice(0, 5) }
}

export default function App() {
  const [view, setView] = useState<BookingView>('selection')
  const [booking, setBooking] = useState<BookingState>(initialBooking)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [availabilityLoading, setAvailabilityLoading] = useState(!isDemoMode)
  const [business, setBusiness] = useState<PublicBusiness>(isDemoMode ? demoBusiness : fallbackBusiness)
  const [barbers, setBarbers] = useState<Barber[]>(isDemoMode ? businessConfig.barbers : [])
  const [schedules, setSchedules] = useState<ScheduleSettings[]>(isDemoMode ? initialSchedules : [])
  const [exceptions, setExceptions] = useState<ScheduleException[]>(isDemoMode ? initialExceptions : [])
  const [occupied, setOccupied] = useState<{ barberId: string; dateIso: string; time: string }[]>(isDemoMode ? demoOccupied : [])
  const [serverNow, setServerNow] = useState(initialServerTime)
  const [notice, setNotice] = useState<ToastNotice | null>(null)
  const noticeTimeout = useRef<number | null>(null)
  const showNotice = (message: string, tone: ToastNotice['tone'] = 'info') => {
    setNotice({ message, tone })
    if (noticeTimeout.current) window.clearTimeout(noticeTimeout.current)
    noticeTimeout.current = window.setTimeout(() => setNotice(null), 2600)
  }
  const days = useMemo(() => getNextDays(), [])
  const slots = useMemo(() => {
    if (!booking.barberId || !booking.dateIso) return []
    const schedule = schedules.find((item) => item.barberId === booking.barberId)
    if (!schedule) return []
    return createAvailableTimes(schedule, booking.dateIso, exceptions).map((time) => ({
      time,
      period: time < '13:00' ? 'morning' as const : 'afternoon' as const,
      available: !(booking.dateIso === serverNow.today && time <= serverNow.time) && !occupied.some((item) => item.barberId === booking.barberId && item.dateIso === booking.dateIso && item.time === time),
    }))
  }, [booking.barberId, booking.dateIso, exceptions, occupied, schedules, serverNow])

  useEffect(() => {
    if (isDemoMode) return
    if (!supabase) return
    let active = true
    void supabase.functions.invoke('public-booking', { body: { action: 'bootstrap', slug: 'berlin-barber' } }).then(({ data, error }) => {
      if (!active) return
      if (error || !data) {
        showNotice('No pudimos cargar los horarios. Intentá nuevamente.', 'error')
        setAvailabilityLoading(false)
        return
      }
      const result = data as {
        business: { id: string; name: string; slug: string; whatsapp: string; address: string; logo_url: string | null; timezone: string }
        barbers: { id: string; display_name: string; initials: string; slot_interval_minutes: number }[]
        schedules: { barber_id: string; weekday: number; is_working: boolean; start_time: string | null; end_time: string | null; break_start: string | null; break_end: string | null }[]
        exceptions: { barber_id: string; exception_date: string; is_closed: boolean; start_time: string | null; end_time: string | null; break_start: string | null; break_end: string | null }[]
        occupied: { barber_id: string; appointment_date: string; start_time: string }[]
        today: string
        currentTime: string
      }
      setBusiness({ id: result.business.id, name: result.business.name, slug: result.business.slug, whatsapp: result.business.whatsapp, address: result.business.address, logoUrl: result.business.logo_url || businessConfig.logoPath, timezone: result.business.timezone })
      setBarbers(result.barbers.map((item) => ({ id: item.id, name: item.display_name, initials: item.initials })))
      setSchedules(result.barbers.map((barber) => {
        const rows = result.schedules.filter((item) => item.barber_id === barber.id)
        const reference = rows.find((item) => item.is_working && item.start_time && item.end_time)
        return { barberId: barber.id, interval: barber.slot_interval_minutes === 45 || barber.slot_interval_minutes === 60 ? barber.slot_interval_minutes : 30, workdays: rows.filter((item) => item.is_working).map((item) => item.weekday), start: reference?.start_time?.slice(0, 5) ?? '09:00', end: reference?.end_time?.slice(0, 5) ?? '19:00', breakStart: reference?.break_start?.slice(0, 5) ?? '13:00', breakEnd: reference?.break_end?.slice(0, 5) ?? '14:00' }
      }))
      setExceptions(result.exceptions.map((item, index) => ({ id: `public-${index}`, barberId: item.barber_id, dateIso: item.exception_date, type: item.is_closed ? 'closed' : 'custom', ...(item.is_closed ? {} : { start: item.start_time?.slice(0, 5), end: item.end_time?.slice(0, 5), ...(item.break_start && item.break_end ? { breakStart: item.break_start.slice(0, 5), breakEnd: item.break_end.slice(0, 5) } : {}) }) })))
      setOccupied(result.occupied.map((item) => ({ barberId: item.barber_id, dateIso: item.appointment_date, time: item.start_time.slice(0, 5) })))
      setServerNow({ today: result.today, time: result.currentTime })
      setAvailabilityLoading(false)
    })
    return () => {
      active = false
      if (noticeTimeout.current) window.clearTimeout(noticeTimeout.current)
    }
  }, [])

  const navigateTo = (nextView: BookingView, direction: 'forward' | 'backward') => {
    document.documentElement.dataset.navigationDirection = direction
    const transitionDocument = document as Document & {
      startViewTransition?: (update: () => void) => { finished: Promise<void> }
    }
    const update = () => {
      flushSync(() => setView(nextView))
      window.scrollTo({ top: 0, behavior: 'auto' })
    }

    if (transitionDocument.startViewTransition) {
      transitionDocument.startViewTransition(update)
    } else {
      update()
    }
  }

  const selectBarber = (barberId: Barber['id']) => {
    setBooking((current) => ({ ...current, barberId, time: null }))
  }

  const selectDate = (dateIso: string) => {
    setBooking((current) => ({ ...current, dateIso, time: null }))
  }

  const confirmBooking = async (customer: CustomerData) => {
    if ((!supabase && !isDemoMode) || !booking.barberId || !booking.dateIso || !booking.time) return
    setIsSubmitting(true)
    if (isDemoMode) {
      const cancellationToken = crypto.randomUUID()
      setBooking((current) => ({ ...current, customer, reservationCode: `DEMO-${Date.now().toString().slice(-5)}`, cancellationToken }))
      setOccupied((current) => [...current, { barberId: booking.barberId!, dateIso: booking.dateIso!, time: booking.time! }])
      setIsSubmitting(false)
      navigateTo('confirmation', 'forward')
      return
    }
    if (!supabase) return
    const { data, error } = await supabase.functions.invoke('public-booking', { body: { action: 'book', slug: business.slug, barberId: booking.barberId, dateIso: booking.dateIso, time: booking.time, customerName: customer.name, customerPhone: customer.phone } })
    setIsSubmitting(false)
    if (error || !data) {
      let message = error?.message ?? 'No pudimos confirmar el turno.'
      try {
        const context = (error as { context?: Response } | null)?.context
        if (context) message = ((await context.json()) as { message?: string }).message ?? message
      } catch {
        // Conserva el mensaje disponible.
      }
      showNotice(message, 'error')
      return
    }
    const result = data as { reservationCode: string; cancellationToken: string }
    setBooking((current) => ({ ...current, customer, reservationCode: result.reservationCode, cancellationToken: result.cancellationToken }))
    setOccupied((current) => [...current, { barberId: booking.barberId!, dateIso: booking.dateIso!, time: booking.time! }])
    navigateTo('confirmation', 'forward')
  }

  const cancellationUrl = `${window.location.origin}/cancelar/${booking.cancellationToken ?? ''}`

  const copyCancellationUrl = async () => {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(cancellationUrl)
      } else {
        const temporaryInput = document.createElement('textarea')
        temporaryInput.value = cancellationUrl
        temporaryInput.style.position = 'fixed'
        temporaryInput.style.opacity = '0'
        document.body.appendChild(temporaryInput)
        temporaryInput.select()
        const copied = document.execCommand('copy')
        temporaryInput.remove()
        if (!copied) throw new Error('Clipboard unavailable')
      }
      showNotice('Enlace copiado', 'success')
    } catch {
      showNotice('No pudimos copiar el enlace', 'error')
    }
  }

  const openWhatsApp = () => {
    if (!business.whatsapp) {
      showNotice('WhatsApp pendiente de configurar', 'info')
      return
    }
    const barber = barbers.find((item) => item.id === booking.barberId)
    const formattedDate = booking.dateIso ? formatFullDate(booking.dateIso).toLowerCase() : ''
    const message = encodeURIComponent(
      `Hola, soy ${booking.customer.name}. Reservé un turno para el ${formattedDate} a las ${booking.time} hs${barber ? ` con ${barber.name}` : ''}.`,
    )
    window.open(`https://wa.me/${toArgentinaWhatsAppNumber(business.whatsapp)}?text=${message}`, '_blank', 'noopener,noreferrer')
  }

  const restart = () => {
    setBooking(initialBooking)
    setNotice(null)
    navigateTo('selection', 'backward')
  }

  let content: ReactNode

  if (view === 'customer') {
    content = (
      <CustomerDataStep
        booking={booking}
        business={business}
        barbers={barbers}
        isSubmitting={isSubmitting}
        onBack={(customer) => {
          setBooking((current) => ({ ...current, customer }))
          navigateTo('selection', 'backward')
        }}
        onConfirm={confirmBooking}
      />
    )
  } else if (view === 'confirmation') {
    content = (
      <ConfirmationStep
        booking={booking}
        business={business}
        barbers={barbers}
        onCopy={copyCancellationUrl}
        onWhatsApp={openWhatsApp}
        onRestart={restart}
      />
    )
  } else {
    content = (
      <BookingStep
        booking={booking}
        business={business}
        barbers={barbers}
        days={days}
        slots={slots}
        availabilityLoading={availabilityLoading}
        onBarberSelect={selectBarber}
        onDateSelect={selectDate}
        onTimeSelect={(time) => {
          setBooking((current) => ({ ...current, time }))
          showNotice('Selección completa. Ya podés continuar.', 'success')
        }}
        onContinue={() => {
          navigateTo('customer', 'forward')
          showNotice('Tu selección quedó guardada.', 'info')
        }}
      />
    )
  }

  return (
    <>
      {content}
      <AppToast notice={notice} />
    </>
  )
}
