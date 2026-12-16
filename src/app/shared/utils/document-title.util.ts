/**
 * Cómo se compone el título de la pestaña.
 *
 * ⚠️ **Existe porque la pestaña del cliente decía «Backoffice».** `index.html`
 * es una cáscara única para toda la aplicación, así que las cuatro rutas de
 * cliente —`/pay/:id`, `/sign-contract/:token`, `/v/:code` y `/d/:id`—
 * heredaban el `<title>` del backoffice. Quien recibe un enlace de pago por
 * WhatsApp abría su móvil y leía, encima del importe, el nombre de la
 * herramienta interna de la agencia. Lo contó Dorel el 16 de diciembre de 2026.
 *
 * ⚠️ **Sin un solo `import`, y eso no es coquetería.** Es lo que la hace
 * comprobable sin cargar Angular ni la configuración de marca: quien llama pone
 * la marca, igual que `qrRects()` recibe la medida y `wrapPreferringCommas()`
 * el ancho. La constante vive en `@core/routing/title.strategy`, que es quien
 * ya tiene que importar de todas formas — en este repositorio el grafo va
 * `core → shared` y **nunca al revés** (ningún util importa de `@core`; los
 * guards y los servicios de `core/` sí importan de `@shared/utils`).
 */

/**
 * `parte · MARCA`, o la marca a secas cuando no hay parte.
 *
 * ⚠️ **La rama de «ya es la marca» no sobra.** El router llama a la estrategia
 * en **cada** navegación con éxito, lleve título la ruta o no, así que el día
 * que alguien ponga la marca como título de una pantalla la pestaña diría
 * «VELTO MOBILITY · VELTO MOBILITY». Es barato y se comprueba con un test.
 */
export function tituloDeDocumento(parte: string | undefined | null, marca: string): string {
  const limpio = (parte || '').trim();
  if (!limpio) return marca;
  if (limpio.toLowerCase() === marca.toLowerCase()) return marca;
  return `${limpio} · ${marca}`;
}
