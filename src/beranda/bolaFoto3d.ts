import * as THREE from 'three'
import { bahanBola, BOLA } from './bola'

/**
 * Bola voli yang kulitnya foto asli. Tiap pukulan mengelupas satu sisi bola (tiga panel) jadi foto besar,
 * lalu foto itu menempel di dinding. Waktu adegan (u) digerakkan gulir, bukan jam.
 */
const MULAI = 1.6 // pukulan pertama
export const JUMLAH = 6
export const AKHIR = MULAI + JUMLAH + 1.1
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z)
const jepit = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x))
const halus = (x: number, a: number, b: number) => { const t = jepit((x - a) / (b - a)); return t * t * (3 - 2 * t) }
const campur = (a: number, b: number, t: number) => a + (b - a) * t

// Enam sisi bola: kanan, atas, dan arah jalur panelnya (sama dengan corak di bola.ts).
const SISI: { k: THREE.Vector3; a: THREE.Vector3; tegak: boolean }[] = [
  { k: V(1, 0, 0), a: V(0, 1, 0), tegak: true },
  { k: V(0, 0, -1), a: V(0, 1, 0), tegak: false },
  { k: V(0, 0, 1), a: V(1, 0, 0), tegak: true },
  { k: V(-1, 0, 0), a: V(0, 1, 0), tegak: true },
  { k: V(0, 0, 1), a: V(0, 1, 0), tegak: false },
  { k: V(1, 0, 0), a: V(0, 0, 1), tegak: false },
]
// Tempat tiap foto di dinding: kiri, atas, lebar, tinggi (bagian dari layar).
const DINDING = {
  lebar: [[0, 0, .27, .58], [.67, 0, .33, .56], [.27, .47, .4, .53], [.27, 0, .4, .47], [.67, .56, .33, .44], [0, .58, .27, .42]],
  tegak: [[0, 0, .56, .31], [.44, .69, .56, .31], [.56, 0, .44, .38], [0, .31, .56, .38], [0, .69, .44, .31], [.56, .38, .44, .31]],
}

/** Tiga jalur panel per sisi: bentuk bola (arah) dan bentuk datar (rata) disimpan sekaligus. */
function buatSisi({ k, a, tegak }: (typeof SISI)[number]) {
  const n = V().crossVectors(k, a), arah: number[] = [], rata: number[] = [], jalur: number[] = [], idx: number[] = [], d = V()
  const L = 8, P = 26
  for (let b = 0; b < 3; b++) for (let i = 0; i <= L; i++) for (let j = 0; j <= P; j++) {
    const m = (b + i / L) / 3, p = j / P, x = tegak ? m : p, y = tegak ? p : 1 - m
    d.copy(n).addScaledVector(k, Math.tan((x * 2 - 1) * Math.PI / 4)).addScaledVector(a, Math.tan((y * 2 - 1) * Math.PI / 4)).normalize()
    arah.push(d.x, d.y, d.z); rata.push(x - .5, y - .5); jalur.push(b, i / L, p)
    if (i < L && j < P) { const v = arah.length / 3 - 1; idx.push(v, v + 1, v + P + 1, v + 1, v + P + 2, v + P + 1) }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(arah, 3)); g.setAttribute('rata', new THREE.Float32BufferAttribute(rata, 2)); g.setAttribute('jalur', new THREE.Float32BufferAttribute(jalur, 3))
  g.setIndex(idx)
  return { g, q: new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(k, a, n)).invert() }
}

const VS = `attribute vec2 rata; attribute vec3 jalur; uniform mat4 bola, datar; uniform float buka; uniform vec2 potongBola, potong;
  varying vec2 vUv, vJ; varying vec3 vN; varying float vM;
  void main(){ float m=clamp(buka*1.7-jalur.x*.35,0.,1.); m=m*m*(3.-2.*m); vM=m; vJ=jalur.yz;
    vec3 A=(bola*vec4(position*1.014,1.)).xyz, B=(datar*vec4(rata,0.,1.)).xyz; float g=sin(3.14159*m);
    vec3 p=mix(A,B,m); p.z+=g*(.3+.18*sin(jalur.z*3.14159)); p.y+=g*.16*(jalur.x-1.);
    vN=normalize(mix(normalize(mat3(bola)*position),normalize(mat3(datar)*vec3(0.,0.,1.)),m)+vec3(0.,g*.5*(jalur.z-.5),0.));
    vUv=rata*mix(potongBola,potong,m)+.5; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`
