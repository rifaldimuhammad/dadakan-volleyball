import * as THREE from 'three'
import { bahanBola, BOLA } from './bola'

/**
 * Reli voli 3D dari foto pemain asli. Waktu adegan (u) digerakkan gulir, bukan jam.
 * Lampu ikut bola: pemain yang sedang memegang giliran paling terang.
 */
export const SENTUH = { servis: 2, passing: 4, set: 6, smash: 8 } as const
export const AKHIR = 11.4
const BUKA = 9.1 // bola mulai membuka jadi foto tim
const M = '/media/reli/'
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
const jepit = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x))
const halus = (x: number, a: number, b: number) => { const t = jepit((x - a) / (b - a)); return t * t * (3 - 2 * t) }

type Pemain = { file: string; n: number; w: number; h: number; x: number; z: number; pukul: number; kena: number; tempo: number; bola: [number, number] }
// kena = nomor frame saat tangan menyentuh bola, tempo = lama satu frame, bola = titik sentuh dari kaki pemain.
const PEMAIN: Pemain[] = [
  { file: 'serve', n: 1, w: 1.28, h: 1.63, x: 7.2, z: .4, pukul: SENTUH.servis, kena: 0, tempo: 1, bola: [-.3, 2.35] },
  { file: 'passing', n: 4, w: 2.05, h: 1.14, x: -6.4, z: 1.2, pukul: SENTUH.passing, kena: 1.5, tempo: .26, bola: [.92, .84] },
  { file: 'set', n: 10, w: 1.26, h: 2, x: -3.5, z: -.5, pukul: SENTUH.set, kena: 8.5, tempo: .15, bola: [-.02, 2.12] },
  { file: 'smash', n: 10, w: 1.1, h: 2.92, x: -1.15, z: 1.1, pukul: SENTUH.smash, kena: 8.4, tempo: .15, bola: [-.1, 2.98] },
]
const KATA = ['Serve', 'Passing', 'Set', 'Smash']

// GOR aslinya, diredupkan ke hitam situs supaya tulisan putih terbaca.
const HITAM = '#0f111a', PUTIH = '#ffffff', HURUF = '700 200px "Plus Jakarta Sans Variable", sans-serif'

const VS = 'varying vec2 vUv; varying float vD; void main(){ vUv=uv; vec4 p=modelViewMatrix*vec4(position,1.); vD=-p.z; gl_Position=projectionMatrix*p; }'
const KAMERA: Record<'lebar' | 'tegak', [number, number[], number[]][]> = {
  lebar: [
    [0, [-3.1, 1.25, 5.9], [-2.75, 1.75, 0]],
    [1.1, [3.2, 1.3, 7.6], [4.9, 2.1, 0]],
    [2, [6.2, 1.15, 5.6], [6.5, 1.75, .4]],
    [3.1, [.7, 2.2, 7.4], [-.3, 2.7, 0]],
    [4, [-5.2, .62, 4.9], [-5.9, 1.02, 1.2]],
    [5.1, [-5.3, 1.1, 5.8], [-4.4, 2.3, 0]],
    [6, [-3.1, .95, 3.7], [-3.5, 1.5, -.5]],
    [7, [-1.2, 1.1, 6.4], [-1.9, 2.45, .2]],
    [8, [1.5, 1.35, 5.7], [-1, 1.95, 1.1]],
    [9.4, [3.4, 1.7, 5.2], [-.6, 2, 1]],
    [12, [3.4, 1.7, 5.2], [-.6, 2, 1]],
  ],
  tegak: [
    [0, [-2.7, 1.3, 7.4], [-2.45, 2, 0]],
    [1.1, [4.6, 1.3, 8.6], [5.9, 2.1, 0]],
    [2, [6.8, 1.15, 6], [6.95, 1.85, .4]],
    [3.1, [.9, 2.2, 8], [.2, 2.7, 0]],
    [4, [-5.5, .7, 6.4], [-5.95, 1.35, 1.2]],
    [5.1, [-5, 1.1, 7], [-4.5, 2.2, 0]],
    [6, [-3.2, 1, 4.6], [-3.5, 1.55, -.5]],
    [7, [-1.6, 1.1, 7.4], [-2.2, 2.3, .2]],
    [8, [.7, 1.3, 6.6], [-1.05, 1.95, 1.1]],
    [9.4, [2.4, 1.6, 6.2], [-.8, 2, 1]],
    [12, [2.4, 1.6, 6.2], [-.8, 2, 1]],
  ],
}

