import { LockKeyhole, Scissors, ShieldCheck } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { businessConfig } from '../config'
import type { AdminRole } from './types'

interface AdminLoginProps {
  onLogin: (role: AdminRole) => void
}

export function AdminLogin({ onLogin }: AdminLoginProps) {
  const [email, setEmail] = useState('dueno@berlinbarber.com')
  const [password, setPassword] = useState('demo1234')

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (email.trim() && password.length >= 4) onLogin('owner')
  }

  return (
    <main className="admin-login">
      <section className="admin-login__card">
        <div className="admin-login__brand">
          <img src={businessConfig.logoPath} alt="Logo de Berlin Barber" />
          <div><span>Gestión</span><strong>{businessConfig.name}</strong></div>
        </div>
        <div className="admin-login__heading">
          <span className="admin-login__icon"><LockKeyhole size={21} /></span>
          <div><h1>Acceso al equipo</h1><p>Ingresá para administrar tu jornada.</p></div>
        </div>
        <form onSubmit={submit}>
          <label>Correo electrónico<input type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" /></label>
          <label>Contraseña<input type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="current-password" /></label>
          <button className="admin-primary" type="submit"><ShieldCheck size={18} /> Ingresar como dueño</button>
        </form>
        <div className="admin-login__divider"><span>Vista de demostración</span></div>
        <button className="admin-secondary" type="button" onClick={() => onLogin('barber')}><Scissors size={18} /> Ingresar como Gonzalo</button>
        <p className="admin-login__note">Prototipo local: el acceso real se conectará al backend más adelante.</p>
      </section>
    </main>
  )
}
