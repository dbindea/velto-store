import { Injectable, inject } from '@angular/core';
import {
  Firestore,
  Timestamp,
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  query,
  serverTimestamp,
  where
} from '@angular/fire/firestore';
import { AuthService } from '@core/auth/auth.service';
import { VehicleBlock, VehicleBlockReason } from '@shared/models/vehicle-block.model';
import { blockDayRange, dayAtNoonUtc } from '@shared/utils/vehicle-block.util';
import { cleanForFirestore } from '@shared/utils/firestore-clean.util';

/**
 * Los días apartados de un coche.
 *
 * ⚠️ **No es una reserva ni el estado del coche**: el porqué está en
 * `vehicle-block.model.ts`. Aquí solo se guarda y se lee.
 */
@Injectable({ providedIn: 'root' })
export class VehicleBlockService {
  private firestore = inject(Firestore);
  private auth = inject(AuthService);

  private ref = collection(this.firestore, 'vehicleBlocks');

  /**
   * Los bloqueos de un coche, ordenados en memoria.
   *
   * ⚠️ **Sin `orderBy` en la consulta, a propósito.** Firestore excluye del
   * resultado los documentos que no lleven el campo por el que se ordena (M-40),
   * y además un `where` + `orderBy` de campos distintos pediría un índice
   * compuesto que habría que declarar y desplegar. Son unas pocas filas por
   * coche: ordenarlas aquí no cuesta nada y quita un modo de fallo.
   */
  async listByVehicle(vehicleId: string): Promise<VehicleBlock[]> {
    const snap = await getDocs(query(this.ref, where('vehicleId', '==', vehicleId)));
    const filas = snap.docs.map((d) => ({ id: d.id, ...(d.data() as VehicleBlock) }));
    return filas.sort((a, b) => {
      const ra = blockDayRange(a);
      const rb = blockDayRange(b);
      // Lo ilegible al final: no se puede ordenar por una fecha que no se lee,
      // y esconderlo sería peor — es justo lo que hay que poder borrar.
      if (!ra) return 1;
      if (!rb) return -1;
      return ra.desde.getTime() - rb.desde.getTime();
    });
  }

  /**
   * Todos los bloqueos de la flota, agrupados por coche.
   *
   * ⚠️ **Una sola consulta para todo el buscador**, con el patrón de los
   * mantenimientos en `searchAvailability()`: una por coche dentro del bucle
   * multiplicaría las lecturas por el tamaño de la flota en la pantalla que más
   * se usa.
   */
  async mapByVehicle(): Promise<Map<string, VehicleBlock[]>> {
    const snap = await getDocs(this.ref);
    const mapa = new Map<string, VehicleBlock[]>();
    for (const d of snap.docs) {
      const b = { id: d.id, ...(d.data() as VehicleBlock) };
      if (!b.vehicleId) continue;
      const lista = mapa.get(b.vehicleId) || [];
      lista.push(b);
      mapa.set(b.vehicleId, lista);
    }
    return mapa;
  }

  /**
   * Aparta unos días.
   *
   * ⚠️ **`from` y `to` se escriben con `Timestamp.fromDate()`, NUNCA con
   * `toTimestamp()`.** Aquél devuelve un **mapa** plano `{ seconds, nanoseconds }`
   * y Firestore ordena por tipo antes que por valor: con él, cualquier `where`
   * de rango sobre estos campos devolvería **cero documentos sin un solo
   * error**. Es lo que dejó el resumen diario de las 9:00 dos meses sin una
   * sola entrega.
   *
   * ⚠️ **Y las dos se guardan a MEDIODÍA UTC, no a medianoche local.** Esto no
   * es una manía: con medianoche local se corría un día entero, y se vio en
   * pantalla el 1 de diciembre de 2026. Apartando el 10, 11 y 12 desde Madrid
   * (UTC+1), lo guardado era `2026-12-09T23:00:00Z`; la Cloud Function corre en
   * **UTC** y lee las partes de la fecha con `getFullYear/Month/Date`, así que
   * veía el **9** — y la web pintaba ocupados el 9, 10 y 11 mientras el
   * backoffice apartaba el 10, 11 y 12. Un día de diferencia entre lo que el
   * operador marca y lo que el cliente ve.
   *
   * El mediodía UTC cae en el mismo día natural leído desde cualquier huso
   * entre −11 y +11, así que las dos lecturas coinciden. Es la misma razón por
   * la que `diaDeReferencia()` usa mediodía en los avisos programados.
   */
  async create(data: {
    vehicleId: string;
    desde: Date;
    hasta: Date;
    reason: VehicleBlockReason;
    notes?: string;
  }): Promise<string> {
    const payload = cleanForFirestore({
      vehicleId: data.vehicleId,
      reason: data.reason,
      notes: data.notes?.trim() || undefined
    }) as Record<string, unknown>;

    const created = await addDoc(this.ref, {
      ...payload,
      from: Timestamp.fromDate(dayAtNoonUtc(data.desde)),
      to: Timestamp.fromDate(dayAtNoonUtc(data.hasta)),
      createdAt: serverTimestamp(),
      createdBy: this.auth.authorizedUser()?.email || null
    });
    return created.id;
  }

  /**
   * Quita un bloqueo.
   *
   * ⚠️ **Se borra de verdad, y es deliberado.** Un bloqueo no acredita nada —no
   * es un contrato ni una factura—: es una nota del operador sobre unos días. Lo
   * que no puede pasar es que un día apartado por error no se pueda soltar, que
   * es justo lo que llevaría a inventarse una reserva ficticia otra vez.
   */
  async remove(id: string): Promise<void> {
    await deleteDoc(doc(this.ref, id));
  }
}
