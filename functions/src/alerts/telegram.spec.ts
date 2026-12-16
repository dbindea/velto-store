/**
 * Los tres avisos cortos de Telegram: el cobro, el contrato firmado y la
 * pre-reserva.
 *
 * ⚠️ **Se prueba la COMPOSICIÓN, no el envío**, igual que el resumen diario:
 * `avisarPorTelegram()` habla con una API de fuera y lo único que puede fallar
 * ahí —que esté caída, que el token no valga— ya está resuelto por no lanzar
 * nunca. Lo que sí se puede romper en silencio es el texto, y es lo que se
 * mide aquí.
 */

import { afterEach, describe, expect, it } from 'vitest';
import {
  mensajeCobro,
  mensajeCobroDuplicado,
  mensajeCobroHuerfano,
  mensajeContacto,
  mensajeContratoFirmado,
  mensajeSolicitud,
  textoDeEntorno
} from './telegram';

describe('mensajeCobro', () => {
  const base = {
    importe: 50,
    concepto: 'Señal de la reserva P-4K7M9X',
    completo: true
  };

  it('lleva el importe en euros y el concepto', () => {
    const m = mensajeCobro(base);
    expect(m).toContain('50,00');
    expect(m).toContain('Señal de la reserva P-4K7M9X');
  });

  /**
   * ⚠️ **El caso que decide qué hace el operador después.** Un cobro parcial
   * deja la fila con importe pendiente; leído como completo, esa fila se queda
   * esperando a que alguien mire la pantalla de Pagos.
   */
  it('distingue el cobro completo del parcial, y el parcial lo dice', () => {
    expect(mensajeCobro(base)).toContain('Cobro recibido');
    expect(mensajeCobro(base)).not.toContain('pendiente');

    const parcial = mensajeCobro({ ...base, completo: false });
    expect(parcial).toContain('Cobro parcial recibido');
    expect(parcial).toContain('pendiente');
  });

  it('nombra la solicitud cuando el cobro salió de una', () => {
    const m = mensajeCobro({ ...base, referencia: 'P-4K7M9X' });
    expect(m).toContain('P-4K7M9X');
  });

  it('se calla lo que no consta en vez de escribir un hueco', () => {
    const m = mensajeCobro(base);
    expect(m).not.toContain('undefined');
    expect(m).not.toContain('De ');
    expect(m.split('\n').some((l) => l.trim() === '·')).toBe(false);
  });

  /**
   * ⚠️ **Este es el test que de verdad importa, y no es cosmético.** El nombre
   * del pagador llega desde un formulario PÚBLICO. Con `parse_mode: 'HTML'`,
   * un `<` sin escapar hace que la API conteste `400 can't parse entities` y
   * el aviso **no llegue** — o sea, quedarse sin enterarse del cobro, que es
   * justo lo que este módulo viene a arreglar.
   */
  it('escapa el HTML de lo que teclea una persona', () => {
    const m = mensajeCobro({
      ...base,
      pagador: 'Juan <script>alert(1)</script> Pérez',
      concepto: 'Señal & resto'
    });
    expect(m).not.toContain('<script>');
    expect(m).toContain('&lt;script&gt;');
    expect(m).toContain('Señal &amp; resto');
  });

  /**
   * Las etiquetas que el mensaje usa a propósito sí tienen que sobrevivir: son
   * nuestras, no del dato. Si alguien escapara el mensaje entero en vez de sus
   * partes, esto lo caza.
   */
  it('conserva el formato propio del mensaje', () => {
    const m = mensajeCobro(base);
    expect(m).toContain('<b>');
    expect(m).toContain('</b>');
  });

  /**
   * N-43, hecho el 30 de noviembre de 2026. La referencia en `<code>` se sigue
   * copiando tocándola —es lo que se teclea en el buscador—; lo que faltaba era
   * no tener que buscar. Y **sin dominio configurado no se pinta nada**, igual
   * que en los otros tres avisos.
   */
  it('lleva el salto a la ficha, y solo con dominio configurado', () => {
    const conReserva = mensajeCobro({ ...base, reservaId: 'r1' }, 'https://store.veltorent.com');
    expect(conReserva).toContain('https://store.veltorent.com/reservations/r1');

    const conSolicitud = mensajeCobro({ ...base, solicitudId: 's1' }, 'https://store.veltorent.com');
    expect(conSolicitud).toContain('https://store.veltorent.com/booking-requests/s1');

    // Sin dominio, ni rastro de enlace.
    expect(mensajeCobro({ ...base, reservaId: 'r1' })).not.toContain('<a href');
    // Y con dominio pero sin ids tampoco: no hay ficha a la que llevar.
    expect(mensajeCobro(base, 'https://store.veltorent.com')).not.toContain('<a href');
  });
});

