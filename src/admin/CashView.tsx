import { Banknote, CalendarRange, CreditCard, LoaderCircle, Scissors, TrendingUp, WalletCards } from 'lucide-react'
import { useMemo, useState } from 'react'
import { toLocalIso } from '../utils/dates'
import type { AdminAppointment, AdminTeamMember } from './types'

interface CashViewProps { appointments: AdminAppointment[]; members: AdminTeamMember[]; loading: boolean }
type Period = 'day' | 'week' | 'month' | 'custom'

const currency = new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 })

function periodStart(period: Period): Date {
  const date = new Date()
  date.setHours(0, 0, 0, 0)
  if (period === 'week') date.setDate(date.getDate() - ((date.getDay() + 6) % 7))
  if (period === 'month') date.setDate(1)
  return date
}

export function CashView({ appointments, members, loading }: CashViewProps) {
  const [period, setPeriod] = useState<Period>('day')
  const [customDate, setCustomDate] = useState(toLocalIso(new Date()))
  const [barber, setBarber] = useState('all')

  const entries = useMemo(() => appointments.filter((appointment) => {
    if (appointment.status !== 'completed' || !appointment.amount) return false
    if (barber !== 'all' && appointment.barberId !== barber) return false
    if (period === 'custom') return appointment.dateIso === customDate
    return appointment.dateIso >= toLocalIso(periodStart(period)) && appointment.dateIso <= toLocalIso(new Date())
  }).sort((a, b) => `${b.dateIso}${b.time}`.localeCompare(`${a.dateIso}${a.time}`)), [appointments, barber, customDate, period])

  const total = entries.reduce((sum, entry) => sum + (entry.amount ?? 0), 0)
  const average = entries.length ? total / entries.length : 0
  const cashTotal = entries.filter((entry) => entry.paymentMethod === 'Efectivo').reduce((sum, entry) => sum + (entry.amount ?? 0), 0)

  return (
    <section className="admin-view">
      <div className="admin-view__header"><div><p className="admin-overline">Control financiero</p><h1>Caja</h1><p>Revisá los cortes y movimientos registrados.</p></div></div>
      <div className="cash-filters admin-card"><div className="admin-segmented"><button className={period === 'day' ? 'is-active' : ''} onClick={() => setPeriod('day')}>Hoy</button><button className={period === 'week' ? 'is-active' : ''} onClick={() => setPeriod('week')}>Semana</button><button className={period === 'month' ? 'is-active' : ''} onClick={() => setPeriod('month')}>Mes</button><button className={period === 'custom' ? 'is-active' : ''} onClick={() => setPeriod('custom')}>Fecha</button></div><div className="cash-filter-fields">{period === 'custom' && <label><CalendarRange size={17} /><input type="date" value={customDate} onChange={(event) => setCustomDate(event.target.value)} /></label>}<select value={barber} onChange={(event) => setBarber(event.target.value)}><option value="all">Todos los barberos</option>{members.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></div></div>

      <div className="cash-stats">
        <article className="cash-stat cash-stat--primary"><span><Banknote /></span><div><small>Ingresos</small><strong>{currency.format(total)}</strong></div><em><TrendingUp size={14} /> período</em></article>
        <article className="cash-stat"><span><Scissors /></span><div><small>Cortes realizados</small><strong>{entries.length}</strong></div></article>
        <article className="cash-stat"><span><WalletCards /></span><div><small>Promedio por corte</small><strong>{currency.format(average)}</strong></div></article>
        <article className="cash-stat"><span><CreditCard /></span><div><small>En efectivo</small><strong>{currency.format(cashTotal)}</strong></div></article>
      </div>

      <div className="admin-card cash-history"><div className="admin-card__header"><div><h2>Historial de movimientos</h2><span>{entries.length} registros</span></div></div><div className="cash-table"><div className="cash-table__head"><span>Fecha</span><span>Detalle</span><span>Pago</span><span>Importe</span></div>{loading && <div className="admin-empty"><LoaderCircle className="admin-auth-state__spinner" /><strong>Cargando movimientos</strong></div>}{!loading && entries.map((entry) => <div className="cash-row" key={entry.id}><span><strong>{entry.dateIso.split('-').reverse().slice(0, 2).join('/')}</strong><small>{entry.time} hs</small></span><span><strong>{entry.service}</strong><small>{entry.customer} · {members.find((item) => item.id === entry.barberId)?.name}</small></span><span>{entry.paymentMethod}</span><strong>{currency.format(entry.amount ?? 0)}</strong></div>)}{!loading && entries.length === 0 && <div className="admin-empty"><Banknote /><strong>No hay movimientos</strong><span>No se registraron cortes en este período.</span></div>}</div></div>
    </section>
  )
}
