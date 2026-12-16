/**
 * Payment model for the rental business.
 * 
 * Each payment belongs to a reservation and optionally references a client and vehicle.
 * Payments can be:
 * - Manual (cash, bank transfer, Bizum, physical POS, etc.)
 * - Automatic (Redsys via Cloud Function)
 * - System-generated (deposits, refunds, etc.)
 * 
 * The full payment list is the source of truth.
 * A summary is also stored in the reservation for quick display.
 *
 * PaymentType keeps the categories narrow on purpose: only those the UI
 * actually surfaces. Anything else goes through `extra_other`.
 */

export type PaymentType =
  | 'initial_payment'      // Señal inicial al reservar
  | 'remaining_payment'    // Resto del alquiler
  | 'rental_payment'       // Pago completo del alquiler
  /**
   * Entrega y recogida a domicilio, cobradas **aparte del alquiler**.
   *
   * ⚠️ **Son dos filas, no una, y es decisión de Dorel** (19 de septiembre de
   * 2026): los dos trayectos se pactan por separado —a veces el cliente recoge
   * en oficina y solo pide que se lo recojan— y se cobran en momentos
   * distintos, la entrega al salir y la recogida al volver. Con una sola fila,
   * anular medio servicio obligaría a recalcular un importe mezclado.
   *
   * ⚠️ **No son `extra_*`.** Los cargos extra nacen de la inspección de
   * devolución y cubren un perjuicio; esto es un servicio pactado al reservar y
   * va impreso en el contrato. Mezclarlos pondría una entrega a domicilio bajo
   * el rótulo «daños» y la dejaría cubrible con la fianza retenida.
   */
  | 'delivery_fee'         // Entrega a domicilio
  | 'collection_fee'       // Recogida a domicilio
  | 'deposit'              // Fianza cobrada
  | 'deposit_refund'       // Devolución de fianza
  | 'deposit_retention'    // Retención de fianza
  | 'extra_fuel'           // Combustible faltante
  | 'refuel_penalty'       // Penalización por no repostar
  | 'extra_cleaning'       // Limpieza especial
  | 'extra_km'             // Kilómetros extra
  | 'extra_damage'         // Daños nuevos
  | 'extra_fine'           // Multas
  | 'extra_other'          // Otros cargos
  | 'free_payment';        // Cobro libre (sin reserva)

export type PaymentDirection =
  | 'income'      // Cobro al cliente (pagos normales, fianza)
  | 'refund'      // Devolución al cliente (fianza devuelta, refunds)
  | 'retention'   // Retención (parte de fianza que se queda)
  | 'charge';     // Cargo al cliente (cargos extra)

export type PaymentMethod =
  | 'cash'
  | 'bank_transfer'
  | 'bizum'
  | 'physical_pos'
  | 'redsys'
  | 'manual_card'
  | 'other';

export type PaymentStatus =
  | 'pending'   // Esperando cobro
  | 'paid'      // Totalmente cobrado
  | 'partial'   // Parcialmente cobrado
  | 'failed'    // Falló el cobro
  | 'cancelled' // Cancelado
  | 'refunded'; // Devuelto

export type PaymentSource =
  | 'manual'        // Introducido manualmente
  | 'redsys'        // Generado vía Redsys
  | 'system'        // Generado por el sistema
  | 'whatsapp_ai';  // Generado por agente IA WhatsApp (futuro)

export interface Payment {
  id?: string;

  /**
   * Optional reservation link. Free payments (cobros libres) leave
   * this null and set `isFreePayment: true`.
   */
  reservationId?: string;
  /**
   * La solicitud de la web de la que salió este cobro, si salió de una.
   *
   * ⚠️ **Es lo que convierte un cobro libre cualquiera en «la señal de la
   * pre-reserva P-4K7M9X».** Sin él, un cobro sin reserva es un apunte suelto
   * y nadie puede decir de qué era: la pantalla pública de pago no sabría que
   * tiene que explicar las condiciones de la señal, y el día que haya que
   * asignarlo a la reserva no habría por dónde encontrarlo.
   *
   * ⚠️ **Opcional y aditivo**: la inmensa mayoría de los cobros no vienen de
   * la web, y su ausencia significa exactamente eso.
   */
  bookingRequestId?: string;
  /** Optional client link. Free payments may set this when the
   *  payer happens to be an existing client. */
  clientId?: string;
  /** Optional vehicle link. */
  vehicleId?: string;

  /** True when this payment is a "cobro libre" — not attached to any
   *  reservation. UI filters and lists use this to bucket payments. */
  isFreePayment?: boolean;
  /** Free-form payer name for cobros libres. */
  payerName?: string;
  /** Free-form payer email (used to send the Redsys link). */
  payerEmail?: string;
  /** Free-form payer phone. */
  payerPhone?: string;

  // Snapshots to preserve historical data
  reservationSnapshot?: {
    pickupDateTime?: any;
    returnDateTime?: any;
    totalDays?: number;
    finalPrice?: number;
  };

  clientSnapshot?: {
    fullName: string;
    phone?: string;
    email?: string;
    documentNumber?: string;
  };

  vehicleSnapshot?: {
    brand: string;
    model: string;
    plateNumber: string;
    acrissCode?: string;
    mainImageUrl?: string;
  };

  type: PaymentType;
  direction: PaymentDirection;
  method: PaymentMethod;
  source: PaymentSource;
  status: PaymentStatus;

  amount: number;          // Importe total esperado
  paidAmount: number;      // Importe realmente cobrado
  pendingAmount: number;   // amount - paidAmount (calculado, no confiar en almacenado)

  currency: 'EUR';

  dueDate?: any;
  paidAt?: any;

  concept: string;
  notes?: string;