/**
 * ⚠️ **El aviso que más importa de los cuatro, y el que menos va a salir.** Es
 * el único caso en el que puede haber un cargo real en una tarjeta sin nada en
 * la aplicación que lo cuente: hasta ahora el webhook lo guardaba en
 * `redsysOrphanNotifications` y no sonaba nada.
 */
describe('mensajeCobroHuerfano', () => {
  it('lleva los dos datos con los que se busca en el banco', () => {
    const m = mensajeCobroHuerfano({
      pedido: '000012345678',
      importe: 50,
      autorizacion: '379521'
    });
    expect(m).toContain('sin fila a la que aplicarlo');
    expect(m).toContain('50,00');
    expect(m).toContain('000012345678');
    expect(m).toContain('379521');
    // Y dice qué hacer: es el aviso que nadie va a saber interpretar solo.
    expect(m).toContain('redsysOrphanNotifications');
  });

  /**
   * Sin importe en el aviso NO se escribe «0,00 €»: diría que no se cobró nada,
   * que es lo contrario de lo que este aviso viene a contar. Misma regla que el
   * «Pendiente de cobro» del recordatorio.
   */
  it('sin importe lo dice con palabras, no con un cero', () => {
    const m = mensajeCobroHuerfano({ pedido: '0001' });
    expect(m).not.toContain('0,00');
    expect(m).toContain('sin importe en el aviso');
    expect(m).not.toContain('Autorización');
    expect(m).not.toContain('undefined');
  });
});

describe('mensajeContratoFirmado', () => {
  const base = {
    reservationId: 'r1',
    cliente: 'Andreea Mitoseriu',
    coche: 'Renault Megane',
    matricula: '4466LKK',
    numeroContrato: 'C-2026-0042',
    recogida: '02/12/2026 a las 10:00'
  };

  it('dice quién firmó, qué coche sale y cuándo', () => {
    const m = mensajeContratoFirmado(base);
    expect(m).toContain('Contrato firmado');
    expect(m).toContain('Andreea Mitoseriu');
    expect(m).toContain('Renault Megane');
    expect(m).toContain('4466LKK');
    expect(m).toContain('C-2026-0042');
    expect(m).toContain('02/12/2026 a las 10:00');
  });

  /**
   * ⚠️ **La decisión escrita, con su test.** Después de firmar queda SIEMPRE el
   * resto del alquiler, así que una línea de deuda saldría en casi todos los
   * avisos y dejaría de ser una señal; y `pendienteDeCobro()` excluye la fianza
   * a propósito, mientras lo que impide entregar son las dos cosas. Media
   * verdad sobre dinero es peor que ninguna: el importe entero está en la ficha.
   * Si algún día se decide meterlo, este test es el sitio donde se discute.
   */
  it('no habla de dinero', () => {
    const m = mensajeContratoFirmado({ ...base }, 'https://store.veltorent.com');
    expect(m).not.toContain('€');
    expect(m).not.toContain('Pendiente');
  });

  it('se calla lo que no consta en vez de escribir un hueco', () => {
    const m = mensajeContratoFirmado({ reservationId: 'r1', cliente: 'Ana', coche: '' });
    expect(m).not.toContain('undefined');
    expect(m).not.toContain('Contrato <code></code>');
    expect(m).not.toContain('Recoge el');
    // Sin coche ni matrícula no puede quedar un separador suelto en su línea.
    expect(m.split('\n').some((l) => l.trim() === '·')).toBe(false);
    expect(m).not.toContain(' · \n');
  });

  /**
   * ⚠️ **Sin nombre SÍ se escribe algo**, al revés que el resto. Un contrato
   * firmado sin arrendatario en el snapshot es trabajo pendiente de verdad, y
   * callarlo dejaría un aviso que no dice de quién es. Lo que no puede salir es
   * un hueco.
   */
  it('con el snapshot incompleto lo dice, no deja un hueco', () => {
    const m = mensajeContratoFirmado({ reservationId: 'r1', cliente: '   ', coche: 'Clio' });
    expect(m).toContain('sin nombre');
  });

  /**
   * ⚠️ **El fallo del sellado no lo cuenta nadie más.** `signContract` guarda
   * sin sellar antes que perder la firma del cliente —y hace bien—, pero hasta
   * ahora eso solo quedaba en el log: el PDF sale sin la línea «Firmado
   * digitalmente» y nada avisa. Y al revés importa igual: con el sello puesto
   * no se menciona, o el aviso normal pasaría a leerse como una advertencia.
   */
  it('avisa del sello que falló, y solo cuando falló', () => {
    expect(mensajeContratoFirmado({ ...base, selladoFallido: true })).toContain('SIN sello');
    expect(mensajeContratoFirmado(base)).not.toContain('sello');
  });

  it('el enlace a la ficha solo si hay dominio configurado', () => {
    expect(mensajeContratoFirmado(base)).not.toContain('<a href');
    expect(mensajeContratoFirmado(base, 'https://store.veltorent.com')).toContain(
      'https://store.veltorent.com/reservations/r1'
    );
  });

  it('escapa el HTML de lo que teclea una persona', () => {
    const m = mensajeContratoFirmado({
      ...base,
      cliente: 'Ana <b>Pérez</b> & Hijos',
      matricula: '<script>'
    });
    expect(m).not.toContain('<b>Pérez</b>');
    expect(m).toContain('&amp; Hijos');
    expect(m).not.toContain('<code><script></code>');
  });
});

