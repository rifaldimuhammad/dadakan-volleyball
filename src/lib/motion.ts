import { useEffect, useLayoutEffect, type RefObject } from 'react'
import Lenis from 'lenis'
import 'lenis/dist/lenis.css'

export const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Scroll halus + parallax untuk elemen [data-parallax="0.1"]. */
export function useSmoothScroll(root: RefObject<HTMLElement>) {
  // Layout effect: dilepas sebelum ScrollToTop berjalan saat pindah halaman.
  useLayoutEffect(() => {
    if (reducedMotion()) return
    const l = new Lenis({ autoRaf: true, lerp: 0.09, anchors: true })
    const els = [...(root.current?.querySelectorAll<HTMLElement>('[data-parallax]') ?? [])]
    const update = () => {
      const mid = window.innerHeight / 2
      for (const el of els) {
        const box = el.parentElement!.getBoundingClientRect()
        if (box.bottom < -100 || box.top > window.innerHeight + 100) continue
        el.style.transform = `translate3d(0, ${((box.top + box.height / 2 - mid) * -Number(el.dataset.parallax)).toFixed(1)}px, 0)`
      }
    }
    update()
    l.on('scroll', update)
    window.addEventListener('resize', update)
    return () => { window.removeEventListener('resize', update); l.destroy() }
  }, [root])
}

/** Memberi data-in pada [data-reveal] saat terlihat, termasuk elemen yang muncul belakangan. */
export function useReveal(root: RefObject<HTMLElement>) {
  useEffect(() => {
    const el = root.current
    if (!el) return
    const io = new IntersectionObserver(entries => {
      for (const e of entries) if (e.isIntersecting) { e.target.setAttribute('data-in', ''); io.unobserve(e.target) }
    }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' })
    const scan = () => el.querySelectorAll('[data-reveal]:not([data-in])').forEach(x => io.observe(x))
    scan()
    const mo = new MutationObserver(scan)
    mo.observe(el, { childList: true, subtree: true })
    return () => { io.disconnect(); mo.disconnect() }
  }, [root])
}
