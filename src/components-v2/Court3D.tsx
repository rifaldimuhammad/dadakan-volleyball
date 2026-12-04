import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { Player, Team } from '../lib/types'
import { reducedMotion } from '../lib/motion'
import { JERSEY } from './jersey'

export interface Spot { x: number; y: number; on: boolean }
// Tingkat tribun: [tinggi, posisi z]
const STAND: [number, number][] = [[0.5, -9.6], [1.3, -11.5], [2.1, -13.4]]
export type View = 'tribun' | 'samping' | 'atas'
const VIEWS: Record<View, { az: number; el: number }> = { tribun: { az: 0.22, el: 0.62 }, samping: { az: 1.15, el: 0.36 }, atas: { az: 0, el: 1.45 } }
// Layar HP tinggi: lihat lapangan dari ujung supaya lebih besar.
const viewOf = (v: View, tall: boolean) => (tall ? { tribun: { az: 0.45, el: 0.78 }, samping: { az: 1.3, el: 0.6 }, atas: { az: Math.PI / 2, el: 1.45 } }[v] : VIEWS[v])

function tint(g: THREE.BufferGeometry, color: string) {
  const c = new THREE.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) c.toArray(a, i * 3)
  g.setAttribute('color', new THREE.BufferAttribute(a, 3))
  return g
}
/** Satu tokoh pemain low-poly, menghadap +x. */
function figure(team: Team, seated = false) {
  const dy = seated ? -0.2 : 0
  const skin = '#c08a62', jersey = JERSEY[team].hex, dark = '#15191c'
  const at = (g: THREE.BufferGeometry, x: number, y: number, z: number, rx = 0, rz = 0) => { g.rotateX(rx); g.rotateZ(rz); return g.translate(x, y, z) }
  const parts = [
    tint(at(new THREE.SphereGeometry(0.2, 16, 12), 0, 1.72, 0), skin),
    tint(at(new THREE.SphereGeometry(0.215, 16, 8, 0, Math.PI * 2, 0, Math.PI * 0.45), -0.02, 1.75, 0), dark),
    tint(at(new THREE.CylinderGeometry(0.31, 0.25, 0.68, 14), 0, 1.16, 0), jersey),
    tint(at(new THREE.CylinderGeometry(0.27, 0.3, 0.3, 14), 0, 0.7, 0), dark),
    tint(at(new THREE.CylinderGeometry(0.1, 0.08, 0.58, 10), 0, 0.3, 0.14), skin),
    tint(at(new THREE.CylinderGeometry(0.1, 0.08, 0.58, 10), 0, 0.3, -0.14), skin),
    tint(at(new THREE.BoxGeometry(0.3, 0.1, 0.16), 0.05, 0.05, 0.14), '#ffffff'),
    tint(at(new THREE.BoxGeometry(0.3, 0.1, 0.16), 0.05, 0.05, -0.14), '#ffffff'),
  ]
  if (seated) {
    parts.splice(4, 4) // kaki berdiri diganti kaki menekuk
    parts.forEach(g => g.translate(0, dy, 0))
    for (const s of [1, -1]) {
      parts.push(tint(at(new THREE.CylinderGeometry(0.11, 0.1, 0.5, 10), 0.3, 0.48, 0.15 * s, 0, Math.PI / 2), skin))
      parts.push(tint(at(new THREE.CylinderGeometry(0.09, 0.08, 0.46, 10), 0.54, 0.25, 0.15 * s), skin))
      parts.push(tint(at(new THREE.BoxGeometry(0.3, 0.1, 0.16), 0.6, 0.05, 0.15 * s), '#ffffff'))
    }
  }
  for (const s of [1, -1]) {
    parts.push(tint(at(new THREE.SphereGeometry(0.14, 12, 8), 0, 1.4 + dy, 0.32 * s), jersey))
    parts.push(tint(at(new THREE.CapsuleGeometry(0.075, 0.46, 4, 8), 0.2, (seated ? 1.0 : 1.22), 0.36 * s, 0, seated ? 0.8 : 0.95), skin))
  }
  return mergeGeometries(parts.map(p => { const g = p.index ? p.toNonIndexed() : p; g.deleteAttribute('uv'); return g }))!
}
function canvasTexture(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const el = document.createElement('canvas')
  el.width = w; el.height = h
  draw(el.getContext('2d')!)
  const t = new THREE.CanvasTexture(el)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
}

