import { createClient } from 'npm:@supabase/supabase-js@2.116.0'
import { sendPushNotification } from 'npm:@mmmike/web-push@1.0.1/send'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

interface RequestPayload {
  action?: 'bootstrap' | 'book' | 'cancellation' | 'cancel'
  slug?: string
  barberId?: string
  serviceId?: string
  dateIso?: string
  time?: string
  customerName?: string
  customerPhone?: string
  cancellationToken?: string
}

function timeToMinutes(value: string): number {
  const [hours, minutes] = value.slice(0, 5).split(':').map(Number)
  return hours * 60 + minutes
}

function validSlot(
  start: string,
  end: string,
  breakStart: string | null,
  breakEnd: string | null,
  durationMinutes: number,
  requested: string,
  occupied: Array<{ start_time: string; duration_minutes: number }>,
): boolean {
  const opening = timeToMinutes(start)
  const closing = timeToMinutes(end)
  const pauseStart = breakStart ? timeToMinutes(breakStart) : null
  const pauseEnd = breakEnd ? timeToMinutes(breakEnd) : null
  const requestedMinutes = timeToMinutes(requested)
  const workBlocks: Array<[number, number]> = pauseStart !== null && pauseEnd !== null
    ? [[opening, Math.min(pauseStart, closing)], [Math.max(pauseEnd, opening), closing]]
    : [[opening, closing]]
  const occupiedRanges = occupied
    .map((item) => [timeToMinutes(item.start_time), timeToMinutes(item.start_time) + item.duration_minutes] as [number, number])
    .sort((a, b) => a[0] - b[0])

  for (const [blockStart, blockEnd] of workBlocks) {
    if (blockStart >= blockEnd) continue
    const freeBlocks: Array<[number, number]> = []
    let cursor = blockStart
    for (const [occupiedStart, occupiedEnd] of occupiedRanges) {
      if (occupiedEnd <= cursor || occupiedStart >= blockEnd) continue
      if (occupiedStart > cursor) freeBlocks.push([cursor, Math.min(occupiedStart, blockEnd)])
      cursor = Math.max(cursor, Math.min(occupiedEnd, blockEnd))
      if (cursor >= blockEnd) break
    }
    if (cursor < blockEnd) freeBlocks.push([cursor, blockEnd])
    for (const [freeStart, freeEnd] of freeBlocks) {
      for (let current = freeStart; current + durationMinutes <= freeEnd; current += 30) {
        if (current === requestedMinutes) return true
      }
    }
  }
  return false
}

function addDays(dateIso: string, amount: number): string {
  const date = new Date(`${dateIso}T12:00:00Z`)
  date.setUTCDate(date.getUTCDate() + amount)
  return date.toISOString().slice(0, 10)
}

