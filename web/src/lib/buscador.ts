/**
 * La lógica del buscador: los límites de las fechas, la propuesta inicial y el
 * comportamiento de los dos campos entre sí.
 *
 * ⚠️ **Vive aparte del marcado por la misma razón que el marcado vive en un
 * componente:** desde el 30 de septiembre de 2026 el buscador sale en la
 * portada **y** en la página de resultados, y lo que no puede haber son dos
 * copias de estas reglas. La de la portada llevaba tres cosas que la de
 * resultados no tenía —el lugar de recogida, la propuesta de fechas y que la
 * devolución siga a la recogida conservando los días—, así que corregir las
 * fechas en los resultados se comportaba distinto de elegirlas en la portada.
 *
 * ⚠️ **Todo en hora LOCAL, y nada de `toISOString()`.** Un `datetime-local`
 * habla `yyyy-MM-ddTHH:mm` en la hora del que mira; pasar por UTC convierte una
 * recogida a las 00:30 de Madrid en las 22:30 del día anterior.
 *
 * ⚠️ **Y las comparaciones son de CADENAS.** `yyyy-MM-ddTHH:mm` ordena igual
 * alfabéticamente que cronológicamente —para eso es ese formato—, así que no
 * hace falta construir `Date` para decidir si una fecha va antes que otra.
 */

import { montarComboZonas } from './zonas-combo';
import { abrirCalendario, montarCalendarios } from './fecha-panel';
import { ocupar } from './boton-ocupado';

/** Las 10:00, cuando abre la oficina. Nadie recoge un coche a medianoche. */
export const RECOGIDA_POR_DEFECTO = 10;
export const DIAS_POR_DEFECTO = 3;

/**
 * Los días que se preseleccionan al ENCADENAR recogida → devolución.
 *
 * ⚠️ **Una semana, y es distinto de `DIAS_POR_DEFECTO`.** Aquellos tres son
 * la propuesta con la que nace la página; ésta es la que pidió Dorel para el
 * recorrido encadenado, donde el visitante acaba de elegir la recogida y lo
 * siguiente que ve es el calendario de la devolución. Son dos momentos y dos
 * decisiones: fundirlos en una constante haría que cambiar uno moviera el otro.
 */
export const DIAS_ENCADENADOS = 7;

