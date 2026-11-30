/**
 * Lo que ve un cliente cuyo enlace `/d/…` ya no sirve.
 *
 * ⚠️ **Hasta el 30 de noviembre de 2026 era `res.send('Documento no
 * encontrado')`**, y lo que eso produce no es un mensaje: es una página en
 * blanco con tres palabras en Times New Roman, arriba a la izquierda, sin
 * marca, sin explicación y sin un teléfono al que llamar. Y se abre **dentro de
 * WhatsApp**, porque así es como llegan estos enlaces. El cliente no puede
 * distinguir «esto caducó» de «esta empresa está rota», y delante de una página
 * así la hipótesis natural es la segunda.
 *
 * ⚠️ **Y dejó de ser un caso raro el día que los presupuestos empezaron a
 * borrarse** (M-62): a los 90 días, ése es el final normal de **todos** los
 * enlaces de presupuesto. Un barrido que convierte un enlace muerto en una
 * empresa que parece caída no es una mejora de privacidad, es un problema
 * nuevo. Por eso las dos cosas van en la misma pasada.
 *
 * ⚠️ **Distingue las DOS causas, que antes se contestaban igual.** «Tu
 * documento ya no está» y «te has equivocado al teclear» son cosas distintas y
 * lo que hay que hacer con cada una también. Es la misma regla que ya obligó a
 * dar a `superseded` un estado propio en la verificación de contratos: cayendo
 * en «no encontrado», al cliente se le decía que su contrato no existe.
 *
 * ⚠️ **Puro y aparte, con tests.** Es HTML concatenado a mano que sale hacia
 * fuera: lo que se escapa mal aquí es una inyección, y lo que se traduce mal lo
 * lee un cliente. Nada de esto se ve mirando un log.
 */

import type { ContractLocale } from '../contracts/contract-types';

/** Por qué no hay documento que servir. */
export type MotivoNoDisponible =
  /** El id es válido pero el objeto ya no está. */
  | 'caducado'
  /**
   * Lo mismo, pero de un **presupuesto**, que es el único que se retira por
   * plazo. Ver `limpiarPresupuestosCaducados()`.
   */
  | 'presupuestoRetirado'
  /** El id no se puede interpretar, o su prefijo no existe. */
  | 'desconocido';

interface Textos {
  titulo: string;
  cuerpo: string;
  ayuda: string;
}

/**
 * ⚠️ **Los tres idiomas, como todo lo que lee un cliente.** No se puede usar el
 * i18n de la aplicación —vive en `src/assets` y esto es una Cloud Function—, así
 * que la tabla va aquí, igual que las etiquetas de los PDF.
 *
 * ⚠️ **Y hay DOS textos de «no está» porque solo el presupuesto se retira por
 * plazo.** El enlace `/d/…` sirve cuatro tipos de documento —presupuesto,
 * justificante, recibo e informe de inspección— y el barrido solo toca
 * `quotes/`. Con un texto único, un cliente que abre el enlace de su **recibo**
 * con un carácter de menos leía «los presupuestos se guardan durante un tiempo
 * limitado y este ya se ha retirado»: una explicación falsa de algo que no ha
 * pasado, sobre un documento que no es el suyo. La frase y el hecho se deciden
 * juntos, que es la regla de la casa.
 */
const TEXTOS: Record<ContractLocale, Record<MotivoNoDisponible, Textos>> = {
  es: {
    caducado: {
      titulo: 'Este documento ya no está disponible',
      cuerpo:
        'No hemos podido encontrarlo. Puede que el enlace sea antiguo o que el documento ' +
        'se haya vuelto a emitir; si lo necesitas, te lo enviamos otra vez.',
      ayuda: 'Escríbenos o llámanos y te lo enviamos:'
    },
    presupuestoRetirado: {
      titulo: 'Este presupuesto ya no está disponible',
      cuerpo:
        'Los presupuestos se guardan durante un tiempo limitado y este ya se ha retirado. ' +
        'Si todavía te interesa, podemos prepararte uno nuevo con los precios de hoy.',
      ayuda: 'Escríbenos o llámanos y te lo enviamos:'
    },
    desconocido: {
      titulo: 'Este enlace no es válido',
      cuerpo:
        'El enlace está incompleto o se ha copiado a medias. Si te lo hemos enviado por ' +
        'WhatsApp o por correo, prueba a abrirlo desde el mensaje original.',
      ayuda: 'Si sigue sin funcionar, dínoslo:'
    }
  },
  en: {
    caducado: {
      titulo: 'This document is no longer available',
      cuerpo:
        'We could not find it. The link may be an old one, or the document may have been ' +
        'reissued; if you need it, we will send it again.',
      ayuda: 'Write or call us and we will send it over:'
    },
    presupuestoRetirado: {
      titulo: 'This quote is no longer available',
      cuerpo:
        'Quotes are kept for a limited time and this one has already been removed. ' +
        'If you are still interested, we can prepare a new one with today’s prices.',
      ayuda: 'Write or call us and we will send it over:'
    },
    desconocido: {
      titulo: 'This link is not valid',
      cuerpo:
        'The link is incomplete or was only partly copied. If we sent it to you by ' +
        'WhatsApp or email, try opening it from the original message.',
      ayuda: 'If it still does not work, let us know:'
    }
  },
  ro: {
    caducado: {
      titulo: 'Acest document nu mai este disponibil',
      cuerpo:
        'Nu l-am putut găsi. Poate că linkul este vechi sau documentul a fost emis din nou; ' +
        'dacă ai nevoie de el, ți-l trimitem încă o dată.',
      ayuda: 'Scrie-ne sau sună-ne și ți-l trimitem:'
    },
    presupuestoRetirado: {
      titulo: 'Această ofertă nu mai este disponibilă',
      cuerpo:
        'Ofertele se păstrează o perioadă limitată și aceasta a fost deja retrasă. ' +
        'Dacă încă te interesează, îți putem pregăti una nouă, cu prețurile de azi.',
      ayuda: 'Scrie-ne sau sună-ne și ți-o trimitem:'
    },
    desconocido: {
      titulo: 'Acest link nu este valid',
      cuerpo:
        'Linkul este incomplet sau a fost copiat pe jumătate. Dacă ți l-am trimis pe ' +
        'WhatsApp sau pe e-mail, încearcă să îl deschizi din mesajul original.',
      ayuda: 'Dacă tot nu funcționează, spune-ne:'
    }
  }
};