const FS = `varying vec2 vUv, vJ; varying vec3 vN; varying float vM; uniform sampler2D peta; uniform vec3 cahaya; uniform float terang, kulit;
  void main(){ if(vM<.001 && vN.y*.5+.5>kulit) discard;
    vec3 c=texture2D(peta,vec2(vUv.x,1.-vUv.y)).rgb; c*=terang;
    vec3 n=gl_FrontFacing?vN:-vN; float l=max(dot(n,cahaya),0.); vec3 b=c*(.5+.78*l)+pow(l,24.)*.12;
    vec2 e=min(vJ,1.-vJ); b*=mix(.25,1.,smoothstep(0.,.07,min(e.x,e.y*3.)));
    gl_FragColor=vec4(mix(b,c,vM),1.);
    #include <colorspace_fragment>
  }`

export type BolaFoto = { ke: (u: number) => void; jalan: (ya: boolean) => void; tunjuk: (x: number, y: number) => void; buang: () => void }

/** Muat satu foto dan kecilkan di luar utas utama, supaya gulir tidak tersendat dan memori GPU di HP ringan. */
async function muatFoto(src: string, maks: number) {
  const res = await fetch(src)
  if (!res.ok) throw new Error(`foto ${res.status}`)
  const utuh = await createImageBitmap(await res.blob()), s = Math.min(1, maks / Math.max(utuh.width, utuh.height)), rasio = utuh.width / utuh.height
  const kecil = await createImageBitmap(utuh, { resizeWidth: Math.round(utuh.width * s), resizeHeight: Math.round(utuh.height * s), resizeQuality: 'medium' })
  utuh.close()
  const t = new THREE.Texture(kecil); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.needsUpdate = true
  return { t, rasio }
}

