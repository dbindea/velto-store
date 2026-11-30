import { describe, it, expect } from 'vitest';
import {
  localeDeAcceptLanguage,
  paginaNoDisponible,
  type MotivoNoDisponible
} from './pagina-no-disponible';

const EMPRESA = {
  marca: 'VELTO MOBILITY',
  telefono: '+34 623 76 61 81',
  correo: 'reservas@veltomobility.com'
};

describe('localeDeAcceptLanguage', () => {
  it('reconoce los tres idiomas de la casa', () => {
    expect(localeDeAcceptLanguage('es-ES,es;q=0.9')).toBe('es');
    expect(localeDeAcceptLanguage('en-GB,en;q=0.9')).toBe('en');
    expect(localeDeAcceptLanguage('ro-RO,ro;q=0.9')).toBe('ro');
  });

  it('manda el primero de la lista, no el último', () => {
    expect(localeDeAcceptLanguage('ro,es;q=0.8,en;q=0.5')).toBe('ro');
    expect(localeDeAcceptLanguage('en-US,es;q=0.7')).toBe('en');
  });

  it('se salta un idioma que no hablamos', () => {
    expect(localeDeAcceptLanguage('de-DE,de;q=0.9,en;q=0.5')).toBe('en');
  });

  it('en la duda, español: es el idioma de la agencia', () => {
    for (const malo of [undefined, null, '', '*', 'de,fr', 42, {}]) {
      expect(localeDeAcceptLanguage(malo), String(malo)).toBe('es');
    }
  });
});

describe('paginaNoDisponible', () => {
  const motivos: MotivoNoDisponible[] = ['caducado', 'presupuestoRetirado', 'desconocido'];

  it('distingue las causas, que antes se contestaban igual', () => {
    const caducado = paginaNoDisponible('caducado', 'es', EMPRESA);
    const desconocido = paginaNoDisponible('desconocido', 'es', EMPRESA);
    expect(caducado).toContain('ya no está disponible');
    expect(desconocido).toContain('no es válido');
    expect(caducado).not.toBe(desconocido);
  });

  /**
   * ⚠️ **Solo el presupuesto se retira por plazo, así que es el único al que se
   * le puede explicar.** El enlace `/d/…` sirve cuatro tipos y el barrido toca
   * uno: con un texto único, el cliente que abría su RECIBO con un carácter de
   * menos leía que «los presupuestos se guardan durante un tiempo limitado y
   * este ya se ha retirado» — una explicación falsa sobre un papel que no es el
   * suyo. Lo encontró la revisión del 30 de noviembre de 2026.
   */
  it('solo el presupuesto habla de presupuestos', () => {
    for (const locale of ['es', 'en', 'ro'] as const) {
      const generico = paginaNoDisponible('caducado', locale, EMPRESA).toLowerCase();
      for (const palabra of ['presupuesto', 'quote', 'ofert']) {
        expect(generico, `${locale} · ${palabra}`).not.toContain(palabra);
      }
    }
    expect(paginaNoDisponible('presupuestoRetirado', 'es', EMPRESA)).toContain('presupuesto');
    expect(paginaNoDisponible('presupuestoRetirado', 'en', EMPRESA)).toContain('quote');
    expect(paginaNoDisponible('presupuestoRetirado', 'ro', EMPRESA)).toContain('ofert');
  });

  it('y el genérico tampoco promete que vaya a volver: dice que se reenvía', () => {
    // Un recibo o un parte no «caducan»: o el enlace venía mal, o se reemitió.
    const html = paginaNoDisponible('caducado', 'es', EMPRESA);
    expect(html).toContain('No hemos podido encontrarlo');
    expect(html).toContain('te lo enviamos otra vez');
  });

  it('lleva la marca, el teléfono y el correo: el cliente tiene con quién hablar', () => {
    // Sin esto es una página en blanco con tres palabras, y lo que el cliente
    // concluye no es «caducó» sino «esta empresa está rota».
    const html = paginaNoDisponible('caducado', 'es', EMPRESA);
    expect(html).toContain('VELTO MOBILITY');
    expect(html).toContain('href="tel:+34623766181"');
    expect(html).toContain('href="mailto:reservas@veltomobility.com"');
  });

  it('sin teléfono ni correo no deja un hueco colgando', () => {
    const html = paginaNoDisponible('caducado', 'es', { marca: 'VELTO' });
    expect(html).toContain('VELTO');
    expect(html).not.toContain('tel:');
    expect(html).not.toContain('mailto:');
    expect(html).not.toContain('undefined');
  });

  it('los tres idiomas × las dos causas salen traducidos y con su lang', () => {
    for (const locale of ['es', 'en', 'ro'] as const) {
      for (const motivo of motivos) {
        const html = paginaNoDisponible(motivo, locale, EMPRESA);
        expect(html, `${locale}/${motivo}`).toContain(`<html lang="${locale}">`);
        expect(html, `${locale}/${motivo}`).not.toContain('undefined');
      }
    }
    // Y que de verdad se traduce, no que solo cambia el atributo.
    expect(paginaNoDisponible('caducado', 'en', EMPRESA)).toContain('no longer available');
    expect(paginaNoDisponible('caducado', 'ro', EMPRESA)).toContain('nu mai este disponibil');
  });

  it('un idioma que no existe cae al español en vez de dejar la página vacía', () => {
    const html = paginaNoDisponible('caducado', 'de' as 'es', EMPRESA);
    expect(html).toContain('ya no está disponible');
  });

  /**
   * ⚠️ **Es HTML concatenado a mano que sale hacia fuera.** Hoy lo que se
   * interpola son datos de configuración, no texto de un desconocido; el
   * escapado está igualmente porque lo que esta función promete es una página
   * válida, y el día que alguien le pase un nombre de marca con un apóstrofo no
   * puede romperse el documento.
   */
  it('escapa lo que interpola', () => {
    const html = paginaNoDisponible('caducado', 'es', {
      marca: '<script>alert(1)</script>',
      correo: 'a"b@c.d'
    });
    expect(html).not.toContain('<script>alert(1)</script>');
    expect(html).toContain('&lt;script&gt;');
    expect(html).toContain('a&quot;b@c.d');
  });

  it('no se indexa: es una página de error con un id dentro de la URL', () => {
    expect(paginaNoDisponible('caducado', 'es', EMPRESA)).toContain(
      '<meta name="robots" content="noindex, nofollow">'
    );
  });

  it('el fondo lo pone el sistema, como la pestaña del informe en diferido', () => {
    // Un blanco fijo deslumbra a quien abre el enlace de noche.
    expect(paginaNoDisponible('caducado', 'es', EMPRESA)).toContain('color-scheme: light dark');
  });
});