  externalReference?: string;   // Redsys u otros proveedores
  internalReference: string;    // Identificador único interno

  /**
   * Lo ya devuelto a la tarjeta de este mismo cobro.
   *
   * ⚠️ **Vive fuera de `redsys` a propósito**: lo mira `analytics.util.ts` para
   * descontarlo de los ingresos, y un ingreso que se ha devuelto deja de serlo
   * venga de donde venga. Enterrado dentro del objeto de la pasarela, el día que
   * se devuelva por otra vía habría que acordarse de mirar en dos sitios.
   *
   * ⚠️ **Una devolución PARCIAL no cambia el estado del pago.** El cobro sigue
   * vivo por el resto; marcarlo `refunded` entero haría que los informes
   * dejaran de contar un dinero que sí entró y se quedó.
   */
  refundedAmount?: number;

  redsys?: {
    /**
     * El pedido que se está OFRECIENDO ahora mismo.
     *
     * ⚠️ **Rota con cada formulario entregado, así que no es necesariamente el
     * que pagó.** Antes se reutilizaba mientras no llegara un aviso del banco,
     * y ese centinela era falso: hay desenlaces que consumen el pedido en la
     * pasarela sin notificar nunca —un fallo de 3-D Secure, un abandono—, y
     * entonces el reintento chocaba con `SIS0051` para siempre.
     */
    order?: string;
    /**
     * Todos los pedidos emitidos para este pago.
     *
     * ⚠️ **Llevaba desde septiembre de 2026 escribiéndose en Firestore sin
     * estar declarado aquí**, que es el mismo patrón que dejó
     * `contractInfo.emailedAt` sin lector durante tres meses: la forma del
     * documento se decide en dos repositorios que no comparten módulo.
     *
     * Es lo que permite que el webhook encuentre el pago cuando el aviso llega
     * con un pedido que ya no es el vigente (F-32).
     */
    issuedOrders?: string[];
    /**
     * El pedido que el banco AUTORIZÓ. Es contra éste contra el que se
     * devuelve.
     *
     * ⚠️ **Aditivo**: una fila cobrada antes de la rotación no lo lleva, y para
     * ella el vigente ES el que pagó. No se migra nada.
     */
    chargedOrder?: string;
    /** Todos los pedidos que llegaron a cobrarse. Normalmente uno. */
    chargedOrders?: string[];
    merchantCode?: string;
    terminal?: string;
    transactionType?: string;
    paymentUrl?: string;
    responseCode?: string;
    authorizationCode?: string;
    rawNotification?: any;
    notifiedAt?: any;
    /**
     * Las devoluciones hechas contra este cobro, cada una con su rastro.
     *
     * ⚠️ **Quién y cuándo, siempre.** Es dinero saliendo de la empresa: si
     * dentro de seis meses no se puede decir quién lo devolvió y contra qué
     * autorización, la cifra no se puede defender ante nadie.
     */
    refunds?: {
      amount: number;
      at: any;
      by?: string | null;
      reason?: string | null;
      responseCode?: string | null;
      authorizationCode?: string | null;
    }[];
    /** Verdadero mientras se está hablando con el banco. Evita el doble clic. */
    refundInProgress?: boolean;
    /** El último rechazo, para poder explicar por qué no salió. */
    lastRefundError?: string;
  };

  createdAt?: any;
  updatedAt?: any;
  createdBy?: string;
  updatedBy?: string;
}

// Labels for translation
export const PAYMENT_TYPE_LABELS: Record<PaymentType, string> = {
  initial_payment: 'payments.types.initialPayment',
  remaining_payment: 'payments.types.remainingPayment',
  rental_payment: 'payments.types.rentalPayment',
  delivery_fee: 'payments.types.deliveryFee',
  collection_fee: 'payments.types.collectionFee',
  deposit: 'payments.types.deposit',
  deposit_refund: 'payments.types.depositRefund',
  deposit_retention: 'payments.types.depositRetention',
  extra_fuel: 'payments.types.extraFuel',
  refuel_penalty: 'payments.types.refuelPenalty',
  extra_cleaning: 'payments.types.extraCleaning',
  extra_km: 'payments.types.extraKm',
  extra_damage: 'payments.types.extraDamage',
  extra_fine: 'payments.types.extraFine',
  extra_other: 'payments.types.extraOther',
  free_payment: 'payments.types.freePayment'
};

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  cash: 'payments.methods.cash',
  bank_transfer: 'payments.methods.bankTransfer',
  bizum: 'payments.methods.bizum',
  physical_pos: 'payments.methods.physicalPos',
  redsys: 'payments.methods.redsys',
  manual_card: 'payments.methods.manualCard',
  other: 'payments.methods.other'
};

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  pending: 'payments.status.pending',
  paid: 'payments.status.paid',
  partial: 'payments.status.partial',
  failed: 'payments.status.failed',
  cancelled: 'payments.status.cancelled',
  refunded: 'payments.status.refunded'
};

export const PAYMENT_STATUS_COLORS: Record<PaymentStatus, string> = {
  pending: 'status-pending',
  paid: 'status-paid',
  partial: 'status-partial',
  failed: 'status-failed',
  cancelled: 'status-cancelled',
  refunded: 'status-refunded'
};

// Method icons (PrimeIcons)
export const PAYMENT_METHOD_ICONS: Record<PaymentMethod, string> = {
  cash: 'pi pi-money-bill',
  bank_transfer: 'pi pi-building',
  bizum: 'pi pi-mobile',
  physical_pos: 'pi pi-credit-card',
  redsys: 'pi pi-credit-card',
  manual_card: 'pi pi-credit-card',
  other: 'pi pi-question-circle'
};
