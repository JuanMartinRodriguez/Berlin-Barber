import { X } from 'lucide-react'
import { useEffect, useRef } from 'react'

export type LegalDocument = 'terms' | 'privacy'

interface LegalModalProps {
  document: LegalDocument | null
  onClose: () => void
}

const content = {
  terms: {
    title: 'Términos de uso',
    paragraphs: [
      'Al confirmar una reserva, el turno queda registrado en la agenda de Berlin Barber con el barbero, la fecha y el horario seleccionados.',
      'Si necesitás cancelar, utilizá el enlace personal incluido en la confirmación. Las condiciones de puntualidad y atención son definidas por la barbería.',
    ],
  },
  privacy: {
    title: 'Política de privacidad',
    paragraphs: [
      'El nombre y el teléfono ingresados se almacenan de forma segura para identificar y gestionar tu reserva.',
      'La información es utilizada por el equipo de Berlin Barber para administrar los turnos y comunicarse con vos cuando sea necesario. No se vende ni se comparte con terceros con fines comerciales.',
    ],
  },
}

export function LegalModal({ document, onClose }: LegalModalProps) {
  const closeRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!document) return
    closeRef.current?.focus()
    const closeOnEscape = (event: KeyboardEvent) => event.key === 'Escape' && onClose()
    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [document, onClose])

  if (!document) return null
  const selectedContent = content[document]

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="legal-title">
        <div className="modal__header">
          <h2 id="legal-title">{selectedContent.title}</h2>
          <button ref={closeRef} type="button" className="icon-button" onClick={onClose} aria-label="Cerrar modal"><X /></button>
        </div>
        {selectedContent.paragraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
        <button type="button" className="secondary-button modal__action" onClick={onClose}>Entendido</button>
      </div>
    </div>
  )
}
