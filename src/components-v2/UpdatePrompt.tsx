import { useEffect, useState } from 'react'

declare const __BUILD_ID__: string

/** Cek versi baru saat aplikasi dibuka lagi (penting untuk Home Screen iOS yang tidak punya tombol reload). */
export default function UpdatePrompt() {
  const [ready, setReady] = useState(false)
  useEffect(() => {
    if (import.meta.env.DEV) return
    let last = 0, stop = false
    const check = async () => {
      if (stop || document.visibilityState !== 'visible' || Date.now() - last < 60_000) return
      last = Date.now()
      try {
        const r = await fetch(`/version.json?t=${last}`, { cache: 'no-store' })
        const { id } = await r.json()
        if (id && id !== __BUILD_ID__) { setReady(true); stop = true }
      } catch { /* offline, coba lagi nanti */ }
    }
    check()
    const t = setInterval(check, 5 * 60_000)
    document.addEventListener('visibilitychange', check)
    window.addEventListener('focus', check)
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', check); window.removeEventListener('focus', check) }
  }, [])
  if (!ready) return null
  return (
    <div className="pointer-events-none fixed inset-x-0 z-[70] flex justify-center px-4" style={{ top: 'calc(env(safe-area-inset-top) + 76px)' }}>
      <button onClick={() => location.reload()} className="v2-root theme-dvt ht-rise pointer-events-auto flex items-center gap-3 rounded-full bg-ink py-2.5 pl-5 pr-2.5 text-[15px] font-bold text-white shadow-[0_12px_30px_rgb(0_0_0/.25)]">
        Ada versi baru
        <span className="rounded-full bg-white px-4 py-2 text-[14px] text-ink">Refresh</span>
      </button>
    </div>
  )
}
