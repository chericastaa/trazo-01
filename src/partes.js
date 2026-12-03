import * as THREE from 'three'

export const grupos = 5

export const glsl = `
  vec3 abierto(float g, float lado) {
    if (g < 0.5) return vec3(0.0, 0.75, 0.0);
    if (g < 1.5) return vec3(0.0, 0.1, 0.0);
    if (g < 2.5) return vec3(0.0, 0.75, lado * 0.6);
    if (g < 3.5) return vec3(0.0, 1.35, 0.0);
    return vec3(0.0, 1.75, 0.0);
  }

  float avance(float g, float arma) {
    return clamp((arma * 5.0 - g) * 1.4, 0.0, 1.0);
  }

  vec3 desplazo(float g, float lado, float p, float junta, float t) {
    float caida = pow(1.0 - p, 2.0) * step(0.001, p);
    float sube = g > 0.5 && g < 1.5 ? -1.0 : 1.0;
    vec3 vaiven = vec3(sin(t * 1.1 + g * 1.7 + lado) * 0.025, sin(t * 0.8 + g * 2.3) * 0.045, 0.0) * p;
    return (abierto(g, lado) + vaiven) * (1.0 - junta) + vec3(0.0, sube * caida * 0.7, 0.0);
  }
`

const abiertoJs = [[0, 0.75, 0], [0, 0.1, 0], [0, 0.75, 0.6], [0, 1.35, 0], [0, 1.75, 0]]

export function avanceJs(g, arma) {
  return Math.min(1, Math.max(0, (arma * 5 - g) * 1.4))
}

export function desplazoJs(g, lado, p, junta, t, v) {
  const a = abiertoJs[g]
  const caida = p > 0.001 ? (1 - p) ** 2 : 0
  const sube = g === 1 ? -1 : 1
  const x = a[0] + Math.sin(t * 1.1 + g * 1.7 + lado) * 0.025 * p
  const y = a[1] + Math.sin(t * 0.8 + g * 2.3) * 0.045 * p
  const z = g === 2 ? a[2] * lado : a[2]
  return v.set(x * (1 - junta), y * (1 - junta) + sube * caida * 0.7, z * (1 - junta))
}

function unir(geo) {
  const pos = geo.attributes.position
  const idx = geo.index ? geo.index.array : Array.from({ length: pos.count }, (_, i) => i)
  const clave = new Map()
  const mid = new Int32Array(pos.count)
  const uno = []
  for (let i = 0; i < pos.count; i++) {
    const k = `${pos.getX(i).toFixed(5)},${pos.getY(i).toFixed(5)},${pos.getZ(i).toFixed(5)}`
    let m = clave.get(k)
    if (m === undefined) {
      m = uno.length
      clave.set(k, m)
      uno.push(i)
    }
    mid[i] = m
  }
  const padre = Int32Array.from({ length: uno.length }, (_, i) => i)
  const raiz = x => {
    while (padre[x] !== x) {
      padre[x] = padre[padre[x]]
      x = padre[x]
    }
    return x
  }
  for (let t = 0; t < idx.length; t += 3) {
    const a = raiz(mid[idx[t]])
    padre[raiz(mid[idx[t + 1]])] = a
    padre[raiz(mid[idx[t + 2]])] = a
  }
  return { idx, mid, uno, raiz }
}

const vueltas = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]]

