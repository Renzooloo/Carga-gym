import { useEffect, useState } from 'react'
import { isIOS } from './utils.js'
import { useIsAppInstalled } from './useIsAppInstalled.js'

export function useInstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] = useState(null)
  const { isInstalled, markInstalled } = useIsAppInstalled()

  useEffect(() => {
    const onBeforeInstall = (event) => {
      event.preventDefault()
      setDeferredPrompt(event)
    }
    const onInstalled = () => {
      setDeferredPrompt(null)
      markInstalled()
    }

    window.addEventListener('beforeinstallprompt', onBeforeInstall)
    window.addEventListener('appinstalled', onInstalled)
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall)
      window.removeEventListener('appinstalled', onInstalled)
    }
  }, [markInstalled])

  async function promptInstall() {
    if (!deferredPrompt) return false
    deferredPrompt.prompt()
    const choice = await deferredPrompt.userChoice
    if (choice.outcome === 'accepted') markInstalled()
    setDeferredPrompt(null)
    return choice.outcome === 'accepted'
  }

  return {
    canInstall: Boolean(deferredPrompt),
    installed: isInstalled,
    isIOS: isIOS(),
    promptInstall,
  }
}
