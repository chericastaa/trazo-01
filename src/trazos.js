import * as THREE from 'three'

const suelaY = 0.27

const v3 = THREE.Vector3
const ns = 'http://www.w3.org/2000/svg'

function suavizar(pts, k = 2) {
  return pts.map((p, i) => {
    const s = new v3()
    let c = 0
    for (let j = -k; j <= k; j++) {
      const q = pts[i + j]
      if (q) {
        s.add(q)
        c++
      }
    }
    return s.divideScalar(c)
  })
}

function leer(render, escena, cam, w, h) {
  const rt = new THREE.WebGLRenderTarget(w, h)
  render.setRenderTarget(rt)
  render.setClearColor(0x000000, 0)
  render.clear()
  render.render(escena, cam)
  const px = new Uint8Array(w * h * 4)
  render.readRenderTargetPixels(rt, 0, 0, w, h, px)
  render.setRenderTarget(null)
  rt.dispose()
  return px
}

export function calcar(render, obj, piezas, caja) {
  const tam = caja.getSize(new v3())
  const margen = tam.x * 0.04
  const W = 1024
  const H = Math.round((W * (tam.y + margen * 2)) / (tam.x + margen * 2))
  const izq = caja.min.x - margen
  const der = caja.max.x + margen
  const abajo = caja.min.y - margen
  const arriba = caja.max.y + margen
  const cam = new THREE.OrthographicCamera(izq, der, arriba, abajo, 0.1, 50)
  cam.position.set(0, 0, caja.max.z + 10)
  cam.lookAt(0, 0, caja.min.z)
  cam.position.set(0, 0, caja.max.z + 10)
  cam.updateMatrixWorld()

  const padre = obj.parent
  const escena = new THREE.Scene()
  escena.add(obj)
  const tono = render.toneMapping
  render.toneMapping = THREE.NoToneMapping

  const originales = piezas.map(m => m.material)
  piezas.forEach(m => (m.material = new THREE.MeshBasicMaterial({ color: 0xffffff })))
  const masc = leer(render, escena, cam, W, H)
  piezas.forEach(m => (m.material = new THREE.MeshNormalMaterial()))
  const nor = leer(render, escena, cam, W, H)
  piezas.forEach((m, i) => (m.material = new THREE.MeshBasicMaterial({ map: originales[i].map || null })))
  const alb = leer(render, escena, cam, W, H)
  piezas.forEach((m, i) => (m.material = originales[i]))
  render.toneMapping = tono
  padre.add(obj)

  const en = (x, y) => x >= 0 && y >= 0 && x < W && y < H && masc[(y * W + x) * 4 + 3] > 128
  let sx = 0
  let sy = 0
  let n = 0
  for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) if (en(x, y)) {
    sx += x
    sy += y
    n++
  }
  sx /= n
  sy /= n
  const pasos = 480
  const radios = []
  for (let k = 0; k < pasos; k++) {
    const a = Math.PI - (k / pasos) * Math.PI * 2
    const dx = Math.cos(a)
    const dy = Math.sin(a)
    let r = Math.hypot(W, H)
    while (r > 0 && !en(Math.round(sx + dx * r), Math.round(sy + dy * r))) r -= 1
    radios.push(r)
  }
  const suaves = radios.map((_, i) => {
    let s = 0
    for (let j = -3; j <= 3; j++) s += radios[(i + j + pasos) % pasos]
    return s / 7
  })
  const z = (caja.min.z + caja.max.z) / 2 + tam.z * 0.25
  const aPunto = (px, py) => new v3(izq + (px / W) * (der - izq), abajo + (py / H) * (arriba - abajo), z)
  const loop = suaves.map((r, k) => {
    const a = Math.PI - (k / pasos) * Math.PI * 2
    return aPunto(sx + Math.cos(a) * r, sy + Math.sin(a) * r)
  })
  const mitad = pasos / 2
  const contorno = [loop.slice(0, mitad + 1), loop.slice(mitad).concat([loop[0]])]

  const chico = 4
  const w2 = W / chico
  const h2 = Math.floor(H / chico)
  const luz = new Float32Array(w2 * h2)
  for (let y = 0; y < h2; y++) for (let x = 0; x < w2; x++) {
    let s = 0
    for (let j = 0; j < chico; j++) for (let i = 0; i < chico; i++) {
      const o = ((y * chico + j) * W + x * chico + i) * 4
      s += alb[o] * 0.3 + alb[o + 1] * 0.59 + alb[o + 2] * 0.11
    }
    luz[y * w2 + x] = s / (chico * chico * 255)
  }
  const L = (x, y) => luz[Math.min(h2 - 1, Math.max(0, y)) * w2 + Math.min(w2 - 1, Math.max(0, x))]

  const lienzo = document.createElement('canvas')
  lienzo.width = W
  lienzo.height = H
  const g = lienzo.getContext('2d')
  const img = g.createImageData(W, H)
  const N = (x, y, c) => nor[(y * W + x) * 4 + c]
  for (let y = 2; y < H - 2; y++) for (let x = 2; x < W - 2; x++) {
    if (!en(x, y) || !en(x - 2, y) || !en(x + 2, y) || !en(x, y - 2) || !en(x, y + 2)) continue
    let dn = 0
    for (let c = 0; c < 3; c++) dn += Math.abs(N(x + 1, y, c) - N(x - 1, y, c)) + Math.abs(N(x, y + 1, c) - N(x, y - 1, c))
    dn /= 255
    const qx = Math.floor(x / chico)
    const qy = Math.floor(y / chico)
    const da = Math.abs(L(qx + 1, qy) - L(qx - 1, qy)) + Math.abs(L(qx, qy + 1) - L(qx, qy - 1))
    const fuerza = Math.max(Math.min(Math.max((dn - 0.45) / 0.5, 0), 1), Math.min(Math.max((da - 0.14) / 0.2, 0), 1))
    if (fuerza <= 0) continue
    const o = ((H - 1 - y) * W + x) * 4
    img.data[o] = 242
    img.data[o + 1] = 238
    img.data[o + 2] = 228
    img.data[o + 3] = fuerza * 220
  }
  g.putImageData(img, 0, 0)

  return {
    contorno,
    imagen: lienzo.toDataURL(),
    esquinas: [new v3(izq, arriba, z), new v3(der, abajo, z)]
  }
}

