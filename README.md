# Trazo 01

Landing conceptual de una zapatilla que se dibuja, se arma, se cose y gira en 3D mientras bajás. Concepto de diseño propio, no oficial.

Ver en vivo: https://chericastaa.github.io/trazo-01/

## Qué pasa al bajar

- Boceto: un lápiz dibuja la zapatilla sobre papel cuadriculado, con notas de diseño.
- Tela: cada pieza del modelo llega flotando por separado, con su etiqueta.
- Hilo: las piezas se juntan y una aguja cose el borde real de cada franja.
- Detalles: la zapatilla queda apoyada sobre la grava.
- Final: se levanta, gira 360 grados y se puede girar a mano con "Ver modelo".

## Con qué está hecho

- JavaScript, HTML y CSS.
- GLSL para los shaders: separar las piezas, hacerlas flotar y cambiar el color de la tela.
- Three.js para el 3D con WebGL.
- GSAP con ScrollTrigger para ligar cada animación al scroll.
- Lenis para el scroll suave.
- Vite para armar y servir el proyecto.

## Partes técnicas

- El boceto en SVG sale del mismo modelo 3D: contorno, detalles y sombreado de la suela.
- Las piezas se separan buscando las partes conectadas de la malla del modelo.
- Las costuras siguen el contorno visible de cada pieza y se apoyan sobre la superficie con rayos.
- Desenfoque de profundidad y brillo hechos como pasos propios de postprocesado.
- Pensada para compu y celu, probada a 390 px de ancho.

## Cómo correrlo

1. Tener Node 18 o más nuevo.
2. Instalar: `npm install`
3. Levantar: `npm run dev` y abrir la dirección que muestra la terminal.
4. Para subirlo: cada cambio en `main` se publica solo en GitHub Pages.
5. Opcional: poner un logo propio en `public/logo.svg` o `public/logo.png`.

## Archivos

- `src/main.js`: scroll, línea de tiempo y textos.
- `src/escena.js`: escena 3D, cámara, luces, piso, aguja y etiquetas.
- `src/partes.js`: separa las piezas y arma las puntadas.
- `src/tinta.js`: shaders de las piezas y la tela.
- `src/trazos.js`: el boceto en SVG.
- `src/cine.js`: desenfoque y brillo.
- `src/estilo.css`: estilos.

## Modelo 3D

- Materials Variants Shoe, de Shopify, licencia CC BY 4.0.
- Ficha: https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/MaterialsVariantsShoe
- Si falta `public/zapa.glb`, bajarlo de:
  https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models/MaterialsVariantsShoe/glTF-Binary/MaterialsVariantsShoe.glb
- Se puede usar otro `.glb` con licencia CC0 o CC BY: guardarlo con el mismo nombre y cambiar el crédito del pie.

## Aviso

Concepto no oficial. Propuesta de diseño. No está asociado a ninguna marca.
