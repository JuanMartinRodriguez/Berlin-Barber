import { KeyRound, LockKeyhole, Scissors, ShieldCheck } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { businessConfig } from '../config'
import { supabase } from '../lib/supabase'

interface AdminLoginProps {
  onNotice: (message: string, tone?: 'success' | 'info' | 'error') => void
}

type AuthMode = 'login' | 'signup' | 'forgot'

function friendlyAuthError(message: string): string {
  if (message.includes('Invalid login credentials')) return 'El correo o la contraseña son incorrectos.'
  if (message.includes('User already registered')) return 'Ya existe una cuenta con ese correo.'
  if (message.includes('Password should be')) return 'La contraseña debe tener al menos 8 caracteres.'
  if (message.includes('Email rate limit')) return 'Se enviaron demasiados correos. Esperá unos minutos.'
  if (message.includes('Email not confirmed')) return 'Primero tenés que confirmar tu correo. Podés reenviar el enlace desde esta pantalla.'
  if (message.includes('expired') || message.includes('invalid') || message.includes('otp_expired')) return 'El enlace de confirmación venció o ya fue utilizado. Solicitá uno nuevo.'
  return message
}

export function AdminLogin({ onNotice }: AdminLoginProps) {
  const callbackParams = new URLSearchParams(window.location.hash.replace(/^#/, ''))
  const [callbackError] = useState(() => callbackParams.get('error_description') ?? callbackParams.get('error_code'))
  const [mode, setMode] = useState<AuthMode>('login')
  const [registrationOpen, setRegistrationOpen] = useState(false)
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(() => callbackError ? friendlyAuthError(callbackError) : '')
  const [canResendConfirmation, setCanResendConfirmation] = useState(Boolean(callbackError))

  useEffect(() => {
    if (callbackError) window.history.replaceState(null, '', '/login')

    if (!supabase) return
    let active = true
    void supabase.from('businesses').select('id', { count: 'exact', head: true }).then(({ count, error: countError }) => {
      if (active && !countError) setRegistrationOpen((count ?? 0) === 0)
    })
    return () => { active = false }
  }, [callbackError])

  const changeMode = (nextMode: AuthMode) => {
    setMode(nextMode)
    setError('')
    setCanResendConfirmation(false)
  }

  const resendConfirmation = async () => {
    setError('')
    if (!supabase) return
    if (!email.trim()) {
      setError('Ingresá el correo con el que creaste la cuenta.')
      return
    }
    setLoading(true)
    const { error: resendError } = await supabase.auth.resend({
      type: 'signup',
      email: email.trim(),
      options: { emailRedirectTo: `${window.location.origin}/login` },
    })
    setLoading(false)
    if (resendError) {
      setError(friendlyAuthError(resendError.message))
      return
    }
    onNotice('Te enviamos un nuevo enlace de confirmación.', 'success')
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setError('')
    if (!supabase) {
      setError('Falta configurar la conexión con Supabase.')
      return
    }
    if (mode !== 'forgot' && password.length < 8) {
      setError('La contraseña debe tener al menos 8 caracteres.')
      return
    }
    if (mode === 'signup' && fullName.trim().length < 2) {
      setError('Ingresá tu nombre completo.')
      return
    }
    if (!email.trim()) {
      setError('Ingresá tu correo electrónico.')
      return
    }

    setLoading(true)
    let authError: string | undefined
    let signupHasSession = false
    if (mode === 'login') {
      const { error: loginError } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
      authError = loginError?.message
    } else if (mode === 'signup') {
      const { data, error: signupError } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: { data: { full_name: fullName.trim() }, emailRedirectTo: `${window.location.origin}/login` },
      })
      authError = signupError?.message
      signupHasSession = Boolean(data.session)
    } else {
      const { error: recoveryError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${window.location.origin}/login?recovery=1`,
      })
      authError = recoveryError?.message
    }
    setLoading(false)

    if (authError) {
      setError(friendlyAuthError(authError))
      setCanResendConfirmation(authError.includes('Email not confirmed'))
      return
    }

    if (mode === 'forgot') {
      onNotice('Te enviamos un enlace para crear una contraseña nueva.', 'success')
      setMode('login')
    } else if (mode === 'signup' && !signupHasSession) {
      onNotice('Revisá tu correo para confirmar la cuenta y continuar.', 'success')
      setCanResendConfirmation(true)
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
          <div><h1>{mode === 'login' ? 'Acceso al equipo' : mode === 'signup' ? 'Creá la cuenta del dueño' : 'Recuperá tu acceso'}</h1><p>{mode === 'login' ? 'Ingresá para administrar tu jornada.' : mode === 'signup' ? 'Configurá el primer acceso de Berlin Barber.' : 'Te enviaremos un enlace seguro por correo.'}</p></div>
        </div>

        {registrationOpen && mode !== 'forgot' && <div className="auth-mode"><button type="button" className={mode === 'login' ? 'is-active' : ''} onClick={() => changeMode('login')}>Ingresar</button><button type="button" className={mode === 'signup' ? 'is-active' : ''} onClick={() => changeMode('signup')}>Crear cuenta</button></div>}

        <form onSubmit={submit}>
          {mode === 'signup' && <label>Nombre completo<input value={fullName} onChange={(event) => setFullName(event.target.value)} autoComplete="name" placeholder="Nombre y apellido" required /></label>}
          <label>Correo electrónico<input type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" placeholder="nombre@correo.com" required /></label>
          {mode !== 'forgot' && <label>Contraseña<input type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} minLength={8} placeholder="Mínimo 8 caracteres" required /></label>}
          {error && <p className="auth-error" role="alert">{error}</p>}
          <button className="admin-primary" type="submit" disabled={loading}>{mode === 'login' ? <ShieldCheck size={18} /> : <KeyRound size={18} />} {loading ? 'Procesando…' : mode === 'login' ? 'Ingresar' : mode === 'signup' ? 'Crear cuenta del dueño' : 'Enviar enlace'}</button>
        </form>

        {mode !== 'signup' && <button className="admin-login__recovery" type="button" onClick={() => changeMode(mode === 'login' ? 'forgot' : 'login')}>{mode === 'login' ? '¿Olvidaste tu contraseña?' : 'Volver al inicio de sesión'}</button>}
        {mode === 'login' && canResendConfirmation && <button className="admin-login__recovery" type="button" disabled={loading} onClick={() => void resendConfirmation()}>Reenviar correo de confirmación</button>}

        <div className="admin-login__security"><ShieldCheck size={17} /><div><strong>Acceso protegido</strong><span>Cada barbero ingresará con su propia cuenta y verá únicamente su agenda.</span></div></div>
        <p className="admin-login__note"><Scissors size={13} /> Tus datos se guardan de forma segura en Supabase.</p>
      </section>
    </main>
  )
}
