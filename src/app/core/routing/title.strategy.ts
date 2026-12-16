import { Injectable, inject } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterStateSnapshot, TitleStrategy } from '@angular/router';
import { BRAND_CONFIG } from '@core/config/brand.config';
import { TranslateService } from '@core/i18n/translate.service';
import { tituloDeDocumento } from '@shared/utils/document-title.util';

/**
 * La marca tal y como va en la pestaña.
 *
 * ⚠️ **En MAYÚSCULAS, y derivada.** `BRAND_CONFIG.brandName` está en caja
 * normal porque se lee dentro de una frase; aquí va en mayúsculas porque es lo
 * que dicen hoy `index.html` y el manifiesto, y porque esos dos la repiten **a
 * mano por fuerza** —se pintan antes de que exista el bundle, igual que los
 * colores del arranque—. Con la marca en caja normal, la pestaña daría un salto
 * de mayúsculas a minúsculas en mitad de la carga.
 */
export const MARCA_EN_TITULOS = BRAND_CONFIG.brandName.toUpperCase();

/**
 * Quién pone el título de la pestaña en cada navegación.
 *
 * ⚠️ **Existe porque el cliente leía «Backoffice».** `index.html` es una
 * cáscara única: las cuatro rutas de cliente heredaban el título de la
 * herramienta interna. Ver `document-title.util.ts`.
 *
 * Tres cosas que conviene tener escritas:
 *
 * 1. ⚠️ **El router llama a `updateTitle()` en CADA navegación con éxito, lleve
 *    la ruta título o no.** Por eso el respaldo puede ser la marca a secas en
 *    vez de quedarse con el literal del HTML: al salir de `/pay/:id` hacia una
 *    pantalla privada, la pestaña vuelve a «VELTO MOBILITY» sola.
 * 2. ⚠️ **Lo que viaja en `Route.title` es una CLAVE i18n, no un texto**, y la
 *    resuelve esta clase. Si alguien quita este proveedor, la pestaña del
 *    cliente se llena de `payments.checkout.pageTitle` — feo y visible, que es
 *    exactamente lo que se quiere de un fallo así.
 * 3. ⚠️ **El idioma se resuelve al navegar y no se vuelve a mirar.** Se pensó
 *    en un `effect()` sobre el idioma para que la pestaña siguiera al selector,
 *    y se descartó porque hoy no podría dispararse nunca: las rutas privadas no
 *    llevan título y ninguna pantalla pública tiene selector de idioma
 *    (`app-language-selector` sale en dos sitios, el layout privado y el
 *    login). Sería código escrito y jamás ejecutado. El día que una pantalla
 *    privada lleve título, un cambio de idioma lo actualiza en la siguiente
 *    navegación.
 *
 * ⚠️ **Es una estrategia y no un `Title.setTitle()` por componente** porque lo
 * segundo deja «acordarse» como único mecanismo, y ése es el patrón de fallo
 * que este repositorio ya ha pagado cuatro veces con `.form-control` y dos con
 * `.btn-*`. Así, la quinta ruta pública que alguien añada sale con la marca a
 * secas; nunca con la palabra del backoffice.
 */
@Injectable({ providedIn: 'root' })
export class TituloDeLaPantalla extends TitleStrategy {
  private readonly title = inject(Title);
  private readonly i18n = inject(TranslateService);

  override updateTitle(snapshot: RouterStateSnapshot): void {
    // `buildTitle()` es heredado: devuelve el `title` de la ruta primaria más
    // profunda, que es justo la pregunta. Recorrer el árbol a mano para leerlo
    // de `data` sería reimplementarlo.
    const clave = this.buildTitle(snapshot);
    const parte = clave ? this.i18n.translate(clave) : '';
    this.title.setTitle(tituloDeDocumento(parte, MARCA_EN_TITULOS));
  }
}
