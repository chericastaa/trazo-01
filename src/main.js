import '@fontsource/anton'
import 'lenis/dist/lenis.css'
import './estilo.css'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import Lenis from 'lenis'
import { crearEscena } from './escena.js'

gsap.registerPlugin(ScrollTrigger)

async function buscarLogo() {
  for (const url of ['logo.svg', 'logo.png'].map(n => import.meta.env.BASE_URL + n)) {
    try {
      const r = await fetch(url, { method: 'HEAD' })
      if (r.ok && (r.headers.get('content-type') || '').startsWith('image')) return url
    } catch {}
  }
  return null
}

function suave() {
  const lenis = new Lenis({ lerp: 0.09 })
  lenis.on('scroll', ScrollTrigger.update)
  gsap.ticker.add(t => lenis.raf(t * 1000))
  gsap.ticker.lagSmoothing(0)
  return lenis
}

function historia(estado) {
  const tl = gsap.timeline({
    defaults: { ease: 'none' },
    scrollTrigger: {
      trigger: '.pista',
      start: 'top top',
      end: 'bottom bottom',
      scrub: 1,
      onUpdate: s => gsap.set('#avance', { scaleX: s.progress })
    }
  })
  tl.to(estado, { dibujo: 1, duration: 1.4 }, 0)
  tl.to(estado, { arma: 1, duration: 1.8 }, 1.3)
  tl.to(estado, { junta: 1, duration: 0.6, ease: 'power2.inOut' }, 3.1)
  tl.to(estado, { cost: 1, duration: 2 }, 3.8)
  tl.to(estado, { logo: 1, duration: 0.4 }, 6.3)
  tl.to(estado, { fin: 1, duration: 0.6 }, 6.4)
  tl.to(estado, { giro: 1, duration: 2.8, ease: 'power1.inOut' }, 7.4)
  tl.to({}, { duration: 0.6 }, 10.2)
}

function partir(el) {
  const letras = []
  for (const parte of el.children) {
    const texto = parte.textContent
    parte.textContent = ''
    for (const c of texto) {
      const caja = document.createElement('span')
      caja.className = 'letra'
      const l = document.createElement('span')
      l.textContent = c
      caja.appendChild(l)
      parte.appendChild(caja)
      letras.push(l)
    }
  }
  el.setAttribute('aria-label', 'Trazo 01')
  return letras
}

function textos() {
  const cuenta = document.getElementById('paso')
  gsap.utils.toArray('.paso').forEach((paso, i, todos) => {
    const caja = paso.querySelector('.caja')
    const ultimo = i === todos.length - 1
    const primero = i === 0
    if (primero) gsap.set(caja, { autoAlpha: 1 })
    const tl = gsap.timeline({
      scrollTrigger: {
        trigger: paso,
        start: primero ? 'top top' : 'top 75%',
        end: ultimo ? 'center center' : primero ? 'bottom 86%' : 'bottom bottom',
        scrub: true
      }
    })
    if (ultimo) {
      const letras = partir(caja.querySelector('.titulo'))
      const resto = caja.querySelectorAll('.num, p, .datos li, .boton')
      tl.set(caja, { autoAlpha: 1 })
      tl.from(letras, { yPercent: 110, rotate: 8, duration: 0.6, stagger: 0.06, ease: 'power3.out' })
      tl.from(resto, { autoAlpha: 0, y: 24, duration: 0.5, stagger: 0.1, ease: 'power2.out' }, 0.35)
    } else if (primero) {
      tl.set(caja, { autoAlpha: 1 })
      tl.to(caja, { duration: 1 })
    } else {
      tl.fromTo(caja, { autoAlpha: 0, y: 60 }, { autoAlpha: 1, y: 0, duration: 1, ease: 'power2.out' })
    }
    if (!ultimo) {
      tl.to(caja, { duration: 1 })
      tl.to(caja, { autoAlpha: 0, y: -60, duration: 1, ease: 'power2.in' })
    }
    ScrollTrigger.create({
      trigger: paso,
      start: 'top center',
      end: 'bottom center',
      onToggle: s => {
        if (s.isActive) cuenta.textContent = String(i + 1).padStart(2, '0')
      }
    })
  })
}

async function iniciar() {
  const logo = await buscarLogo()
  const img = document.getElementById('logo')
  if (logo) {
    img.src = logo
    img.hidden = false
  }

  const estado = { dibujo: 0, arma: 0, junta: 0, cost: 0, logo: 0, fin: 0, giro: 0 }
  const escena = crearEscena(document.getElementById('lienzo'), document.getElementById('trazos'), estado, logo)
  const lenis = suave()

  historia(estado)
  textos()

  document.getElementById('ver').addEventListener('click', () => {
    document.body.classList.add('ver')
    lenis.stop()
    escena.abrir()
  })
  document.getElementById('volver').addEventListener('click', () => {
    document.body.classList.remove('ver')
    escena.cerrar()
    lenis.start()
  })
}

iniciar()
