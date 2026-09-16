import { KeyRound, LockKeyhole, Scissors, ShieldCheck } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { businessConfig } from '../config'
import { supabase } from '../lib/supabase'

interface AdminLoginProps {
  onNotice: (message: string, tone?: 'success' | 'info' | 'error') => void
}

type AuthMode = 'login' | 'forgot'

function friendlyAuthError(message: string): string {
  if (message.includes('Invalid login credentials')) return 'El correo o la contraseña son incorrectos.'
  if (message.includes('User already registered')) return 'Ya existe una cuenta con ese correo.'
  if (message.includes('Password should be')) return 'La contraseña debe tener al menos 8 caracteres.'
  if (message.includes('Email rate limit')) return 'Se enviaron demasiados correos. Esperá unos minutos.'
  return message
}

export function AdminLogin({ onNotice }: AdminLoginProps) {
  const [mode, setMode] = useState<AuthMode>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const changeMode = (nextMode: AuthMode) => {
    setMode(nextMode)
    setError('')
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setError('')
    if (!supabase) {
      setError('Falta configurar la conexión con Supabase.')
      return
    }
    if (mode === 'login' && password.length < 8) {
      setError('La contraseña debe tener al menos 8 caracteres.')
      return
    }
    if (!email.trim()) {
      setError('Ingresá tu correo electrónico.')
      return
    }

    setLoading(true)
    const result = mode === 'login'
      ? await supabase.auth.signInWithPassword({ email: email.trim(), password })
      : await supabase.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: `${window.location.origin}/login?recovery=1`,
        })
    setLoading(false)

    if (result.error) {
      setError(friendlyAuthError(result.error.message))
      return
    }

    if (mode === 'forgot') {
      onNotice('Te enviamos un enlace para crear una contraseña nueva.', 'success')
      setMode('login')
    }
  }

  return (
    <main className="admin-login">
      <section className="admin-login__card">
        <div className="admin-login__brand">
          <img src={businessConfig.logoPath} alt="Logo de Berlin Barber" />
          <div><span>Gestión</span><strong>{businessConfig.name}</strong></div>
        </div>
        <div className="admin-login__heading">
          <span className="admin-login__icon">{mode === 'login' ? <LockKeyhole size={21} /> : <KeyRound size={21} />}</span>
          <div><h1>{mode === 'login' ? 'Acceso al equipo' : 'Recuperá tu acceso'}</h1><p>{mode === 'login' ? 'Ingresá para administrar tu jornada.' : 'Te enviaremos un enlace seguro por correo.'}</p></div>
        </div>

        <form onSubmit={submit}>
          <label>Correo electrónico<input type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" placeholder="nombre@correo.com" required /></label>
          {mode === 'login' && <label>Contraseña<input type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="current-password" minLength={8} placeholder="Mínimo 8 caracteres" required /></label>}
          {error && <p className="auth-error" role="alert">{error}</p>}
          <button className="admin-primary" type="submit" disabled={loading}>{mode === 'login' ? <ShieldCheck size={18} /> : <KeyRound size={18} />} {loading ? 'Procesando…' : mode === 'login' ? 'Ingresar' : 'Enviar enlace'}</button>
        </form>

        <button className="admin-login__recovery" type="button" onClick={() => changeMode(mode === 'login' ? 'forgot' : 'login')}>{mode === 'login' ? '¿Olvidaste tu contraseña?' : 'Volver al inicio de sesión'}</button>

        <div className="admin-login__security"><ShieldCheck size={17} /><div><strong>Acceso protegido</strong><span>Cada barbero ingresará con su propia cuenta y verá únicamente su agenda.</span></div></div>
        <p className="admin-login__note"><Scissors size={13} /> Tus datos se guardan de forma segura en Supabase.</p>
      </section>
    </main>
  )
}
