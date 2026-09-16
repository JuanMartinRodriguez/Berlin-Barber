import { createClient } from 'npm:@supabase/supabase-js@2.116.0'
import { sendPushNotification } from 'npm:@mmmike/web-push@1.0.1/send'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

interface PushSubscriptionPayload {
  endpoint?: string
  expirationTime?: number | null
  keys?: { p256dh?: string; auth?: string }
}

interface RequestPayload {
  action?: 'config' | 'subscribe' | 'unsubscribe' | 'test'
  subscription?: PushSubscriptionPayload
  endpoint?: string
}

function response(body: Record<string, unknown>, status = 200) {
  return Response.json(body, { status, headers: corsHeaders })
}

function isKnownPushEndpoint(endpoint: string): boolean {
  try {
    const url = new URL(endpoint)
    const host = url.hostname.toLowerCase()
    return url.protocol === 'https:' && (
      host === 'fcm.googleapis.com'
      || host.endsWith('.push.services.mozilla.com')
      || host.endsWith('.push.apple.com')
      || host.endsWith('.notify.windows.com')
    )
  } catch {
    return false
  }
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (request.method !== 'POST') return response({ message: 'Método no permitido' }, 405)

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? ''
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    const vapidPublicKey = Deno.env.get('VAPID_PUBLIC_KEY') ?? ''
    const vapidPrivateKey = Deno.env.get('VAPID_PRIVATE_KEY') ?? ''
    const vapidSubject = Deno.env.get('VAPID_SUBJECT') ?? ''
    if (!vapidPublicKey || !vapidPrivateKey || !vapidSubject) return response({ message: 'Las claves de notificaciones no están configuradas' }, 503)

    const authorization = request.headers.get('Authorization') ?? ''
    const token = authorization.replace(/^Bearer\s+/i, '')
    if (!token) return response({ message: 'Sesión requerida' }, 401)

    const admin = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } })
    const { data: authData, error: authError } = await admin.auth.getUser(token)
    const user = authData.user
    if (authError || !user) return response({ message: 'La sesión no es válida' }, 401)

    const { data: profile } = await admin.from('profiles').select('business_id, active').eq('user_id', user.id).single()
    if (!profile?.active) return response({ message: 'El usuario no tiene acceso activo' }, 403)

    const payload = await request.json() as RequestPayload
    if (payload.action === 'config') return response({ publicKey: vapidPublicKey })

    if (payload.action === 'subscribe') {
      const subscription = payload.subscription
      const endpoint = subscription?.endpoint ?? ''
      const p256dh = subscription?.keys?.p256dh ?? ''
      const auth = subscription?.keys?.auth ?? ''
      if (!isKnownPushEndpoint(endpoint) || !p256dh || !auth) return response({ message: 'La suscripción del dispositivo no es válida' }, 400)

      const { error } = await admin.from('push_subscriptions').upsert({
        business_id: profile.business_id,
        user_id: user.id,
        endpoint,
        p256dh,
        auth,
        expiration_time: subscription?.expirationTime ?? null,
        user_agent: request.headers.get('user-agent'),
      }, { onConflict: 'endpoint' })
      if (error) return response({ message: error.message }, 400)
      return response({ subscribed: true })
    }

    if (payload.action === 'unsubscribe') {
      if (!payload.endpoint) return response({ message: 'Falta identificar el dispositivo' }, 400)
      const { error } = await admin.from('push_subscriptions').delete().eq('user_id', user.id).eq('endpoint', payload.endpoint)
      if (error) return response({ message: error.message }, 400)
      return response({ subscribed: false })
    }

    if (payload.action === 'test') {
      const { data: subscriptions, error } = await admin.from('push_subscriptions').select('endpoint, p256dh, auth').eq('user_id', user.id)
      if (error) return response({ message: error.message }, 400)
      if (!subscriptions?.length) return response({ message: 'Este usuario no tiene dispositivos activados' }, 409)

      let delivered = 0
      for (const item of subscriptions) {
        try {
          const active = await sendPushNotification(
            { endpoint: item.endpoint, keys: { p256dh: item.p256dh, auth: item.auth } },
            { title: 'Berlin Barber', body: 'Las notificaciones están funcionando correctamente.', url: '/admin', tag: 'push-test' },
            { publicKey: vapidPublicKey, privateKey: vapidPrivateKey, subject: vapidSubject },
            { ttl: 60, urgency: 'high' },
          )
          if (active) delivered += 1
          else await admin.from('push_subscriptions').delete().eq('endpoint', item.endpoint)
        } catch {
          // Una falla de un dispositivo no bloquea la prueba de los demás.
        }
      }
      if (!delivered) return response({ message: 'No pudimos entregar el aviso a este dispositivo' }, 502)
      return response({ delivered })
    }

    return response({ message: 'Acción inválida' }, 400)
  } catch (error) {
    return response({ message: error instanceof Error ? error.message : 'Error inesperado' }, 500)
  }
})

