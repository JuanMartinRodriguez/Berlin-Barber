import { Camera, Copy, Download, Link2, Share2, X } from 'lucide-react'
import QRCode from 'qrcode'
import { useEffect, useMemo, useState } from 'react'
import { WhatsAppIcon } from '../components/WhatsAppIcon'

interface ShareBookingModalProps {
  businessName: string
  onClose: () => void
  onNotice: (message: string, tone?: 'success' | 'info' | 'error') => void
}

async function copyText(text: string): Promise<boolean> {
  if (navigator.clipboard && window.isSecureContext) {
    await navigator.clipboard.writeText(text)
    return true
  }
  const field = document.createElement('textarea')
  field.value = text
  field.style.position = 'fixed'
  field.style.opacity = '0'
  document.body.appendChild(field)
  field.select()
  const copied = document.execCommand('copy')
  field.remove()
  return copied
}

export function ShareBookingModal({ businessName, onClose, onNotice }: ShareBookingModalProps) {
  const publicUrl = `${window.location.origin}/`
  const message = useMemo(() => `Reservá tu turno en ${businessName}: ${publicUrl}`, [businessName, publicUrl])
  const [qrImage, setQrImage] = useState('')

  useEffect(() => {
    void QRCode.toDataURL(publicUrl, { width: 440, margin: 2, color: { dark: '#090A12', light: '#F7F7FB' } }).then(setQrImage)
  }, [publicUrl])

  const copyLink = async () => {
    try {
      const copied = await copyText(publicUrl)
      if (!copied) throw new Error('Copy unavailable')
      onNotice('Enlace de reservas copiado.', 'success')
    } catch {
      onNotice('No pudimos copiar el enlace.', 'error')
    }
  }

  const nativeShare = async () => {
    if (!navigator.share) {
      await copyLink()
      onNotice('Enlace copiado. Pegalo en Instagram o en otra aplicación.', 'info')
      return
    }
    try {
      await navigator.share({ title: `Reservas | ${businessName}`, text: `Reservá tu turno en ${businessName}`, url: publicUrl })
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return
      onNotice('No pudimos abrir el menú para compartir.', 'error')
    }
  }

  const shareWhatsApp = () => window.open(`https://wa.me/?text=${encodeURIComponent(message)}`, '_blank', 'noopener,noreferrer')

  return (
    <div className="admin-modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="admin-modal share-modal" role="dialog" aria-modal="true" aria-labelledby="share-title">
        <div className="admin-modal__header"><div><p className="admin-overline">Difundí tu agenda</p><h2 id="share-title">Compartir reservas</h2></div><button className="admin-icon-button" type="button" onClick={onClose} aria-label="Cerrar"><X /></button></div>
        <div className="share-layout">
          <div className="share-qr"><div>{qrImage ? <img src={qrImage} alt="Código QR del enlace de reservas" /> : <span className="share-qr__loading" />}</div>{qrImage && <a href={qrImage} download="qr-berlin-barber.png"><Download size={16} /> Descargar QR</a>}</div>
          <div className="share-content">
            <label>Enlace público<div className="share-link"><Link2 size={16} /><input value={publicUrl} readOnly /><button type="button" onClick={copyLink} aria-label="Copiar enlace"><Copy size={17} /></button></div></label>
            <div className="share-preview"><small>Mensaje sugerido</small><p>{message}</p></div>
            <button className="share-whatsapp" type="button" onClick={shareWhatsApp}><WhatsAppIcon size={19} /> Compartir por WhatsApp</button>
            <button className="share-native" type="button" onClick={nativeShare}><span><Camera size={18} /></span><span><strong>Instagram y otras apps</strong><small>Usar el menú del celular</small></span><Share2 size={17} /></button>
          </div>
        </div>
      </section>
    </div>
  )
}