/**
 * El idioma que pide el navegador del cliente, de entre los tres que hablamos.
 *
 * ⚠️ **Y aquí SÍ se mira el navegador, al revés que en los PDF.** Un documento
 * se emite en el idioma en que el operador estaba hablando con el cliente y eso
 * queda congelado; esta página no la emite nadie, la pide un navegador, y lo
 * único que se sabe de quien la abre es lo que él dice preferir. Ante cualquier
 * duda, español: es el idioma de la agencia.
 */
export function localeDeAcceptLanguage(header: unknown): ContractLocale {
  const crudo = typeof header === 'string' ? header : '';
  for (const trozo of crudo.split(',')) {
    const etiqueta = trozo.split(';')[0].trim().toLowerCase();
    if (etiqueta.startsWith('ro')) return 'ro';
    if (etiqueta.startsWith('en')) return 'en';
    if (etiqueta.startsWith('es')) return 'es';
  }
  return 'es';
}

/** Lo mínimo para que el cliente pueda hablar con alguien. */
export interface ContactoEmpresa {
  marca: string;
  telefono?: string;
  correo?: string;
}

function esc(s: unknown): string {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * La página entera, en un solo fichero y sin dependencias.
 *
 * ⚠️ **El fondo lo pone el SISTEMA** (`color-scheme: light dark`), como la
 * pestaña del informe en diferido: esta página no tiene el tema de la
 * aplicación, y un blanco fijo deslumbra a quien la abre de noche — que es
 * media jornada de una agencia de alquiler.
 */
export function paginaNoDisponible(
  motivo: MotivoNoDisponible,
  locale: ContractLocale,
  empresa: ContactoEmpresa
): string {
  const t = TEXTOS[locale]?.[motivo] ?? TEXTOS.es[motivo];
  const tel = String(empresa.telefono || '').trim();
  const correo = String(empresa.correo || '').trim();

  // ⚠️ El turquesa de marca, copiado a mano como en `web/src/styles/global.css`
  // y en el arranque de `index.html`: una Cloud Function no puede leer el SCSS.
  const contactos: string[] = [];
  if (tel) {
    contactos.push(
      `<a href="tel:${esc(tel.replace(/\s+/g, ''))}">${esc(tel)}</a>`
    );
  }
  if (correo) {
    contactos.push(`<a href="mailto:${esc(correo)}">${esc(correo)}</a>`);
  }

  return `<!doctype html>
<html lang="${esc(locale)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>${esc(t.titulo)} · ${esc(empresa.marca)}</title>
<style>
  :root { color-scheme: light dark; --acento: #20A48F; }
  * { box-sizing: border-box; }
  body {
    margin: 0; min-height: 100vh; display: flex; align-items: center;
    justify-content: center; padding: 2rem 1.5rem;
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    line-height: 1.55;
  }
  main { max-width: 32rem; text-align: center; }
  .marca {
    font-size: 0.75rem; letter-spacing: 0.12em; text-transform: uppercase;
    color: var(--acento); font-weight: 700; margin: 0 0 1.5rem;
  }
  h1 { font-size: 1.375rem; margin: 0 0 0.75rem; font-weight: 600; }
  p { margin: 0 0 1rem; opacity: 0.85; }
  .ayuda { opacity: 1; font-size: 0.9375rem; }
  a { color: var(--acento); font-weight: 600; }
  .contacto { display: flex; flex-direction: column; gap: 0.5rem; margin-top: 0.5rem; }
  @media (min-width: 30rem) { .contacto { flex-direction: row; justify-content: center; gap: 1.5rem; } }
</style>
</head>
<body>
<main>
  <p class="marca">${esc(empresa.marca)}</p>
  <h1>${esc(t.titulo)}</h1>
  <p>${esc(t.cuerpo)}</p>
  ${
    contactos.length
      ? `<p class="ayuda">${esc(t.ayuda)}</p><p class="contacto">${contactos.join('')}</p>`
      : ''
  }
</main>
</body>
</html>
`;
}