export function sacarTrazos(piezas, caja, calco, lazos) {
  const vs = []
  for (const m of piezas) {
    const pos = m.geometry.attributes.position
    for (let i = 0; i < pos.count; i++) vs.push(new v3().fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld))
  }
  const min = caja.min
  const max = caja.max
  const tam = caja.getSize(new v3())
  const cz = (min.z + max.z) / 2
  const hw = tam.z / 2
  const rel = p => [(p.x - min.x) / tam.x, (p.y - min.y) / tam.y, (p.z - cz) / hw]

  function tramos(filtro, clave, cuanto, nb = 64, eje = 0, k = 3) {
    const cajas = Array.from({ length: nb }, () => [])
    for (const p of vs) {
      const r = rel(p)
      if (!filtro(r)) continue
      cajas[Math.min(nb - 1, Math.max(0, Math.floor(r[eje] * nb)))].push(p)
    }
    const pts = cajas.filter(c => c.length).map(c => {
      c.sort((x, y) => clave(x) - clave(y))
      return c[Math.min(c.length - 1, Math.floor(cuanto * (c.length - 1)))]
    })
    return suavizar(pts, k)
  }

  const suela = tramos(r => Math.abs(r[1] - suelaY) < 0.03, p => p.z, 1, 56, 0, 3)
  const base = tramos(r => Math.abs(r[1] - 0.08) < 0.03, p => p.z, 1, 56, 0, 3)
  const uniones = lazos.filter(l => l.lado > 0).map(l => l.pts.filter((_, i) => l.ok[i])).map(p => suavizar(p.concat([p[0]]), 1))

  const cerca = (lista, x) => lista.reduce((a, b) => (Math.abs(b.x - x) < Math.abs(a.x - x) ? b : a))
  const sombra = []
  for (let k = 0; k < 22; k++) {
    const x = min.x + tam.x * (0.08 + k * 0.04)
    const a = cerca(suela, x)
    const b = cerca(base, x - tam.x * 0.025)
    sombra.push([a.clone().lerp(b, 0.15), a.clone().lerp(b, 0.85)])
  }

  const frente = max.z + 0.02
  const guias = [
    [new v3(min.x - tam.x * 0.2, min.y, frente), new v3(max.x + tam.x * 0.2, min.y, frente)],
    [new v3(min.x, min.y - tam.y * 0.15, frente), new v3(min.x, max.y + tam.y * 0.1, frente)],
    [new v3(max.x, min.y - tam.y * 0.15, frente), new v3(max.x, max.y + tam.y * 0.1, frente)]
  ]

  const lista = []
  guias.forEach((g, i) => lista.push({ pts: g, a: i * 0.03, b: 0.12 + i * 0.03, tipo: 'guia' }))
  lista.push({ pts: calco.contorno[0], a: 0.1, b: 0.38, tipo: 'linea' })
  lista.push({ pts: calco.contorno[1], a: 0.36, b: 0.5, tipo: 'linea base' })
  uniones.forEach((u, i) => lista.push({ pts: u, a: 0.82 + i * 0.025, b: 0.86 + i * 0.025, tipo: 'linea fina' }))
  sombra.forEach((s, i) => lista.push({ pts: s, a: 0.9 + i * 0.004, b: 0.93 + i * 0.004, tipo: 'sombra base' }))
  lista.detalle = { url: calco.imagen, esquinas: calco.esquinas, a: 0.5, b: 0.84 }
  const en = (fx, fy) => new v3(min.x + tam.x * fx, min.y + tam.y * fy, frente)
  lista.notas = [
    { punto: en(0.06, 0.3), texto: 'Punta redondeada', lado: -1, alto: 1, a: 0.42 },
    { punto: en(0.42, 0.62), texto: 'Capellada tejida', lado: -1, alto: -1, a: 0.56 },
    { punto: en(0.95, 0.55), texto: 'Talón reforzado', lado: 1, alto: -1, a: 0.7 },
    { punto: en(0.7, 0.12), texto: 'Suela de espuma', lado: 1, alto: 1, a: 0.84 }
  ]
  return lista
}

