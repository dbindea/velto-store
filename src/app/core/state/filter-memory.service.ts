import { Injectable, inject } from '@angular/core';
import { SessionMemoryService } from './session-memory.service';

/**
 * Los filtros de una lista, recordados mientras dure la sesión.
 *
 * ⚠️ **Existe porque volver de una ficha perdía el filtro.** Lo pidió Dorel el
 * 16 de diciembre de 2026: «si me voy a una reserva y vuelvo que esté ahí el
 * filtro persistente». Hoy, al salir de la lista el componente se destruye y
 * vuelve a nacer en blanco.
 *
 * ⚠️ **`sessionStorage`, NO `localStorage`.** Un filtro que sobrevive al cierre
 * del navegador hace que la lista parezca **vacía** al día siguiente, y eso no
 * se lee como un filtro puesto: se lee como que no hay reservas. Es exactamente
 * la razón por la que esta pantalla dejó de abrirse en `reserved`. Con la
 * sesión, el filtro dura lo que dura la jornada en esa pestaña y muere con
 * ella. Es la misma elección que `FormDraftService`, y por el mismo motivo.
 *
 * ⚠️ **El almacenamiento en sí lo pone `SessionMemoryService`**, que es quien
 * sabe qué hacer cuando no hay. Lo de aquí es lo que NO es genérico: el espacio
 * de nombres `filtros:` y la fusión sobre el valor por defecto.
 *
 * ⚠️ **Y NO se usa la URL**, que era la otra opción. La ficha de la reserva
 * vuelve con `router.navigate(['/reservations'])` en cuatro sitios, y la
 * edición y la creación en más: por la URL habría que tocar todas esas llamadas
 * para que arrastraran los parámetros, y la primera que se olvidara perdería el
 * filtro sin que nada lo dijera. Queda anotado que la URL es lo que haría falta
 * el día que un filtro tenga que poderse **compartir** por WhatsApp.
 *
 * ⚠️ **Y lo guardado NO se cree a ciegas.** Lo que vuelve de `sessionStorage`
 * es texto que escribió una versión anterior de la aplicación: puede traer
 * campos que ya no existen o faltar los que se añadieron. Por eso se funde
 * siempre sobre un valor por defecto en vez de devolverse tal cual.
 */
@Injectable({ providedIn: 'root' })
export class FilterMemoryService {
  private readonly sesion = inject(SessionMemoryService);

  private clave(lista: string): string {
    return `filtros:${lista}`;
  }

  /**
   * Lo guardado para esta lista, fundido sobre `porDefecto`.
   *
   * Devuelve `porDefecto` intacto si no hay nada, si el almacenamiento no está
   * disponible (modo privado) o si lo guardado no se puede interpretar.
   */
  leer<T extends object>(lista: string, porDefecto: T): T {
    const guardado = this.sesion.leer(this.clave(lista));
    if (!guardado || typeof guardado !== 'object' || Array.isArray(guardado)) {
      return porDefecto;
    }
    /**
     * ⚠️ **Solo se aceptan las claves que `porDefecto` declara**, y además con
     * su mismo tipo. Sin eso, un `sessionStorage` manipulado a mano o escrito
     * por una versión anterior puede meter en el filtro un valor con la forma
     * que le dé la gana — y lo que hay detrás es un `.filter()` que decide qué
     * reservas ve el operador.
     */
    const resultado: Record<string, unknown> = { ...(porDefecto as Record<string, unknown>) };
    for (const [k, v] of Object.entries(guardado as Record<string, unknown>)) {
      const esperado = (porDefecto as Record<string, unknown>)[k];
      if (esperado !== undefined && typeof v === typeof esperado) {
        resultado[k] = v;
      }
    }
    return resultado as T;
  }

  /** Guarda el filtro. Un fallo de almacenamiento no puede tumbar la pantalla. */
  escribir(lista: string, valor: object): void {
    this.sesion.escribir(this.clave(lista), valor);
  }

  /** Olvida lo guardado. Lo llama «Quitar filtros». */
  olvidar(lista: string): void {
    this.sesion.olvidar(this.clave(lista));
  }
}
