import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { DecalGeometry } from 'three/examples/jsm/geometries/DecalGeometry.js'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { vertice, fragmento, color } from './tinta.js'
import { sacarTrazos, crearDibujo, calcar } from './trazos.js'
import { crearCine } from './cine.js'
import { separar, crearPuntadas, avanceJs, desplazoJs } from './partes.js'

const largo = 3.2
const piso = -0.8

function blanquear(img) {
  const c = document.createElement('canvas')
  const k = 512 / Math.max(img.width, img.height)
  c.width = Math.round(img.width * k)
  c.height = Math.round(img.height * k)
  const g = c.getContext('2d')
  g.drawImage(img, 0, 0, c.width, c.height)
  g.globalCompositeOperation = 'source-in'
  g.fillStyle = '#ffffff'
  g.fillRect(0, 0, c.width, c.height)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return { t, prop: c.width / c.height }
}

function crearGrava() {
  const c = document.createElement('canvas')
  c.width = c.height = 1024
  const g = c.getContext('2d')
  g.fillStyle = '#07090c'
  g.fillRect(0, 0, 1024, 1024)
  for (let i = 0; i < 9000; i++) {
    const x = Math.random() * 1024
    const y = Math.random() * 1024
    const r = 2 + Math.random() ** 3 * 14
    const l = 10 + Math.random() * 34
    g.fillStyle = `rgb(${l},${l + 4},${l + 10})`
    g.beginPath()
    g.ellipse(x, y, r, r * (0.5 + Math.random() * 0.5), Math.random() * 3, 0, Math.PI * 2)
    g.fill()
    g.fillStyle = `rgba(150,185,230,${0.03 + Math.random() * 0.08})`
    g.beginPath()
    g.ellipse(x - r * 0.3, y - r * 0.3, r * 0.4, r * 0.25, 0, 0, Math.PI * 2)
    g.fill()
  }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(8, 8)
  t.anisotropy = 8
  const a = document.createElement('canvas')
  a.width = a.height = 256
  const ga = a.getContext('2d')
  const grad = ga.createRadialGradient(128, 128, 10, 128, 128, 128)
  grad.addColorStop(0, '#fff')
  grad.addColorStop(0.45, '#888')
  grad.addColorStop(1, '#000')
  ga.fillStyle = grad
  ga.fillRect(0, 0, 256, 256)
  return new THREE.MeshStandardMaterial({
    map: t, bumpMap: t, bumpScale: 3, roughness: 0.9, metalness: 0.05, color: 0xb4c0d0,
    alphaMap: new THREE.CanvasTexture(a), transparent: true, opacity: 0, depthWrite: false
  })
}

function crearFondo() {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 512
  const g = c.getContext('2d')
  const grad = g.createRadialGradient(256, 210, 10, 256, 256, 380)
  grad.addColorStop(0, '#1a2738')
  grad.addColorStop(0.45, '#0b121c')
  grad.addColorStop(1, '#04060a')
  g.fillStyle = grad
  g.fillRect(0, 0, 512, 512)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

function crearRocas() {
  const geo = new THREE.IcosahedronGeometry(1, 1)
  const p = geo.attributes.position
  for (let i = 0; i < p.count; i++) {
    const k = 0.75 + Math.random() * 0.5
    p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k)
  }
  geo.computeVertexNormals()
  const mat = new THREE.MeshStandardMaterial({
    color: 0x2b3038, roughness: 0.7, metalness: 0.15, flatShading: true, transparent: true, opacity: 0
  })
  const total = 2400
  const rocas = new THREE.InstancedMesh(geo, mat, total)
  const m = new THREE.Matrix4()
  const q = new THREE.Quaternion()
  const e = new THREE.Euler()
  for (let i = 0; i < total; i++) {
    const r = Math.sqrt(Math.random()) * 9
    const a = Math.random() * Math.PI * 2
    const s = 0.03 + Math.random() ** 2 * 0.12
    e.set(Math.random() * 3, Math.random() * 3, Math.random() * 3)
    q.setFromEuler(e)
    m.compose(
      new THREE.Vector3(Math.cos(a) * r, piso - s * 0.35, Math.sin(a) * r * 0.8),
      q,
      new THREE.Vector3(s, s * 0.6, s * (0.8 + Math.random() * 0.4))
    )
    rocas.setMatrixAt(i, m)
  }
  rocas.receiveShadow = true
  return rocas
}

