import { ArrowRight, Building2, Link2, LogOut, ShieldCheck, UserRound } from 'lucide-react'
import { useMemo, useState, type FormEvent } from 'react'
import { businessConfig } from '../config'
import { supabase } from '../lib/supabase'

interface OwnerSetupProps {
  email: string
  suggestedName: string
  onComplete: () => Promise<void>
  onLogout: () => Promise<void>
}

function slugify(value: string): string {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
}

export function OwnerSetup({ email, suggestedName, onComplete, onLogout }: OwnerSetupProps) {
  const [businessName, setBusinessName] = useState('Berlin Barber')
  const [ownerName, setOwnerName] = useState(suggestedName)
  const [slug, setSlug] = useState('berlin-barber')
  const [customSlug, setCustomSlug] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const normalizedSlug = useMemo(() => slugify(slug), [slug])

  const updateBusinessName = (value: string) => {
    setBusinessName(value)
    if (!customSlug) setSlug(slugify(value))
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setError('')
    if (!supabase) return
    if (businessName.trim().length < 2 || ownerName.trim().length < 2 || !normalizedSlug) {
      setError('Revisá los datos antes de continuar.')
      return
    }
    setLoading(true)
    const { error: invokeError } = await supabase.functions.invoke('bootstrap-business', {
      body: { businessName: businessName.trim(), ownerName: ownerName.trim(), slug: normalizedSlug },
    })
    if (invokeError) {
      let message = invokeError.message
      try {
        const context = (invokeError as { context?: Response }).context
        if (context) message = ((await context.json()) as { message?: string }).message ?? message
      } catch {
        // Conserva el mensaje original si la respuesta no contiene JSON.
      }
      setError(message)
      setLoading(false)
      return
    }
    await onComplete()
    setLoading(false)
  }

  return (
    <main className="admin-login owner-setup">
      <section className="admin-login__card owner-setup__card">
        <div className="admin-login__brand"><img src={businessConfig.logoPath} alt="Logo de Berlin Barber" /><div><span>Primer acceso</span><strong>Prepará tu barbería</strong></div></div>
        <div className="owner-setup__intro"><span><ShieldCheck size={20} /></span><div><h1>Cuenta confirmada</h1><p>{email}</p></div></div>
        <p className="owner-setup__description">Completá estos datos para crear el espacio privado del dueño, tu perfil de barbero y los horarios iniciales.</p>
        <form className="admin-form" onSubmit={submit}>
          <label><span><Building2 size={16} /> Nombre de la barbería</span><input value={businessName} onChange={(event) => updateBusinessName(event.target.value)} required /></label>
          <label><span><UserRound size={16} /> Tu nombre completo</span><input value={ownerName} onChange={(event) => setOwnerName(event.target.value)} required /></label>
          <label><span><Link2 size={16} /> Enlace de reservas</span><div className="setup-slug"><span>/</span><input value={slug} onChange={(event) => { setCustomSlug(true); setSlug(event.target.value) }} required /></div><small>Quedará como: /{normalizedSlug || 'tu-barberia'}</small></label>
          {error && <p className="auth-error" role="alert">{error}</p>}
          <button className="admin-primary" type="submit" disabled={loading}>{loading ? 'Creando espacio…' : 'Crear Berlin Barber'} {!loading && <ArrowRight size={18} />}</button>
        </form>
        <button className="owner-setup__logout" type="button" onClick={() => void onLogout()}><LogOut size={16} /> Salir y usar otra cuenta</button>
      </section>
    </main>
  )
}
