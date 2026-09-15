import { CalendarDays, CheckCircle2, Clock3, LoaderCircle, Scissors, UserRoundX } from 'lucide-react'
import { useEffect, useState } from 'react'
import { businessConfig } from '../config'
import { supabase } from '../lib/supabase'
import { formatFullDate } from '../utils/dates'

interface CancellationData {
  business: { name: string; logoUrl: string | null }
  appointment: { dateIso: string; time: string; status: string; barberName: string }
}

export function CancellationPage({ token }: { token: string }) {
  const [data, setData] = useState<CancellationData | null>(null)
  const [loading, setLoading] = useState(true)
  const [cancelling, setCancelling] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!supabase) return
    let active = true
    void supabase.functions.invoke('public-booking', { body: { action: 'cancellation', slug: 'berlin-barber', cancellationToken: token } }).then(({ data: result, error: requestError }) => {
      if (!active) return
      if (requestError || !result) setError('El enlace no es válido o el turno ya no existe.')
      else setData(result as CancellationData)
      setLoading(false)
    })
    return () => { active = false }
  }, [token])

  const cancel = async () => {
    if (!supabase) return
    setCancelling(true)
    const { data: result, error: requestError } = await supabase.functions.invoke('public-booking', { body: { action: 'cancel', slug: 'berlin-barber', cancellationToken: token } })
    setCancelling(false)
    if (requestError || !result) {
      setError('No pudimos cancelar el turno. Intentá nuevamente.')
      return
    }
    setData(result as CancellationData)
  }

  const cancelled = data?.appointment.status === 'cancelled'
  return (
    <main className="page-shell confirmation-page view-enter">
      <div className="confirmation-hero">
        <img className="cancellation-logo" src={data?.business.logoUrl || businessConfig.logoPath} alt="" />
        <p className="overline">Gestión de reserva</p>
        <h1>{cancelled ? 'Turno cancelado' : 'Cancelar turno'}</h1>
        <strong>{data?.business.name ?? businessConfig.name}</strong>
      </div>
      {loading && <section className="receipt cancellation-state"><LoaderCircle className="cancellation-spinner" /><strong>Cargando reserva…</strong></section>}
      {error && <section className="receipt cancellation-state"><UserRoundX /><strong>{error}</strong></section>}
      {!loading && data && <section className="receipt cancellation-card"><div className="summary-items"><div className="summary-item"><Scissors /><span><small>Barbero</small>{data.appointment.barberName}</span></div><div className="summary-item"><CalendarDays /><span><small>Fecha</small>{formatFullDate(data.appointment.dateIso)}</span></div><div className="summary-item"><Clock3 /><span><small>Horario</small>{data.appointment.time} hs</span></div></div>{cancelled ? <div className="cancellation-success"><CheckCircle2 /><span><strong>La reserva fue cancelada</strong><small>El horario volvió a quedar disponible.</small></span></div> : data.appointment.status === 'completed' ? <p className="cancellation-message">Este turno ya fue completado y no puede cancelarse.</p> : <button className="primary-button cancellation-button" type="button" onClick={() => void cancel()} disabled={cancelling}>{cancelling ? 'Cancelando…' : 'Confirmar cancelación'}</button>}</section>}
    </main>
  )
}