describe('mensajeSolicitud', () => {
  const base = {
    id: 'abc123',
    referencia: 'P-4K7M9X',
    cliente: 'Marius Ionescu Pavel',
    telefono: '34600111222',
    coche: 'Citroën Berlingo',
    dias: 7,
    importe: 326.95,
    recogida: '02/11/2026 a las 10:00',
    devolucion: '09/11/2026 a las 10:00'
  };

  it('lleva lo que hace falta para llamar sin abrir nada', () => {
    const m = mensajeSolicitud(base);
    expect(m).toContain('Nueva pre-reserva');
    expect(m).toContain('P-4K7M9X');
    expect(m).toContain('Marius Ionescu Pavel');
    // Formateado con la misma función que el correo, no con otra.
    expect(m).toContain('+34 600 111 222');
    expect(m).toContain('Citroën Berlingo');
    expect(m).toContain('7 días');
    expect(m).toContain('326,95');
  });

  it('un solo día no se escribe en plural', () => {
    expect(mensajeSolicitud({ ...base, dias: 1 })).toContain('1 día ');
    expect(mensajeSolicitud({ ...base, dias: 1 })).not.toContain('1 días');
  });

  /**
   * ⚠️ **La devolución es la fecha que el visitante PIDIÓ.** Lo que la solicitud
   * guarda en `returnDate` es el fin de la ventana de disponibilidad, que es
   * **exclusivo** —el día siguiente a medianoche—: leído como fecha de
   * devolución, el aviso anuncia un día más de alquiler. Le costó un día al
   * asistente (3 de octubre de 2026) y lo seguía costando al correo. Aquí llega
   * ya formateado por quien llama, y el test fija que se pinta tal cual.
   */
  it('imprime las fechas que le dan, sin recalcular ninguna', () => {
    const m = mensajeSolicitud(base);
    expect(m).toContain('Recoge el 02/11/2026 a las 10:00');
    expect(m).toContain('Devuelve el 09/11/2026 a las 10:00');
  });

  /**
   * ⚠️ **El lugar no es un adorno:** una pre-reserva del aeropuerto es la que
   * cuesta un desplazamiento, y saberlo antes de llamar es saber si hay que
   * hablar de un suplemento.
   */
  it('dice dónde lo quiere recoger y qué escribió, si consta', () => {
    const m = mensajeSolicitud({ ...base, lugar: 'Aeropuerto T1', nota: 'Necesito silla' });
    expect(m).toContain('Recogida en Aeropuerto T1');
    expect(m).toContain('«Necesito silla»');
  });

  it('se calla lo que no consta en vez de escribir un hueco', () => {
    const m = mensajeSolicitud({ ...base, nota: '   ' });
    expect(m).not.toContain('undefined');
    expect(m).not.toContain('Recogida en');
    expect(m).not.toContain('«»');
  });

  /**
   * ⚠️ **Este es el test que de verdad importa de este mensaje.** El nombre y
   * la nota los escribe un **desconocido** en un formulario público, y con
   * `parse_mode: 'HTML'` un `<` sin escapar hace que Telegram conteste `400
   * can't parse entities` y el aviso **no llegue** — o sea, quedarse sin saber
   * que hay un cliente esperando una llamada con un precio que caduca.
   */
  it('escapa el HTML de un formulario público', () => {
    const m = mensajeSolicitud({
      ...base,
      cliente: '<script>alert(1)</script>',
      nota: 'Silla & 2 maletas <grande>'
    });
    expect(m).not.toContain('<script>');
    expect(m).toContain('&lt;script&gt;');
    expect(m).toContain('Silla &amp; 2 maletas &lt;grande&gt;');
  });

  it('el enlace de WhatsApp siempre, y el de la ficha solo con dominio', () => {
    const sinBase = mensajeSolicitud(base);
    expect(sinBase).toContain('https://wa.me/34600111222');
    expect(sinBase).not.toContain('Ver la solicitud');

    const conBase = mensajeSolicitud(base, 'https://store.veltorent.com');
    expect(conBase).toContain('https://store.veltorent.com/booking-requests/abc123');
  });

  /**
   * ⚠️ **No lleva un texto redactado para el cliente**, al revés que el
   * recordatorio de devolución: ese borrador vive en la ficha, es editable antes
   * de enviar y no se guarda. Una segunda redacción aquí sería una segunda
   * fuente de verdad de lo que se le dice a un cliente.
   */
  it('no redacta nada para pegarle al cliente', () => {
    expect(mensajeSolicitud(base)).not.toContain('<pre>');
  });
});

