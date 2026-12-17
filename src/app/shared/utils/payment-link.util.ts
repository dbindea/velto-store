/**
 * El enlace de pago que recibe el cliente: `/pay/:paymentId`.
 *
 * ⚠️ **Estaba escrito a mano en TRES sitios** —la ficha del cobro, la de la
 * reserva y la de una solicitud de la web—, cada uno componiendo la misma
 * cadena por su cuenta y uno de ellos con `location.origin` en vez de
 * `window.location.origin`. Es el mismo patrón que ya obligó a sacar
 * `reservation-locator.util.ts`: tres copias de una fórmula que decide lo que
 * se le manda a un cliente, y la cuarta ya estaba a punto de escribirse.
 *
 * ⚠️ **El id del pago ES el secreto**, como el de los enlaces cortos `/d/…`.
 * No se compone este enlace con nada que se dicte por teléfono ni se reutiliza
 * este id como dirección de otra cosa — por eso el del recibo es aleatorio y
 * no éste.
 *
 * ⚠️ **Y no vale para cualquier cobro.** Un cobro que nace pagado —efectivo,
 * transferencia, Bizum— no tiene nada que cobrar: `getPaymentCheckout` se
 * niega a entregar formulario para un pago ya cobrado, así que el cliente que
 * abriera este enlace leería «Pago recibido». Quien lo ofrezca tiene que
 * comprobar antes que el cobro es de tarjeta y sigue abierto.
 */
export function paymentLink(paymentId: string | null | undefined, origin?: string): string {
  const id = (paymentId || '').trim();
  if (!id) return '';
  const base = (origin ?? window.location.origin).replace(/\/+$/, '');
  return `${base}/pay/${id}`;
}