function contorno(tris, lado) {
  const celda = 0.006
  const caja = new THREE.Box2()
  for (const t of tris) for (const p of t) caja.expandByPoint(new THREE.Vector2(p.x, p.y))
  const w = Math.ceil((caja.max.x - caja.min.x) / celda) + 3
  const h = Math.ceil((caja.max.y - caja.min.y) / celda) + 3
  const x0 = caja.min.x - celda
  const y0 = caja.min.y - celda
  let mapa = new Uint8Array(w * h)
  for (const [a, b, c] of tris) {
    const d = (b.x - a.x) * (c.y - a.y) - (c.x - a.x) * (b.y - a.y)
    if (Math.abs(d) < 1e-9) continue
    const i0 = Math.floor((Math.min(a.x, b.x, c.x) - x0) / celda)
    const i1 = Math.ceil((Math.max(a.x, b.x, c.x) - x0) / celda)
    const j0 = Math.floor((Math.min(a.y, b.y, c.y) - y0) / celda)
    const j1 = Math.ceil((Math.max(a.y, b.y, c.y) - y0) / celda)
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const px = x0 + (i + 0.5) * celda
        const py = y0 + (j + 0.5) * celda
        const u = ((b.x - px) * (c.y - py) - (c.x - px) * (b.y - py)) / d
        const v = ((c.x - px) * (a.y - py) - (a.x - px) * (c.y - py)) / d
        if (u >= -0.02 && v >= -0.02 && u + v <= 1.02) mapa[j * w + i] = 1
      }
    }
  }
  for (let paso = 0; paso < 4; paso++) {
    const otro = new Uint8Array(w * h)
    for (let j = 1; j < h - 1; j++) {
      for (let i = 1; i < w - 1; i++) {
        const k = j * w + i
        otro[k] = mapa[k] && mapa[k - 1] && mapa[k + 1] && mapa[k - w] && mapa[k + w] ? 1 : 0
      }
    }
    mapa = otro
  }
  const lleno = (i, j) => i >= 0 && j >= 0 && i < w && j < h && mapa[j * w + i] === 1
  let inicio = -1
  for (let k = 0; k < w * h; k++) if (mapa[k]) { inicio = k; break }
  if (inicio < 0) return []
  const sx = inicio % w
  const sy = Math.floor(inicio / w)
  let cx = sx
  let cy = sy
  let atras = 4
  const camino = [[cx, cy]]
  for (let n = 0; n < 40000; n++) {
    let hallado = -1
    for (let k = 1; k <= 8; k++) {
      const di = (atras + k) % 8
      if (lleno(cx + vueltas[di][0], cy + vueltas[di][1])) {
        hallado = di
        break
      }
    }
    if (hallado < 0) break
    const prev = vueltas[(hallado + 7) % 8]
    const bx = cx + prev[0]
    const by = cy + prev[1]
    cx += vueltas[hallado][0]
    cy += vueltas[hallado][1]
    atras = vueltas.findIndex(([dx, dy]) => dx === bx - cx && dy === by - cy)
    if (cx === sx && cy === sy) break
    camino.push([cx, cy])
  }
  const n = camino.length
  const suave = camino.map((_, i) => {
    let x = 0
    let y = 0
    for (let k = -4; k <= 4; k++) {
      const q = camino[(i + k + n) % n]
      x += q[0]
      y += q[1]
    }
    return new THREE.Vector2(x0 + (x / 9 + 0.5) * celda, y0 + (y / 9 + 0.5) * celda)
  })
  const salida = [suave[0]]
  let resto = 0
  for (let i = 1; i <= n; i++) {
    const a = suave[i - 1]
    const b = suave[i % n]
    let tramo = a.distanceTo(b)
    let desde = a.clone()
    while (resto + tramo >= 0.045) {
      const f = (0.045 - resto) / tramo
      desde = desde.clone().lerp(b, f)
      salida.push(desde)
      tramo -= 0.045 - resto
      resto = 0
    }
    resto += tramo
  }
  return salida
}

export function separar(malla) {
  const geo = malla.geometry
  const pos = geo.attributes.position
  const { idx, mid, uno, raiz } = unir(geo)
  const datos = new Map()
  for (let m = 0; m < uno.length; m++) {
    const r = raiz(m)
    let d = datos.get(r)
    if (!d) {
      d = { n: 0, min: new THREE.Vector3(Infinity, Infinity, Infinity), max: new THREE.Vector3(-Infinity, -Infinity, -Infinity) }
      datos.set(r, d)
    }
    const p = new THREE.Vector3().fromBufferAttribute(pos, uno[m])
    d.n++
    d.min.min(p)
    d.max.max(p)
  }
  let mayor = null
  for (const [r, d] of datos) if (!mayor || d.n > datos.get(mayor).n) mayor = r
  const resto = malla.matrixWorld
  for (const [r, d] of datos) {
    const c = d.min.clone().add(d.max).multiplyScalar(0.5)
    const alto = d.max.y - d.min.y
    if (r === mayor) d.g = 0
    else if (d.max.y < -0.2) d.g = 1
    else if (c.x < -0.6 || (Math.abs(c.z) > 0.2 && alto > 0.18)) d.g = 2
    else if (alto > 0.45) d.g = 3
    else d.g = 4
    d.lado = Math.sign(c.clone().applyMatrix4(resto).z - new THREE.Vector3().setFromMatrixPosition(resto).z) || 1
  }
  const grupo = new Float32Array(pos.count)
  const lado = new Float32Array(pos.count)
  for (let i = 0; i < pos.count; i++) {
    const d = datos.get(raiz(mid[i]))
    grupo[i] = d.g
    lado[i] = d.lado
  }
  geo.setAttribute('aGrupo', new THREE.BufferAttribute(grupo, 1))
  geo.setAttribute('aLado', new THREE.BufferAttribute(lado, 1))

  const centros = []
  for (const [, d] of datos) {
    let c = centros.find(x => x.g === d.g && x.lado === (d.g === 2 ? d.lado : 1))
    if (!c) {
      c = { g: d.g, lado: d.g === 2 ? d.lado : 1, caja: new THREE.Box3() }
      centros.push(c)
    }
    c.caja.expandByPoint(d.min.clone().applyMatrix4(resto))
    c.caja.expandByPoint(d.max.clone().applyMatrix4(resto))
  }
  for (const c of centros) {
    c.punto = c.caja.getCenter(new THREE.Vector3())
    if (c.g === 0) c.punto.y = c.caja.max.y - (c.caja.max.y - c.caja.min.y) * 0.3
    if (c.g === 1) c.punto.x = c.caja.min.x + (c.caja.max.x - c.caja.min.x) * 0.25
  }

  const tris = new Map()
  const v = () => new THREE.Vector3()
  for (let t = 0; t < idx.length; t += 3) {
    const r = raiz(mid[idx[t]])
    if (datos.get(r).g !== 2) continue
    if (!tris.has(r)) tris.set(r, [])
    tris.get(r).push([0, 1, 2].map(k => v().fromBufferAttribute(pos, idx[t + k]).applyMatrix4(resto)))
  }
  const rayo = new THREE.Raycaster()
  const nm = new THREE.Matrix3().getNormalMatrix(resto)
  const lazos = []
  for (const [r, lista] of tris) {
    const d = datos.get(r)
    const plano = contorno(lista, d.lado)
    if (plano.length < 6) continue
    const pts = []
    const nor = []
    const ok = []
    for (const q of plano) {
      rayo.set(new THREE.Vector3(q.x, q.y, d.lado * 5), new THREE.Vector3(0, 0, -d.lado))
      const hit = rayo.intersectObject(malla, false)[0]
      const bien = !!hit && raiz(mid[hit.face.a]) === r
      const n = bien ? hit.face.normal.clone().applyMatrix3(nm).normalize() : new THREE.Vector3(0, 0, d.lado)
      pts.push(bien ? hit.point.clone().addScaledVector(n, 0.004) : new THREE.Vector3(q.x, q.y, 0))
      nor.push(n)
      ok.push(bien)
    }
    if (ok.filter(Boolean).length < 6) continue
    lazos.push({ lado: d.lado, pts, nor, ok, x: d.min.clone().applyMatrix4(resto).x })
  }
  lazos.sort((a, b) => b.lado - a.lado || a.x - b.x)
  return { lazos, centros }
}