interface Actor { group: THREE.Group; body: THREE.Mesh; label: THREE.Sprite; ring: THREE.Mesh; to: THREE.Vector3; on: boolean; team: Team; side: number; jump: number; phase: number }

export default function Court3D({ players, spots, me, playing, view, onFail }: {
  players: Player[]; spots: Record<string, Spot>; me: string; playing: boolean; view: View; onFail: () => void
}) {
  const box = useRef<HTMLDivElement>(null)
  const live = useRef({ spots, me, playing, view })
  live.current = { spots, me, playing, view }
  const cam = useRef({ az: VIEWS.tribun.az, el: VIEWS.tribun.el })
  const goal = useRef({ ...VIEWS.tribun })
  const failRef = useRef(onFail)
  failRef.current = onFail
  useEffect(() => {
    const el = box.current
    goal.current = { ...viewOf(view, !!el && el.clientWidth < el.clientHeight * 1.1) }
  }, [view])

  // Panggung dibuat ulang hanya kalau daftar pemainnya berubah.
  const roster = players.map(p => p.id + p.team + p.name).join('|')
  useEffect(() => {
    const el = box.current
    if (!el) return
    let renderer: THREE.WebGLRenderer
    try { renderer = new THREE.WebGLRenderer({ antialias: true }) } catch { failRef.current(); return }
    const still = reducedMotion()
    cam.current = { ...goal.current }
    const trash: { dispose(): void }[] = []
    const keep = <T extends { dispose(): void }>(x: T) => { trash.push(x); return x }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.domElement.style.cssText = 'display:block;width:100%;height:100%'
    el.appendChild(renderer.domElement)
    const scene = new THREE.Scene()
    const base = new THREE.Color(`rgb(${getComputedStyle(el).getPropertyValue('--forest').trim().split(/\s+/).join(',')})`)
    scene.background = base
    const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 120)
    scene.add(new THREE.HemisphereLight('#ffffff', '#8a7a66', 2.2))
    const sun = new THREE.DirectionalLight('#ffffff', 2.2)
    sun.position.set(6, 14, 8)
    scene.add(sun)

    const mat = (color: string, extra: THREE.MeshStandardMaterialParameters = {}) => keep(new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...extra }))
    const block = (w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material) => {
      const o = new THREE.Mesh(keep(new THREE.BoxGeometry(w, h, d)), m)
      o.position.set(x, y, z)
      scene.add(o)
    }
    block(34, 0.4, 34, 0, -0.3, -4, mat(`#${base.clone().lerp(new THREE.Color('#ffffff'), 0.012).getHexString()}`))
    block(18.4, 0.06, 9.4, 0, -0.06, 0, mat('#b5875c'))
    block(6, 0.02, 9, 0, -0.02, 0, mat('#c6996c'))
    const white = keep(new THREE.MeshBasicMaterial({ color: '#ffffff' }))
    for (const z of [-4.5, 4.5]) block(18, 0.02, 0.1, 0, 0, z, white)
    for (const x of [-9, -3, 0, 3, 9]) block(0.1, 0.02, 9, x, 0, 0, white)
    const post = mat('#f1ede4')
    for (const z of [-5.1, 5.1]) { block(0.14, 2.6, 0.14, 0, 1.3, z, post); block(0.36, 1.1, 0.36, 0, 0.55, z, mat('#e9e3d6')) }
    const netTex = keep(canvasTexture(64, 64, c => { c.strokeStyle = '#fff'; c.lineWidth = 5; c.strokeRect(0, 0, 64, 64) }))
    netTex.wrapS = netTex.wrapT = THREE.RepeatWrapping
    netTex.repeat.set(40, 5)
    const net = new THREE.Mesh(keep(new THREE.PlaneGeometry(10.2, 1.1)), keep(new THREE.MeshBasicMaterial({ map: netTex, transparent: true, opacity: 0.75, side: THREE.DoubleSide, depthWrite: false })))
    net.rotation.y = Math.PI / 2
    net.position.y = 1.95
    scene.add(net)
    block(0.05, 0.1, 10.2, 0, 2.5, 0, white)
    for (const x of [-4.9, 4.9]) block(8.6, 0.42, 0.6, x, 0.21, 7.7, mat('#f1ede4'))
    // Tribun tiga tingkat dengan kursi.
    const step = mat('#33363d')
    STAND.forEach(([y, z]) => block(21, y + 0.2, 1.7, 0, (y - 0.2) / 2, z - 0.25, step))
    block(21, 3.6, 0.3, 0, 1.8, -15.4, mat('#3f434b'))
    const seats = STAND.flatMap(([y, z]) => Array.from({ length: 12 }, (_, i) => new THREE.Vector3((i < 6 ? -9.2 : 1.2) + (i % 6) * 1.6, y, z)))
    const seatMat = mat('#d9d4c9')
    const pad = new THREE.InstancedMesh(keep(new THREE.BoxGeometry(0.95, 0.1, 0.75)), seatMat, seats.length)
    const back = new THREE.InstancedMesh(keep(new THREE.BoxGeometry(0.95, 0.75, 0.1)), seatMat, seats.length)
    const m4 = new THREE.Matrix4()
    seats.forEach((v, i) => {
      pad.setMatrixAt(i, m4.makeTranslation(v.x, v.y + 0.36, v.z))
      back.setMatrixAt(i, m4.makeTranslation(v.x, v.y + 0.75, v.z - 0.42))
    })
    keep(pad); keep(back)
    scene.add(pad, back)
    // Papan nama tim yang sedang istirahat.
    const signs = new Map<Team, THREE.Sprite>()

    const skinMat = keep(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 }))
    const bodies = {} as Record<Team, THREE.BufferGeometry>
    const sitting = {} as Record<Team, THREE.BufferGeometry>
    for (const t of ['red', 'blue', 'yellow', 'green'] as Team[]) {
      bodies[t] = keep(figure(t))
      sitting[t] = keep(figure(t, true))
      const tex = keep(canvasTexture(512, 112, c => {
        c.fillStyle = JERSEY[t].hex
        c.beginPath(); c.roundRect(4, 4, 504, 104, 30); c.fill()
        c.fillStyle = JERSEY[t].on
        c.font = '800 56px "Plus Jakarta Sans Variable", sans-serif'
        c.textAlign = 'center'; c.textBaseline = 'middle'
        c.fillText(`${JERSEY[t].short} istirahat`, 256, 58)
      }))
      const sign = new THREE.Sprite(keep(new THREE.SpriteMaterial({ map: tex })))
      sign.scale.set(6.4, 1.4, 1)
      signs.set(t, sign)
      scene.add(sign)
    }
    const shadowGeo = keep(new THREE.CircleGeometry(0.42, 20))
    const shadowMat = keep(new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.32, depthWrite: false }))
    const ringGeo = keep(new THREE.RingGeometry(0.55, 0.75, 32))
    const ringMat = keep(new THREE.MeshBasicMaterial({ color: '#ffffff' }))
    const actors = new Map<string, Actor>()
    players.forEach((p, i) => {
      const group = new THREE.Group()
      const body = new THREE.Mesh(bodies[p.team], skinMat)
      const shadow = new THREE.Mesh(shadowGeo, shadowMat)
      shadow.rotation.x = -Math.PI / 2
      shadow.position.y = 0.02
      const ring = new THREE.Mesh(ringGeo, ringMat)
      ring.rotation.x = -Math.PI / 2
      ring.position.y = 0.04
      const tex = keep(canvasTexture(256, 72, c => {
        c.font = '700 40px "Plus Jakarta Sans Variable", sans-serif'
        let s = p.name.trim().split(/\s+/)[0]
        while (s.length > 2 && c.measureText(s).width > 216) s = s.slice(0, -1)
        const w = c.measureText(s).width + 36
        c.fillStyle = '#17181c'
        c.beginPath(); c.roundRect(128 - w / 2, 6, w, 60, 18); c.fill()
        c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'
        c.fillText(s, 128, 38)
      }))
      const label = new THREE.Sprite(keep(new THREE.SpriteMaterial({ map: tex, depthTest: false })))
      label.scale.set(2.5, 0.7, 1)
      label.position.y = 2.4
      label.renderOrder = 5
      group.add(body, shadow, ring, label)
      scene.add(group)
      actors.set(p.id, { group, body, label, ring, to: new THREE.Vector3(), on: false, team: p.team, side: 1, jump: 0, phase: i * 1.7 })
    })
    const ballTex = keep(canvasTexture(128, 64, c => {
      c.fillStyle = '#fff'; c.fillRect(0, 0, 128, 64)
      c.fillStyle = '#f2b632'; c.fillRect(0, 0, 42, 64)
      c.fillStyle = '#235fa8'; c.fillRect(42, 0, 42, 64)
    }))
    const ball = new THREE.Mesh(keep(new THREE.SphereGeometry(0.24, 20, 16)), keep(new THREE.MeshStandardMaterial({ map: ballTex, roughness: 0.6 })))
    const ballShadow = new THREE.Mesh(shadowGeo, shadowMat)
    ballShadow.rotation.x = -Math.PI / 2
    ballShadow.position.y = 0.03
    ballShadow.scale.setScalar(0.6)
    scene.add(ball, ballShadow)

    let first = true
    const place = () => {
      signs.forEach(x => { x.visible = false })
      for (const [id, a] of actors) {
        const s = live.current.spots[id]
        a.group.visible = !!s
        if (!s) continue
        if (s.on) a.to.set((s.x - 50) * 0.1875, 0, (s.y - 51) * 0.1875)
        else if (s.y > 50) a.to.set((s.x - 50) * 0.1875, 0, 7.7) // cadangan di bangku
        else { // istirahat di tribun, kursi sesuai urutan
          const row = Math.round((s.y - 9) / 8), left = s.x < 50
          const col = Math.round((s.x - (left ? 8 : 58)) / 8.5)
          const [y, z] = STAND[Math.min(row, STAND.length - 1)]
          a.to.set((left ? -9.2 : 1.2) + (col % 6) * 1.6, y, z)
          const sign = signs.get(a.team)!
          sign.visible = true
          sign.position.set(left ? -5.2 : 5.2, 4.6, -14.6)
        }
        a.on = s.on
        a.side = a.to.x < 0 ? 1 : -1
        if (first || still) a.group.position.copy(a.to)
        a.ring.visible = id === live.current.me
        a.label.visible = s.on || id === live.current.me
      }
      first = false
    }
    place()

    // Reli: bola melambung dari satu sisi ke sisi lain.
    const from = new THREE.Vector3(-7, 1.6, 0), to = new THREE.Vector3(7, 1.6, 0)
    let rally = 0, dir = 1
    let hitter: Actor | null = null
    const aim = () => {
      dir *= -1
      const pool = [...actors.values()].filter(a => a.on && a.side === -dir && a.group.position.distanceTo(a.to) < 0.5)
      hitter = pool.length ? pool[Math.floor(Math.random() * pool.length)] : null
      from.copy(ball.position)
      to.set(hitter ? hitter.to.x : 6 * dir, 1.9, hitter ? hitter.to.z : 0)
      rally = 0
    }
    ball.position.copy(from)
    aim()

    const resize = () => {
      const w = el.clientWidth, h = el.clientHeight
      if (!w || !h) return
      renderer.setSize(w, h, false)
      camera.aspect = w / h
      camera.updateProjectionMatrix()
    }
    const ro = new ResizeObserver(resize)
    ro.observe(el)
    resize()

    let raf = 0, last = performance.now(), time = 0
    const tmp = new THREE.Vector3()
    const frame = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000))
      last = now
      time += dt
      place()
      for (const a of actors.values()) {
        tmp.subVectors(a.to, a.group.position)
        const d = tmp.length()
        let turn = a.side > 0 ? 0 : Math.PI
        if (!a.on) turn = a.to.z > 0 ? Math.PI / 2 : -Math.PI / 2
        if ((a.on || d > 0.05) && a.body.geometry !== bodies[a.team]) a.body.geometry = bodies[a.team]
        if (d > 0.05) {
          const step = Math.min(d, Math.max(2.6, d * 1.5) * dt)
          a.group.position.addScaledVector(tmp.normalize(), step)
          turn = Math.atan2(-tmp.z, tmp.x)
          a.body.position.y = Math.abs(Math.sin(time * 11 + a.phase)) * 0.14
        } else {
          if (!a.on && a.body.geometry !== sitting[a.team]) a.body.geometry = sitting[a.team]
          a.jump = Math.max(0, a.jump - dt * 1.9)
          const idle = a.on && live.current.playing && !still ? Math.abs(Math.sin(time * 3 + a.phase)) * 0.05 : 0
          a.body.position.y = idle + (a.on ? Math.sin(a.jump * Math.PI) * 0.7 : 0)
        }
        const diff = Math.atan2(Math.sin(turn - a.body.rotation.y), Math.cos(turn - a.body.rotation.y))
        a.body.rotation.y += diff * Math.min(1, dt * 8)
        a.label.position.y = 2.4 + a.body.position.y
      }
      if (live.current.playing && !still) {
        rally += dt / 1.15
        if (rally >= 1) { if (hitter) hitter.jump = 1; aim() }
        ball.position.lerpVectors(from, to, rally)
        ball.position.y += Math.sin(rally * Math.PI) * 3
        ball.rotation.z -= dt * 7 * dir
        ballShadow.position.set(ball.position.x, 0.03, ball.position.z)
      }
      const c = cam.current, g = goal.current
      const k = still ? 1 : Math.min(1, dt * 5)
      c.az += (g.az - c.az) * k
      c.el += (g.el - c.el) * k
      // Jarak kamera menyesuaikan lebar layar supaya seluruh lapangan terlihat.
      const half = THREE.MathUtils.degToRad(camera.fov / 2)
