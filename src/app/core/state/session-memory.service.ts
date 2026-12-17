import { Injectable } from '@angular/core';

/**
 * Lo que esta pestaña recuerda mientras dure la sesión.
 *
 * ⚠️ **Es el único sitio del frontend que toca `sessionStorage`.** Nació el 17
 * de diciembre de 2026 al pedir Dorel que el bloque «Datos de la reserva»
 * recordara si está plegado: eso es la segunda preferencia de pantalla que hay
 * que recordar, y la primera —los filtros de la lista de reservas— ya traía sus
 * tres `try/catch` escritos a mano. Copiarlos habría dejado dos sitios donde
 * decidir qué pasa en modo privado, y el segundo se enteraría tarde.
 *
 * ⚠️ **`sessionStorage`, NO `localStorage`**, y la regla es de las dos. Una
 * preferencia que sobrevive al cierre del navegador se encuentra puesta al día
 * siguiente sin que nadie la recuerde: con un filtro, la lista parece **vacía**;
 * con un panel plegado, el asistente parece haber perdido los datos del coche.
 * Con la sesión dura lo que dura la jornada en esa pestaña y muere con ella. Es
 * la misma elección que `FormDraftService`, y por el mismo motivo.
 *
 * ⚠️ **Y un fallo de almacenamiento no puede tumbar la pantalla.** En modo
 * privado `sessionStorage` existe y lanza al escribir; lo que se pierde es la
 * memoria, nunca la lista ni el formulario.
 */
@Injectable({ providedIn: 'root' })
export class SessionMemoryService {
  /** Lo guardado bajo esa clave, o `undefined` si no hay o no se puede leer. */
  leer(clave: string): unknown {
    try {
      const crudo = sessionStorage.getItem(clave);
      return crudo === null ? undefined : JSON.parse(crudo);
    } catch {
      /* Sin almacenamiento o con basura dentro: como si no hubiera nada. */
      return undefined;
    }
  }

  /**
   * Lo guardado, solo si de verdad es un booleano.
   *
   * ⚠️ **Un `!!` no vale.** Lo que vuelve lo escribió otra versión de la
   * aplicación —o alguien a mano en las herramientas del navegador—, y
   * `!!'false'`, `!!0` y `!!{}` contestan cosas que nadie guardó. Es la misma
   * cautela que `FilterMemoryService` aplica campo a campo, aquí con el único
   * tipo que hace falta.
   */
  leerBooleano(clave: string, porDefecto: boolean): boolean {
    const valor = this.leer(clave);
    return typeof valor === 'boolean' ? valor : porDefecto;
  }

  escribir(clave: string, valor: unknown): void {
    try {
      sessionStorage.setItem(clave, JSON.stringify(valor));
    } catch {
      /* Modo privado o cuota llena: se pierde la memoria, no la pantalla. */
    }
  }

  olvidar(clave: string): void {
    try {
      sessionStorage.removeItem(clave);
    } catch {
      /* Igual que arriba. */
    }
  }
}
