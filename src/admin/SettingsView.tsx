import { Image, Link2, LoaderCircle, MapPin, MessageCircle, QrCode, Save, Share2, Store, Upload } from 'lucide-react'
import { useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { businessConfig } from '../config'
import { supabase } from '../lib/supabase'
import type { BusinessSettings } from './types'

interface SettingsViewProps {
  businessId: string
  settings: BusinessSettings
  onSettingsChange: (settings: BusinessSettings) => void
  onNotice: (message: string, tone?: 'success' | 'info' | 'error') => void
  onOpenShare: () => void
}

const acceptedLogoTypes = ['image/png', 'image/jpeg', 'image/webp']

export function SettingsView({ businessId, settings, onSettingsChange, onNotice, onOpenShare }: SettingsViewProps) {
  const [saving, setSaving] = useState(false)
  const [uploadingLogo, setUploadingLogo] = useState(false)
  const fileInput = useRef<HTMLInputElement>(null)

  const saveSettings = async (event: FormEvent) => {
    event.preventDefault()
    if (!supabase) return
    if (settings.name.trim().length < 2) {
      onNotice('Ingresá un nombre válido para la barbería.', 'error')
      return
    }
    setSaving(true)
    const nextSettings = {
      ...settings,
      name: settings.name.trim(),
      whatsapp: settings.whatsapp.trim(),
      address: settings.address.trim(),
    }
    const { error } = await supabase.from('businesses').update({
      name: nextSettings.name,
      whatsapp: nextSettings.whatsapp,
      address: nextSettings.address,
    }).eq('id', businessId)
    setSaving(false)
    if (error) {
      onNotice(`No pudimos guardar: ${error.message}`, 'error')
      return
    }
    onSettingsChange(nextSettings)
    onNotice('Configuración guardada en Supabase.', 'success')
  }

  const uploadLogo = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file || !supabase) return
    if (!acceptedLogoTypes.includes(file.type)) {
      onNotice('Elegí una imagen PNG, JPG o WEBP.', 'error')
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      onNotice('El logo no puede superar los 5 MB.', 'error')
      return
    }

    setUploadingLogo(true)
    const path = `${businessId}/logo`
    const { error: uploadError } = await supabase.storage.from('business-logos').upload(path, file, {
      upsert: true,
      contentType: file.type,
      cacheControl: '3600',
    })
    if (uploadError) {
      setUploadingLogo(false)
      onNotice(`No pudimos subir el logo: ${uploadError.message}`, 'error')
      return
    }

    const { data } = supabase.storage.from('business-logos').getPublicUrl(path)
    const logoUrl = `${data.publicUrl}?v=${Date.now()}`
    const { error: updateError } = await supabase.from('businesses').update({ logo_url: logoUrl }).eq('id', businessId)
    setUploadingLogo(false)
    if (updateError) {
      onNotice(`El archivo subió, pero no pudimos guardarlo: ${updateError.message}`, 'error')
      return
    }
    onSettingsChange({ ...settings, logoUrl })
    onNotice('Logo actualizado correctamente.', 'success')
  }

  return (
    <section className="admin-view">
      <div className="admin-view__header"><div><p className="admin-overline">Datos públicos</p><h1>Configuración</h1><p>Esta información aparecerá en la reserva de los clientes.</p></div></div>
      <div className="settings-layout">
        <form className="admin-card admin-form settings-form" onSubmit={saveSettings}>
          <label><span><Store size={17} /> Nombre de la barbería</span><input value={settings.name} onChange={(event) => onSettingsChange({ ...settings, name: event.target.value })} required /></label>
          <label><span><MessageCircle size={17} /> Número de WhatsApp</span><div className="settings-phone"><b>+54 9</b><input inputMode="tel" value={settings.whatsapp} onChange={(event) => onSettingsChange({ ...settings, whatsapp: event.target.value.replace(/[^\d\s]/g, '') })} placeholder="11 2345 6789" /></div></label>
          <label><span><MapPin size={17} /> Dirección</span><input value={settings.address} onChange={(event) => onSettingsChange({ ...settings, address: event.target.value })} placeholder="Calle, número y localidad" /></label>
          <button className="admin-primary" type="submit" disabled={saving}>{saving ? <LoaderCircle className="button-spinner" size={18} /> : <Save size={18} />} {saving ? 'Guardando…' : 'Guardar cambios'}</button>
        </form>
        <aside className="admin-card logo-setting">
          <div className="admin-card__header"><div><h2>Logo</h2><span>Imagen visible para los clientes</span></div><Image /></div>
          <div className="logo-setting__preview"><img src={settings.logoUrl || businessConfig.logoPath} alt="Logo actual" /></div>
          <input ref={fileInput} className="visually-hidden" type="file" accept="image/png,image/jpeg,image/webp" onChange={uploadLogo} />
          <button className="admin-secondary" type="button" disabled={uploadingLogo} onClick={() => fileInput.current?.click()}>{uploadingLogo ? <LoaderCircle className="button-spinner" size={18} /> : <Upload size={18} />} {uploadingLogo ? 'Subiendo…' : 'Cambiar logo'}</button>
          <small>PNG, JPG o WEBP · Máximo 5 MB · Recomendado: 500 × 500 px.</small>
        </aside>
      </div>
      <section className="admin-card booking-link-card"><div className="booking-link-card__icon"><QrCode /></div><div><p className="admin-overline">Enlace público</p><h2>Compartí las reservas online</h2><p>Enviá el enlace por WhatsApp, publicalo en Instagram o descargá el código QR para el local.</p><div className="booking-link-card__url"><Link2 size={16} /><span>{window.location.origin}/</span></div></div><button className="admin-primary admin-primary--fit" type="button" onClick={onOpenShare}><Share2 size={18} /> Compartir enlace</button></section>
    </section>
  )
}
