import { Component, input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TranslatePipe } from '@shared/pipes/translate.pipe';

/**
 * Lo decidido hasta el paso del cliente, empaquetado.
 *
 * ⚠️ **Son primitivos y etiquetas YA RESUELTAS, no el vehículo entero.** El
 * componente es presentacional y no inyecta nada: quien traduce `fuelType` y
 * `transmission` es el asistente, que ya tiene el traductor y ya tiene el
 * respaldo para un código fuera del enumerado. Pasando el `Vehicle` dentro,
 * este componente tendría que resolver enumerados y entonces habría dos sitios
 * donde se decide cómo se escribe «Diésel».
 */
export interface ReservationDraft {
  // --- Coche ---
  vehicleName: string;
  plateNumber: string;
  acrissCode?: string;
  fuelLabel: string;
  transmissionLabel: string;
  includedKmPerDay?: number;
  extraKmPrice?: number;

  // --- Fechas y lugares ---
  pickupAt: Date;
  returnAt: Date;
  totalDays: number;
  pickupLocation: string;
  returnLocation: string;

  // --- Precio, tal y como está AHORA ---
  tariffPrice: number;
  loyaltyDiscountPercent: number;
  loyaltyDiscount: number;
  priceOverridden: boolean;
  manualAdjustment: number;
  netPrice: number;
  /** 0 cuando la reserva va sin IVA: entonces no se nombra el impuesto. */
  vatPercent: number;
  vatAmount: number;
  finalPrice: number;
  /** Entrega y recogida a domicilio, con su IVA. 0 si no se pactó. */
  deliveryGross: number;
  initialPayment: number;
  remainingPayment: number;
  deposit: number;
  depositWaived: boolean;
}

/**
 * «Datos de la reserva»: todo lo que se ha decidido hasta el paso del cliente.
 *
 * ⚠️ **Existe porque al paso del cliente se llega de un salto.** Entrando desde
 * la ficha de un coche, el asistente fija el coche, busca disponibilidad y
 * salta directo a «Seleccionar cliente» — y la cinta que dice qué coche se fijó
 * vive **dentro** del paso de fechas, así que desaparece. El operador se
 * encontraba una pantalla en blanco sin una sola pista de qué reserva estaba
 * haciendo. Lo pidió Dorel el 16 de diciembre de 2026: «para que de una lectura
 * le pueda responder al cliente con él delante de cualquier detalle que me
 * pregunte».
 *
 * ⚠️ **No calcula NADA.** Recibe cifras ya resueltas por los getters del
 * asistente, que a su vez salen de `resolveRentalPrice()`. Si alguna cifra se
 * calculara aquí habría dos respuestas para el mismo euro en la misma pantalla
 * — y la de abajo, la del paso del resumen, es la que acaba en el contrato.
 *
 * ⚠️ **Y el precio de este bloque TODAVÍA PUEDE CAMBIAR**, porque el descuento
 * de fidelidad depende del cliente que aún no se ha elegido. Por eso el bloque
 * lo dice en su propio pie en vez de presentar el total como definitivo: un
 * número que se lee por teléfono y luego cambia es peor que no haberlo dado.
 */
@Component({
  selector: 'app-reservation-draft',
  standalone: true,
  imports: [CommonModule, TranslatePipe],
  templateUrl: './reservation-draft.component.html',
  styleUrl: './reservation-draft.component.scss'
})
export class ReservationDraftComponent {
  readonly datos = input.required<ReservationDraft>();
}
