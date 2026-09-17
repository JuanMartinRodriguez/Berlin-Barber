import { Download, Share2, Smartphone, X } from 'lucide-react'
import { useEffect, useState } from 'react'

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

interface InstallBookingAppProps {
  prominent?: boolean
}

function isStandalone(): boolean {
  const iosNavigator = navigator as Navigator & { standalone?: boolean }
  return window.matchMedia('(display-mode: standalone)').matches || iosNavigator.standalone === true
}

function isIosDevice(): boolean {
  return /iphone|ipad|ipod/i.test(navigator.userAgent)
}

export function InstallBookingApp({ prominent = false }: InstallBookingAppProps) {
  const [installPrompt, setInstallPrompt] = useState<InstallPromptEvent | null>(null)
  const [installed, setInstalled] = useState(isStandalone)
  const [showGuide, setShowGuide] = useState(false)

  useEffect(() => {
    const capturePrompt = (event: Event) => {
      event.preventDefault()
      setInstallPrompt(event as InstallPromptEvent)
    }
    const markInstalled = () => {
      setInstalled(true)
      setInstallPrompt(null)
    }
    window.addEventListener('beforeinstallprompt', capturePrompt)
    window.addEventListener('appinstalled', markInstalled)
    return () => {
      window.removeEventListener('beforeinstallprompt', capturePrompt)
      window.removeEventListener('appinstalled', markInstalled)
    }
  }, [])

  if (installed) return null

  const install = async () => {
    if (!installPrompt) {
      setShowGuide(true)
      return
    }
    await installPrompt.prompt()
    const choice = await installPrompt.userChoice
    if (choice.outcome === 'accepted') setInstalled(true)
    setInstallPrompt(null)
  }

  return (
    <>
      <aside className={`install-booking${prominent ? ' install-booking--prominent' : ''}`} aria-label="Instalar Berlin Barber">
        <span className="install-booking__icon"><Smartphone size={21} /></span>
        <div><strong>Tené Berlin Barber en tu celular</strong><small>Entrá directo para reservar tu próximo turno.</small></div>
        <button type="button" onClick={() => void install()}><Download size={16} /> Agregar a inicio</button>
      </aside>

      {showGuide && <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && setShowGuide(false)}>
        <section className="modal install-guide" role="dialog" aria-modal="true" aria-labelledby="install-guide-title">
          <div className="modal__header"><div><p className="overline">Acceso rápido</p><h2 id="install-guide-title">Agregar Berlin Barber</h2></div><button className="icon-button" type="button" onClick={() => setShowGuide(false)} aria-label="Cerrar"><X size={18} /></button></div>
          {isIosDevice() ? <ol>
            <li><span><Share2 size={17} /></span><div><strong>Tocá Compartir</strong><small>Está en la barra de Safari o en el menú del navegador.</small></div></li>
            <li><b>2</b><div><strong>Elegí “Agregar a pantalla de inicio”</strong><small>Si no aparece, desplazá las opciones hacia abajo.</small></div></li>
            <li><b>3</b><div><strong>Activá “Abrir como app” y tocá Agregar</strong><small>El logo quedará junto a tus aplicaciones.</small></div></li>
          </ol> : <div className="install-guide__generic"><Download size={24} /><p>Abrí el menú de tu navegador y elegí <strong>Instalar aplicación</strong> o <strong>Agregar a pantalla de inicio</strong>.</p></div>}
          <button className="secondary-button modal__action" type="button" onClick={() => setShowGuide(false)}>Entendido</button>
        </section>
      </div>}
    </>
  )
}
