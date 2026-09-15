import { Mail, Plus, Power, Scissors, ShieldCheck, UserPlus, X } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import type { AdminTeamMember } from './types'

interface BarbersViewProps {
  members: AdminTeamMember[]
  onMembersChange: (members: AdminTeamMember[]) => void
  onNotice: (message: string, tone?: 'success' | 'info' | 'error') => void
}

export function BarbersView({ members, onMembersChange, onNotice }: BarbersViewProps) {
  const [showInvite, setShowInvite] = useState(false)
  const [invite, setInvite] = useState({ name: '', email: '' })

  const submitInvite = (event: FormEvent) => {
    event.preventDefault()
    const initials = invite.name.split(' ').filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase()
    onMembersChange([...members, { id: `member-${Date.now()}`, name: invite.name.trim(), email: invite.email.trim(), initials, role: 'Barbero', active: true, inviteStatus: 'pending' }])
    setInvite({ name: '', email: '' })
    setShowInvite(false)
    onNotice('Invitación creada para el nuevo barbero.', 'success')
  }

  return (
    <section className="admin-view">
      <div className="admin-view__header"><div><p className="admin-overline">Equipo</p><h1>Barberos</h1><p>Gestioná quién trabaja y quién puede acceder a su agenda.</p></div><button className="admin-primary admin-primary--fit" type="button" onClick={() => setShowInvite(true)}><UserPlus size={18} /> Invitar barbero</button></div>
      <div className="team-grid">{members.map((member) => <article className="admin-card team-card" key={member.id}><div className="team-card__top"><span className="team-avatar">{member.initials}</span><span className={`team-status${member.active ? ' is-active' : ''}`}>{member.active ? 'Activo' : 'Inactivo'}</span></div><h2>{member.name}</h2><p><Mail size={15} /> {member.email}</p><div className="team-meta"><span>{member.role === 'Dueño' ? <ShieldCheck size={16} /> : <Scissors size={16} />}{member.role}</span><span className={member.inviteStatus === 'pending' ? 'is-pending' : ''}>{member.inviteStatus === 'pending' ? 'Invitación pendiente' : 'Acceso configurado'}</span></div>{member.role !== 'Dueño' && <button className="admin-secondary" type="button" onClick={() => { onMembersChange(members.map((item) => item.id === member.id ? { ...item, active: !item.active } : item)); onNotice(member.active ? 'Acceso del barbero desactivado.' : 'Acceso del barbero activado.', 'info') }}><Power size={16} /> {member.active ? 'Desactivar acceso' : 'Activar acceso'}</button>}</article>)}</div>

      <div className="admin-card permission-note"><ShieldCheck /><div><h2>Accesos protegidos por rol</h2><p>Los barberos acceden únicamente a su agenda y disponibilidad. Caja, equipo y configuración quedan reservados para el dueño.</p></div></div>

      {showInvite && <div className="admin-modal-backdrop"><div className="admin-modal" role="dialog" aria-modal="true" aria-labelledby="invite-title"><div className="admin-modal__header"><div><p className="admin-overline">Nuevo acceso</p><h2 id="invite-title">Invitar barbero</h2></div><button className="admin-icon-button" type="button" onClick={() => setShowInvite(false)} aria-label="Cerrar"><X /></button></div><form className="admin-form" onSubmit={submitInvite}><label>Nombre y apellido<input value={invite.name} onChange={(event) => setInvite({ ...invite, name: event.target.value })} required /></label><label>Correo electrónico<input type="email" value={invite.email} onChange={(event) => setInvite({ ...invite, email: event.target.value })} required /></label><p className="admin-form__note">En la versión final recibirá un enlace para crear su contraseña.</p><button className="admin-primary" type="submit"><Plus size={18} /> Crear invitación</button></form></div></div>}
    </section>
  )
}