function crearBokeh() {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const g = c.getContext('2d')
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  grad.addColorStop(0, 'rgba(255,255,255,0.9)')
  grad.addColorStop(0.55, 'rgba(255,255,255,0.55)')
  grad.addColorStop(0.8, 'rgba(255,255,255,0.15)')
  grad.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = grad
  g.fillRect(0, 0, 128, 128)
  const t = new THREE.CanvasTexture(c)
  const grupo = new THREE.Group()
  const tonos = [0x9fc4ff, 0xd8e6ff, 0x6f9ad8, 0xffb48a]
  for (let i = 0; i < 46; i++) {
    const m = new THREE.SpriteMaterial({
      map: t, color: tonos[i % 4], transparent: true, depthWrite: false, fog: false,
      blending: THREE.AdditiveBlending
    })
    const s = new THREE.Sprite(m)
    const k = 0.3 + Math.random() * 1.3
    s.scale.set(k, k, 1)
    s.position.set((Math.random() - 0.5) * 26, (Math.random() - 0.25) * 9, -6 - Math.random() * 12)
    s.userData = { y: s.position.y, f: Math.random() * 6, o: 0.05 + Math.random() * 0.16 }
    m.opacity = s.userData.o
    grupo.add(s)
  }
  return grupo
}

function crearAro() {
  const c = document.createElement('canvas')
  c.width = c.height = 512
  const g = c.getContext('2d')
  const halo = g.createRadialGradient(256, 256, 120, 256, 256, 256)
  halo.addColorStop(0, 'rgba(255,90,42,0)')
  halo.addColorStop(0.78, 'rgba(255,90,42,0.35)')
  halo.addColorStop(0.86, 'rgba(255,140,90,1)')
  halo.addColorStop(0.9, 'rgba(255,90,42,0.3)')
  halo.addColorStop(1, 'rgba(255,90,42,0)')
  g.fillStyle = halo
  g.fillRect(0, 0, 512, 512)
  const centro = g.createRadialGradient(256, 256, 0, 256, 256, 200)
  centro.addColorStop(0, 'rgba(255,120,70,0.22)')
  centro.addColorStop(1, 'rgba(255,120,70,0)')
  g.fillStyle = centro
  g.fillRect(0, 0, 512, 512)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  const aro = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })
  )
  aro.rotation.x = -Math.PI / 2
  aro.position.y = piso + 0.012
  aro.renderOrder = 2
  return aro
}

function encajar(obj) {
  obj.updateMatrixWorld(true)
  const caja = new THREE.Box3().setFromObject(obj)
  const tam = caja.getSize(new THREE.Vector3())
  if (tam.z > tam.x) obj.rotation.y += Math.PI / 2
  obj.updateMatrixWorld(true)
  caja.setFromObject(obj)
  caja.getSize(tam)
  obj.scale.multiplyScalar(largo / tam.x)
  obj.updateMatrixWorld(true)
  caja.setFromObject(obj)
  const centro = caja.getCenter(new THREE.Vector3())
  obj.position.x -= centro.x
  obj.position.z -= centro.z
  obj.position.y += piso - caja.min.y
  obj.updateMatrixWorld(true)
  return caja.setFromObject(obj)
}

function pintar(mat, u) {
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, u)
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\n' + vertice.cabeza)
      .replace('#include <project_vertex>', vertice.cuerpo + '\n#include <project_vertex>')
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\n' + fragmento.cabeza)
      .replace('#include <map_fragment>', '#include <map_fragment>\n' + color)
      .replace('#include <dithering_fragment>', '#include <dithering_fragment>\n' + fragmento.cuerpo)
  }
  mat.customProgramCacheKey = () => 'tinta'
}

