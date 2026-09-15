import { withSupabase } from 'npm:@supabase/server'

interface InvitePayload {
  name?: string
  email?: string
}

function initialsFromName(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  return parts.slice(0, 2).map((part) => part[0]).join('').toUpperCase() || 'BB'
}

export default {
  fetch: withSupabase({ auth: 'user' }, async (request, context) => {
    if (request.method !== 'POST') return Response.json({ message: 'Método no permitido' }, { status: 405 })

    const payload = await request.json() as InvitePayload
    const name = payload.name?.trim() ?? ''
    const email = payload.email?.trim().toLowerCase() ?? ''
    if (name.length < 2 || name.length > 100) return Response.json({ message: 'Revisá el nombre del barbero' }, { status: 400 })
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return Response.json({ message: 'Revisá el correo electrónico' }, { status: 400 })

    const claims = context.userClaims as { id?: string; sub?: string } | undefined
    const ownerUserId = claims?.id ?? claims?.sub
    if (!ownerUserId) return Response.json({ message: 'Sesión inválida' }, { status: 401 })

    const { data: ownerProfile, error: ownerError } = await context.supabase
      .from('profiles')
      .select('business_id, role')
      .eq('user_id', ownerUserId)
      .single()
    if (ownerError || ownerProfile?.role !== 'owner') return Response.json({ message: 'Solo el dueño puede invitar barberos' }, { status: 403 })

    const origin = request.headers.get('origin')
    const redirectTo = origin && /^https?:\/\//.test(origin) ? `${origin}/admin` : undefined
    const { data: invited, error: inviteError } = await context.supabaseAdmin.auth.admin.inviteUserByEmail(email, {
      redirectTo,
      data: { full_name: name, must_set_password: true },
    })
    if (inviteError || !invited.user) {
      return Response.json({ message: inviteError?.message ?? 'No pudimos crear la invitación' }, { status: 400 })
    }

    const invitedUserId = invited.user.id
    const { data: barber, error: barberError } = await context.supabaseAdmin.from('barbers').insert({
      business_id: ownerProfile.business_id,
      profile_user_id: invitedUserId,
      display_name: name,
      initials: initialsFromName(name),
      slot_interval_minutes: 30,
      active: true,
    }).select('id').single()

    if (barberError || !barber) {
      await context.supabaseAdmin.auth.admin.deleteUser(invitedUserId)
      return Response.json({ message: barberError?.message ?? 'No pudimos crear el perfil del barbero' }, { status: 400 })
    }

    const { error: profileError } = await context.supabaseAdmin.from('profiles').insert({
      user_id: invitedUserId,
      business_id: ownerProfile.business_id,
      full_name: name,
      email,
      role: 'barber',
      active: true,
      invite_status: 'pending',
    })
    if (profileError) {
      await context.supabaseAdmin.from('barbers').delete().eq('id', barber.id)
      await context.supabaseAdmin.auth.admin.deleteUser(invitedUserId)
      return Response.json({ message: profileError.message }, { status: 400 })
    }

    const schedules = Array.from({ length: 7 }, (_, weekday) => ({
      business_id: ownerProfile.business_id,
      barber_id: barber.id,
      weekday,
      is_working: weekday >= 1 && weekday <= 6,
      start_time: weekday >= 1 && weekday <= 6 ? '09:00' : null,
      end_time: weekday >= 1 && weekday <= 6 ? '19:00' : null,
      break_start: weekday >= 1 && weekday <= 6 ? '13:00' : null,
      break_end: weekday >= 1 && weekday <= 6 ? '14:00' : null,
    }))
    const { error: scheduleError } = await context.supabaseAdmin.from('weekly_schedules').insert(schedules)
    if (scheduleError) {
      await context.supabaseAdmin.from('profiles').delete().eq('user_id', invitedUserId)
      await context.supabaseAdmin.from('barbers').delete().eq('id', barber.id)
      await context.supabaseAdmin.auth.admin.deleteUser(invitedUserId)
      return Response.json({ message: scheduleError.message }, { status: 400 })
    }

    return Response.json({ id: barber.id, name, email }, { status: 201 })
  }),
}