async function sendPushToUser(
  admin: ReturnType<typeof createClient>,
  userId: string,
  payload: { title: string; body: string; url: string; tag: string },
) {
  const publicKey = Deno.env.get('VAPID_PUBLIC_KEY') ?? ''
  const privateKey = Deno.env.get('VAPID_PRIVATE_KEY') ?? ''
  const subject = Deno.env.get('VAPID_SUBJECT') ?? ''
  if (!publicKey || !privateKey || !subject) return

  const { data: subscriptions } = await admin.from('push_subscriptions').select('endpoint, p256dh, auth').eq('user_id', userId)
  for (const item of subscriptions ?? []) {
    try {
      const active = await sendPushNotification(
        { endpoint: item.endpoint, keys: { p256dh: item.p256dh, auth: item.auth } },
        payload,
        { publicKey, privateKey, subject },
        { ttl: 86400, urgency: 'high' },
      )
      if (!active) await admin.from('push_subscriptions').delete().eq('endpoint', item.endpoint)
    } catch {
      // La reserva queda confirmada aunque un proveedor push esté temporalmente caído.
    }
  }
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (request.method !== 'POST') return Response.json({ message: 'Método no permitido' }, { status: 405, headers: corsHeaders })

  try {
    const payload = await request.json() as RequestPayload
    const slug = payload.slug?.trim().toLowerCase() || 'berlin-barber'
    const admin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
      { auth: { persistSession: false, autoRefreshToken: false } },
    )

    const { data: business, error: businessError } = await admin.from('businesses')
      .select('id, name, slug, whatsapp, address, logo_url, timezone')
      .eq('slug', slug)
      .single()
    if (businessError || !business) return Response.json({ message: 'No encontramos la barbería' }, { status: 404, headers: corsHeaders })

    const today = new Intl.DateTimeFormat('en-CA', { timeZone: business.timezone }).format(new Date())
    const currentTime = new Intl.DateTimeFormat('en-GB', { timeZone: business.timezone, hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date())

    if (payload.action === 'cancellation' || payload.action === 'cancel') {
      const token = payload.cancellationToken ?? ''
      const { data: appointment } = await admin.from('appointments').select('id, barber_id, appointment_date, start_time, status, customer_name').eq('business_id', business.id).eq('cancellation_token', token).maybeSingle()
      if (!appointment) return Response.json({ message: 'El enlace de cancelación no es válido' }, { status: 404, headers: corsHeaders })
      const { data: appointmentBarber } = await admin.from('barbers').select('display_name, profile_user_id').eq('id', appointment.barber_id).single()
      if (payload.action === 'cancel' && appointment.status === 'confirmed') {
        const { error: cancelError } = await admin.from('appointments').update({ status: 'cancelled' }).eq('id', appointment.id).eq('status', 'confirmed')
        if (cancelError) return Response.json({ message: cancelError.message }, { status: 400, headers: corsHeaders })
        if (appointmentBarber?.profile_user_id) {
          const body = `${appointment.customer_name} canceló el turno del ${appointment.appointment_date.split('-').reverse().join('/')} a las ${appointment.start_time.slice(0, 5)}.`
          await admin.from('notifications').insert({ business_id: business.id, recipient_user_id: appointmentBarber.profile_user_id, appointment_id: appointment.id, type: 'appointment_cancelled', title: 'Turno cancelado', body })
          await sendPushToUser(admin, appointmentBarber.profile_user_id, { title: 'Turno cancelado', body, url: `/admin?date=${appointment.appointment_date}`, tag: `appointment-${appointment.id}` })
        }
        appointment.status = 'cancelled'
      }
      return Response.json({ business: { name: business.name, logoUrl: business.logo_url }, appointment: { dateIso: appointment.appointment_date, time: appointment.start_time.slice(0, 5), status: appointment.status, barberName: appointmentBarber?.display_name ?? 'Barbero' } }, { headers: corsHeaders })
    }

    if (payload.action === 'bootstrap') {
      const lastDate = addDays(today, 20)
      const [{ data: barbers, error: barbersError }, { data: services, error: servicesError }, { data: schedules, error: schedulesError }, { data: exceptions, error: exceptionsError }, { data: occupied, error: occupiedError }] = await Promise.all([
        admin.from('barbers').select('id, display_name, initials, slot_interval_minutes').eq('business_id', business.id).eq('active', true).order('created_at'),
        admin.from('services').select('id, barber_id, name, price, duration_minutes').eq('business_id', business.id).eq('active', true).order('display_order'),
        admin.from('weekly_schedules').select('barber_id, weekday, is_working, start_time, end_time, break_start, break_end').eq('business_id', business.id),
        admin.from('schedule_exceptions').select('barber_id, exception_date, is_closed, start_time, end_time, break_start, break_end').eq('business_id', business.id).gte('exception_date', today).lte('exception_date', lastDate),
        admin.from('appointments').select('barber_id, appointment_date, start_time, duration_minutes').eq('business_id', business.id).in('status', ['confirmed', 'completed']).gte('appointment_date', today).lte('appointment_date', lastDate),
      ])
      const error = barbersError ?? servicesError ?? schedulesError ?? exceptionsError ?? occupiedError
      if (error) return Response.json({ message: error.message }, { status: 500, headers: corsHeaders })
      const activeBarberIds = new Set((barbers ?? []).map((barber) => barber.id))
      const availableServices = (services ?? []).filter((service) => activeBarberIds.has(service.barber_id))
      return Response.json({ business, barbers, services: availableServices, schedules, exceptions, occupied, today, currentTime }, { headers: corsHeaders })
    }

    if (payload.action !== 'book') return Response.json({ message: 'Acción inválida' }, { status: 400, headers: corsHeaders })
    const name = payload.customerName?.trim() ?? ''
    const phone = payload.customerPhone?.trim() ?? ''
    const dateIso = payload.dateIso ?? ''
    const requestedTime = payload.time?.slice(0, 5) ?? ''
    if (name.length < 3 || name.length > 100 || phone.replace(/\D/g, '').length < 8) return Response.json({ message: 'Revisá tus datos personales' }, { status: 400, headers: corsHeaders })
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateIso) || !/^\d{2}:\d{2}$/.test(requestedTime) || dateIso < today || dateIso > addDays(today, 90) || (dateIso === today && requestedTime <= currentTime)) return Response.json({ message: 'Fecha u horario inválido' }, { status: 400, headers: corsHeaders })

    const { data: barber } = await admin.from('barbers').select('id, profile_user_id, slot_interval_minutes').eq('id', payload.barberId).eq('business_id', business.id).eq('active', true).single()
    if (!barber) return Response.json({ message: 'El barbero no está disponible' }, { status: 400, headers: corsHeaders })
    const { data: service } = await admin.from('services').select('id, name, price, duration_minutes').eq('id', payload.serviceId).eq('barber_id', barber.id).eq('business_id', business.id).eq('active', true).single()
    if (!service) return Response.json({ message: 'El servicio no está disponible para este barbero' }, { status: 400, headers: corsHeaders })

    const weekday = new Date(`${dateIso}T12:00:00Z`).getUTCDay()
    const [{ data: weekly }, { data: exception }, { data: occupiedAppointments }] = await Promise.all([
      admin.from('weekly_schedules').select('is_working, start_time, end_time, break_start, break_end').eq('barber_id', barber.id).eq('weekday', weekday).single(),
      admin.from('schedule_exceptions').select('is_closed, start_time, end_time, break_start, break_end').eq('barber_id', barber.id).eq('exception_date', dateIso).maybeSingle(),
      admin.from('appointments').select('start_time, duration_minutes').eq('barber_id', barber.id).eq('appointment_date', dateIso).in('status', ['confirmed', 'completed']),
    ])
    if (exception?.is_closed || (!exception && !weekly?.is_working)) return Response.json({ message: 'Ese día no está disponible' }, { status: 409, headers: corsHeaders })
    const activeHours = exception ?? weekly
    if (!activeHours?.start_time || !activeHours.end_time || !validSlot(activeHours.start_time, activeHours.end_time, activeHours.break_start, activeHours.break_end, service.duration_minutes, requestedTime, occupiedAppointments ?? [])) {
      return Response.json({ message: 'Ese horario no está disponible' }, { status: 409, headers: corsHeaders })
    }

    const { data: appointment, error: appointmentError } = await admin.from('appointments').insert({
      business_id: business.id,
      barber_id: barber.id,
      service_id: service.id,
      appointment_date: dateIso,
      start_time: requestedTime,
      duration_minutes: service.duration_minutes,
      customer_name: name,
      customer_phone: phone,
      status: 'confirmed',
      source: 'online',
      service_name: service.name,
    }).select('id, cancellation_token').single()
    if (appointmentError) {
      const occupied = appointmentError.code === '23P01'
      return Response.json({ message: occupied ? 'Ese horario acaba de ser reservado. Elegí otro.' : appointmentError.message }, { status: occupied ? 409 : 400, headers: corsHeaders })
    }

    if (barber.profile_user_id) {
      const notificationBody = `${name} reservó ${service.name} (${service.duration_minutes} min) el ${dateIso.split('-').reverse().join('/')} a las ${requestedTime}.`
      await admin.from('notifications').insert({
        business_id: business.id,
        recipient_user_id: barber.profile_user_id,
        appointment_id: appointment.id,
        type: 'new_appointment',
        title: 'Nuevo turno reservado',
        body: notificationBody,
      })
      await sendPushToUser(admin, barber.profile_user_id, { title: 'Nuevo turno reservado', body: notificationBody, url: `/admin?date=${dateIso}`, tag: `appointment-${appointment.id}` })
    }

    return Response.json({
      id: appointment.id,
      cancellationToken: appointment.cancellation_token,
      reservationCode: `BB-${appointment.id.slice(0, 8).toUpperCase()}`,
    }, { status: 201, headers: corsHeaders })
  } catch (error) {
    return Response.json({ message: error instanceof Error ? error.message : 'Error inesperado' }, { status: 500, headers: corsHeaders })
  }
})