export function crearPuntadas(lazos) {
  const items = []
  const cercanos = lazos.filter(l => l.lado > 0)
  const totalCerca = cercanos.reduce((s, l) => s + l.pts.length, 0) || 1
  let antes = 0
  for (const l of lazos) {
    const n = l.pts.length
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n
      if (!l.ok[i] || !l.ok[j]) continue
      const a = l.pts[i]
      const b = l.pts[j]
      const largo = a.distanceTo(b)
      if (largo > 0.09) continue
      const dir = b.clone().sub(a).normalize()
      const centro = a.clone().lerp(b, 0.5)
      const nor = l.nor[i].clone().add(l.nor[j]).normalize()
      const t = l.lado > 0 ? (antes + i) / totalCerca : i / n
      items.push({ centro, dir, nor, t, cerca: l.lado > 0, largo: largo * 0.62 })
    }
    if (l.lado > 0) antes += n
  }
  items.sort((a, b) => a.t - b.t)
  const mat = new THREE.MeshStandardMaterial({ color: 0xff5a2a, roughness: 0.55, emissive: 0xff3a10, emissiveIntensity: 0.5 })
  const geo = new THREE.CapsuleGeometry(0.5, 1, 3, 6)
  geo.rotateZ(Math.PI / 2)
  geo.scale(0.5, 1, 1)
  const malla = new THREE.InstancedMesh(geo, mat, Math.max(items.length, 1))
  malla.frustumCulled = false
  const m = new THREE.Matrix4()
  const base = new THREE.Matrix4()
  const escala = new THREE.Vector3()
  items.forEach(it => {
    const y = it.nor.clone().sub(it.dir.clone().multiplyScalar(it.nor.dot(it.dir))).normalize()
    const z = new THREE.Vector3().crossVectors(it.dir, y)
    base.makeBasis(it.dir, y, z)
    it.q = new THREE.Quaternion().setFromRotationMatrix(base)
  })
  const ventana = 6 / Math.max(items.length, 1)
  const lleno = i => {
    escala.set(items[i].largo, 0.009, 0.009)
    m.compose(items[i].centro, items[i].q, escala)
    malla.setMatrixAt(i, m)
  }
  items.forEach((_, i) => lleno(i))
  const tocadas = new Set()
  malla.count = 0
  return {
    malla,
    mostrar(p) {
      let lo = 0
      let hi = items.length
      while (lo < hi) {
        const md = (lo + hi) >> 1
        if (items[md].t <= p) lo = md + 1
        else hi = md
      }
      malla.count = lo
      const desde = Math.max(0, lo - 12)
      for (const i of tocadas) {
        if (i >= desde && i < lo) continue
        lleno(i)
        tocadas.delete(i)
      }
      for (let i = desde; i < lo; i++) {
        tocadas.add(i)
        const it = items[i]
        const k = Math.min(1, (p - it.t) / ventana)
        const pop = k < 1 ? Math.sin(k * Math.PI) * 0.6 + k : 1
        escala.set(it.largo * Math.min(1, k * 1.5), 0.009 * pop, 0.009 * pop)
        m.compose(it.centro, it.q, escala)
        malla.setMatrixAt(i, m)
      }
      malla.instanceMatrix.needsUpdate = true
      let previo = null
      for (let i = lo - 1; i >= 0; i--) {
        if (!items[i].cerca) continue
        if (!previo) previo = items[i]
        else return { it: previo, antes: items[i] }
      }
      return previo ? { it: previo, antes: previo } : null
    }
  }
}
