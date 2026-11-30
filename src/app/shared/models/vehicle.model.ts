export type VehicleStatus = 'available' | 'rented' | 'maintenance' | 'out_of_service';

export type VehicleCategory = 'mini' | 'economy' | 'compact' | 'intermediate' | 'standard' | 'fullsize' | 'premium' | 'suv' | 'van';

export type BodyType = '2_4_doors' | '4_5_doors' | 'estate' | 'suv' | 'van' | 'cabrio' | 'mpv';

export type FuelType = 'diesel' | 'petrol' | 'hybrid' | 'electric';

export type TransmissionType = 'manual' | 'automatic';

/**
 * De quién es el coche.
 *
 * `own` es la flota de Velto; `collaborator`, un vehículo cedido por un tercero
 * a cambio de un reparto del alquiler. Ver `owner-share.util.ts`.
 */
export type VehicleOwnership = 'own' | 'collaborator';

export const VEHICLE_OWNERSHIP_LABELS: Record<VehicleOwnership, string> = {
  own: 'vehicles.ownership.own',
  collaborator: 'vehicles.ownership.collaborator'
};

export interface VehicleImage {
  url: string;
  path: string;
  /**
   * Miniatura para listados, ~400 px.
   *
   * Opcional porque generarla puede fallar —un HEIC que el navegador no
   * decodifica, por ejemplo— y **perder la miniatura no puede impedir guardar
   * la foto**. Quien la pinta cae a `url` si no está.
   */
  thumbnailUrl?: string;
  thumbnailPath?: string;
  uploadedAt?: any;
}

export interface VehiclePricingRule {
  id?: string;
  minDays: number;
  maxDays: number | null;
  pricePerDay: number;
  label?: string;
}

export interface Vehicle {
  id?: string;
  brand: string;
  model: string;
  version?: string;
  year: number;
  plateNumber: string;
  category: VehicleCategory;
  bodyType: BodyType;
  acrissCode: string;
  fuelType: FuelType;
  transmission: TransmissionType;
  seats: number;
  luggageCapacity: number;
  status: VehicleStatus;

  /**
   * De quién es el coche.
   *
   * ⚠️ **Esto NO cambia quién alquila ni quién factura.** Velto alquila al
   * cliente y emite su factura por el importe total, sea el coche suyo o cedido:
   * el propietario no aparece en ninguna parte de cara al cliente. Lo único que
   * cambia es que después hay que liquidarle su parte.
   *
   * Ausente vale `'own'`: la flota nació entera de Velto y la mayoría lo seguirá
   * siendo, así que dar de alta un coche propio no puede exigir contestar a una
   * pregunta más.
   */
  ownership?: VehicleOwnership;
  /** Obligatorio cuando `ownership` es `'collaborator'`. */
  ownerCollaboratorId?: string;
  /**
   * El nombre del propietario, **copiado aquí a propósito**.
   *
   * ⚠️ **No es comodidad: es lo único que permite crear la reserva.** El
   * reparto se congela al crearla y el snapshot lleva el nombre dentro —para
   * que sobreviva a un borrado de la ficha, igual que en `CollaboratorSale`—,
   * pero `firestore.rules` solo deja leer `collaborators` a un administrador.
   * Yendo a buscarlo allí, un empleado que crea una reserva de un coche cedido
   * recibiría un error de permisos en mitad de la operación, o —peor— se
   * guardaría el reparto sin nombre y nadie sabría a quién hay que pagarle.
   * Aquí lo escribe el administrador al asignar el coche, y la reserva lo lee
   * de un documento que sí puede leer.
   *
   * ⚠️ Se queda viejo si al colaborador se le cambia el nombre, y es aceptable:
   * quien manda para identificarlo es `ownerCollaboratorId`. El nombre está
   * para poder leer una fila sin resolver la ficha.
   */
  ownerCollaboratorName?: string;
  /**
   * Lo que se lleva **el propietario**, en porcentaje (`75` = 75 %). Velto se
   * queda el resto.
   *
   * ⚠️ **Vive en el coche, no solo en el colaborador** (decisión de Dorel, 12 de
   * septiembre de 2026): un mismo propietario puede ceder un utilitario y una
   * furgoneta con repartos distintos. El del colaborador es la propuesta que
   * rellena el formulario; el que manda a partir de ahí es este.
   *
   * ⚠️ Y en una reserva ya creada no manda ninguno de los dos, sino el congelado
   * en `ownerShareSnapshot`. Ver `owner-share.util.ts`.
   */
  ownerSharePercent?: number;

