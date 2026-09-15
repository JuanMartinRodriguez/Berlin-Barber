import { LockKeyhole, Scissors, ShieldCheck, UserPlus } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { businessConfig } from '../config'
import { supabase } from '../lib/supabase'

interface AdminLoginProps {
  onNotice: (message: string, tone?: 'success' | 'info' | 'error') => void
}

type AuthMode = 'login' | 'register'

function friendlyAuthError(message: string): string {
  if (message.includes('Invalid login credentials')) return 'El correo o la contraseña son incorrectos.'
  if (message.includes('User already registered')) return 'Ya existe una cuenta con ese correo.'
  if (message.includes('Password should be')) return 'La contraseña debe tener al menos 8 caracteres.'
  if (message.includes('Email rate limit')) return 'Se enviaron demasiados correos. Esperá unos minutos.'
  return message
}

export function AdminLogin({ onNotice }: AdminLoginProps) {
  const [mode, setMode] = useState<AuthMode>('login')
  const [fullName, setFullName] = useState('')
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
    if (password.length < 8) {
      setError('La contraseña debe tener al menos 8 caracteres.')
      return
    }
    if (mode === 'register' && fullName.trim().length < 2) {
      setError('Ingresá tu nombre completo.')
      return
    }

    setLoading(true)
    const result = mode === 'login'
      ? await supabase.auth.signInWithPassword({ email: email.trim(), password })
      : await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/admin`,
            data: { full_name: fullName.trim() },
          },
        })
    setLoading(false)

    if (result.error) {
      setError(friendlyAuthError(result.error.message))
      return
    }

    if (mode === 'register' && !result.data.session) {
      onNotice('Te enviamos un correo para confirmar la cuenta.', 'success')
      setMode('login')
      setPassword('')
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
          <span className="admin-login__icon">{mode === 'login' ? <LockKeyhole size={21} /> : <UserPlus size={21} />}</span>
          <div><h1>{mode === 'login' ? 'Acceso al equipo' : 'Creá tu cuenta'}</h1><p>{mode === 'login' ? 'Ingresá para administrar tu jornada.' : 'Registrá la cuenta principal del dueño.'}</p></div>
        </div>

        <div className="auth-mode" role="tablist" aria-label="Acceso o registro">
          <button type="button" role="tab" aria-selected={mode === 'login'} className={mode === 'login' ? 'is-active' : ''} onClick={() => changeMode('login')}>Ingresar</button>
          <button type="button" role="tab" aria-selected={mode === 'register'} className={mode === 'register' ? 'is-active' : ''} onClick={() => changeMode('register')}>Crear cuenta</button>
        </div>

        <form onSubmit={submit}>
          {mode === 'register' && <label>Nombre completo<input value={fullName} onChange={(event) => setFullName(event.target.value)} autoComplete="name" placeholder="Nombre y apellido" required /></label>}
          <label>Correo electrónico<input type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" placeholder="nombre@correo.com" required /></label>
          <label>Contraseña<input type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} minLength={8} placeholder="Mínimo 8 caracteres" required /></label>
          {error && <p className="auth-error" role="alert">{error}</p>}
          <button className="admin-primary" type="submit" disabled={loading}>{mode === 'login' ? <ShieldCheck size={18} /> : <UserPlus size={18} />} {loading ? 'Procesando…' : mode === 'login' ? 'Ingresar' : 'Crear cuenta de dueño'}</button>
        </form>

        <div className="admin-login__security"><ShieldCheck size={17} /><div><strong>Acceso protegido</strong><span>Cada barbero ingresará con su propia cuenta y verá únicamente su agenda.</span></div></div>
        <p className="admin-login__note"><Scissors size={13} /> Tus datos se guardan de forma segura en Supabase.</p>
      </section>
    </main>
  )
}