/**
 * ⚠️ **Los dos entornos escriben al MISMO chat.** Hoy lo hacen por dos bots
 * distintos —`@VeltoDevBot` y `@VeltoMobilityBot`—, así que llegan a dos
 * conversaciones; pero `TELEGRAM_CHAT_ID` es el mismo número en los dos `.env`,
 * y lo único que los separa es una decisión que no está escrita en el código.
 * Un aviso de cobro de desarrollo enseña una cifra que no ha entrado en ningún
 * sitio, y el recordatorio de devolución trae además un texto listo para
 * pegarle a un cliente.
 *
 * Es la misma regla que `asuntoDeCorreo()`, aplicada donde se **envía**.
 */
describe('la marca del entorno', () => {
  const proyecto = process.env.GCLOUD_PROJECT;
  afterEach(() => {
    if (proyecto === undefined) delete process.env.GCLOUD_PROJECT;
    else process.env.GCLOUD_PROJECT = proyecto;
  });

  it('en producción no toca el mensaje', () => {
    process.env.GCLOUD_PROJECT = 'rentalcar-veltomobility';
    expect(textoDeEntorno('💳 <b>Cobro recibido</b>')).toBe('💳 <b>Cobro recibido</b>');
  });

  it('fuera de producción lo marca, delante y en su propia línea', () => {
    process.env.GCLOUD_PROJECT = 'velto-store';
    expect(textoDeEntorno('💳 Cobro')).toBe('(DEV)\n💳 Cobro');
  });

  /**
   * ⚠️ **Lo que no se reconozca se marca**, igual que en `esProduccion()`: una
   * copia del proyecto para probar una migración saldría sin marcar si la
   * pregunta se hiciera al revés.
   */
  it('un proyecto desconocido cuenta como desarrollo', () => {
    process.env.GCLOUD_PROJECT = 'velto-store-copia';
    expect(textoDeEntorno('x').startsWith('(DEV)')).toBe(true);
    delete process.env.GCLOUD_PROJECT;
    expect(textoDeEntorno('x').startsWith('(DEV)')).toBe(true);
  });
});

