/**
 * Días apartados de un coche: ni una reserva, ni su estado.
 *
 * Lo pidió Dorel el 1 de diciembre de 2026: *«si tengo no disponible un coche
 * durante 3 días a futuro, por un mantenimiento o algo, no sé cómo marcar
 * aquellos días sin paralizar por el estado de mantenimiento todo el alquiler
 * de este coche»*.
 *
 * ## Por qué una colección propia, y no lo que uno intenta primero
 *
 * ⚠️ **Una reserva ficticia necesita un CLIENTE ficticio.**
 * `createReservationWithClient()` no admite otra cosa, así que esa persona
 * inventada entra en la lista de clientes y en cada `clientSnapshot`. Y después
 * el resumen de las 9:00 anuncia una entrega y una devolución que nadie va a
 * hacer, y el aviso de las 10:00 **redacta un WhatsApp de prórroga** para ese
 * cliente que no existe.
 *
 * ⚠️ **El estado del coche no sabe de fechas, y además no sobrevive a un
 * alquiler.** `maintenance` **no bloquea** en el backoffice —se ofrece con un
 * aviso— y en la web **quita el coche entero del escaparate**
 * (`PUBLIC_UNAVAILABLE_STATUSES`), o sea que desaparecen su ficha y su
 * posicionamiento con los tres días y con los trescientos. `out_of_service`
 * bloquea en todas las fechas. Y el parte de entrega lo pone en `rented` y la
 * devolución lo devuelve a `available` (`statusAfterReturn`), así que una marca
 * puesta a mano hoy se pierde en la siguiente entrega: el estado es un hecho de
 * **hoy** y esto es una intención a **futuro**.
 *
 * ⚠️ **Y tampoco es un `VehicleMaintenance`**, aunque sea lo más parecido:
 * `nextDueDate` significa «hay que hacerlo antes de», no «el coche está fuera
 * ese día». Dos significados en el mismo campo es el problema que ya se evitó
 * con `vatExempt` —dos datos para el mismo hecho son dos datos que pueden
 * discrepar—. Además aquel formulario pide coste, proveedor, factura y
 * kilómetros; esto pide dos fechas y un motivo.
 */

/**
 * Por qué está apartado el coche.
 *
 * ⚠️ **`rented_by_owner` NO es un alquiler de Velto, y ese es todo el motivo de
 * que exista.** Lo explicó Dorel: *«un coche de un colaborador se puede
 * alquilar por cuenta del cliente porque el coche es suyo, o me puede decir de
 * tal fecha a tal fecha lo tiene un amigo mío alquilado y yo no pinto nada en
 * esto»*. Ahí no hay contrato nuestro, ni precio, ni cliente, ni filas de
 * cobro, porque no hay ningún euro de Velto: el coche simplemente no está.
 *
 * ⚠️ **Lo que NO hay, y es deliberado, es un «lo alquilo yo sin reserva».** Eso
 * sí sería dinero fuera de los libros y un coche que vuelve sin que nada lo
 * registre. Si lo alquila Velto, es una reserva — y para «se lo lleva sin
 * pagar» ya está la entrega a crédito, que es una decisión por alquiler y queda
 * anotada en `workflowExceptions[]`.
 */
export type VehicleBlockReason =
  | 'maintenance'
  | 'repair'
  | 'own_use'
  | 'rented_by_owner'
  | 'other';

export interface VehicleBlock {
  id?: string;

  vehicleId: string;

  /**
   * Primer día apartado, a medianoche local.
   *
   * ⚠️ **Se escribe con `Timestamp.fromDate()`, NUNCA con `toTimestamp()`.**
   * Aquél devuelve un **mapa** plano `{ seconds, nanoseconds }` y Firestore
   * ordena por tipo antes que por valor: con él, cualquier `where` de rango
   * sobre este campo devolvería **cero documentos sin un solo error**. Es lo
   * que dejó el resumen diario dos meses sin una sola entrega.
   */
  from: any;

  /**
   * Último día apartado, **INCLUSIVO**.
   *
   * ⚠️ **Y está escrito aquí porque en esta misma aplicación convive la
   * convención contraria.** `widenToFullDays()` usa el fin **exclusivo** —el
   * día siguiente a medianoche— y esa diferencia ya costó un día de alquiler
   * **dos veces**: el asistente abriendo cuatro días donde se pidieron tres, y
   * el correo de la pre-reserva anunciando la devolución un día tarde hasta el
   * 30 de noviembre de 2026.
   *
   * Aquí es inclusivo porque es lo que el operador marca en el calendario y lo
   * que ya usa `occupiedDays()`, que pinta **las dos puntas**. La conversión a
   * la ventana de la web —`{inicio, fin}` con fin exclusivo— se escribe una
   * sola vez, dentro del util.
   */
  to: any;

  reason: VehicleBlockReason;

  /** Texto libre del operador. No sale a internet. */
  notes?: string;

  createdAt?: any;
  createdBy?: string | null;
}

/**
 * ⚠️ **Claves i18n, nunca texto.** Un mapa con español dentro atraviesa el pipe
 * sin cambios y el español se cuela en la interfaz inglesa y rumana.
 */
export const VEHICLE_BLOCK_REASON_LABELS: Record<VehicleBlockReason, string> = {
  maintenance: 'vehicles.blocks.reasons.maintenance',
  repair: 'vehicles.blocks.reasons.repair',
  own_use: 'vehicles.blocks.reasons.ownUse',
  rented_by_owner: 'vehicles.blocks.reasons.rentedByOwner',
  other: 'vehicles.blocks.reasons.other'
};

export const VEHICLE_BLOCK_REASONS: VehicleBlockReason[] = [
  'maintenance',
  'repair',
  'own_use',
  'rented_by_owner',
  'other'
];