const sa = Math.abs(Math.sin(c.az)), ca = Math.abs(Math.cos(c.az))
      const halfW = 10.6 * ca + 8.4 * sa, halfD = 10.4 * ca + 10.6 * sa
      const need = Math.max(halfW / (Math.tan(half) * camera.aspect), (halfD * Math.sin(c.el) + 1.8) / Math.tan(half))
      const r = need + halfD * 0.35
      camera.position.set(Math.sin(c.az) * Math.cos(c.el) * r, Math.sin(c.el) * r, Math.cos(c.az) * Math.cos(c.el) * r)
      camera.position.z -= 2.4
      camera.lookAt(0, 0.6, -2.4)
      renderer.render(scene, camera)
      raf = requestAnimationFrame(frame)
    }
    const io = new IntersectionObserver(([e]) => {
      cancelAnimationFrame(raf)
      if (e.isIntersecting) { last = performance.now(); raf = requestAnimationFrame(frame) }
    })
    io.observe(el)

    let drag: number | null = null
    const down = (e: PointerEvent) => { drag = e.clientX; el.setPointerCapture(e.pointerId) }
    const move = (e: PointerEvent) => { if (drag === null) return; goal.current.az -= (e.clientX - drag) * 0.008; drag = e.clientX }
    const up = () => { drag = null }
    el.addEventListener('pointerdown', down)
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerup', up)
    el.addEventListener('pointercancel', up)
    return () => {
      cancelAnimationFrame(raf); io.disconnect(); ro.disconnect()
      el.removeEventListener('pointerdown', down); el.removeEventListener('pointermove', move)
      el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up)
      trash.forEach(t => t.dispose())
      renderer.dispose()
      renderer.domElement.remove()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roster])

  return <div ref={box} aria-hidden="true" className="h-full w-full cursor-grab touch-pan-y active:cursor-grabbing" />
}
