/**
 * El localizador de una reserva, tal y como lo ve el cliente.
 *
 * `R-JTUE6U`: los seis primeros caracteres del id de Firestore en mayúsculas.
 * No es un identificador nuevo ni se guarda en ningún sitio — es una forma
 * legible del que ya existe, para que alguien pueda leerlo por teléfono.
 *
 * ⚠️ **Es la GEMELA de `functions/src/documents/locator.ts`**, duplicada por lo
 * mismo que el IVA y la curva de precios: la app y las functions compilan con
 * tsconfigs separados y no pueden compartir módulo. Si cambia allí, cambia
 * aquí — y los dos specs afirman los mismos casos a propósito, que es lo único
 * que impide que diverjan.
 *
 * ⚠️ **Y la divergencia NO es hipotética: ya había pasado dentro de la propia
 * app.** La fórmula estaba escrita a mano en tres sitios y con dos prefijos
 * distintos — `R-` en el formulario de gastos (dos veces, y una de ellas
 * **persistida** en `expenseSnapshot.locator`) y `#` en el buscador global. O
 * sea que el buscador enseñaba `#JTUE6U` del mismo alquiler cuyo justificante
 * decía `R-JTUE6U`. Es exactamente lo que el comentario de la gemela dice que
 * se extrajo para evitar: dos papeles del mismo alquiler con dos referencias
 * que no se parecen.
 *
 * ⚠️ **Se copia esto, nunca el id.** Seis caracteres no permiten reconstruir
 * los veinte, y el id es el secreto del enlace corto `/d/r{id}`: un
 * identificador que ya es secreto en un sitio no se reutiliza como dirección en
 * otro.
 */
export function reservationLocator(reservationId: string | undefined | null): string {
  return `R-${(reservationId || '').slice(0, 6).toUpperCase()}`;
}
