import * as THREE from 'three'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import { Pass, FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js'

const foco = {
  uniforms: {
    tDiffuse: { value: null },
    tProf: { value: null },
    uCerca: { value: 0.1 },
    uLejos: { value: 100 },
    uFoco: { value: 6 },
    uRango: { value: 2 },
    uMax: { value: 0.008 },
    uProp: { value: 1 }
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    #include <packing>
    uniform sampler2D tDiffuse;
    uniform sampler2D tProf;
    uniform float uCerca;
    uniform float uLejos;
    uniform float uFoco;
    uniform float uRango;
    uniform float uMax;
    uniform float uProp;
    varying vec2 vUv;
    float lejania(vec2 p) {
      float z = texture2D(tProf, p).x;
      return -perspectiveDepthToViewZ(z, uCerca, uLejos);
    }
    void main() {
      float coc = clamp(abs(lejania(vUv) - uFoco) / uRango, 0.0, 1.0) * uMax;
      vec4 suma = texture2D(tDiffuse, vUv);
      float peso = 1.0;
      for (int i = 0; i < 24; i++) {
        float a = float(i) * 2.39996;
        float r = sqrt(float(i) / 24.0);
        vec2 o = vec2(cos(a), sin(a) * uProp) * r * coc;
        float c2 = clamp(abs(lejania(vUv + o) - uFoco) / uRango, 0.0, 1.0) * uMax;
        float w = step(r * coc, c2 + 0.0005);
        suma += texture2D(tDiffuse, vUv + o) * w;
        peso += w;
      }
      gl_FragColor = suma / peso;
    }
  `
}

class PasoFoco extends Pass {
  constructor() {
    super()
    this.material = new THREE.ShaderMaterial({ ...foco, uniforms: THREE.UniformsUtils.clone(foco.uniforms) })
    this.quad = new FullScreenQuad(this.material)
  }
  render(render, escribir, leer) {
    this.material.uniforms.tDiffuse.value = leer.texture
    this.material.uniforms.tProf.value = leer.depthTexture
    render.setRenderTarget(this.renderToScreen ? null : escribir)
    this.quad.render(render)
  }
}

export function crearCine(render, escena, cam) {
  const destino = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType })
  destino.depthTexture = new THREE.DepthTexture(1, 1)
  const mezcla = new EffectComposer(render, destino)
  mezcla.renderTarget2.depthTexture = new THREE.DepthTexture(1, 1)
  mezcla.addPass(new RenderPass(escena, cam))
  const enfoque = new PasoFoco()
  mezcla.addPass(enfoque)
  const brillo = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.22, 0.5, 0.97)
  mezcla.addPass(brillo)
  mezcla.addPass(new OutputPass())
  const u = enfoque.material.uniforms
  return {
    medir(w, h, pr) {
      mezcla.setPixelRatio(pr)
      mezcla.setSize(w, h)
      u.uProp.value = w / h
    },
    pintar(dist, rango, max) {
      u.uCerca.value = cam.near
      u.uLejos.value = cam.far
      u.uFoco.value = dist
      u.uRango.value = rango
      u.uMax.value = max
      mezcla.render()
    }
  }
}
