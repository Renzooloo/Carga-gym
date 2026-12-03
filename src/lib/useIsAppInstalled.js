import { useCallback, useEffect, useState } from 'react'
import { isStandalone } from './utils.js'

export const PWA_INSTALLED_KEY = 'carga_pwa_installed'

function readStoredInstalled() {
  try {
    if (window.localStorage.getItem(PWA_INSTALLED_KEY) === 'true') return true
  } catch {
    // Si el navegador no permite leer, seguimos con la detección del sistema.
  }
  return isStandalone()
}

export function useIsAppInstalled() {
  const [isInstalled, setIsInstalled] = useState(readStoredInstalled)

  const markInstalled = useCallback(() => {
    setIsInstalled(true)
    try {
      window.localStorage.setItem(PWA_INSTALLED_KEY, 'true')
    } catch {
      // El estado en memoria alcanza para que el banner desaparezca igual.
    }
  }, [])

  useEffect(() => {
    if (isStandalone()) markInstalled()

    const media = window.matchMedia?.('(display-mode: standalone)')
    const handleModeChange = (event) => {
      if (event.matches) markInstalled()
    }
    const handleInstalled = () => markInstalled()

    if (media?.addEventListener) {
      media.addEventListener('change', handleModeChange)
    } else {
      media?.addListener?.(handleModeChange)
    }
    window.addEventListener('appinstalled', handleInstalled)

    return () => {
      if (media?.removeEventListener) {
        media.removeEventListener('change', handleModeChange)
      } else {
        media?.removeListener?.(handleModeChange)
      }
      window.removeEventListener('appinstalled', handleInstalled)
    }
  }, [markInstalled])

  return { isInstalled, markInstalled }
}
