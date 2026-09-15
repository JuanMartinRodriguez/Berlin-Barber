import { LoaderCircle, Mail, Plus, Power, Scissors, ShieldCheck, UserPlus, X } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import type { AdminTeamMember } from './types'

interface BarbersViewProps {
  members: AdminTeamMember[]
  loading: boolean
  onMembersChange: (members: AdminTeamMember[]) => void
  onRefresh: () => Promise<void>
  onNotice: (message: string, tone?: 'success' | 'info' | 'error') => void
}

async function edgeFunctionMessage(error: { message: string; context?: Response }): Promise<string> {
  try {
    if (error.context) return ((await error.context.json()) as { message?: string }).message ?? error.message
  } catch {
    // Conserva el mensaje original si la función no devolvió JSON.
  }
  return error.message
}

export function BarbersView({ members, loading, onMembersChange, onRefresh, onNotice }: BarbersViewProps) {
  const [showInvite, setShowInvite] = useState(false)
  const [invite, setInvite] = useState({ name: '', email: '' })
  const [inviting, setInviting] = useState(false)
  const [inviteError, setInviteError] = useState('')
  const [updatingId, setUpdatingId] = useState<string | null>(null)

  const submitInvite = async (event: FormEvent) => {
    event.preventDefault()
    setInviteError('')
    if (!supabase) return

    setInviting(true)
    const { error } = await supabase.functions.invoke('invite-barber', {
      body: { name: invite.name.trim(), email: invite.email.trim().toLowerCase() },
    })
    if (error) {
      setInviteError(await edgeFunctionMessage(error))
      setInviting(false)
      return
    }

    await onRefresh()
    setInvite({ name: '', email: '' })
    setShowInvite(false)
    setInviting(false)
    onNotice('Invitación enviada. El barbero recibirá un correo para crear su contraseña.', 'success')
  }

  const toggleMember = async (member: AdminTeamMember) => {
    if (!supabase || member.role === 'Dueño') return
    const nextActive = !member.active
    setUpdatingId(member.id)

    const { error: barberError } = await supabase.from('barbers').update({ active: nextActive }).eq('id', member.id)
    if (barberError) {
      onNotice(barberError.message, 'error')
      setUpdatingId(null)
      return
    }

    if (member.profileUserId) {
      const { error: profileError } = await supabase.from('profiles').update({ active: nextActive }).eq('user_id', member.profileUserId)
      if (profileError) {
        await supabase.from('barbers').update({ active: member.active }).eq('id', member.id)
        onNotice(profileError.message, 'error')
        setUpdatingId(null)
        return
      }
    }

    onMembersChange(members.map((item) => item.id === member.id ? { ...item, active: nextActive } : item))
    setUpdatingId(null)
    onNotice(nextActive ? 'Acceso del barbero activado.' : 'Acceso del barbero desactivado.', 'info')
  }

  return (
    <section className="admin-view">
      <div className="admin-view__header"><div><p className="admin-overline">Equipo</p><h1>Barberos</h1><p>Gestioná quién trabaja y quién puede acceder a su agenda.</p></div><button className="admin-primary admin-primary--fit" type="button" onClick={() => { setInviteError(''); setShowInvite(true) }}><UserPlus size={18} /> Invitar barbero</button></div>

      {loading && <div className="admin-card team-loading"><LoaderCircle className="admin-auth-state__spinner" /><span>Cargando equipo…</span></div>}
      {!loading && members.length === 0 && <div className="admin-card team-loading"><Scissors /><span>Todavía no hay integrantes para mostrar.</span></div>}
      {!loading && <div className="team-grid">{members.map((member) => <article className="admin-card team-card" key={member.id}><div className="team-card__top"><span className="team-avatar">{member.initials}</span><span className={`team-status${member.active ? ' is-active' : ''}`}>{member.active ? 'Activo' : 'Inactivo'}</span></div><h2>{member.name}</h2><p><Mail size={15} /> {member.email || 'Correo no disponible'}</p><div className="team-meta"><span>{member.role === 'Dueño' ? <ShieldCheck size={16} /> : <Scissors size={16} />}{member.role}</span><span className={member.inviteStatus === 'pending' ? 'is-pending' : ''}>{member.inviteStatus === 'pending' ? 'Invitación pendiente' : 'Acceso configurado'}</span></div>{member.role !== 'Dueño' && <button className="admin-secondary" type="button" disabled={updatingId === member.id} onClick={() => void toggleMember(member)}>{updatingId === member.id ? <LoaderCircle className="admin-auth-state__spinner" size={16} /> : <Power size={16} />} {updatingId === member.id ? 'Guardando…' : member.active ? 'Desactivar acceso' : 'Activar acceso'}</button>}</article>)}</div>}

      <div className="admin-card permission-note"><ShieldCheck /><div><h2>Accesos protegidos por rol</h2><p>Los barberos acceden únicamente a su agenda y disponibilidad. Caja, equipo y configuración quedan reservados para el dueño.</p></div></div>

      {showInvite && <div className="admin-modal-backdrop"><div className="admin-modal" role="dialog" aria-modal="true" aria-labelledby="invite-title"><div className="admin-modal__header"><div><p className="admin-overline">Nuevo acceso</p><h2 id="invite-title">Invitar barbero</h2></div><button className="admin-icon-button" type="button" onClick={() => setShowInvite(false)} aria-label="Cerrar" disabled={inviting}><X /></button></div><form className="admin-form" onSubmit={submitInvite}><label>Nombre y apellido<input value={invite.name} onChange={(event) => setInvite({ ...invite, name: event.target.value })} minLength={2} required /></label><label>Correo electrónico<input type="email" value={invite.email} onChange={(event) => setInvite({ ...invite, email: event.target.value })} required /></label><p className="admin-form__note">Recibirá un correo de invitación para crear su contraseña y entrar únicamente a su agenda.</p>{inviteError && <p className="auth-error" role="alert">{inviteError}</p>}<button className="admin-primary" type="submit" disabled={inviting}>{inviting ? <LoaderCircle className="admin-auth-state__spinner" size={18} /> : <Plus size={18} />} {inviting ? 'Enviando invitación…' : 'Enviar invitación'}</button></form></div></div>}
    </section>
  )
}
