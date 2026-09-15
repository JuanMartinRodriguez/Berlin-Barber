import { businessConfig } from '../config'

interface AppHeaderProps {
  step?: 'Paso 1 de 2' | 'Paso 2 de 2'
  compact?: boolean
}

export function AppHeader({ step, compact = false }: AppHeaderProps) {
  return (
    <header className={`app-header${compact ? ' app-header--compact' : ''}`}>
      <div className="brand">
        <span className="brand__logo-frame">
          <img className="brand__logo" src={businessConfig.logoPath} alt="Logo de Berlin Barber" />
          <i aria-hidden="true" />
        </span>
        <div>
          <strong className="brand__name">{businessConfig.name}</strong>
          <span className="brand__eyebrow">{businessConfig.eyebrow}</span>
        </div>
      </div>
      {step && (
        <div className={`step-progress${step === 'Paso 2 de 2' ? ' is-complete' : ''}`} aria-label={step}>
          <span className="step-pill">{step}</span>
          <span className="step-progress__track" aria-hidden="true">
            <span className="step-progress__fill" />
            <i className="step-progress__dot step-progress__dot--one" />
            <i className="step-progress__dot step-progress__dot--two" />
          </span>
        </div>
      )}
    </header>
  )
}