export async function buatBolaFoto(kanvas: HTMLCanvasElement, foto: string[], cadangan: string[]): Promise<BolaFoto> {
  const r = new THREE.WebGLRenderer({ canvas: kanvas, antialias: true, alpha: true, powerPreference: 'high-performance' })
  const maks = innerWidth < 768 ? 960 : 1400
  const gambar6 = await Promise.all(SISI.map((_, i) => muatFoto(foto[i] ?? cadangan[i], maks).catch(() => muatFoto(cadangan[i], maks))))
  const S = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, .1, 20), D = 1 / Math.tan(15 * Math.PI / 180)
  cam.position.z = D
  const buangan: { dispose(): void }[] = gambar6.map(g => g.t)
  const simpan = <T extends { dispose(): void }>(x: T) => { buangan.push(x); return x }

  const { bahan, un: ub } = bahanBola(BOLA[0])
  const bola = new THREE.Mesh(simpan(new THREE.SphereGeometry(1, 64, 48)), simpan(bahan)); S.add(bola)
  const kulit = { value: 0 }
  const kepingan = SISI.map((s, i) => {
    const { g, q } = buatSisi(s), P = gambar6[i].rasio
    const un = { peta: { value: gambar6[i].t }, bola: { value: bola.matrixWorld }, datar: { value: new THREE.Matrix4() }, buka: { value: 0 }, terang: { value: 1 }, kulit, cahaya: ub.cahaya, potongBola: { value: new THREE.Vector2(Math.min(1, 1 / P), Math.min(1, P)) }, potong: { value: new THREE.Vector2(1, 1) } }
    const m = new THREE.Mesh(simpan(g), simpan(new THREE.ShaderMaterial({ uniforms: un, vertexShader: VS, fragmentShader: FS, side: THREE.DoubleSide })))
    m.frustumCulled = false; S.add(m); return { un, q, P }
  })
  // Bayangan di dinding: satu bentuk untuk lingkaran dan kotak, jatuh ke kanan bawah.
  const bayangan = [0, 1].map(() => {
    const un = { k: { value: new THREE.Vector4() }, kuat: { value: 0 } }
    const m = new THREE.Mesh(simpan(new THREE.PlaneGeometry(1, 1)), simpan(new THREE.ShaderMaterial({
      uniforms: un, transparent: true, depthWrite: false, vertexShader: 'varying vec2 vP; uniform vec4 k; void main(){ vP=position.xy*2.*(k.xy+k.w); gl_Position=projectionMatrix*modelViewMatrix*vec4(vP,0.,1.); }',
      fragmentShader: 'varying vec2 vP; uniform vec4 k; uniform float kuat; void main(){ vec2 q=abs(vP)-k.xy+k.z; float d=length(max(q,0.))+min(max(q.x,q.y),0.)-k.z; gl_FragColor=vec4(0.,0.,0.,kuat*(1.-smoothstep(-k.w,k.w,d))); }',
    })))
    m.frustumCulled = false; m.position.z = .03; S.add(m); return { un, m }
  })
  const taruh = (b: (typeof bayangan)[number], x: number, y: number, w: number, h: number, bulat: number, lembut: number, kuat: number) => { b.m.position.x = x; b.m.position.y = y; b.un.k.value.set(w, h, bulat, lembut); b.un.kuat.value = kuat; b.m.visible = kuat > .004 }

  let W = 0, H = 0, A = 1, tegak = false
  const ukur = () => {
    W = kanvas.clientWidth; H = kanvas.clientHeight
    if (!W || !H) return
    r.setPixelRatio(Math.min(devicePixelRatio, W < 768 ? 1.6 : 1.75)); r.setSize(W, H, false)
    A = W / H; tegak = A < .85; cam.aspect = A; cam.updateProjectionMatrix()
  }
  /** Ukuran layar pada kedalaman z (di dinding, tinggi layar = 2). */
  const skala = (z: number) => (D - z) / D
  type Pose = { x: number; y: number; z: number; w: number; h: number }
  const sisiKe = (i: number) => (i % 2 ? -1 : 1)
  const pajang = (i: number): Pose => {
    const z = .62, s = skala(z), P = kepingan[i].P
    const h = Math.min(tegak ? 1.24 : 1.62, (tegak ? 1.76 : 1.2) * A / P)
    return { x: (tegak ? sisiKe(i) * .02 : sisiKe(i) * .2) * A * s, y: (tegak ? .14 : -.05) * s, z, w: h * P * s, h: h * s }
  }
  const tempat = (i: number): Pose => {
    const [x, y, w, h] = DINDING[tegak ? 'tegak' : 'lebar'][i], c = .006
    return { x: (x + w / 2 - .5) * 2 * A, y: (.5 - y - h / 2) * 2, z: i * .003, w: w * 2 * A - c, h: h * 2 - c }
  }
  const besar = (w: number) => campur(tegak ? .33 : .56, tegak ? .19 : .33, halus(w, MULAI + .1, MULAI + .75))
  /** Tempat bola saat pukulan ke-i: menyembul di tepi foto yang baru terkelupas. */
  const singgah = (i: number, o: THREE.Vector3) => {
    if (i === 0) return o.set(0, tegak ? -.16 : -.06, .75)
    if (i >= JUMLAH) return o.set(sisiKe(i) * -.1 * A, tegak ? -.5 : -.35, .95)
    const p = pajang(i - 1), a = sisiKe(i - 1)
    return tegak ? o.set(a * -.26 * A * 2 * .8, p.y - p.h / 2 - .02, .95) : o.set(p.x - a * (p.w / 2 + .1), p.y + (i % 3 ? -.42 : .4), .95)
  }

  const q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion(), eul = new THREE.Euler(), v0 = V(), v1 = V(), sk = V(), pos = V()
  let target = 0, kini = 0, hidup = false, id = 0, lalu = 0, mx = 9, my = 9, cx = 0, cy = 0
  const gambar = (ms: number) => {
    const dt = Math.min(.05, (ms - lalu) / 1000); lalu = ms
    kini += (target - kini) * (1 - Math.exp(-dt * 9))
    const w = kini, t = w - MULAI, i = Math.floor(t), f = t - i // i: pukulan yang sedang berjalan

    // Bola: jatuh, memantul sekali, lalu terpukul dari sisi ke sisi.
    const R = besar(w); let pipih = 1
    if (t < 0) {
      singgah(0, pos); const y0 = pos.y
      if (w < .55) pos.y = campur(1.5 + R, y0, (w / .55) ** 2)
      else pos.y = y0 + .16 * Math.max(0, Math.sin(Math.PI * jepit((w - .55) / .4)))
      pipih = 1 - .13 * Math.max(0, 1 - Math.abs(w - .55) / .07)
      q0.setFromEuler(eul.set((w - MULAI + .1) * -3.4 * (1 - halus(w, MULAI - .5, MULAI)), (w - MULAI) * 2.2 * (1 - halus(w, MULAI - .5, MULAI)), 0)).multiply(kepingan[0].q)
    } else {
      const j = Math.min(i, JUMLAH - 1), g = t >= JUMLAH ? 1 : halus(f, .3, .97)
      singgah(j, v0); singgah(j + 1, v1); pos.lerpVectors(v0, v1, g); pos.y += (tegak ? .3 : .42) * 4 * g * (1 - g) * .5; pos.z += .25 * 4 * g * (1 - g)
      q0.copy(kepingan[j].q); if (j + 1 < JUMLAH) q0.slerp(kepingan[j + 1].q, g)
      q1.setFromEuler(eul.set(Math.PI * 2 * g * (j % 2 ? 1 : -1), 0, Math.PI * 2 * g * (j % 3 ? 0 : 1))); q0.premultiply(q1)
      pipih = 1 - .13 * Math.max(0, 1 - Math.abs(f) / .1)
      const pergi = halus(t, JUMLAH + .25, JUMLAH + .75) // sesudah foto terakhir, bola melesat ke arah kita
      pos.x += pergi * A * 1.5; pos.y += pergi * 1.1; pos.z += pergi * 1.3; pos.z = Math.min(pos.z, 2.4)
    }
    pos.y += Math.sin(ms / 900) * .012
    sk.set(2 - pipih, pipih, 2 - pipih).multiplyScalar(R)
    // Gepeng mengikuti arah layar, bukan arah putaran bola.
    bola.matrixAutoUpdate = false; bola.matrixWorldNeedsUpdate = true; bola.matrix.makeRotationFromQuaternion(q0).premultiply(new THREE.Matrix4().makeScale(sk.x, sk.y, sk.z)).setPosition(pos)
    bola.visible = pos.x < A * 1.45 + R
    kulit.value = halus(w, .55, 1.05) * 1.02 // kulit foto menyapu bola setelah pantulan pertama

    const tutup = halus(t, JUMLAH + .3, JUMLAH + .9)
    // Di dinding yang sudah penuh, foto yang ditunjuk tetap terang dan sisanya meredup.
    const disentuh = SISI.findIndex((_, n) => { const b = tempat(n); return Math.abs(mx - b.x) < b.w / 2 && Math.abs(my - b.y) < b.h / 2 })
    kepingan.forEach((k, n) => {
      const s = t - n, buka = jepit(s / .46), ke = halus(s, .93, 1.42), a = pajang(n), b = tempat(n)
      k.un.buka.value = buka
      const g = 4 * ke * (1 - ke), zoom = 1 + .05 * halus(s, .3, 1) * (1 - ke)
      v0.set(campur(a.x, b.x, ke), campur(a.y, b.y, ke) + g * .05, campur(a.z, b.z, ke) + g * .12)
      const lebar = campur(a.w * zoom, b.w, ke), tinggi = campur(a.h * zoom, b.h, ke), miring = (1 - ke) * sisiKe(n)
      q1.setFromEuler(eul.set(0, miring * campur(-.3, .1, halus(s, .2, 1)), miring * -.022 + g * .06 * sisiKe(n)))
      k.un.datar.value.compose(v0, q1, v1.set(lebar, tinggi, 1))
      const B = lebar / tinggi; k.un.potong.value.set(Math.min(1, B / k.P), Math.min(1, k.P / B))
      const mau = ke < .02 ? 1 : campur(.55, disentuh < 0 || disentuh === n ? 1 : .55, tutup)
      k.un.terang.value += (mau - k.un.terang.value) * Math.min(1, dt * 6)
      if (n === jepit(i, 0, JUMLAH - 1)) { const l = halus(buka, .3, 1) * (1 - ke); taruh(bayangan[1], v0.x + .1 * l, v0.y - .13 * l, lebar / 2, tinggi / 2, .001, .12, l * .5) }
    })
    if (t < 0) bayangan[1].m.visible = false
    const jauh = pos.z * (tegak ? .16 : .28); taruh(bayangan[0], pos.x + jauh * .75, pos.y - jauh, R, R, R, .1 + jauh * .25, bola.visible ? .42 * (1 - halus(pos.z, 1.2, 2.2)) : 0)
    bayangan[0].m.position.z = .034

    // Dinding ikut bergeser sedikit bersama kursor.
    cx += ((Math.abs(mx) < 5 ? mx / A * .05 : 0) - cx) * Math.min(1, dt * 4); cy += ((Math.abs(my) < 5 ? my * .03 : 0) - cy) * Math.min(1, dt * 4)
    cam.position.set(cx * (1 - tutup), cy * (1 - tutup), D); cam.lookAt(0, 0, 0)
    r.render(S, cam)
  }
  const putar = (ms: number) => { id = requestAnimationFrame(putar); gambar(ms) }
  ukur(); const ro = new ResizeObserver(ukur); ro.observe(kanvas)
  // Kirim foto ke GPU satu per satu supaya gulir tidak tersendat.
  for (const g of gambar6) { r.initTexture(g.t); await new Promise(f => setTimeout(f, 16)) }
  await r.compileAsync(S, cam); gambar(performance.now())
  return {
    ke: v => { target = v; if (Math.abs(v - kini) > 3) kini = v },
    jalan: ya => { if (ya === hidup) return; hidup = ya; cancelAnimationFrame(id); if (ya) { lalu = performance.now(); id = requestAnimationFrame(putar) } },
    tunjuk: (x, y) => { mx = x * A; my = y },
    buang: () => { cancelAnimationFrame(id); ro.disconnect(); buangan.forEach(b => b.dispose()); r.dispose() },
  }
}
