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
import { blockDayRange } from '@shared/utils/vehicle-block.util';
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
   * ⚠️ **Y las dos se guardan a MEDIANOCHE local.** Un bloqueo es un día
   * entero, no un instante: con la hora dentro, el mismo día apartado podría
   * caer en uno u otro según desde dónde se lea.
   */
  async create(data: {
    vehicleId: string;
    desde: Date;
    hasta: Date;
    reason: VehicleBlockReason;
    notes?: string;
  }): Promise<string> {
    const medianoche = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

    const payload = cleanForFirestore({
      vehicleId: data.vehicleId,
      reason: data.reason,
      notes: data.notes?.trim() || undefined
    }) as Record<string, unknown>;

    const created = await addDoc(this.ref, {
      ...payload,
      from: Timestamp.fromDate(medianoche(data.desde)),
      to: Timestamp.fromDate(medianoche(data.hasta)),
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
