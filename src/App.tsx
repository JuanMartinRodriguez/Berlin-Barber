import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { AppToast } from './components/AppToast'
import { BookingStep } from './components/BookingStep'
import { ConfirmationStep } from './components/ConfirmationStep'
import { CustomerDataStep } from './components/CustomerDataStep'
import { businessConfig } from './config'
import { getTimeSlots } from './data/mockAvailability'
import type { Barber, BookingState, BookingView, CustomerData, ToastNotice } from './types'
import { getNextDays } from './utils/dates'

const initialBooking: BookingState = {
  barberId: null,
  dateIso: null,
  time: null,
  customer: { name: '', phone: '' },
  reservationCode: null,
}

function createReservationCode(): string {
  const datePart = new Date().toISOString().slice(2, 10).replaceAll('-', '')
  const randomPart = Math.random().toString(36).slice(2, 6).toUpperCase()
  return `BB-${datePart}-${randomPart}`
}

export default function App() {
  const [view, setView] = useState<BookingView>('selection')
  const [booking, setBooking] = useState<BookingState>(initialBooking)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [availabilityLoading, setAvailabilityLoading] = useState(false)
  const [notice, setNotice] = useState<ToastNotice | null>(null)
  const noticeTimeout = useRef<number | null>(null)
  const availabilityTimeout = useRef<number | null>(null)
  const days = useMemo(() => getNextDays(), [])
  const slots = booking.barberId && booking.dateIso ? getTimeSlots(booking.barberId, booking.dateIso) : []

  useEffect(() => () => {
    if (noticeTimeout.current) window.clearTimeout(noticeTimeout.current)
    if (availabilityTimeout.current) window.clearTimeout(availabilityTimeout.current)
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

  const showNotice = (message: string, tone: ToastNotice['tone'] = 'info') => {
    setNotice({ message, tone })
    if (noticeTimeout.current) window.clearTimeout(noticeTimeout.current)
    noticeTimeout.current = window.setTimeout(() => setNotice(null), 2600)
  }

  const refreshAvailability = () => {
    if (availabilityTimeout.current) window.clearTimeout(availabilityTimeout.current)
    setAvailabilityLoading(true)
    availabilityTimeout.current = window.setTimeout(() => setAvailabilityLoading(false), 140)
  }

  const selectBarber = (barberId: Barber['id']) => {
    setBooking((current) => ({ ...current, barberId, time: null }))
    if (booking.dateIso) refreshAvailability()
  }

  const selectDate = (dateIso: string) => {
    setBooking((current) => ({ ...current, dateIso, time: null }))
    refreshAvailability()
  }

  const confirmBooking = (customer: CustomerData) => {
    setIsSubmitting(true)
    window.setTimeout(() => {
      setBooking((current) => ({ ...current, customer, reservationCode: createReservationCode() }))
      setIsSubmitting(false)
      navigateTo('confirmation', 'forward')
    }, 900)
  }

  const cancellationUrl = `${window.location.origin}/cancelar/${booking.reservationCode ?? ''}`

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
    if (!businessConfig.whatsappNumber) {
      showNotice('WhatsApp pendiente de configurar', 'info')
      return
    }
    const message = encodeURIComponent(`Hola, aviso por mi turno ${booking.reservationCode} en Berlin Barber.`)
    window.open(`https://wa.me/${businessConfig.whatsappNumber}?text=${message}`, '_blank', 'noopener,noreferrer')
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
        onCopy={copyCancellationUrl}
        onWhatsApp={openWhatsApp}
        onRestart={restart}
      />
    )
  } else {
    content = (
      <BookingStep
        booking={booking}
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
