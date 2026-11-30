/**
 * El correo que avisa a la agencia de una pre-reserva.
 *
 * ⚠️ **No tenía ni un test, y llevaba dos fallos de fecha a la vez.** Se
 * encontraron el 30 de noviembre de 2026 al añadir el aviso de Telegram del
 * mismo evento: el correo anunciaba la devolución **un día tarde** y la hora del
 * precio garantizado **una hora antes**. Ninguno de los dos rompe nada —el
 * correo sale, se lee, y las cifras son creíbles—, que es justo la clase de
 * fallo contra la que este proyecto escribe tests de composición.
 *
 * ⚠️ **Y los dos se prueban CON SU CONTROL**: cada test afirma además lo que
 * decía la versión anterior, porque si no habría pasado igual sin arreglar nada.
 */

import { describe, expect, it } from 'vitest';
import { renderBookingRequestEmail, type BookingRequestEmailData } from './booking-request-email';

/**
 * Una solicitud **tal y como la escribe el backend**, que es la parte que no se
 * puede inventar en un fixture.
 *
 * El visitante pide del 2 al 9 de noviembre a las 10:00 de Madrid, o sea las
 * 09:00 UTC en invierno. `widenToFullDays()` ensancha a días completos **en la
 * zona del proceso (UTC)** y su fin es exclusivo, así que lo que queda guardado
 * es `returnDate = día 10 a las 00:00`.
 *
 * ⚠️ Es la forma que el test anterior de `requestReturnAt()` daba por buena mal
 * —usaba las 23:59:59.999 que describía un comentario— y por la que aquel fallo
 * sobrevivió a su propio test.
 */
const SOLICITUD: BookingRequestEmailData = {
  reference: 'P-4K7M9X',
  name: 'Marius Ionescu Pavel',
  phone: '34600111222',
  vehicleSnapshot: { brand: 'Citroën', model: 'Berlingo' },
  quoteSnapshot: { totalDays: 7, gross: 326.95 },
  pickupDate: new Date('2026-11-02T00:00:00Z'),
  returnDate: new Date('2026-11-10T00:00:00Z'),
  pickupDateTime: new Date('2026-11-02T09:00:00Z'),
  returnDateTime: new Date('2026-11-09T09:00:00Z'),
  priceGuaranteedUntil: new Date('2026-11-03T11:00:00Z')
};

const OPCIONES = { brandName: 'VELTO MOBILITY', enlace: 'https://store.veltorent.com/booking-requests/x' };

describe('renderBookingRequestEmail', () => {
  /**
   * ⚠️ **El fallo que de verdad importaba.** Un aviso que dice que el coche
   * vuelve el 10 cuando el cliente lo devuelve el 9 es un día de flota que
   * parece ocupado y no lo está, y es la cifra con la que se llama al cliente.
   */
  it('anuncia el día de devolución que se pidió, no el fin de la ventana', () => {
    const { html, text, subject } = renderBookingRequestEmail(SOLICITUD, OPCIONES);

    expect(html).toContain('02/11 al 09/11');
    expect(text).toContain('02/11 al 09/11');
    // El asunto es lo primero que se lee en el móvil: llevaba el mismo error.
    expect(subject).toContain('02/11 al 09/11');

    // El control: el extremo guardado es el día 10, y no puede asomar.
    expect(html).not.toContain('10/11');
    expect(subject).not.toContain('10/11');
  });

  /**
   * ⚠️ **La hora se imprime en Madrid.** Con `getHours()` —que en una Cloud
   * Function es UTC— este plazo salía a las 11:00 en invierno y a las 10:00 en
   * verano, para el mismo mediodía. Es el fallo que `zona.ts` documenta en su
   * encabezado: se arregló el instante que se guarda y no la pieza que lo pinta.
   */
  it('imprime el plazo del precio en la hora del negocio', () => {
    const { html } = renderBookingRequestEmail(SOLICITUD, OPCIONES);
    expect(html).toContain('03/11/2026 a las 12:00');
    expect(html).not.toContain('a las 11:00');
  });

  /**
   * El respaldo de las solicitudes anteriores al 5 de octubre de 2026, que no
   * guardaron la hora pedida. Del extremo exclusivo sí se puede sacar el día.
   */
  it('sin la hora pedida saca el día de la ventana, corrigiendo el extremo', () => {
    const vieja: BookingRequestEmailData = { ...SOLICITUD };
    delete vieja.pickupDateTime;
    delete vieja.returnDateTime;

    const { html } = renderBookingRequestEmail(vieja, OPCIONES);
    expect(html).toContain('02/11 al 09/11');
    expect(html).not.toContain('10/11');
  });

  /**
   * ⚠️ **Y no vale sumar una hora fija**: Madrid es `+01:00` en invierno y
   * `+02:00` en verano. Un alquiler de julio, con el mismo recorrido.
   */
  it('respeta el horario de verano', () => {
    const verano: BookingRequestEmailData = {
      ...SOLICITUD,
      pickupDate: new Date('2026-07-10T00:00:00Z'),
      returnDate: new Date('2026-07-18T00:00:00Z'),
      pickupDateTime: new Date('2026-07-10T08:00:00Z'),
      returnDateTime: new Date('2026-07-17T08:00:00Z'),
      priceGuaranteedUntil: new Date('2026-07-11T10:00:00Z')
    };

    const { html } = renderBookingRequestEmail(verano, OPCIONES);
    expect(html).toContain('10/07 al 17/07');
    expect(html).toContain('11/07/2026 a las 12:00');
  });

  it('lleva lo que hace falta para llamar', () => {
    const { html, text } = renderBookingRequestEmail(
      { ...SOLICITUD, note: 'Necesito silla', pickupPlace: 'Aeropuerto T1' },
      OPCIONES
    );

    expect(html).toContain('+34 600 111 222');
    expect(html).toContain('Citroën Berlingo');
    expect(html).toContain('7 día');
    expect(html).toContain('326,95');
    expect(html).toContain('Necesito silla');
    expect(html).toContain('Aeropuerto T1');
    expect(text).toContain('+34 600 111 222');
  });

  /**
   * ⚠️ **El nombre y la nota los escribe un desconocido en un formulario
   * público.** Aquí no tira el envío como en Telegram, pero un `<script>` sin
   * escapar entra en el HTML de un correo.
   */
  it('escapa el HTML de un formulario público', () => {
    const { html } = renderBookingRequestEmail(
      { ...SOLICITUD, name: '<script>alert(1)</script>', note: 'Silla & 2 maletas' },
      OPCIONES
    );
    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;');
    expect(html).toContain('&amp;');
  });

  /**
   * Lo que no se dijo no se escribe, para que la fila que sí aparece se lea.
   */
  it('se calla el lugar y la nota cuando no constan', () => {
    const { html, text } = renderBookingRequestEmail(SOLICITUD, OPCIONES);
    expect(html).not.toContain('Lo recoge en');
    expect(html).not.toContain('Lo que ha escrito');
    expect(text).not.toContain('Recoge en');
    expect(html).not.toContain('undefined');
  });
});