export function crearEscena(lienzo, svg, estado, logoUrl) {
  const dibujo = crearDibujo(svg)
  const render = new THREE.WebGLRenderer({ canvas: lienzo, antialias: true, alpha: true })
  render.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  render.toneMapping = THREE.ACESFilmicToneMapping
  render.toneMappingExposure = 1.05
  render.shadowMap.enabled = true
  render.shadowMap.type = THREE.PCFSoftShadowMap

  const escena = new THREE.Scene()
  escena.background = crearFondo()
  escena.fog = new THREE.Fog(0x070b12, 9, 22)
  const pmrem = new THREE.PMREMGenerator(render)
  escena.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
  escena.environmentIntensity = 0.6

  const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 100)
  const meta = new THREE.Vector3()
  const mira = new THREE.Vector3()
  const miraSuave = new THREE.Vector3()

  const luz = new THREE.DirectionalLight(0xfff1e4, 2.6)
  luz.position.set(2.5, 6, 5)
  luz.castShadow = true
  luz.shadow.mapSize.set(2048, 2048)
  luz.shadow.radius = 6
  Object.assign(luz.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4 })
  const calida = new THREE.DirectionalLight(0xff7a45, 2.2)
  calida.position.set(-5, 1.5, -3)
  const fria = new THREE.DirectionalLight(0x8fc2ff, 4.5)
  fria.position.set(4, 2.5, -6)
  const borde = new THREE.SpotLight(0xbfdcff, 40, 20, 0.5, 0.6)
  borde.position.set(-2, 4, -5)
  escena.add(luz, calida, fria, borde, new THREE.HemisphereLight(0x33507a, 0x080a0e, 0.5))

  const sombra = new THREE.ShadowMaterial({ opacity: 0 })
  const suelo = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), sombra)
  suelo.rotation.x = -Math.PI / 2
  suelo.position.y = piso + 0.005
  suelo.receiveShadow = true
  const grava = crearGrava()
  const piedras = new THREE.Mesh(new THREE.CircleGeometry(20, 96), grava)
  piedras.rotation.x = -Math.PI / 2
  piedras.position.y = piso
  piedras.receiveShadow = true
  const rocas = crearRocas()
  escena.add(piedras, rocas, suelo)

  const giro = new THREE.Group()
  escena.add(giro)

  const u = {
    uArma: { value: 0 },
    uJunta: { value: 0 },
    uTiempo: { value: 0 }
  }

  const piezas = []
  const logos = []
  let caja = null
  let altoMedio = 0

  const aguja = new THREE.Group()
  const acero = new THREE.MeshStandardMaterial({ color: 0xdddddd, metalness: 1, roughness: 0.25 })
  const cuerpoAguja = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.0015, 0.46, 12), acero)
  cuerpoAguja.position.y = 0.23
  const ojoAguja = new THREE.Mesh(new THREE.TorusGeometry(0.009, 0.0025, 6, 16), acero)
  ojoAguja.position.y = 0.43
  ojoAguja.scale.set(0.6, 1.6, 1)
  aguja.add(cuerpoAguja, ojoAguja)
  aguja.visible = false
  const hiloMat = new THREE.MeshStandardMaterial({ color: 0xff5a2a, roughness: 0.6, emissive: 0xff3a10, emissiveIntensity: 0.35 })
  const hilo = new THREE.Mesh(new THREE.BufferGeometry(), hiloMat)
  hilo.visible = false
  giro.add(aguja, hilo)

  const rayo = new THREE.Raycaster()

  const nombres = ['Capellada', 'Suela', 'Refuerzo', 'Lengüeta', 'Cordones']
  const lados = [1, -1, 1, -1, 1]
  const capa = document.createElement('div')
  capa.className = 'notas'
  const trazo = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  capa.appendChild(trazo)
  lienzo.parentElement.appendChild(capa)
  const notas = []
  function crearNota(texto, c) {
    const caja = document.createElement('span')
    caja.className = 'nota'
    caja.textContent = texto
    capa.appendChild(caja)
    const linea = document.createElementNS('http://www.w3.org/2000/svg', 'polyline')
    const punto = document.createElementNS('http://www.w3.org/2000/svg', 'circle')
    punto.setAttribute('r', 3)
    trazo.append(linea, punto)
    return { c, caja, linea, punto, ancho: 0 }
  }
  const sitio = new THREE.Vector3()
  const corrido = new THREE.Vector3()
  function moverNotas(t, w, h) {
    const angosta = w < 700
    for (const n of notas) {
      const av = avanceJs(n.c.g, estado.arma)
      const alfa = Math.min(1, Math.max(0, (av - 0.75) * 4)) * Math.min(1, Math.max(0, capas * 1.6 - 0.6))
      n.caja.style.opacity = n.linea.style.opacity = n.punto.style.opacity = alfa
      if (alfa <= 0) continue
      desplazoJs(n.c.g, n.c.lado, av, estado.junta, t, corrido).multiplyScalar(0.8)
      sitio.copy(n.c.punto).add(corrido)
      giro.localToWorld(sitio).project(cam)
      const x = (sitio.x * 0.5 + 0.5) * w
      const y = (-sitio.y * 0.5 + 0.5) * h
      if (!n.ancho) n.ancho = n.caja.offsetWidth
      const lado = lados[n.c.g]
      const tramo = angosta ? 26 : 70
      const codo = [x + lado * tramo * 0.6, y - tramo * 0.6]
      let bx = codo[0] + lado * tramo * 0.5
      if (lado < 0) bx -= n.ancho
      bx = Math.max(10, Math.min(w - n.ancho - 10, bx))
      const fin = lado > 0 ? bx : bx + n.ancho
      n.caja.style.transform = `translate(${bx}px, ${codo[1] - 14}px)`
      n.linea.setAttribute('points', `${x},${y} ${codo[0]},${codo[1]} ${fin},${codo[1]}`)
      n.punto.setAttribute('cx', x)
      n.punto.setAttribute('cy', y)
    }
  }

  let puntadas = null
  const tinte = new THREE.Color()
  const fuego = new THREE.Color(0xff5a2a)
  const oscuro = new THREE.Color(0x2a1610)

  const arriba = new THREE.Vector3(0, 1, 0)
  const ojo = new THREE.Vector3()
  const salida = new THREE.Vector3()
  function coser(p, t) {
    if (!puntadas) return
    puntadas.malla.material.color.copy(tinte.copy(fuego).lerp(oscuro, estado.fin))
    puntadas.malla.material.emissiveIntensity = 0.5 * (1 - estado.fin)
    const r = p > 0 ? puntadas.mostrar(p) : (puntadas.malla.count = 0, null)
    if (!r || p >= 1) {
      aguja.visible = hilo.visible = false
      return
    }
    const { it } = r
    const fase = Math.sin(t * 7) * 0.5 + 0.5
    const eje = it.nor.clone().addScaledVector(it.dir, -0.35).add(new THREE.Vector3(0, 0.25, 0)).normalize()
    salida.copy(it.centro).addScaledVector(it.dir, 0.016)
    aguja.position.copy(salida).addScaledVector(eje, fase * 0.16 - 0.03)
    aguja.quaternion.setFromUnitVectors(arriba, eje)
    ojo.copy(eje).multiplyScalar(0.43).add(aguja.position)
    const curva = new THREE.CatmullRomCurve3([
      salida,
      salida.clone().addScaledVector(it.nor, 0.03 + fase * 0.04).addScaledVector(it.dir, 0.03),
      ojo.clone().addScaledVector(eje, -0.12).addScaledVector(it.dir, 0.06),
      ojo,
      ojo.clone().add(new THREE.Vector3(0.05, -0.12 - fase * 0.04, 0.06))
    ])
    hilo.geometry.dispose()
    hilo.geometry = new THREE.TubeGeometry(curva, 48, 0.0028, 5, false)
    aguja.visible = hilo.visible = true
  }

  function ponerLogo(malla) {
    if (!logoUrl) return
    const img = new Image()
    img.onload = () => {
      const { t, prop } = blanquear(img)
      const tam = caja.getSize(new THREE.Vector3())
      const w = tam.x * 0.26
      const h = Math.min(w / prop, tam.y * 0.2)
      const mat = new THREE.MeshStandardMaterial({
        map: t, transparent: true, opacity: 0, roughness: 0.4, depthWrite: false,
        polygonOffset: true, polygonOffsetFactor: -4
      })
      const guardado = giro.rotation.clone()
      const altura = giro.position.y
      giro.rotation.set(0, 0, 0)
      giro.position.y = 0
      giro.updateMatrixWorld(true)
      for (const lado of [1, -1]) {
        const origen = new THREE.Vector3(caja.min.x + tam.x * 0.6, caja.min.y + tam.y * 0.42, lado * 10)
        rayo.set(origen, new THREE.Vector3(0, 0, -lado))
        const hit = rayo.intersectObject(malla, false)[0]
        if (!hit) continue
        const ayuda = new THREE.Object3D()
        ayuda.position.copy(hit.point)
        ayuda.lookAt(hit.point.clone().add(new THREE.Vector3(0, 0, lado)))
        ayuda.rotateZ(lado * 0.12)
        const geo = new DecalGeometry(malla, hit.point, ayuda.rotation, new THREE.Vector3(w, h, 0.6))
        const m = new THREE.Mesh(geo, mat)
        giro.add(m)
        logos.push(m)
      }
      giro.rotation.copy(guardado)
      giro.position.y = altura
    }
    img.src = logoUrl
  }

  new GLTFLoader().load(import.meta.env.BASE_URL + 'zapa.glb', g => {
    const obj = g.scene
    obj.rotation.y = Math.PI
    const guardado = giro.rotation.clone()
    giro.rotation.set(0, 0, 0)
    giro.updateMatrixWorld(true)
    giro.add(obj)
    caja = encajar(obj)
    altoMedio = (caja.min.y + caja.max.y) / 2
    const lazos = []
    obj.traverse(o => {
      if (!o.isMesh) return
      o.castShadow = true
      o.receiveShadow = true
      o.material = o.material.clone()
      const propio = {
        ...u,
        uRest: { value: new THREE.Matrix4().copy(o.matrixWorld) },
        uAlza: { value: 0.8 }
      }
      pintar(o.material, propio)
      const sep = separar(o)
      lazos.push(...sep.lazos)
      for (const c of sep.centros) {
        const n = nombres[c.g]
        if (c.lado > 0 && n) notas.push(crearNota(n, c))
      }
      piezas.push(o)
    })
    puntadas = crearPuntadas(lazos)
    giro.add(puntadas.malla)
    dibujo.armar(sacarTrazos(piezas, caja, calcar(render, obj, piezas, caja), lazos))
    giro.rotation.copy(guardado)
    if (piezas[0]) ponerLogo(piezas[0])
  })

  let libre = false
  let extra = 0
  let vel = 0
  let incl = 0
  let arrastre = null

  window.addEventListener('pointerdown', e => {
    if (!libre || e.target.closest('button')) return
    arrastre = { x: e.clientX, y: e.clientY }
    vel = 0
  })
  window.addEventListener('pointermove', e => {
    if (!arrastre) return
    const dx = e.clientX - arrastre.x
    const dy = e.clientY - arrastre.y
    arrastre = { x: e.clientX, y: e.clientY }
    vel = dx * 0.012
    extra += vel
    incl = Math.max(-0.45, Math.min(0.45, incl + dy * 0.006))
  })
  const soltar = () => (arrastre = null)
  window.addEventListener('pointerup', soltar)
  window.addEventListener('pointercancel', soltar)

  function medir() {
    const w = lienzo.clientWidth
    const h = lienzo.clientHeight
    if (!w || !h) return
    render.setSize(w, h, false)
    cine.medir(w, h, render.getPixelRatio())
    cam.aspect = w / h
    cam.updateProjectionMatrix()
  }
  const cine = crearCine(render, escena, cam)
  new ResizeObserver(medir).observe(lienzo)
  medir()

  function encuadre() {
    const t = Math.tan((cam.fov * Math.PI) / 360)
    const ancha = cam.aspect > 1.1
    const parte = ancha ? 0.5 : 0.86
    const d = largo / (parte * 2 * t * cam.aspect)
    const visW = 2 * d * t * cam.aspect
    const visH = 2 * d * t
    const dy = libre ? 0 : ancha ? -visH * 0.13 : -visH * 0.17
    return { d, dy, ancha }
  }

  const aro = crearAro()
  escena.add(aro)
  const polvo = crearBokeh()
  escena.add(polvo)
  const reloj = new THREE.Clock()

  let px = 0
  let py = 0
  let mx = 0
  let my = 0
  window.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return
    mx = e.clientX / window.innerWidth - 0.5
    my = e.clientY / window.innerHeight - 0.5
  })

  let ang = 0
  let capas = 0
  let cerca = 0
  let heroe = 0
  let alto = 0
  const punta = new THREE.Vector3()
  const lejos = new THREE.Vector3()
  render.setAnimationLoop(() => {
    u.uArma.value = estado.arma
    u.uJunta.value = estado.junta
    const tiempo = reloj.getElapsedTime()
    u.uTiempo.value = tiempo
    const hay = Math.min(estado.arma * 4, 1)
    sombra.opacity = 0.55 * hay * estado.junta * (1 - alto * 0.55)
    grava.opacity = hay
    rocas.material.opacity = hay
    for (const b of polvo.children) b.material.opacity = b.userData.o * (0.35 + 0.65 * hay)
    for (const l of logos) l.material.opacity = estado.logo

    if (libre && !arrastre) {
      extra += vel
      vel *= 0.94
    }
    ang += (estado.giro * Math.PI * 2 + extra - ang) * 0.07
    const quiere = libre ? 0 : Math.min(estado.arma * 4, 1) * (1 - estado.junta)
    capas += (quiere - capas) * 0.05
    giro.rotation.y = ang - capas * 0.6
    giro.rotation.x += ((libre ? incl : 0) - giro.rotation.x) * 0.1
    alto += ((libre ? 1 : Math.min(estado.giro * 4, 1)) - alto) * 0.05
    giro.position.y = alto * (0.32 + Math.sin(tiempo * 1.2) * 0.035)
    giro.rotation.z = alto * (0.13 + Math.sin(tiempo * 0.9) * 0.02)
    const anchoAro = largo * (1.05 + alto * 0.1 + Math.sin(tiempo * 1.2) * 0.02)
    aro.scale.set(anchoAro, anchoAro * 0.55, 1)
    aro.material.opacity = alto * (0.75 - Math.sin(tiempo * 1.2) * 0.12)
    giro.updateMatrixWorld(true)
    coser(estado.cost, tiempo)

    const { d, dy, ancha } = encuadre()
    const quiereCerca = libre || !aguja.visible ? 0 : Math.min(estado.cost * 8, 1, (1 - estado.cost) * 8)
    cerca += (quiereCerca - cerca) * 0.04
    const quiereHeroe = libre ? 0 : Math.min(estado.giro * 5, 1)
    heroe += (quiereHeroe - heroe) * 0.04
    if (aguja.visible) aguja.getWorldPosition(punta)
    mira.set(0, altoMedio + dy + capas * 0.75 + heroe * 0.1 - alto * (libre ? 0 : ancha ? 0.28 : -0.12), 0)
    mira.lerp(punta, cerca)
    miraSuave.lerp(mira, 0.06)
    const dist = d * (1 + capas * 0.22) * (1 - cerca * 0.87) * (1 - heroe * (ancha ? 0.08 : -0.1))
    const calma = libre ? 0 : 1 - cerca
    px += (mx * calma - px) * 0.04
    py += (my * calma - py) * 0.04
    lejos.set(dist * (cerca * 0.35 - px * 0.08), dist * (0.1 + capas * 0.32 - heroe * 0.06 + py * 0.05), dist)
    meta.copy(miraSuave).add(lejos)
    meta.y = Math.max(meta.y, piso + 0.35)
    cam.position.lerp(meta, 0.06)
    cam.lookAt(miraSuave)
    cam.updateMatrixWorld()
    const traza = estado.dibujo
    const tapa = Math.max(0, 1 - Math.max(estado.arma - 0.2, 0) * 4)
    svg.style.opacity = tapa
    lienzo.parentElement.style.setProperty('--boceto', tapa * Math.min(1, 0.35 + traza * 2))
    svg.style.setProperty('--arriba', Math.max(0, 1 - estado.arma * 5))
    if (tapa > 0 && caja) dibujo.pintar(cam, giro, traza, lienzo.clientWidth, lienzo.clientHeight)
    for (const b of polvo.children) b.position.y = b.userData.y + Math.sin(tiempo * 0.25 + b.userData.f) * 0.25
    moverNotas(tiempo, lienzo.clientWidth, lienzo.clientHeight)
    cine.pintar(cam.position.distanceTo(miraSuave), 1.2 + d * 0.15 * (1 - cerca), 0.004 + cerca * 0.012)
  })

  return {
    abrir() {
      libre = true
      extra = (1 - estado.giro) * Math.PI * 2
      incl = 0
    },
    cerrar() {
      libre = false
      const vuelta = Math.round(extra / (Math.PI * 2)) * Math.PI * 2
      ang -= vuelta
      extra = 0
      incl = 0
      vel = 0
    }
  }
}