  currentKm?: number;
  color?: string;
  vin?: string;
  description?: string;
  features: VehicleFeatures;
  images?: VehicleImage[];
  pricingRules?: VehiclePricingRule[];
  defaultDepositAmount?: number;
  includedKmPerDay?: number;
  extraKmPrice?: number;
  /**
   * Si el coche lleva localizador GPS.
   *
   * No es un dato de inventario: decide si el contrato imprime el aviso de
   * geolocalización. Informar de que el vehículo se localiza es obligatorio
   * cuando es cierto, y afirmarlo sin serlo es peor que callarlo.
   */
  hasGpsTracker?: boolean;
  /**
   * Seguro y asistencia en carretera, **por coche y no por empresa**.
   *
   * Empezaron siendo tres datos de `functions/src/company-config.ts`, y estaba
   * mal: cada vehículo tiene su póliza, no siempre con la misma compañía, y se
   * renuevan en fechas distintas. Un valor único de empresa habría impreso la
   * póliza equivocada en cuanto hubiera dos coches.
   *
   * ⚠️ Los tres los **promete la cláusula de accidentes**, que dice que constan
   * en la sección «Datos del vehículo» del contrato. Vacíos, el contrato remite
   * a un dato que no imprime; y el teléfono de asistencia es justo el que el
   * cliente necesita marcar cuando se queda tirado.
   *
   * ⚠️ **No se congelan en el snapshot de la reserva.** No son algo que se
   * pacte —como el precio o los kilómetros—, son el seguro que cubre el coche:
   * lo que hay que imprimir es lo vigente el día que se firma. El contrato los
   * lee de la ficha al generarse, así que una renovación entra sola en el
   * siguiente; los ya firmados no se mueven, porque el PDF sellado es
   * inmutable.
   */
  insurerName?: string;
  insurancePolicy?: string;
  roadsideAssistancePhone?: string;
  /**
   * El alquiler mínimo que se anuncia de este coche.
   *
   * ⚠️ **NO rechaza nada por sí mismo, y es deliberado desde el 30 de noviembre
   * de 2026.** Se imprime en la ficha pública («Alquiler mínimo · 3 días») y
   * **nadie lo comprueba al crear una reserva**: no aparece en
   * `reservation.service.ts` ni en la comprobación de disponibilidad. Decisión
   * de Dorel: se queda informativo.
   *
   * ⚠️ **Lo que SÍ impide vender un alquiler más corto es la tabla de tramos.**
   * Si la primera regla de `pricingRules` empieza en el día 3,
   * `findPricingRuleByDays()` no encuentra tarifa para 1 ó 2 días y las cuatro
   * capas lo paran —el buscador marca el coche no disponible, la creación y el
   * recálculo lanzan, y la web pública ni lo ofrece—. O sea que el mínimo se
   * acaba exigiendo **por el precio y no por este campo**, y solo en los coches
   * configurados así.
   *
   * La consecuencia que hay que conocer antes de tocarlo: con la tabla
   * empezando en el día 1, este número no hace nada en absoluto. La ayuda del
   * formulario dice las dos cosas.
   */
  minimumRentalDays?: number;
  manualPriceAllowed?: boolean;
  publicEnabled: boolean;
  /**
   * Las fotos que se ven en la web pública.
   *
   * ⚠️ **No son las de `images`, y no es duplicación.** Aquellas viven en la
   * carpeta **privada** `vehicles/{id}/gallery/`, su URL lleva un token que se
   * salta `storage.rules`, y el nombre del fichero **empieza por la matrícula**
   * (`4466LKK_mfk3n1.jpg`) porque `vehiclePhotoName()` lo pone ahí a propósito,
   * para que una foto descargada diga de qué coche es. Publicarlas publicaría
   * la matrícula —que la lista blanca excluye— en la URL, por una vía que nadie
   * auditaría.
   *
   * Estas viven en `public-vehicles/{id}/`, las recodifica el servidor
   * (`publishVehiclePhoto`) para descartar el EXIF —un HEIC de iPhone se sube
   * intacto con sus coordenadas GPS dentro— y se llaman `1_ab12cd.jpg`, sin un
   * solo dato del negocio.
   *
   * ⚠️ **Guarda el NOMBRE del fichero, nunca la URL.** Con una URL aquí,
   * escribir `publicPhotos: vehicle.images` compilaría sin un solo error
   * —TypeScript solo comprueba propiedades de más en objetos literales— y
   * publicaría la galería privada entera. Es el mismo agujero de tipos que dejó
   * la fianza sin poder devolverse. La URL la compone la function al servir.
   */
  publicPhotos?: PublicVehiclePhoto[];
  /**
   * La descripción que lee un CLIENTE.
   *
   * ⚠️ **`description` no vale**: esa es la nota interna que el operador escribe
   * para sus compañeros —«el del golpe en la aleta», «no prestar a menores de
   * 25»— y nunca se pensó para que saliera de la oficina.
   */
  publicDescription?: string;
  /**
   * Lo que este coche tiene y los demás no, en una línea.
   *
   * ⚠️ **No es la descripción, y por eso es un campo aparte.**
   * `publicDescription` es la prosa que explica el coche —«híbrido automático,
   * muy poco consumo en ciudad»— y se lee entera. Esto es un gancho suelto que
   * va destacado: «Incluye bono anual de parking gratuito en Madrid». Metido
   * dentro de la prosa se pierde, que es justo lo contrario de lo que se quiere.
   * Lo pidió Dorel el 5 de octubre de 2026.
   *
   * ⚠️ **Y se escribe para un cliente**, como `publicDescription`: sale en la
   * web. La nota interna sigue siendo `description`.
   */
  publicHighlight?: string;
  /**
   * La etiqueta ambiental de la DGT, que decide si el coche puede entrar en
   * Madrid.
   *
   * ⚠️ **Es un dato del cliente, no de inventario.** Quien alquila para ir al
   * centro necesita saberlo ANTES de reservar: un coche sin etiqueta no entra
   * en la ZBE, y enterarse en la entrega es un alquiler devuelto. Por eso sale
   * a la web y no se queda en la ficha.
   *
   * ⚠️ **Opcional a propósito, y sin valor por defecto.** Hay coches sin
   * etiqueta —los más antiguos—, y «sin etiqueta» y «todavía no lo he
   * rellenado» no son lo mismo: inventar una `B` para los que falten sería
   * afirmar que pueden circular por sitios donde no pueden. Vacío significa que
   * no consta, y la web entonces no dice nada.
   */
  environmentalLabel?: EnvironmentalLabel;
  createdAt?: any;
  updatedAt?: any;
}