/** `yyyy-MM-ddTHH:mm` en hora local, que es lo que lee un `datetime-local`. */
export function comoCampo(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

export function sumarDias(valor: string, dias: number): string {
  const d = new Date(valor);
  d.setDate(d.getDate() + dias);
  return comoCampo(d);
}

/**
 * Redondea hacia arriba al cuarto de hora.
 *
 * ⚠️ **El `min` tiene que caer en la REJILLA del `step`, y esto costó un botón
 * que no hacía nada.** Con `step="900"` el navegador cuenta los cuartos **desde
 * `min`**, no desde la hora en punto: con `min` a las 16:19 los valores válidos
 * son 16:19, 16:34, 16:49… y unas 10:00 propuestas **no están entre ellos**. El
 * campo queda inválido, el formulario no se envía y pulsar no hace nada. Sin
 * error en consola y sin nada que mirar.
 */
export function alCuarto(d: Date): Date {
  const c = new Date(d);
  c.setSeconds(0, 0);
  c.setMinutes(Math.ceil(c.getMinutes() / 15) * 15);
  return c;
}

/** Mañana a las diez, y tres días. */
export function propuestaInicial(ahora = new Date()): { desde: string; hasta: string } {
  const d = new Date(ahora);
  d.setDate(d.getDate() + 1);
  d.setHours(RECOGIDA_POR_DEFECTO, 0, 0, 0);
  const desde = comoCampo(d);
  return { desde, hasta: sumarDias(desde, DIAS_POR_DEFECTO) };
}

/**
 * Acepta las dos formas que puede traer la URL.
 *
 * ⚠️ **Y eso NO es un parche de compatibilidad.** El buscador manda
 * `yyyy-MM-ddTHH:mm` —una recogida es un instante—, pero por ahí fuera hay
 * enlaces compartidos con el formato anterior, de solo fecha. Con la expresión
 * estricta, el visitante que ya había elegido fechas aterrizaba en un
 * formulario vacío y tenía que repetirlas.
 */
const CON_HORA = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;
const SOLO_FECHA = /^\d{4}-\d{2}-\d{2}$/;

export function instanteDeLaUrl(v: string | null): string | null {
  if (!v) return null;
  if (CON_HORA.test(v)) return v;
  if (SOLO_FECHA.test(v)) return `${v}T${String(RECOGIDA_POR_DEFECTO).padStart(2, '0')}:00`;
  return null;
}

export interface CamposBuscador {
  lugar: HTMLInputElement | null;
  desde: HTMLInputElement;
  hasta: HTMLInputElement;
  form: HTMLFormElement;
}

export interface OpcionesBuscador {
  /** Lo que traía la URL. Sin esto, se propone mañana a las diez. */
  valores?: { desde?: string | null; hasta?: string | null; lugar?: string | null };
  /**
   * Si se pasa, el envío **no navega**: se intercepta y se llama a esto. Es lo
   * que separa la portada —que salta a `/reservar`— de la página de
   * resultados, que vuelve a consultar sin recargar.
   */
  /**
   * ⚠️ **Devuelve una promesa para que el botón sepa cuándo soltarse.** En la
   * portada esto no existe —el formulario navega y lo apaga el navegador—,
   * pero en los resultados la búsqueda es una llamada a la API y el botón se
   * quedaba vivo: pulsar tres veces lanzaba tres consultas.
   */
  alBuscar?: (v: { desde: string; hasta: string; lugar: string }) => void | Promise<unknown>;
}

/**
 * Deja el buscador funcionando. Devuelve los campos, que es lo que la página
 * necesita después para leer las fechas al pedir un coche.
 */
export function montarBuscador(opciones: OpcionesBuscador = {}): CamposBuscador | null {
  const form = document.getElementById('buscador') as HTMLFormElement | null;
  const desde = document.getElementById('desde') as HTMLInputElement | null;
  const hasta = document.getElementById('hasta') as HTMLInputElement | null;
  if (!form || !desde || !hasta) return null;

  const lugar = document.getElementById('lugar') as HTMLInputElement | null;
  const aspa = document.getElementById('limpiar-lugar');
  const envoltorio = lugar?.closest('.campo-con-aspa');

  if (lugar && aspa && envoltorio) {
    /*
     * La lista de zonas, con su precio dentro de cada fila. Sustituye al
     * `<datalist>`: su lista la pinta el navegador fuera de la página y ningún
     * CSS la alcanza, y el precio solo cabía en el atributo `label`, que **solo
     * Chrome enseña junto al valor** — en Firefox la lista salía sin un nombre
     * de pueblo y en Safari sin un precio.
     */
    montarComboZonas(lugar);

    if (opciones.valores?.lugar) lugar.value = opciones.valores.lugar;

    /*
     * ⚠️ **Se escucha `input` y además `change`.** `change` solo salta al salir
     * del campo, así que el aspa no aparecería hasta entonces; y elegir del
     * `<datalist>` con el ratón no dispara `input` en todos los navegadores.
     */
    const refrescarAspa = () =>
      envoltorio.classList.toggle('tiene-texto', lugar.value.length > 0);
    lugar.addEventListener('input', refrescarAspa);
    lugar.addEventListener('change', refrescarAspa);

    aspa.addEventListener('click', () => {
      lugar.value = '';
      refrescarAspa();
      // Quien borra es porque va a escribir otra cosa: sin esto hay que volver
      // a tocar el campo, y en un móvil eso es cerrar el teclado y abrirlo.
      lugar.focus();
    });
    refrescarAspa();
  }

  /*
   * ⚠️ **El `min` de un `datetime-local` NECESITA la hora.** Con `yyyy-MM-dd` a
   * secas **ignora el atributo entero y sin avisar**, así que se podrían elegir
   * fechas pasadas y nada fallaría. Medido en la página de resultados el 29 de
   * septiembre de 2026: una recogida de 2020 pasaba `checkValidity()`.
   */
  const ahoraCampo = comoCampo(alCuarto(new Date()));
  desde.min = ahoraCampo;
  hasta.min = ahoraCampo;

  const dadas = opciones.valores?.desde && opciones.valores?.hasta;
  if (dadas) {
    desde.value = opciones.valores!.desde!;
    hasta.value = opciones.valores!.hasta!;
  } else {
    // Quien mira ya tiene algo que corregir en vez de dos campos vacíos que
    // hay que rellenar antes de ver un precio.
    const p = propuestaInicial();
    desde.value = p.desde;
    hasta.value = p.hasta;
  }

  /**
   * ⚠️ **La devolución SIGUE a la recogida, y por eso la mueve.** Sin esto se
   * puede pedir un alquiler que termina antes de empezar: el navegador no
   * relaciona dos campos por su cuenta. Y `min` por sí solo no basta —marca el
   * campo como inválido y deja el valor puesto—, así que además se recoloca
   * conservando los días elegidos: mover la recogida al día siguiente no puede
   * recortarle el alquiler a nadie.
   */
  const ajustarDevolucion = () => {
    if (!desde.value) return;
    hasta.min = desde.value;
    if (!hasta.value || hasta.value <= desde.value) {
      hasta.value = sumarDias(desde.value, DIAS_POR_DEFECTO);
    }
  };

  let anterior = desde.value;
  desde.addEventListener('change', () => {
    if (desde.value && hasta.value && anterior && hasta.value > anterior) {
      const dias = Math.round(
        (new Date(hasta.value).getTime() - new Date(anterior).getTime()) / 86_400_000
      );
      if (dias > 0) hasta.value = sumarDias(desde.value, dias);
    }
    anterior = desde.value;
    ajustarDevolucion();
  });

  hasta.addEventListener('change', ajustarDevolucion);
  ajustarDevolucion();

  /*
   * El calendario de Velto delante del del navegador.
   *
   * ⚠️ **Va DESPUÉS de poner `min` y `value`**, no antes: el panel los lee del
   * campo al abrirse, así que montado primero se quedaría con unos límites que
   * todavía no existían y ofrecería días que el campo rechaza.
   *
   * ⚠️ **Y con el dedo NO se monta**, que lo decide el propio módulo: la hoja
   * del sistema está mejor hecha para el pulgar, y aquí no hay ningún motivo
   * para sustituirla.
   */
  montarCalendarios();

  /**
   * El recorrido encadenado: recogida → devolución → ver precios.
   *
   * Lo pidió Dorel el 1 de diciembre de 2026: *«al pulsar Seleccionar sobre la
   * fecha de recogida quiero que se cierre el calendario con fade-out y que se
   * abra el de devolución con fade-in, con la fecha preseleccionada de una
   * semana… y al apretar Seleccionar se cierre con fade-out y luego ver
   * precios»*.
   *
   * ⚠️ **Vive aquí y no en el panel**, que no sabe qué campo lleva a cuál: lo
   * visten también la ficha del coche y la página de reservar, y allí no hay
   * ninguna cadena. El panel solo avisa de que se ha elegido.
   *
   * ⚠️ **Y la cadena solo corre con el calendario de la casa**, que es el único
   * que emite el aviso. Con el dedo manda la hoja del sistema y no pasa nada:
   * el recorrido sigue siendo el de siempre, campo a campo.
   */
  desde.addEventListener('calendario:seleccionado', () => {
    /*
     * ⚠️ **Una semana, aunque hubiera otra duración elegida.** El `change` de
     * arriba conserva la duración que el visitante tuviera puesta —3 días por
     * defecto— y aquí se pisa a propósito: lo que se pidió es que el calendario
     * de devolución se abra **con una semana preseleccionada**. No se pierde
     * nada, porque el calendario que se abre a continuación es justamente donde
     * se cambia.
     *
     * La hora ya es la de apertura: `sumarDias()` conserva la de la recogida, y
     * ésa nace en `RECOGIDA_POR_DEFECTO` (las 10:00).
     */
    if (desde.value) {
      hasta.min = desde.value;
      hasta.value = sumarDias(desde.value, DIAS_ENCADENADOS);
    }
    abrirCalendario(hasta, { fundido: true });
  });

  hasta.addEventListener('calendario:seleccionado', () => {
    /*
     * ⚠️ **`requestSubmit()` y no `submit()`**: aquél dispara el evento —que es
     * lo que atiende `alBuscar` en la página de resultados— y pasa por la
     * validación del formulario; `submit()` se los salta los dos, así que en
     * resultados no buscaría nada y en la portada navegaría con campos vacíos.
     *
     * En la portada no hay manejador y el formulario navega a `/reservar` con
     * sus parámetros, que es exactamente «ver precios».
     */
    form.requestSubmit();
  });

  if (opciones.alBuscar) {
    const alBuscar = opciones.alBuscar;
    const boton = form.querySelector<HTMLButtonElement>('button[type="submit"]');
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      /*
       * ⚠️ **El botón se apaga mientras dura la consulta.** Aquí el
       * formulario no navega —lo atiende este manejador—, así que nada lo
       * apagaba: tres clics eran tres llamadas a la API, y la última en
       * volver no tiene por qué ser la última que se pidió. Mismo mecanismo
       * que la pre-reserva, en `boton-ocupado.ts`.
       */
      const o = boton ? ocupar(boton, 'Buscando…') : null;
      Promise.resolve(alBuscar({ desde: desde.value, hasta: hasta.value, lugar: lugar?.value ?? '' }))
        .finally(() => o?.libre());
    });
  }

  return { form, desde, hasta, lugar };
}
