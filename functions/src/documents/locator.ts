/**
 * El localizador de una reserva, tal y como lo ve el cliente.
 *
 * `R-P2RJP0`: los seis primeros caracteres del id de Firestore en mayúsculas.
 * No es un identificador nuevo ni se guarda en ningún sitio — es una forma
 * legible del que ya existe, para que alguien pueda leerlo por teléfono.
 *
 * ⚠️ **Vive aquí porque lo imprimen TRES documentos distintos** —el
 * justificante de reserva, el parte de inspección y el recibo de cobro—. Estaba
 * escrito a mano dentro del justificante; en cuanto el recibo necesitó el mismo
 * dato, dos copias de la misma fórmula empiezan a poder divergir — y el cliente
 * tendría en la mano dos papeles del mismo alquiler con dos referencias que no
 * se parecen.
 *
 * ⚠️ **Y hay una CUARTA copia, en la app**, que es la que lo enseña en la ficha
 * de la reserva: `src/app/shared/utils/reservation-locator.util.ts`. No puede
 * ser la misma —la app y las functions compilan con tsconfigs separados—, así
 * que se duplica como el IVA y la curva de precios, y los dos specs afirman los
 * mismos casos a propósito. Si cambia la fórmula aquí, cambia allí.
 *
 * El rótulo con el que se imprime es «Localizador / Booking reference / Cod
 * rezervare» (`documents-pdf.ts`), y la pantalla usa el mismo: dos palabras
 * para el mismo número son dos palabras que el operador y el cliente no
 * comparten.
 */
export function reservationLocator(reservationId: string): string {
  return `R-${(reservationId || '').slice(0, 6).toUpperCase()}`;
}