/**
 * Las cuatro etiquetas de la DGT, con la grafía del enumerado y no la del
 * dibujo: la de cero emisiones se rotula «0» y aquí se llama `ZERO`, porque un
 * `'0'` como clave de enumerado se confunde con un número a la primera.
 */
export type EnvironmentalLabel = 'B' | 'C' | 'ECO' | 'ZERO';

/** El orden es el de la DGT, de menos a más limpia. */
export const ENVIRONMENTAL_LABELS: EnvironmentalLabel[] = ['B', 'C', 'ECO', 'ZERO'];

/**
 * Lo que se escribe dentro del distintivo.
 *
 * ⚠️ **Texto literal y no clave i18n, a propósito.** Es el rótulo oficial del
 * distintivo, igual en los tres idiomas: una «B» es una «B» en rumano. Lo que
 * sí se traduce es la explicación de al lado.
 */
export const ENVIRONMENTAL_LABEL_TEXT: Record<EnvironmentalLabel, string> = {
  B: 'B',
  C: 'C',
  ECO: 'ECO',
  ZERO: '0'
};

/** Clave i18n con lo que cada distintivo significa. */
export const ENVIRONMENTAL_LABEL_HINTS: Record<EnvironmentalLabel, string> = {
  B: 'vehicles.environmentalLabel.hints.B',
  C: 'vehicles.environmentalLabel.hints.C',
  ECO: 'vehicles.environmentalLabel.hints.ECO',
  ZERO: 'vehicles.environmentalLabel.hints.ZERO'
};

/** Una foto publicada. Ver `Vehicle.publicPhotos`. */
export interface PublicVehiclePhoto {
  /** Nombre del fichero dentro de `public-vehicles/{vehicleId}/`. Sin barras. */
  file: string;
  width?: number;
  height?: number;
}

export interface VehicleFeatures {
  airConditioning: boolean;
  navigation: boolean;
  parkingSensors: boolean;
  rearCamera: boolean;
  cruiseControl: boolean;
}