export function crearDibujo(svg) {
  let trazos = []
  const lapiz = document.createElementNS(ns, 'circle')
  lapiz.setAttribute('r', 3.5)
  lapiz.setAttribute('class', 'lapiz')
  const v = new v3()

  const foto = document.createElementNS(ns, 'image')
  foto.setAttribute('preserveAspectRatio', 'none')
  let detalle = null

  let notas = []
  function armar(lista) {
    svg.innerHTML = `<defs><filter id="grafito" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="2" seed="4" result="ruido"/><feDisplacementMap in="SourceGraphic" in2="ruido" scale="2.4" xChannelSelector="R" yChannelSelector="G"/></filter></defs>`
    detalle = lista.detalle
    foto.setAttribute('href', detalle.url)
    svg.appendChild(foto)
    trazos = lista.map(t => {
      const g = document.createElementNS(ns, 'g')
      g.setAttribute('class', t.tipo)
      const a = document.createElementNS(ns, 'path')
      const b = document.createElementNS(ns, 'path')
      b.setAttribute('class', 'doble')
      for (const p of [a, b]) {
        p.setAttribute('pathLength', 1)
        g.appendChild(p)
      }
      svg.appendChild(g)
      return { ...t, a: t.a, b: t.b, paths: [a, b] }
    })
    notas = (lista.notas || []).map(n => {
      const g = document.createElementNS(ns, 'g')
      g.setAttribute('class', 'anota')
      const linea = document.createElementNS(ns, 'polyline')
      linea.setAttribute('pathLength', 1)
      const marca = document.createElementNS(ns, 'circle')
      marca.setAttribute('r', 2.5)
      const texto = document.createElementNS(ns, 'text')
      texto.textContent = n.texto
      g.append(linea, marca, texto)
      svg.appendChild(g)
      return { ...n, g, linea, marca, texto }
    })
    svg.appendChild(lapiz)
  }

  function pintar(cam, giro, avance, w, h) {
    let punta = null
    const esq = detalle.esquinas.map(q => {
      v.copy(q).applyMatrix4(giro.matrixWorld).project(cam)
      return [((v.x + 1) / 2) * w, ((1 - v.y) / 2) * h]
    })
    const fw = esq[1][0] - esq[0][0]
    const fh = esq[1][1] - esq[0][1]
    foto.style.display = fw > 1 && fh > 1 ? '' : 'none'
    foto.setAttribute('x', esq[0][0])
    foto.setAttribute('y', esq[0][1])
    foto.setAttribute('width', Math.max(fw, 1))
    foto.setAttribute('height', Math.max(fh, 1))
    const pd = Math.min(Math.max((avance - detalle.a) / (detalle.b - detalle.a), 0), 1)
    foto.style.clipPath = `inset(0 ${(1 - pd) * 100}% 0 0)`
    if (pd > 0 && pd < 1) {
      punta = [esq[0][0] + fw * pd, esq[0][1] + fh * (0.5 + Math.sin(pd * 90) * 0.28)]
    }
    for (const t of trazos) {
      const p = Math.min(Math.max((avance - t.a) / (t.b - t.a), 0), 1)
      const pts = t.pts.map(q => {
        v.copy(q).applyMatrix4(giro.matrixWorld).project(cam)
        return [((v.x + 1) / 2) * w, ((1 - v.y) / 2) * h]
      })
      const d = 'M' + pts.map(([x, y]) => x.toFixed(1) + ' ' + y.toFixed(1)).join('L')
      for (const path of t.paths) {
        path.setAttribute('d', d)
        path.style.strokeDasharray = '1 1'
        path.style.strokeDashoffset = 1 - p
      }
      if (p > 0 && p < 1 && t.tipo !== 'guia') {
        const f = p * (pts.length - 1)
        const i = Math.floor(f)
        const j = Math.min(i + 1, pts.length - 1)
        punta = [pts[i][0] + (pts[j][0] - pts[i][0]) * (f - i), pts[i][1] + (pts[j][1] - pts[i][1]) * (f - i)]
      }
    }
    const angosta = w < 700
    for (const n of notas) {
      const p = Math.min(Math.max((avance - n.a) / 0.12, 0), 1)
      n.g.style.opacity = p > 0 ? 1 : 0
      if (p <= 0) continue
      v.copy(n.punto).applyMatrix4(giro.matrixWorld).project(cam)
      const x = ((v.x + 1) / 2) * w
      const y = ((1 - v.y) / 2) * h
      const cx = x + n.lado * (angosta ? 12 : 32)
      const cy = y + n.alto * (angosta ? 52 : 46)
      const largoTexto = angosta ? 70 : 120
      const fx = Math.max(8, Math.min(w - 8, cx + n.lado * largoTexto))
      n.linea.setAttribute('points', `${x},${y} ${cx},${cy} ${fx},${cy}`)
      n.linea.style.strokeDasharray = '1 1'
      n.linea.style.strokeDashoffset = 1 - Math.min(p * 1.6, 1)
      n.marca.setAttribute('cx', x)
      n.marca.setAttribute('cy', y)
      n.texto.setAttribute('x', n.lado < 0 ? Math.max(8, fx) : fx)
      n.texto.setAttribute('y', cy - 7)
      n.texto.setAttribute('text-anchor', n.lado < 0 ? 'start' : 'end')
      n.texto.style.opacity = Math.max(0, p * 2 - 1)
    }
    lapiz.style.opacity = punta ? 1 : 0
    if (punta) {
      lapiz.setAttribute('cx', punta[0])
      lapiz.setAttribute('cy', punta[1])
    }
  }

  return { armar, pintar }
}
