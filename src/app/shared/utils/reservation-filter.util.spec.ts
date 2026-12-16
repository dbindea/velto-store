import { describe, expect, it } from 'vitest';
import {
  FILTRO_VACIO,
  SIN_FILTRO,
  clientesDe,
  contarFiltros,
  filtrarReservas,
  tocaElRango,
  vehiculosDe
} from './reservation-filter.util';
import { Reservation } from '@shared/models/reservation.model';

/** Una reserva con lo justo para el filtro. Las fechas, como las guarda la app. */
function reserva(p: {
  id: string;
  recogida: string;
  devolucion: string;
  estado?: string;
  pago?: string;
  clientId?: string;
  vehicleId?: string;
  cliente?: string;
  marca?: string;
  matricula?: string;
}): Reservation {
  const seg = (iso: string) => ({ seconds: Date.parse(iso) / 1000, nanoseconds: 0 });
  return {
    id: p.id,
    reservationStatus: (p.estado || 'reserved') as any,
    paymentStatus: (p.pago || 'pending') as any,
    clientId: p.clientId || 'c1',
    vehicleId: p.vehicleId || 'v1',
    pickupDateTime: seg(p.recogida),
    returnDateTime: seg(p.devolucion),
    clientSnapshot: { fullName: p.cliente || 'Ana Bindea', phone: '600111222' },
    vehicleSnapshot: {
      brand: p.marca || 'Dacia',
      model: 'Duster',
      plateNumber: p.matricula || '1234JKL'
    }
  } as unknown as Reservation;
}

describe('contarFiltros', () => {
  it('el filtro vacío no cuenta ninguno', () => {
    expect(contarFiltros(FILTRO_VACIO)).toBe(0);
  });

  it('cuenta cada criterio puesto, para poder decirlo en el botón', () => {
    expect(
      contarFiltros({
        ...FILTRO_VACIO,
        search: 'dacia',
        status: 'delivered' as any,
        from: '2026-12-01'
      })
    ).toBe(3);
  });

  it('un texto de solo espacios NO es un filtro', () => {
    // Si contara, el botón diría «Quitar filtros (1)» sin que nada esté filtrado.
    expect(contarFiltros({ ...FILTRO_VACIO, search: '   ' })).toBe(0);
  });
});

/**
 * El rango es SOLAPE y no contención, que es la decisión que más se nota en el
 * mostrador.
 */
describe('tocaElRango — solape, no contención', () => {
  const r = reserva({ id: 'a', recogida: '2026-11-28T10:00:00Z', devolucion: '2026-12-03T10:00:00Z' });

  it('sin rango, pasa todo', () => {
    expect(tocaElRango(r, '', '')).toBe(true);
  });

  it('un alquiler que ENTRA en el mes desde el mes anterior cuenta', () => {
    // Con contención desaparecería justo cuando más falta hace verlo.
    expect(tocaElRango(r, '2026-12-01', '2026-12-31')).toBe(true);
  });

  it('un alquiler que termina antes del rango no cuenta', () => {
    expect(tocaElRango(r, '2026-12-04', '2026-12-31')).toBe(false);
  });

  it('un alquiler que empieza después del rango no cuenta', () => {
    expect(tocaElRango(r, '2026-10-01', '2026-11-27')).toBe(false);
  });

  it('el día del borde SÍ cuenta, por los dos lados', () => {
    // El «hasta» es el final del día, no su medianoche: si no, un alquiler que
    // empieza esa mañana se quedaría fuera de su propio filtro.
    expect(tocaElRango(r, '2026-12-03', '2026-12-03')).toBe(true);
    expect(tocaElRango(r, '2026-11-28', '2026-11-28')).toBe(true);
  });

  it('solo «desde» o solo «hasta» también filtran', () => {
    expect(tocaElRango(r, '2026-12-04', '')).toBe(false);
    expect(tocaElRango(r, '', '2026-11-27')).toBe(false);
    expect(tocaElRango(r, '2026-11-01', '')).toBe(true);
  });

  /**
   * ⚠️ El caso que separa este util del `toDate()` general: aquél cae a HOY
   * ante un valor ilegible, y eso metería una reserva que nadie puede leer en
   * cualquier rango que incluya hoy.
   */
  it('una reserva con fechas ilegibles se DEJA PASAR, no se inventa una fecha', () => {
    const rota = { pickupDateTime: 'ni idea', returnDateTime: null } as any;
    expect(tocaElRango(rota, '2026-12-01', '2026-12-31')).toBe(true);
  });
});

