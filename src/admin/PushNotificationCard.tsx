import { Bell, BellOff, BellRing, LoaderCircle, Send, Smartphone } from 'lucide-react'
import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

type PushState = 'checking' | 'unavailable' | 'install-ios' | 'ready' | 'enabled' | 'denied' | 'error'

interface PushNotificationCardProps {
  onNotice: (message: string, tone?: 'success' | 'info' | 'error') => void
}

function isIosBrowser(): boolean {
  return /iphone|ipad|ipod/i.test(navigator.userAgent)
}

function isStandalone(): boolean {
  return window.matchMedia('(display-mode: standalone)').matches
    || Boolean((navigator as Navigator & { standalone?: boolean }).standalone)
}

function urlBase64ToUint8Array(value: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - value.length % 4) % 4)
  const base64 = (value + padding).replace(/-/g, '+').replace(/_/g, '/')
  const raw = window.atob(base64)
  return Uint8Array.from(raw, (character) => character.charCodeAt(0))
}

async function functionMessage(error: unknown, fallback: string): Promise<string> {
  try {
    const context = (error as { context?: Response } | null)?.context
    if (context) return ((await context.json()) as { message?: string }).message ?? fallback
  } catch {
    // Conserva el mensaje disponible.
  }
  return error instanceof Error ? error.message : fallback
}

export function PushNotificationCard({ onNotice }: PushNotificationCardProps) {
  const [state, setState] = useState<PushState>('checking')
  const [publicKey, setPublicKey] = useState('')
  const [working, setWorking] = useState(false)

  useEffect(() => {
    let active = true
    const prepare = async () => {
      if (!window.isSecureContext || !('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
        if (active) setState('unavailable')
        return
      }
      if (isIosBrowser() && !isStandalone()) {
        if (active) setState('install-ios')
        return
      }
      if (Notification.permission === 'denied') {
        if (active) setState('denied')
        return
      }
      if (!supabase) {
        if (active) setState('error')
        return
      }
      const { data, error } = await supabase.functions.invoke('push-notifications', { body: { action: 'config' } })
      if (!active) return
      if (error || !data?.publicKey) {
        setState('error')
        return
      }
      setPublicKey(data.publicKey as string)
      const registration = await navigator.serviceWorker.ready
      const subscription = await registration.pushManager.getSubscription()
      setState(subscription ? 'enabled' : 'ready')
    }
    void prepare()
    return () => { active = false }
  }, [])

  const enable = async () => {
    if (!supabase || !publicKey) return
    setWorking(true)
    try {
      const permission = await Notification.requestPermission()
      if (permission !== 'granted') {
        setState(permission === 'denied' ? 'denied' : 'ready')
        onNotice('Necesitamos el permiso del navegador para enviar avisos.', 'info')
        return
      }
      const registration = await navigator.serviceWorker.ready
      const existing = await registration.pushManager.getSubscription()
      const subscription = existing ?? await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(publicKey),
      })
      const { error } = await supabase.functions.invoke('push-notifications', {
        body: { action: 'subscribe', subscription: subscription.toJSON() },
      })
      if (error) throw new Error(await functionMessage(error, 'No pudimos registrar este dispositivo.'))
      setState('enabled')
      onNotice('Notificaciones activadas en este dispositivo.', 'success')
    } catch (error) {
      onNotice(error instanceof Error ? error.message : 'No pudimos activar las notificaciones.', 'error')
      setState('error')
    } finally {
      setWorking(false)
    }
  }

  const disable = async () => {
    if (!supabase) return
    setWorking(true)
    try {
      const registration = await navigator.serviceWorker.ready
      const subscription = await registration.pushManager.getSubscription()
      if (subscription) {
        const endpoint = subscription.endpoint
        const { error } = await supabase.functions.invoke('push-notifications', { body: { action: 'unsubscribe', endpoint } })
        if (error) throw new Error(await functionMessage(error, 'No pudimos desactivar este dispositivo.'))
        await subscription.unsubscribe()
      }
      setState('ready')
      onNotice('Notificaciones desactivadas en este dispositivo.', 'info')
    } catch (error) {
      onNotice(error instanceof Error ? error.message : 'No pudimos desactivar las notificaciones.', 'error')
    } finally {
      setWorking(false)
    }
  }

  const sendTest = async () => {
    if (!supabase) return
    setWorking(true)
    const { data, error } = await supabase.functions.invoke('push-notifications', { body: { action: 'test' } })
    setWorking(false)
    if (error || !data) {
      onNotice(await functionMessage(error, 'No pudimos enviar la prueba.'), 'error')
      return
    }
    onNotice('Aviso de prueba enviado.', 'success')
  }

  const content = {
    checking: { icon: LoaderCircle, title: 'Preparando notificaciones', description: 'Comprobando este dispositivo.' },
    unavailable: { icon: BellOff, title: 'Disponible con el dominio seguro', description: 'Para recibir avisos, abrí el panel desde su dirección HTTPS.' },
    'install-ios': { icon: Smartphone, title: 'Instalá Berlin Barber', description: 'En iPhone: Compartir → Agregar a inicio. Abrí luego la app instalada para activar los avisos.' },
    ready: { icon: Bell, title: 'Avisos en este dispositivo', description: 'Recibí nuevas reservas aunque el panel esté cerrado.' },
    enabled: { icon: BellRing, title: 'Notificaciones activadas', description: 'Este dispositivo recibirá las nuevas reservas de tu agenda.' },
    denied: { icon: BellOff, title: 'Permiso bloqueado', description: 'Habilitá las notificaciones para este sitio desde la configuración del navegador.' },
    error: { icon: BellOff, title: 'Notificaciones pendientes', description: 'Todavía falta completar la configuración del servidor.' },
  }[state]
  const Icon = content.icon

  return (
    <section className={`push-card admin-card push-card--${state}`}>
      <span className="push-card__icon"><Icon className={state === 'checking' ? 'admin-auth-state__spinner' : ''} /></span>
      <div className="push-card__copy"><strong>{content.title}</strong><small>{content.description}</small></div>
      {state === 'ready' && <button className="admin-primary admin-primary--fit" type="button" disabled={working} onClick={() => void enable()}>{working ? <LoaderCircle className="admin-auth-state__spinner" size={17} /> : <Bell size={17} />} Activar avisos</button>}
      {state === 'enabled' && <div className="push-card__actions"><button className="admin-secondary admin-secondary--fit" type="button" disabled={working} onClick={() => void sendTest()}><Send size={16} /> Probar</button><button className="push-card__disable" type="button" disabled={working} onClick={() => void disable()}>Desactivar</button></div>}
    </section>
  )
}

