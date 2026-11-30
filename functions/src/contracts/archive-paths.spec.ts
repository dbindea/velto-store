import { describe, it, expect } from 'vitest';
import { archivedContractPaths, firebaseDownloadUrl } from './archive-paths';

describe('archivedContractPaths — las tres rutas del contrato archivado', () => {
  it('da los TRES ficheros, no solo el firmado', () => {
    // Es el fallo de M-65: la entrada de la lista solo nombraba el PDF firmado,
    // y se pisan tres — el original lo pisa la propia llamada de sustitución.
    const p = archivedContractPaths('abc123', 1);
    expect(p.original).toBe('contracts/abc123/v1/contract-original.pdf');
    expect(p.signed).toBe('contracts/abc123/v1/contract-signed.pdf');
    expect(p.signature).toBe('contracts/abc123/v1/signature.png');
  });

  it('van todas BAJO el prefijo de su reserva', () => {
    // Lo que hace seguro un barrido futuro por `contracts/{id}/`: un archivo
    // fuera de ese prefijo es el que se queda huérfano sin que nadie lo note.
    for (const ruta of Object.values(archivedContractPaths('r-9', 3))) {
      expect(ruta.startsWith('contracts/r-9/')).toBe(true);
    }
  });

  it('dos versiones distintas NO colisionan', () => {
    // Sin esto, sustituir dos veces machacaría el primer archivo, que es
    // exactamente lo que el sufijo existe para impedir.
    const a = archivedContractPaths('abc123', 1);
    const b = archivedContractPaths('abc123', 2);
    expect(new Set([...Object.values(a), ...Object.values(b)]).size).toBe(6);
  });

  it('no se puede salir de contracts/ con el id', () => {
    // La ruta aterriza en `bucket.file()`, donde una barra crea una carpeta y
    // un `..` no falla: escribiría el objeto donde ninguna regla lo contempla.
    for (const malo of ['../otro', 'a/b', '..', 'a b', 'a.b', '']) {
      expect(() => archivedContractPaths(malo, 1), malo).toThrow();
    }
  });

  it('la versión tiene que ser un entero mayor que cero', () => {
    for (const n of [0, -1, 1.5, NaN, Infinity]) {
      expect(() => archivedContractPaths('abc123', n), String(n)).toThrow();
    }
  });
});

describe('firebaseDownloadUrl', () => {
  it('escapa la ruta, que es lo que rompía al copiarla a mano', () => {
    // Sin el escapado la URL parece buena y contesta 404: las barras de la
    // ruta se leen como parte de la del API.
    const url = firebaseDownloadUrl('b.appspot.com', 'contracts/r1/v1/contract-signed.pdf', 'tok');
    expect(url).toBe(
      'https://firebasestorage.googleapis.com/v0/b/b.appspot.com' +
        '/o/contracts%2Fr1%2Fv1%2Fcontract-signed.pdf?alt=media&token=tok'
    );
    expect(url).not.toContain('/o/contracts/');
  });

  it('ida y vuelta: de la URL se recupera la ruta exacta', () => {
    const path = 'contracts/abc_123/v2/signature.png';
    const url = firebaseDownloadUrl('bucket', path, 'tok');
    const o = decodeURIComponent(url.split('/o/')[1].split('?')[0]);
    expect(o).toBe(path);
  });

  it('escapa el token aunque hoy sea un UUID', () => {
    expect(firebaseDownloadUrl('b', 'p', 'a b&c')).toContain('token=a%20b%26c');
  });
});