describe('filtrarReservas', () => {
  const lista = [
    reserva({ id: 'a', recogida: '2026-12-01T10:00:00Z', devolucion: '2026-12-05T10:00:00Z', estado: 'delivered', pago: 'paid', clientId: 'c1', vehicleId: 'v1', cliente: 'Ana Bindea' }),
    reserva({ id: 'b', recogida: '2026-12-10T10:00:00Z', devolucion: '2026-12-12T10:00:00Z', estado: 'reserved', pago: 'pending', clientId: 'c2', vehicleId: 'v2', cliente: 'Marius Ionescu', marca: 'Renault', matricula: '4466LKK' }),
    reserva({ id: 'c', recogida: '2026-11-01T10:00:00Z', devolucion: '2026-11-04T10:00:00Z', estado: 'closed', pago: 'paid', clientId: 'c1', vehicleId: 'v2', cliente: 'Ana Bindea', marca: 'Renault' })
  ];

  it('sin filtro devuelve todas, de la más reciente a la más antigua', () => {
    expect(filtrarReservas(lista, FILTRO_VACIO).map(r => r.id)).toEqual(['b', 'a', 'c']);
  });

  it('filtra por cliente usando el ID y no el nombre', () => {
    // Dos clientes pueden llamarse igual; el id no se repite.
    expect(filtrarReservas(lista, { ...FILTRO_VACIO, clientId: 'c1' }).map(r => r.id)).toEqual(['a', 'c']);
  });

  it('filtra por coche', () => {
    expect(filtrarReservas(lista, { ...FILTRO_VACIO, vehicleId: 'v2' }).map(r => r.id)).toEqual(['b', 'c']);
  });

  it('filtra por estado de la reserva', () => {
    expect(filtrarReservas(lista, { ...FILTRO_VACIO, status: 'closed' as any }).map(r => r.id)).toEqual(['c']);
  });

  it('filtra por estado de pago', () => {
    expect(filtrarReservas(lista, { ...FILTRO_VACIO, paymentStatus: 'pending' }).map(r => r.id)).toEqual(['b']);
  });

  it('filtra por rango de fechas', () => {
    expect(
      filtrarReservas(lista, { ...FILTRO_VACIO, from: '2026-12-01', to: '2026-12-31' }).map(r => r.id)
    ).toEqual(['b', 'a']);
  });

  it('la búsqueda libre encuentra por matrícula, cliente y marca', () => {
    expect(filtrarReservas(lista, { ...FILTRO_VACIO, search: '4466' }).map(r => r.id)).toEqual(['b']);
    expect(filtrarReservas(lista, { ...FILTRO_VACIO, search: 'marius' }).map(r => r.id)).toEqual(['b']);
    expect(filtrarReservas(lista, { ...FILTRO_VACIO, search: 'renault' }).map(r => r.id)).toEqual(['b', 'c']);
  });

  /**
   * ⚠️ Engancha con el localizador de la ficha: en cuanto se puede copiar
   * `R-JTUE6U` con un icono, pegarlo en el buscador es el gesto siguiente.
   */
  it('la búsqueda libre encuentra por el id de la reserva', () => {
    expect(filtrarReservas(lista, { ...FILTRO_VACIO, search: 'b' }).map(r => r.id)).toContain('b');
  });

  it('los criterios se ACUMULAN, no se sustituyen', () => {
    expect(
      filtrarReservas(lista, { ...FILTRO_VACIO, clientId: 'c1', paymentStatus: 'paid', from: '2026-11-15' })
        .map(r => r.id)
    ).toEqual(['a']);
  });

  it('una reserva sin snapshots no tira el filtro', () => {
    // El modelo los declara obligatorios y Firestore no comprueba tipos: ya
    // hubo documentos sembrados que dejaron la lista en blanco a partir de
    // ellos.
    const rota = { id: 'x', reservationStatus: 'reserved', paymentStatus: 'pending' } as unknown as Reservation;
    expect(() => filtrarReservas([...lista, rota], { ...FILTRO_VACIO, search: 'dacia' })).not.toThrow();
  });
});

describe('opciones derivadas de lo cargado', () => {
  const lista = [
    reserva({ id: 'a', recogida: '2026-12-01T10:00:00Z', devolucion: '2026-12-05T10:00:00Z', clientId: 'c1', vehicleId: 'v1', cliente: 'Ana Bindea' }),
    reserva({ id: 'b', recogida: '2026-12-10T10:00:00Z', devolucion: '2026-12-12T10:00:00Z', clientId: 'c2', vehicleId: 'v2', cliente: 'Marius Ionescu', marca: 'Renault', matricula: '4466LKK' }),
    reserva({ id: 'c', recogida: '2026-11-01T10:00:00Z', devolucion: '2026-11-04T10:00:00Z', clientId: 'c1', vehicleId: 'v1', cliente: 'Ana Bindea' })
  ];

  it('cada cliente sale UNA vez, ordenado por nombre', () => {
    expect(clientesDe(lista)).toEqual([
      { value: 'c1', label: 'Ana Bindea' },
      { value: 'c2', label: 'Marius Ionescu' }
    ]);
  });

  it('cada coche sale una vez, con su matrícula dentro', () => {
    const v = vehiculosDe(lista);
    expect(v).toHaveLength(2);
    expect(v[0].label).toContain('1234JKL');
  });

  /**
   * ⚠️ El motivo de derivarlas en vez de leer las colecciones enteras: toda
   * opción tiene al menos una fila detrás. Un desplegable con un coche que no
   * puede encontrar nada diría «Ninguna reserva con este filtro» siendo falso.
   */
  it('no inventa opciones que no tengan ninguna reserva', () => {
    expect(clientesDe([])).toEqual([]);
    expect(vehiculosDe([])).toEqual([]);
  });

  it('el centinela de «sin filtro» no es cadena vacía, para no chocar con un id', () => {
    expect(SIN_FILTRO).toBe('all');
  });
});
