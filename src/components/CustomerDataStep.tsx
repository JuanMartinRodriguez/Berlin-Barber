import { ArrowLeft, CircleAlert, LockKeyhole, ShieldCheck } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import type { Barber, BookingState, CustomerData, PublicBusiness } from '../types'
import { AppHeader } from './AppHeader'
import { BookingSummary } from './BookingSummary'
import { LegalModal, type LegalDocument } from './LegalModal'
import { PrimaryButton } from './PrimaryButton'

interface CustomerDataStepProps {
  booking: BookingState
  business: PublicBusiness
  barbers: Barber[]
  isSubmitting: boolean
  onBack: (customer: CustomerData) => void
  onConfirm: (customer: CustomerData) => void
}

function phoneDigits(phone: string): string {
  return phone.replace(/\D/g, '')
}

export function CustomerDataStep({ booking, business, barbers, isSubmitting, onBack, onConfirm }: CustomerDataStepProps) {
  const [customer, setCustomer] = useState(booking.customer)
  const [acceptedTerms, setAcceptedTerms] = useState(false)
  const [verified, setVerified] = useState(false)
  const [touched, setTouched] = useState({ name: false, phone: false })
  const [modal, setModal] = useState<LegalDocument | null>(null)

  const nameValid = customer.name.trim().length >= 3 && customer.name.trim().includes(' ')
  const phoneLength = phoneDigits(customer.phone).length
  const phoneValid = phoneLength >= 8 && phoneLength <= 12
  const formValid = nameValid && phoneValid && acceptedTerms && verified

  const handlePhoneChange = (value: string) => {
    setCustomer((current) => ({ ...current, phone: value.replace(/[^\d\s()-]/g, '').slice(0, 18) }))
  }

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    setTouched({ name: true, phone: true })
    if (formValid && !isSubmitting) onConfirm({ name: customer.name.trim(), phone: customer.phone.trim() })
  }

  return (
    <main className="page-shell page-shell--form view-enter">
      <AppHeader step="Paso 2 de 2" compact business={business} />
      <button type="button" className="back-button" onClick={() => onBack(customer)} disabled={isSubmitting}><ArrowLeft size={18} /> Volver</button>
      <div className="title-block title-block--compact">
        <p className="overline">Ya casi está</p>
        <h1>Completá tus datos</h1>
        <p>Los usamos para identificar tu reserva.</p>
      </div>

      <div className="form-layout">
        <div>
          <h2 className="content-title">Resumen del turno</h2>
          <BookingSummary booking={booking} business={business} barbers={barbers} detailed />
        </div>

        <form className="customer-form" onSubmit={handleSubmit} noValidate>
          <div className="field-group">
            <label htmlFor="customer-name">Nombre y apellido</label>
            <input
              id="customer-name"
              autoComplete="name"
              value={customer.name}
              onChange={(event) => setCustomer((current) => ({ ...current, name: event.target.value }))}
              onBlur={() => setTouched((current) => ({ ...current, name: true }))}
              placeholder="Ej. Juan Pérez"
              aria-invalid={touched.name && !nameValid}
              aria-describedby={touched.name && !nameValid ? 'name-error' : undefined}
            />
            {touched.name && !nameValid && <span className="field-error" id="name-error"><CircleAlert size={14} /> Ingresá tu nombre y apellido.</span>}
          </div>

          <div className="field-group">
            <label htmlFor="customer-phone">Teléfono</label>
            <div className={`phone-input${touched.phone && !phoneValid ? ' has-error' : ''}`}>
              <span aria-hidden="true">+54</span>
              <input
                id="customer-phone"
                type="tel"
                inputMode="tel"
                autoComplete="tel-national"
                value={customer.phone}
                onChange={(event) => handlePhoneChange(event.target.value)}
                onBlur={() => setTouched((current) => ({ ...current, phone: true }))}
                placeholder="11 2345 6789"
                aria-invalid={touched.phone && !phoneValid}
                aria-describedby={touched.phone && !phoneValid ? 'phone-error' : 'phone-help'}
              />
            </div>
            <span className="field-help" id="phone-help">Sin el prefijo internacional.</span>
            {touched.phone && !phoneValid && <span className="field-error" id="phone-error"><CircleAlert size={14} /> Ingresá un teléfono válido de 8 a 12 dígitos.</span>}
          </div>

          <label className="check-card">
            <input type="checkbox" checked={verified} onChange={(event) => setVerified(event.target.checked)} />
            <span className="custom-check" aria-hidden="true" />
            <ShieldCheck size={21} />
            <span><strong>Verificación de seguridad</strong><small>Simulada para este prototipo</small></span>
          </label>

          <label className="terms-check">
            <input type="checkbox" checked={acceptedTerms} onChange={(event) => setAcceptedTerms(event.target.checked)} />
            <span className="custom-check" aria-hidden="true" />
            <span>
              Acepto los{' '}
              <button type="button" className="text-link" onClick={() => setModal('terms')}>Términos de uso</button>
              {' '}y la{' '}
              <button type="button" className="text-link" onClick={() => setModal('privacy')}>Política de privacidad</button>.
            </span>
          </label>

          <p className="privacy-note"><LockKeyhole size={16} /> Al confirmar te mostraremos un enlace personal para cancelar el turno.</p>
          <PrimaryButton type="submit" disabled={!formValid} loading={isSubmitting}>Confirmar turno</PrimaryButton>
        </form>
      </div>
      <LegalModal document={modal} onClose={() => setModal(null)} />
    </main>
  )
}
