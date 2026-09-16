import { KeyRound, LogOut, ShieldCheck } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { businessConfig } from '../config'
import { supabase } from '../lib/supabase'

interface SetPasswordProps {
  userId: string
  mode?: 'invite' | 'recovery'
  onComplete: () => Promise<void>
  onLogout: () => Promise<void>
}

export function SetPassword({ userId, mode = 'invite', onComplete, onLogout }: SetPasswordProps) {
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setError('')
    if (!supabase) return
    if (password.length < 8) {
      setError('La contraseña debe tener al menos 8 caracteres.')
      return
    }
    if (password !== confirmation) {
      setError('Las contraseñas no coinciden.')
      return
    }

    setLoading(true)
    const { error: passwordError } = await supabase.auth.updateUser({
      password,
      data: { must_set_password: false },
    })
    if (passwordError) {
      setError(passwordError.message)
      setLoading(false)
      return
    }

    if (mode === 'invite') {
      const { error: profileError } = await supabase.from('profiles').update({ invite_status: 'active' }).eq('user_id', userId)
      if (profileError) {
        setError(profileError.message)
        setLoading(false)
        return
      }
    }

    await onComplete()
    setLoading(false)
  }

  return (
    <main className="admin-login owner-setup">
      <section className="admin-login__card owner-setup__card">
        <div className="admin-login__brand"><img src={businessConfig.logoPath} alt="Logo de Berlin Barber" /><div><span>{mode === 'invite' ? 'Invitación aceptada' : 'Recuperación segura'}</span><strong>{businessConfig.name}</strong></div></div>
        <div className="owner-setup__intro"><span><KeyRound size={20} /></span><div><h1>{mode === 'invite' ? 'Creá tu contraseña' : 'Elegí una contraseña nueva'}</h1><p>{mode === 'invite' ? 'Este será tu acceso personal como barbero.' : 'Reemplazará tu contraseña anterior.'}</p></div></div>
        <p className="owner-setup__description">{mode === 'invite' ? 'Después de configurarla vas a ingresar directamente a tu agenda. La caja, el equipo y la configuración seguirán siendo privados del dueño.' : 'Usá al menos 8 caracteres y evitá reutilizar una contraseña de otro servicio.'}</p>
        <form className="admin-form" onSubmit={submit}>
          <label>Nueva contraseña<input type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="new-password" minLength={8} placeholder="Mínimo 8 caracteres" required /></label>
          <label>Repetir contraseña<input type="password" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} autoComplete="new-password" minLength={8} placeholder="Repetí la contraseña" required /></label>
          {error && <p className="auth-error" role="alert">{error}</p>}
          <button className="admin-primary" type="submit" disabled={loading}><ShieldCheck size={18} /> {loading ? 'Guardando…' : 'Guardar y entrar'}</button>
        </form>
        <button className="owner-setup__logout" type="button" onClick={() => void onLogout()}><LogOut size={16} /> {mode === 'invite' ? 'Salir y continuar después' : 'Cancelar recuperación'}</button>
      </section>
    </main>
  )
}
