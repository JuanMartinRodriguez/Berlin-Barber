import { Image, Link2, MapPin, MessageCircle, QrCode, Save, Share2, Store } from 'lucide-react'
import { businessConfig } from '../config'
import type { BusinessSettings } from './types'

interface SettingsViewProps {
  settings: BusinessSettings
  onSettingsChange: (settings: BusinessSettings) => void
  onNotice: (message: string, tone?: 'success' | 'info' | 'error') => void
  onOpenShare: () => void
}

export function SettingsView({ settings, onSettingsChange, onNotice, onOpenShare }: SettingsViewProps) {
  return (
    <section className="admin-view">
      <div className="admin-view__header"><div><p className="admin-overline">Datos públicos</p><h1>Configuración</h1><p>Esta información aparecerá en la reserva de los clientes.</p></div></div>
      <div className="settings-layout">
        <form className="admin-card admin-form settings-form" onSubmit={(event) => { event.preventDefault(); onNotice('Configuración guardada.', 'success') }}>
          <label><span><Store size={17} /> Nombre de la barbería</span><input value={settings.name} onChange={(event) => onSettingsChange({ ...settings, name: event.target.value })} /></label>
          <label><span><MessageCircle size={17} /> Número de WhatsApp</span><div className="settings-phone"><b>+54</b><input value={settings.whatsapp} onChange={(event) => onSettingsChange({ ...settings, whatsapp: event.target.value.replace(/[^\d\s]/g, '') })} placeholder="11 2345 6789" /></div></label>
          <label><span><MapPin size={17} /> Dirección</span><input value={settings.address} onChange={(event) => onSettingsChange({ ...settings, address: event.target.value })} placeholder="Calle, número y localidad" /></label>
          <button className="admin-primary" type="submit"><Save size={18} /> Guardar cambios</button>
        </form>
        <aside className="admin-card logo-setting"><div className="admin-card__header"><div><h2>Logo</h2><span>Imagen visible para los clientes</span></div><Image /></div><div className="logo-setting__preview"><img src={businessConfig.logoPath} alt="Logo actual" /></div><button className="admin-secondary" type="button" onClick={() => onNotice('La carga de archivos se conectará al backend.', 'info')}>Cambiar logo</button><small>PNG o JPG. Recomendado: al menos 500 × 500 px.</small></aside>
      </div>
      <section className="admin-card booking-link-card"><div className="booking-link-card__icon"><QrCode /></div><div><p className="admin-overline">Enlace público</p><h2>Compartí las reservas online</h2><p>Enviá el enlace por WhatsApp, publicalo en Instagram o descargá el código QR para el local.</p><div className="booking-link-card__url"><Link2 size={16} /><span>{window.location.origin}/</span></div></div><button className="admin-primary admin-primary--fit" type="button" onClick={onOpenShare}><Share2 size={18} /> Compartir enlace</button></section>
    </section>
  )
}
