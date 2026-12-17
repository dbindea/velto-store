#!/usr/bin/env node
/**
 * La cáscara del documento no puede hablar de la herramienta interna.
 *
 * ⚠️ **`src/index.html` es el MISMO documento para las cuatro rutas de
 * cliente** —`/pay/:id`, `/sign-contract/:token`, `/v/:code` y `/d/:id`—, así
 * que su `<title>`, su `og:title` y el `name` del manifiesto los lee un cliente
 * con la tarjeta en la mano. Decían «VELTO MOBILITY · Backoffice» y nadie se
 * enteró hasta que Dorel lo vio en su móvil el 16 de diciembre de 2026.
 *
 * ⚠️ **Existe porque NINGUNA de las comprobaciones que ya hay mira estos dos
 * ficheros**: ni `npm run build`, ni el lint, ni los tests, ni `i18n:audit`, ni
 * `css:audit`. El título por ruta lo resuelve `TituloDeLaPantalla`, pero eso
 * protege las rutas futuras y deja sin proteger justo el literal que se ve
 * **antes** de que Angular arranque. Sin este guion, «acordarse» vuelve a ser
 * el único mecanismo — el patrón de fallo que este repositorio ya ha pagado con
 * `.form-control`, con `.btn-*` y con `.checkbox-label`.
 *
 * ⚠️ **Cuelga de `build` y `build:prod`, NO del workflow**, por lo mismo que
 * `write-build-info.js`: `firebase init hosting:github` reescribe los workflows
 * sin avisar, y ahí el guardián desaparecería con ellos sin que nada fallara.
 *
 * Es deliberadamente corto y literal: un guion que puede tumbar la build no
 * puede permitirse ser listo.
 */

const fs = require('node:fs');
const path = require('node:path');

const RAIZ = path.resolve(__dirname, '..');

/** Lo que no puede aparecer, y por qué. */
const PROHIBIDO = [
  {
    patron: /backoffice/i,
    porque: 'lo lee un cliente en la pestaña de su móvil, no un operador'
  }
];

const FICHEROS = ['src/index.html', 'src/manifest.webmanifest'];

const fallos = [];

for (const relativo of FICHEROS) {
  const absoluto = path.join(RAIZ, relativo);
  let contenido;
  try {
    contenido = fs.readFileSync(absoluto, 'utf8');
  } catch {
    // Un fichero que no está es un fallo del guion, no del contenido: se avisa
    // y no se tumba la build por ello.
    console.warn(`  · aviso: no se pudo leer ${relativo}`);
    continue;
  }

  /*
   * ⚠️ Los comentarios NO cuentan. Este mismo fichero explica el fallo
   * nombrándolo, y `index.html` lleva ahora un comentario que dice de dónde
   * venía: buscando en crudo, el guion se delataría a sí mismo. Se quitan los
   * comentarios HTML antes de mirar.
   */
  const sinComentarios = contenido.replace(/<!--[\s\S]*?-->/g, '');

  for (const { patron, porque } of PROHIBIDO) {
    const encontrado = sinComentarios.match(patron);
    if (encontrado) {
      fallos.push(`${relativo}: «${encontrado[0]}» — ${porque}`);
    }
  }

  /*
   * La otra mitad de la tarjeta de WhatsApp: una `og:image` relativa no la
   * resuelve ningún rastreador, así que el enlace sale sin imagen. Estuvo así
   * y además apuntando a un SVG, que Facebook no acepta.
   */
  if (relativo === 'src/index.html') {
    const og = sinComentarios.match(/property="og:image"\s+content="([^"]*)"/);
    if (og && !og[1].startsWith('https://')) {
      fallos.push(
        `${relativo}: og:image debe ser una URL absoluta https:// (es «${og[1]}») — ` +
          'una ruta relativa no la resuelve el rastreador que compone la previsualización'
      );
    }

    /*
     * ⚠️ **Y las que acompañan a la imagen, que es la mitad que faltaba.** El
     * bloque tenía CUATRO etiquetas donde el escaparate tiene doce, y el
     * propio repositorio sabe por aquel lado que la que falte puede costar la
     * tarjeta entera: `web/src/layouts/Base.astro` dice de `og:image:secure_url`
     * que «algunos rastreadores leen esta y no `og:image`, y la que no esté se
     * queda sin tarjeta». Se exigen aquí porque son estáticas: si alguien las
     * borra, nada más en el proyecto se entera — ni el build, ni los tipos, ni
     * un test. Solo se vería pegando un enlace en un chat.
     */
    for (const etiqueta of ['og:title', 'og:description', 'og:image:secure_url', 'og:image:width', 'og:image:height']) {
      if (!sinComentarios.includes(`"${etiqueta}"`)) {
        fallos.push(
          `${relativo}: falta la etiqueta ${etiqueta} — sin ella la previsualización ` +
            'de WhatsApp puede salir degradada o no salir'
        );
      }
    }

    /*
     * ⚠️ **`og:url` tiene que seguir SIN estar.** Este fichero es el mismo
     * documento para los dos entornos y para las cuatro rutas de cliente, así
     * que una canónica fija mandaría todos los enlaces de pago a la misma
     * dirección: el rastreador la trata como canónica, pide ESA y lee su
     * tarjeta. Es el error natural de quien venga a «completar» el bloque.
     */
    if (sinComentarios.includes('"og:url"')) {
      fallos.push(
        `${relativo}: og:url NO puede declararse aquí — la cáscara es un solo documento ` +
          'para las cuatro rutas de cliente, y una canónica fija las apunta a todas al mismo sitio'
      );
    }
  }
}

if (fallos.length) {
  console.error('\n✗ La cáscara del documento habla de la herramienta interna:\n');
  fallos.forEach(f => console.error(`  · ${f}`));
  console.error(
    '\n  El título por pantalla va en `Route.title` como clave i18n y lo resuelve\n' +
      '  `core/routing/title.strategy.ts`. Aquí solo puede ir la marca.\n'
  );
  process.exit(1);
}

console.log('✓ Cáscara limpia: nada de la herramienta interna en lo que ve un cliente.');
