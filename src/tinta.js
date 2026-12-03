import { glsl } from './partes.js'

const comunes = `
  uniform mat4 uRest;
  uniform float uArma;
  uniform float uJunta;
  uniform float uAlza;
  uniform float uTiempo;
  varying float vGrupo;
  varying vec3 vRest;
  ${glsl}
`

export const vertice = {
  cabeza: comunes + `
    attribute float aGrupo;
    attribute float aLado;
  `,
  cuerpo: `
    vGrupo = aGrupo;
    vRest = (uRest * vec4(transformed, 1.0)).xyz;
    float pv = avance(aGrupo, uArma);
    vec3 corrida = desplazo(aGrupo, aLado, pv, uJunta, uTiempo) * uAlza;
    transformed += inverse(mat3(uRest)) * corrida;
  `
}

export const color = `
  vec3 dc = diffuseColor.rgb;
  float azul = smoothstep(0.02, 0.12, dc.b - max(dc.r, dc.g * 0.85));
  float luz = max(dc.b, dc.g);
  diffuseColor.rgb = mix(dc, vec3(0.62, 0.09, 0.03) * (0.3 + luz * 1.5), azul);
`

export const fragmento = {
  cabeza: comunes,
  cuerpo: `
    float pp = avance(floor(vGrupo + 0.5), uArma);
    if (pp < 0.001) discard;
    float recien = 1.0 - pp;
    float trama = step(0.5, fract(vRest.x * 90.0)) * step(0.5, fract(vRest.y * 90.0));
    gl_FragColor.rgb += (vec3(0.3) * trama + vec3(0.12)) * recien;
  `
}
