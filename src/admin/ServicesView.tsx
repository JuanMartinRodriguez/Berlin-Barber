import { CircleDollarSign, LoaderCircle, Pencil, Plus, Power, Scissors, X } from 'lucide-react'
import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'

interface ServiceRow {
  id: string
  name: string
  price: number
  active: boolean
  displayOrder: number
}

interface ServicesViewProps {
  businessId: string
  onServicesChange: () => Promise<void>
  onNotice: (message: string, tone?: 'success' | 'info' | 'error') => void
  demoServices?: ServiceRow[]
}

const emptyForm = { name: '', price: '' }

function formatPrice(value: number): string {
  return new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 }).format(value)
}

export function ServicesView({ businessId, onServicesChange, onNotice, demoServices }: ServicesViewProps) {
  const [services, setServices] = useState<ServiceRow[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [updatingId, setUpdatingId] = useState('')
  const [editing, setEditing] = useState<ServiceRow | null>(null)
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState(emptyForm)

  const loadServices = useCallback(async () => {
    if (demoServices) {
      setServices(demoServices)
      setLoading(false)
      return
    }
    if (!supabase) return
    const { data, error } = await supabase.from('services')
      .select('id, name, price, active, display_order')
      .eq('business_id', businessId)
      .order('display_order')
      .order('created_at')
    setLoading(false)
    if (error) {
      onNotice(`No pudimos cargar los servicios: ${error.message}`, 'error')
      return
    }
    setServices((data ?? []).map((item) => ({
      id: item.id,
      name: item.name,
      price: Number(item.price),
      active: item.active,
      displayOrder: item.display_order,
    })))
  }, [businessId, demoServices, onNotice])

  useEffect(() => {
    void Promise.resolve().then(loadServices)
  }, [loadServices])

  const openNew = () => {
    setEditing(null)
    setForm(emptyForm)
    setShowForm(true)
  }

  const openEdit = (service: ServiceRow) => {
    setEditing(service)
    setForm({ name: service.name, price: String(service.price) })
    setShowForm(true)
  }

  const saveService = async (event: FormEvent) => {
    event.preventDefault()
    const name = form.name.trim()
    const price = Number(form.price)
    if (name.length < 2 || !Number.isFinite(price) || price < 0) {
      onNotice('Ingresá un nombre y un precio válidos.', 'error')
      return
    }
    if (demoServices) {
      setServices((current) => editing
        ? current.map((item) => item.id === editing.id ? { ...item, name, price } : item)
        : [...current, { id: `demo-service-${Date.now()}`, name, price, active: true, displayOrder: current.length + 1 }])
      setShowForm(false)
      onNotice(editing ? 'Servicio actualizado en la demostración.' : 'Servicio creado en la demostración.', 'success')
      return
    }
    if (!supabase) return
    setSaving(true)
    const operation = editing
      ? supabase.from('services').update({ name, price }).eq('id', editing.id).eq('business_id', businessId)
      : supabase.from('services').insert({ business_id: businessId, name, price, display_order: services.length + 1 })
    const { error } = await operation
    setSaving(false)
    if (error) {
      onNotice(error.code === '23505' ? 'Ya existe un servicio con ese nombre.' : `No pudimos guardar: ${error.message}`, 'error')
      return
    }
    setShowForm(false)
    await loadServices()
    await onServicesChange()
    onNotice(editing ? 'Servicio actualizado.' : 'Servicio creado.', 'success')
  }

  const toggleService = async (service: ServiceRow) => {
    if (demoServices) {
      setServices((current) => current.map((item) => item.id === service.id ? { ...item, active: !item.active } : item))
      onNotice(service.active ? 'Servicio pausado en la demostración.' : 'Servicio activado en la demostración.', 'info')
      return
    }
    if (!supabase) return
    setUpdatingId(service.id)
    const { error } = await supabase.from('services').update({ active: !service.active }).eq('id', service.id).eq('business_id', businessId)
    setUpdatingId('')
    if (error) {
      onNotice(`No pudimos actualizar el servicio: ${error.message}`, 'error')
      return
    }
    await loadServices()
    await onServicesChange()
    onNotice(service.active ? 'Servicio pausado. No aparecerá al cerrar turnos.' : 'Servicio activado.', 'info')
  }

  return (
    <section className="admin-view">
      <div className="admin-view__header">
        <div><p className="admin-overline">Catálogo</p><h1>Servicios</h1><p>Creá los trabajos de la barbería y mantené sus precios actualizados.</p></div>
        <button className="admin-primary admin-primary--fit" type="button" onClick={openNew}><Plus size={18} /> Nuevo servicio</button>
      </div>

      {loading && <div className="admin-empty"><LoaderCircle className="admin-auth-state__spinner" /><strong>Cargando servicios…</strong></div>}
      {!loading && services.length === 0 && <div className="admin-empty services-empty"><Scissors /><strong>Todavía no hay servicios</strong><span>Creá el primero con su nombre y precio.</span><button className="admin-primary admin-primary--fit" type="button" onClick={openNew}><Plus size={17} /> Crear servicio</button></div>}
      {!loading && services.length > 0 && <div className="services-grid">{services.map((service) => (
        <article className={`admin-card service-card${service.active ? '' : ' is-inactive'}`} key={service.id}>
          <div className="service-card__icon"><Scissors /></div>
          <div className="service-card__content"><span className={`team-status${service.active ? ' is-active' : ''}`}>{service.active ? 'Activo' : 'Pausado'}</span><h2>{service.name}</h2><strong>{formatPrice(service.price)}</strong></div>
          <div className="service-card__actions">
            <button className="admin-icon-button" type="button" onClick={() => openEdit(service)} aria-label={`Editar ${service.name}`}><Pencil size={17} /></button>
            <button className="admin-icon-button" type="button" disabled={updatingId === service.id} onClick={() => void toggleService(service)} aria-label={service.active ? `Pausar ${service.name}` : `Activar ${service.name}`}>{updatingId === service.id ? <LoaderCircle className="admin-auth-state__spinner" size={17} /> : <Power size={17} />}</button>
          </div>
        </article>
      ))}</div>}

      {showForm && <div className="admin-modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && !saving && setShowForm(false)}><section className="admin-modal" role="dialog" aria-modal="true" aria-labelledby="service-title">
        <div className="admin-modal__header"><div><p className="admin-overline">{editing ? 'Editar catálogo' : 'Nuevo catálogo'}</p><h2 id="service-title">{editing ? 'Modificar servicio' : 'Crear servicio'}</h2></div><button className="admin-icon-button" type="button" onClick={() => setShowForm(false)} disabled={saving} aria-label="Cerrar"><X /></button></div>
        <form className="admin-form" onSubmit={saveService}>
          <label>Nombre del servicio<input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} maxLength={80} placeholder="Ej. Corte clásico" autoFocus required /></label>
          <label>Precio<div className="service-price-input"><CircleDollarSign size={19} /><input type="number" inputMode="numeric" min="0" step="1" value={form.price} onChange={(event) => setForm({ ...form, price: event.target.value })} placeholder="15000" required /></div></label>
          <p className="admin-form__note">Este precio se usará como referencia al completar un corte y registrarlo en Caja.</p>
          <button className="admin-primary" type="submit" disabled={saving}>{saving ? <LoaderCircle className="admin-auth-state__spinner" size={18} /> : <Scissors size={18} />} {saving ? 'Guardando…' : editing ? 'Guardar cambios' : 'Crear servicio'}</button>
        </form>
      </section></div>}
    </section>
  )
}