describe('mensajeContacto — la consulta del formulario de la web', () => {
  const base = {
    referencia: 'C-ABC234',
    motivo: 'Quiere alquilar',
    nombre: 'Juan García',
    telefono: '34623766181',
    correoSalio: 'enviado' as const
  };

  it('lleva el motivo, la referencia, el nombre y el teléfono', () => {
    const m = mensajeContacto(base);
    expect(m).toContain('📨 <b>Nueva consulta de la web</b>');
    expect(m).toContain('Quiere alquilar');
    expect(m).toContain('<code>C-ABC234</code>');
    expect(m).toContain('<b>Juan García</b>');
    // El teléfono formateado y en <code>: en Telegram se copia tocándolo.
    expect(m).toContain('<code>+34 623 766 181</code>');
  });

  it('abre WhatsApp, que es la única acción posible', () => {
    // No hay pantalla de consultas en el backoffice, así que no hay ficha a la
    // que ir: contestar es todo lo que se puede hacer con este aviso.
    expect(mensajeContacto(base)).toContain('https://wa.me/34623766181');
  });

  /**
   * ⚠️ **La razón de ser del aviso**: si el correo no salió, este mensaje es el
   * ÚNICO sitio donde queda la consulta — el documento se borra a las 24 h y esa
   * colección no tiene pantalla.
   */
  it('cuando el correo NO salió, lo dice', () => {
    const m = mensajeContacto({ ...base, correoSalio: 'fallo' });
    expect(m).toContain('⚠️ <b>El correo NO salió.</b>');
    expect(m).toContain('se borra a las 24 h');
  });

  it('y distingue el entorno sin configurar de un envío que falló', () => {
    // Las dos cosas significan «no está en el buzón», pero lo que hay que
    // arreglar es distinto.
    expect(mensajeContacto({ ...base, correoSalio: 'sin-clave' })).toContain(
      'no tiene Resend configurado'
    );
  });

  it('con el correo enviado NO dice nada de correos', () => {
    // El control del test de arriba: sin esto, pasaría igual con la línea
    // puesta siempre.
    const m = mensajeContacto(base);
    expect(m).not.toContain('NO salió');
    expect(m).not.toContain('correo');
  });

  it('pinta las filas de su rama tal y como se las dan', () => {
    const m = mensajeContacto({
      ...base,
      filas: ['Cuánto tiempo: 4 a 7 días', 'Qué coche busca: una furgoneta'],
      correo: 'juan@correo.com'
    });
    expect(m).toContain('juan@correo.com');
    expect(m).toContain('Cuánto tiempo: 4 a 7 días');
    expect(m).toContain('Qué coche busca: una furgoneta');
  });

  it('lo que no consta se calla', () => {
    const m = mensajeContacto({ ...base, filas: [], mensaje: '   ' });
    expect(m).not.toContain('«');
    expect(m).not.toContain('undefined');
    expect(m.split('\n').filter((l) => l === '').length).toBeLessThan(3);
  });

  it('el mensaje de la persona va ENTERO y entre guillemets', () => {
    const texto = 'Necesito una furgoneta para una mudanza el sábado por la mañana';
    expect(mensajeContacto({ ...base, mensaje: texto })).toContain(`«${texto}»`);
  });

  /**
   * ⚠️ **Todo lo escribe un desconocido en un formulario público**, y con
   * `parse_mode: 'HTML'` un `<` suelto hace que la API conteste
   * `400 can't parse entities` y **el aviso no llegue**. O sea que un robot
   * podría apagar el aviso de las consultas con un `<` en el nombre.
   */
  it('escapa el nombre, el mensaje y las filas', () => {
    const m = mensajeContacto({
      ...base,
      nombre: '<b>Juan</b>',
      mensaje: 'quiero un coche <grande> & barato',
      filas: ['Qué coche busca: <script>']
    });
    expect(m).toContain('&lt;b&gt;Juan&lt;/b&gt;');
    expect(m).toContain('&lt;grande&gt; &amp; barato');
    expect(m).toContain('&lt;script&gt;');
    // Y las etiquetas propias del mensaje siguen siendo etiquetas.
    expect(m).toContain('<b>Nueva consulta de la web</b>');
  });

  it('sin nombre no deja un hueco', () => {
    expect(mensajeContacto({ ...base, nombre: '  ' })).toContain('<b>sin nombre</b>');
  });
});

/**
 * El segundo cargo sobre una fila ya saldada.
 *
 * ⚠️ El caso que importa es el **control** contra `mensajeCobroHuerfano`: aquel
 * afirma que no hay ningún cobro con ese pedido, y aquí sí lo hay. Un aviso que
 * manda a buscar donde no es cuesta más que no avisar.
 */
describe('mensajeCobroDuplicado', () => {
  it('dice que el pago ya estaba saldado y que el dinero está en el banco', () => {
    const m = mensajeCobroDuplicado({
      pedido: '0002BBBB',
      paymentId: 'pay123',
      importe: 50,
      autorizacion: '944976'
    });
    expect(m).toContain('0002BBBB');
    expect(m).toContain('944976');
    expect(m).toMatch(/50,00/);
    expect(m).toMatch(/dos veces/i);
  });

  it('NO dice que no haya cobro con ese pedido — el control contra el huérfano', () => {
    const duplicado = mensajeCobroDuplicado({ pedido: '0002BBBB', paymentId: 'pay123' });
    const huerfano = mensajeCobroHuerfano({ pedido: '0002BBBB' });
    expect(huerfano).toMatch(/no hay ningún cobro/i);
    expect(duplicado).not.toMatch(/no hay ningún cobro/i);
  });

  it('lleva el enlace a la ficha cuando hay dominio', () => {
    const m = mensajeCobroDuplicado(
      { pedido: '0002BBBB', paymentId: 'pay123' },
      'https://store.veltorent.com/'
    );
    expect(m).toContain('https://store.veltorent.com/payments/pay123');
  });

  it('sin importe en el aviso NO escribe 0,00 €', () => {
    const m = mensajeCobroDuplicado({ pedido: '0002BBBB', paymentId: 'pay123' });
    expect(m).not.toMatch(/0,00/);
    expect(m).toMatch(/sin importe en el aviso/i);
  });
});