export interface VehicleFormData {
  brand: string;
  model: string;
  version: string;
  year: number;
  plateNumber: string;
  category: VehicleCategory;
  bodyType: BodyType;
  fuelType: FuelType;
  transmission: TransmissionType;
  seats: number;
  luggageCapacity: number;
  status: VehicleStatus;
  /**
   * De quién es el coche. Ver las notas en `Vehicle`: los cuatro viajan juntos
   * y `vehicleOwnershipProblem()` es quien dice si el conjunto se sostiene.
   */
  ownership?: VehicleOwnership;
  ownerCollaboratorId?: string;
  ownerCollaboratorName?: string;
  ownerSharePercent?: number;
  currentKm?: number;
  color?: string;
  vin?: string;
  description?: string;
  publicEnabled: boolean;
  features: VehicleFeatures;
  pricingRules?: VehiclePricingRule[];
  defaultDepositAmount?: number;
  includedKmPerDay?: number;
  extraKmPrice?: number;
  /**
   * Si el coche lleva localizador GPS.
   *
   * No es un dato de inventario: decide si el contrato imprime el aviso de
   * geolocalización. Informar de que el vehículo se localiza es obligatorio
   * cuando es cierto, y afirmarlo sin serlo es peor que callarlo.
   */
  hasGpsTracker?: boolean;
  /** Ver la nota en `Vehicle`: el seguro es del coche, no de la empresa. */
  insurerName?: string;
  insurancePolicy?: string;
  roadsideAssistancePhone?: string;
  /** Informativo: ver la nota en `Vehicle`. Lo que bloquea es la tabla de tramos. */
  minimumRentalDays?: number;
  manualPriceAllowed?: boolean;
  /**
   * Los tres que ve el cliente en la web. Ver sus notas en `Vehicle`.
   *
   * ⚠️ **`publicDescription` llevaba desde siempre en el modelo y publicándose,
   * y NO se podía escribir desde ninguna pantalla.** Solo entraba sembrando el
   * documento a mano en Firestore. Se vio el 5 de octubre de 2026 al añadir el
   * destacado: es el patrón de la casa —escrito y nunca recorrido hasta el
   * final—, solo que aquí lo que faltaba era la mitad de la ida.
   */
  publicDescription?: string;
  publicHighlight?: string;
  environmentalLabel?: EnvironmentalLabel;
}

// Every *_LABELS map holds i18n KEYS, never display text. A map that holds
// Spanish reaches the template unchanged, so `| translate` returns it as-is
// and Spanish leaks into the English and Romanian UIs.

export const VEHICLE_STATUS_LABELS: Record<VehicleStatus, string> = {
  available: 'vehicles.status.available',
  rented: 'vehicles.status.rented',
  maintenance: 'vehicles.status.maintenance',
  out_of_service: 'vehicles.status.outOfService'
};

export const VEHICLE_CATEGORY_LABELS: Record<VehicleCategory, string> = {
  mini: 'vehicles.categories.mini',
  economy: 'vehicles.categories.economy',
  compact: 'vehicles.categories.compact',
  intermediate: 'vehicles.categories.intermediate',
  standard: 'vehicles.categories.standard',
  fullsize: 'vehicles.categories.fullsize',
  premium: 'vehicles.categories.premium',
  suv: 'vehicles.categories.suv',
  van: 'vehicles.categories.van'
};

export const FUEL_TYPE_LABELS: Record<FuelType, string> = {
  diesel: 'vehicles.fuelTypes.diesel',
  petrol: 'vehicles.fuelTypes.petrol',
  hybrid: 'vehicles.fuelTypes.hybrid',
  electric: 'vehicles.fuelTypes.electric'
};

export const TRANSMISSION_LABELS: Record<TransmissionType, string> = {
  manual: 'vehicles.transmissions.manual',
  automatic: 'vehicles.transmissions.automatic'
};

export const BODY_TYPE_LABELS: Record<BodyType, string> = {
  '2_4_doors': 'vehicles.bodyTypes.2_4_doors',
  '4_5_doors': 'vehicles.bodyTypes.4_5_doors',
  'estate': 'vehicles.bodyTypes.estate',
  'suv': 'vehicles.bodyTypes.suv',
  'van': 'vehicles.bodyTypes.van',
  'cabrio': 'vehicles.bodyTypes.cabrio',
  'mpv': 'vehicles.bodyTypes.mpv'
};