function huruf(baris: string[], warna: string) {
  const c = document.createElement('canvas'), g = c.getContext('2d')!
  g.font = HURUF; g.letterSpacing = '-10px'
  const w = Math.ceil(Math.max(...baris.map(b => g.measureText(b).width))) + 6
  c.width = w; c.height = 188 * (baris.length - 1) + 208
  g.font = HURUF; g.letterSpacing = '-10px'; g.fillStyle = warna
  baris.forEach((b, i) => g.fillText(b, -4, 156 + i * 188))
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8
  return { t, rasio: c.width / c.height }
}

export type Reli = { ke: (u: number) => void; jalan: (ya: boolean) => void; buang: () => void }

export async function buatReli(kanvas: HTMLCanvasElement, foto: HTMLElement, tegak: boolean): Promise<Reli> {
  const r = new THREE.WebGLRenderer({ canvas: kanvas, antialias: true, powerPreference: 'high-performance' })
  const muat = (f: string, warna = true) => new THREE.TextureLoader().loadAsync(M + f + '.webp').then(t => { t.anisotropy = 4; if (warna) t.colorSpace = THREE.SRGBColorSpace; return t })
  const [gor, lantai, ...orang] = await Promise.all([muat('gor'), muat('lantai'), ...PEMAIN.map(p => muat(p.file)), document.fonts.load(HURUF, 'Dadakan')] as Promise<any>[]).then(a => a.slice(0, 6) as THREE.Texture[])
  const S = new THREE.Scene(), cam = new THREE.PerspectiveCamera(40, 1, .05, 80)
  const buangan: { dispose(): void }[] = [gor, lantai, ...orang]
  const simpan = <T extends { dispose(): void }>(x: T) => { buangan.push(x); return x }
  const u = { hitam: { value: new THREE.Color(HITAM) }, bayang: { value: .6 } }
  S.background = new THREE.Color(HITAM)

  // Tembok GOR asli.
  gor.wrapS = THREE.MirroredRepeatWrapping
  const tembok = new THREE.Mesh(simpan(new THREE.PlaneGeometry(68.4, 15.84)), simpan(new THREE.ShaderMaterial({
    uniforms: { ...u, peta: { value: gor } }, vertexShader: VS,
    fragmentShader: `varying vec2 vUv; uniform sampler2D peta; uniform vec3 hitam;
      void main(){ vec3 c=texture2D(peta,vec2((vUv.x-.5)*1.8+.5,vUv.y)).rgb;
      c=mix(c,hitam,.7); float l=1.-smoothstep(.0,.85,distance((vUv-.5)*vec2(2.9,1.),vec2(-.3,.2)));
      c*=mix(.72,1.12,l); c=mix(c,hitam,smoothstep(.4,.5,abs(vUv.x-.5))); gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
      }`,
  })))
  tembok.position.set(0, 7.92, -8.5); S.add(tembok)

  lantai.wrapS = lantai.wrapT = THREE.RepeatWrapping
  const dasar = new THREE.Mesh(simpan(new THREE.PlaneGeometry(60, 30)), simpan(new THREE.ShaderMaterial({
    uniforms: { ...u, peta: { value: lantai } }, vertexShader: VS,
    fragmentShader: `varying vec2 vUv; varying float vD; uniform sampler2D peta; uniform vec3 hitam;
      float garis(float a,float b){ return 1.-smoothstep(.025,.035+vD0*.0016,abs(a-b)); }
      void main(){ vec2 p=(vUv-.5)*vec2(60.,30.); p.y=-p.y+6.5; vec3 c=texture2D(peta,p/vec2(3.4,1.7)).rgb;
      c*=.62;
      float ix=step(abs(p.x),9.03), iz=step(abs(p.y),4.53);
      float g=max(max(garis(abs(p.x),9.),max(garis(p.x,0.),garis(abs(p.x),3.)))*iz, garis(abs(p.y),4.5)*ix);
      c=mix(c,vec3(.82),g*.9);
      c*=1.+.35*(1.-smoothstep(0.,9.,distance(p,vec2(-5.,1.))));
      c=mix(c,hitam,smoothstep(13.,26.,abs(p.x))); gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
      }`.replace('float garis', '#define vD0 vD\n      float garis'),
  })))
  dasar.rotation.x = -Math.PI / 2; dasar.position.z = 6.5; S.add(dasar)

  // Net dan tiang.
  const jc = document.createElement('canvas'); jc.width = 1024; jc.height = 128
  const jg = jc.getContext('2d')!; jg.strokeStyle = '#05060a'; jg.lineWidth = 2.4
  for (let x = 0; x <= 1024; x += 13.5) { jg.beginPath(); jg.moveTo(x, 0); jg.lineTo(x, 128); jg.stroke() }
  for (let y = 0; y <= 128; y += 13.5) { jg.beginPath(); jg.moveTo(0, y); jg.lineTo(1024, y); jg.stroke() }
  jg.fillStyle = PUTIH; jg.fillRect(0, 0, 1024, 11); jg.fillRect(0, 121, 1024, 7)
  const jt = simpan(new THREE.CanvasTexture(jc)); jt.colorSpace = THREE.SRGBColorSpace; jt.anisotropy = 8
  const net = new THREE.Mesh(simpan(new THREE.PlaneGeometry(9.4, 1.05)), simpan(new THREE.MeshBasicMaterial({ map: jt, transparent: true, side: THREE.DoubleSide, depthWrite: false })))
  net.rotation.y = Math.PI / 2; net.position.set(0, 1.92, 0); net.renderOrder = 3; S.add(net)
  const tg = simpan(new THREE.CylinderGeometry(.05, .05, 2.6, 14)), tm = simpan(new THREE.MeshBasicMaterial({ color: '#c9ccd4' }))
  for (const z of [-4.9, 4.9]) { const t = new THREE.Mesh(tg, tm); t.position.set(0, 1.3, z); if (z < 0) S.add(t) }

  // Pemain dan bayangannya di lantai (lampu ada di kiri atas).
  const aktor = PEMAIN.map((p, i) => {
    const t = orang[i]; t.premultiplyAlpha = true; t.needsUpdate = true
    const un = { peta: { value: t }, f: { value: 0 }, n: { value: p.n }, redup: { value: 1 }, ...{ bayang: u.bayang } }
    const g = simpan(new THREE.PlaneGeometry(p.w, p.h).translate(0, p.h / 2, 0))
    const fs = (isi: string) => `varying vec2 vUv; uniform sampler2D peta; uniform float f,n,redup,bayang; void main(){ vec4 c=texture2D(peta,vec2((vUv.x+f)/n,vUv.y)); if(c.a<.01) discard; ${isi}
      #include <colorspace_fragment>
      }`
    const opsi = { uniforms: un, vertexShader: VS, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }
    const m = new THREE.Mesh(g, simpan(new THREE.ShaderMaterial({ ...opsi, fragmentShader: fs('vec3 k=c.rgb*1.08*mix(.86,1.12,vUv.y)*mix(1.08,.9,vUv.x)*redup; gl_FragColor=vec4(k,c.a);') })))
    const b = new THREE.Mesh(g, simpan(new THREE.ShaderMaterial({ ...opsi, fragmentShader: fs('gl_FragColor=vec4(0.,0.,0.,c.a*bayang*(1.-vUv.y*.75));') })))
    b.matrixAutoUpdate = false; b.renderOrder = 1; m.renderOrder = 4
    S.add(b, m)
    return { p, m, b, un }
  })

  // Bola: 18 panel dihitung di shader, coraknya berganti dengan sapuan saat disentuh.
  const { bahan, un: bu } = bahanBola(BOLA[0])
  const bola = new THREE.Mesh(simpan(new THREE.SphereGeometry(.125, 48, 32)), simpan(bahan))
  bola.renderOrder = 5; S.add(bola)
  const bb = new THREE.Mesh(simpan(new THREE.CircleGeometry(.16, 24)), simpan(new THREE.MeshBasicMaterial({ color: 0, transparent: true, depthWrite: false })))
  bb.rotation.x = -Math.PI / 2; bb.renderOrder = 1; S.add(bb)

  // Jejak bola.
  const JN = 26, jp = new Float32Array(JN * 6), ja = new Float32Array(JN * 2), ji: number[] = []
  for (let i = 0; i < JN; i++) { ja[i * 2] = ja[i * 2 + 1] = 1 - i / (JN - 1); if (i) { const k = i * 2; ji.push(k - 2, k - 1, k, k, k - 1, k + 1) } }
  const jgeo = simpan(new THREE.BufferGeometry()); jgeo.setAttribute('position', new THREE.BufferAttribute(jp, 3)); jgeo.setAttribute('al', new THREE.BufferAttribute(ja, 1)); jgeo.setIndex(ji)
  const ju = { warna: { value: new THREE.Color() }, kuat: { value: 0 } }
  const jejak = new THREE.Mesh(jgeo, simpan(new THREE.ShaderMaterial({ uniforms: ju, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: 'attribute float al; varying float vA; void main(){ vA=al; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying float vA; uniform vec3 warna; uniform float kuat; void main(){ gl_FragColor=vec4(warna,vA*vA*kuat);\n#include <colorspace_fragment>\n}' })))
  jejak.frustumCulled = false; jejak.renderOrder = 4; S.add(jejak)

  // Tulisan besar yang berdiri di belakang pemain.
  const kata = [['Dadakan', 'Volleyball', 'team'], ...KATA.map(k => [k])].map(b => {
    const { t, rasio } = huruf(b, PUTIH)
    const m = new THREE.Mesh(simpan(new THREE.PlaneGeometry(rasio, 1)), simpan(new THREE.MeshBasicMaterial({ map: simpan(t), transparent: true, depthWrite: false })))
    m.renderOrder = 2; S.add(m); return { m, rasio }
  })

  const kf = KAMERA[tegak ? 'tegak' : 'lebar'], pos = V(0, 0, 0), tuju = V(0, 0, 0), t1 = V(0, 0, 0), t2 = V(0, 0, 0)
  // Hermite (Catmull-Rom) supaya kamera tidak tersentak di tiap titik.
  const kamera = (w: number, k: 1 | 2, o: THREE.Vector3) => {
    let i = 0; while (i < kf.length - 2 && w >= kf[i + 1][0]) i++
    const a = kf[Math.max(0, i - 1)], b = kf[i], c = kf[i + 1], d = kf[Math.min(kf.length - 1, i + 2)]
    const h = c[0] - b[0], s = jepit((w - b[0]) / h), s2 = s * s, s3 = s2 * s
    const f = (n: number) => {
      const m0 = i ? (c[k][n] - a[k][n]) / (c[0] - a[0]) * h : 0, m1 = d === c ? 0 : (d[k][n] - b[k][n]) / (d[0] - b[0]) * h
      return (2 * s3 - 3 * s2 + 1) * b[k][n] + (s3 - 2 * s2 + s) * m0 + (3 * s2 - 2 * s3) * c[k][n] + (s3 - s2) * m1
    }
    return o.set(f(0), f(1), f(2))
  }
  const titik = PEMAIN.map(p => V(p.x + p.bola[0], p.bola[1], p.z + .06))
  const awal = tegak ? V(-2.43, 1.0, 5.3) : V(-2.3, 1.08, 4.1)
  const lensa = kamera(9.6, 1, V(0, 0, 0)).clone().add(kamera(9.6, 2, V(0, 0, 0)).sub(kamera(9.6, 1, V(0, 0, 0))).normalize().multiplyScalar(.34))
  const jalur: [number, THREE.Vector3, number][] = [[0, awal, 0], [2, titik[0], 1], [4, titik[1], 2.1], [6, titik[2], 2], [8, titik[3], 1.5], [9.6, lensa, .25]]
  const dimana = (w: number, o: THREE.Vector3) => {
    let i = 0; while (i < jalur.length - 2 && w >= jalur[i + 1][0]) i++
    const [a, A] = jalur[i], [b, B, h] = jalur[i + 1], s = jepit((w - a) / (b - a))
    o.lerpVectors(A, B, s); o.y += 4 * h * s * (1 - s); return o
  }

  let W = 0, H = 0
  const ukur = () => {
    W = kanvas.clientWidth; H = kanvas.clientHeight
    if (!W || !H) return
    r.setPixelRatio(Math.min(devicePixelRatio, W < 768 ? 1.6 : 1.75)); r.setSize(W, H, false)
    cam.aspect = W / H; cam.fov = tegak ? 44 : 40; cam.updateProjectionMatrix()
  }
  /** Pasang tulisan tepat selebar layar pada saat kameranya tiba di sana. */
  const pasang = (k: (typeof kata)[number], w: number, z: number, isi: number, y: number, maks: number, dx = 0, dy = 0) => {
    kamera(w, 1, t1); kamera(w, 2, t2)
    const d = t1.z - z, tinggi = 2 * d * Math.tan(cam.fov * Math.PI / 360), s = Math.min(tinggi * cam.aspect * isi / k.rasio, tinggi * maks)
    const x = t1.x + (t2.x - t1.x) * d / (t1.z - t2.z), yc = t1.y + (t2.y - t1.y) * d / (t1.z - t2.z)
    k.m.position.set(x + dx * tinggi * cam.aspect, yc + (y + dy) * tinggi, z); k.m.scale.setScalar(s)
  }

  let target = 0, kini = 0, hidup = false, id = 0, lalu = 0, putar = 0
  const p0 = V(0, 0, 0), p1 = V(0, 0, 0), arah = V(0, 0, 0), sisi = V(0, 0, 0), geser = new THREE.Matrix4()
  const gambar = (ms: number) => {
    const dt = Math.min(.05, (ms - lalu) / 1000); lalu = ms
    kini += (target - kini) * (1 - Math.exp(-dt * 10))
    // Melambat tepat saat tangan bertemu bola.
    const w = kini < 9 ? kini - .21 * Math.sin(Math.PI * kini) * (1 - halus(kini, 8, 9)) : kini
    kamera(w, 1, pos); kamera(w, 2, tuju); cam.position.copy(pos); cam.lookAt(tuju)
    const giliran = w < 1 ? -1 : Math.min(3, Math.floor((w - 1) / 2))

    aktor.forEach(({ p, m, b, un }, i) => {
      const s = w - p.pukul
      un.f.value = jepit(Math.round(p.kena + s / p.tempo), 0, p.n - 1)
      const lompat = i ? 0 : .55 * Math.max(0, 1 - (s * 1.15) ** 2)
      const maju = i === 0 ? jepit(s * .5, -.9, .5) * -1 : i === 1 ? -.55 * (1 - halus(s, -1.3, -.1)) : i === 3 ? -.9 * (1 - halus(s, -1.5, -.2)) : 0
      const mz = p.z - (i === 3 ? 2.3 * (1 - halus(s, -1.6, -.3)) : 0)
      m.position.set(p.x + maju, lompat, mz); m.rotation.set(0, Math.atan2(pos.x - m.position.x, pos.z - mz) * .75, i ? 0 : -s * .1)
      un.redup.value += ((giliran === i || w < .5 ? 1 : .5) - un.redup.value) * Math.min(1, dt * 7)
      geser.makeBasis(sisi.set(1, 0, 0), arah.set(.75, 0, -.42), t1.set(0, 1, 0)); geser.setPosition(p.x + maju + lompat * .75, .012, mz - lompat * .42 - .02); b.matrix.copy(geser)
    })

    dimana(w, p0)
    if (w < .6) p0.y += Math.sin(ms / 700) * .05 * (1 - w / .6)
    bola.position.copy(p0); putar += dt * (1.2 + Math.abs(target - kini) * 9)
    bola.rotation.set(w * 5.2, putar * .5, w * 3.1)
    // Saat disentuh, bola gepeng sesaat.
    const dekat = Math.min(...Object.values(SENTUH).map(x => Math.abs(w - x))), pipih = 1 - .16 * Math.max(0, 1 - dekat / .07)
    bola.scale.set(2 - pipih, pipih, 2 - pipih)
    const ganti = jepit(Math.floor(w / 2), 0, 4)
    bu.a.value.forEach((c, i) => c.set(BOLA[Math.max(0, ganti - 1)][i])); bu.b.value.forEach((c, i) => c.set(BOLA[ganti][i]))
    bu.sapu.value = ganti ? jepit((w - ganti * 2) / .5) : 1
    bb.position.set(p0.x + p0.y * .45, .014, p0.z - p0.y * .25); bb.material.opacity = u.bayang.value * jepit(1 - p0.y / 5) * .9

    ju.warna.value.set(BOLA[ganti][1]); ju.kuat.value = .8 * halus(w, .5, 1.1) * (1 - halus(w, 9, 9.4))
    for (let i = 0; i < JN; i++) {
      const v = w - i * .021; dimana(Math.max(0, v), p0); dimana(Math.max(0, v - .02), p1)
      arah.subVectors(p0, p1); sisi.subVectors(pos, p0).cross(arah).normalize().multiplyScalar(.1 * (1 - i / JN))
      jp.set([p0.x + sisi.x, p0.y + sisi.y, p0.z + sisi.z, p0.x - sisi.x, p0.y - sisi.y, p0.z - sisi.z], i * 6)
    }
    jgeo.attributes.position.needsUpdate = true

    // Tiap kata masuk dengan caranya sendiri.
    const nyala = (w0: number) => { const s = w - w0; return { s, o: halus(s, -.85, -.35) * (1 - halus(s, .55, 1)) } }
    const j = kata[0]; pasang(j, 0, -3, .88, tegak ? .2 : .13, tegak ? .34 : .54, (tegak ? 0 : -.2) - w * .1, w * .02); j.m.material.opacity = 1 - halus(w, .7, 1.35)
    const [sv, ps, st, sm] = [2, 4, 6, 8].map(nyala)
    pasang(kata[1], 2, -2.2, .96, tegak ? .16 : .06, .62, -sv.s * .45); kata[1].m.material.opacity = sv.o
    pasang(kata[2], 4, -1.6, .86, tegak ? .13 : .13, .5, 0, Math.min(0, ps.s) * .5 + Math.max(0, ps.s) * .15); kata[2].m.material.opacity = ps.o
    pasang(kata[3], 6, -2.4, .9, tegak ? .13 : .07, .66); kata[3].m.scale.multiplyScalar(1 + Math.min(0, st.s) * .5 + Math.max(0, st.s) * .3); kata[3].m.material.opacity = st.o
    pasang(kata[4], 8, -2, .96, tegak ? .15 : .06, .62, 0, Math.max(0, -sm.s - .08) * .7); kata[4].m.material.opacity = sm.o
    kata.forEach(k => { k.m.visible = k.m.material.opacity > .004 })

    // Bola sampai di lensa lalu membuka jadi foto tim.
    const o = halus(w, BUKA, 10)
    if (w > BUKA) {
      dimana(w, p0); p0.project(cam)
      const jauh = Math.hypot(W, H)
      const rad = Math.max(.125 / Math.max(.3, cam.position.distanceTo(dimana(w, p1))) / Math.tan(cam.fov * Math.PI / 360) * H / 2 * .7, o * o * jauh)
      foto.style.clipPath = o >= 1 ? 'none' : `circle(${rad.toFixed(1)}px at ${((p0.x + 1) / 2 * W).toFixed(1)}px ${((1 - p0.y) / 2 * H).toFixed(1)}px)`
      foto.style.visibility = 'visible'
    } else foto.style.visibility = 'hidden'
    foto.style.setProperty('--g', halus(kini, 9.3, 11.2).toFixed(4))
    if (o < 1) r.render(S, cam)
  }
  const putarLoop = (ms: number) => { id = requestAnimationFrame(putarLoop); gambar(ms) }

  ukur()
  const ro = new ResizeObserver(ukur); ro.observe(kanvas)
  r.compile(S, cam); gambar(performance.now())
  return {
    ke: v => { target = v; if (Math.abs(v - kini) > 4) kini = v },
    jalan: ya => { if (ya === hidup) return; hidup = ya; cancelAnimationFrame(id); if (ya) { lalu = performance.now(); id = requestAnimationFrame(putarLoop) } },
    buang: () => { cancelAnimationFrame(id); ro.disconnect(); buangan.forEach(b => b.dispose()); r.dispose() },
  }
}
