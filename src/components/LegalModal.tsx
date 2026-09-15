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
      'Esta es una versión demostrativa del sistema de reservas de Berlin Barber. Los turnos generados en este prototipo no se registran en una agenda real.',
      'En la versión final, las condiciones de reserva, puntualidad y cancelación serán definidas por la barbería.',
    ],
  },
  privacy: {
    title: 'Política de privacidad',
    paragraphs: [
      'En esta demostración los datos ingresados se conservan únicamente durante la sesión actual del navegador y no se envían a ningún servidor.',
      'La versión final informará el tratamiento y resguardo de los datos personales según corresponda.',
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
