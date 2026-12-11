import test from 'node:test';
import assert from 'node:assert/strict';
import { abrir, reservar, cancelar } from './clinica.js';
import { Worker } from 'node:worker_threads';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

test('C01: Una reserva repetida conserva el comprobante y el cupo', () => {
  const db = abrir(':memory:');
  try {
    const primera = reservar(db, 1, 'cita-demo-1', 'Luna');
    assert.equal(primera.status, 201);
    assert.deepEqual(reservar(db, 1, 'cita-demo-1', 'Luna'), { status: 200, id: primera.id });
    assert.equal(reservar(db, 2, 'cita-demo-1', 'Luna').status, 409);
    assert.equal(db.prepare('SELECT cupo FROM servicio WHERE id=1').get().cupo, 0);
    assert.equal(db.prepare('SELECT count(*) AS n FROM cita').get().n, 1);
  } finally {
    db.close();
  }
});

test('C02: Dos conexiones compiten por el último cupo veterinario', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'vetcare-'));
  const ruta = join(dir, 'test.db');
  const db = abrir(ruta);
  const puerta = new SharedArrayBuffer(4);
  const senal = new Int32Array(puerta);
  try {
    const tareas = ['tutorA-clave', 'tutorB-clave'].map(
      (clave) =>
        new Promise((resolve, reject) => {
          const codigo = `import {parentPort,workerData as d} from 'node:worker_threads';
            import {abrir,reservar} from '${new URL('./clinica.js', import.meta.url)}';
            const db=abrir(d.ruta),s=new Int32Array(d.puerta);
            Atomics.add(s,0,1);Atomics.notify(s,0);
            Atomics.wait(s,0,1,5000);
            const r=reservar(db,1,d.clave,'Max');db.close();parentPort.postMessage(r.status);`;
          new Worker(new URL('data:text/javascript,' + encodeURIComponent(codigo)), {
            workerData: { ruta, clave, puerta }
          })
            .once('message', resolve)
            .once('error', reject);
        })
    );
    assert.deepEqual((await Promise.all(tareas)).sort(), [201, 409]);
    assert.equal(Atomics.load(senal, 0), 2);
    assert.equal(db.prepare('SELECT cupo FROM servicio WHERE id=1').get().cupo, 0);
    assert.equal(db.prepare('SELECT count(*) AS n FROM cita').get().n, 1);
  } finally {
    db.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('C03: Cancelar una cita activa repone exactamente un cupo', () => {
  const db = abrir(':memory:');
  try {
    const cita = reservar(db, 1, 'cita-cancelar-1', 'Toby');
    assert.equal(cita.status, 201);
    assert.equal(db.prepare('SELECT cupo FROM servicio WHERE id=1').get().cupo, 0);

    const res = cancelar(db, cita.id);
    assert.equal(res.status, 200);
    assert.equal(res.estado, 'CANCELADA');
    assert.equal(db.prepare('SELECT cupo FROM servicio WHERE id=1').get().cupo, 1);
    assert.equal(db.prepare('SELECT estado FROM cita WHERE id=?').get(cita.id).estado, 'CANCELADA');
  } finally {
    db.close();
  }
});

test('C04: Cancelar dos veces la misma cita no infla el cupo', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'vetcare-cancel-'));
  const ruta = join(dir, 'test.db');
  const db = abrir(ruta);
  const puerta = new SharedArrayBuffer(4);
  const senal = new Int32Array(puerta);
  try {
    const cita = reservar(db, 1, 'cita-doble-cancel', 'Kira');
    assert.equal(cita.status, 201);
    assert.equal(db.prepare('SELECT cupo FROM servicio WHERE id=1').get().cupo, 0);

    const tareas = [1, 2].map(
      () =>
        new Promise((resolve, reject) => {
          const codigo = `import {parentPort,workerData as d} from 'node:worker_threads';
            import {abrir,cancelar} from '${new URL('./clinica.js', import.meta.url)}';
            const db=abrir(d.ruta),s=new Int32Array(d.puerta);
            Atomics.add(s,0,1);Atomics.notify(s,0);
            Atomics.wait(s,0,1,5000);
            const r=cancelar(db,d.id);db.close();parentPort.postMessage(r.status);`;
          new Worker(new URL('data:text/javascript,' + encodeURIComponent(codigo)), {
            workerData: { ruta, id: cita.id, puerta }
          })
            .once('message', resolve)
            .once('error', reject);
        })
    );
    assert.deepEqual((await Promise.all(tareas)).sort(), [200, 409]);
    assert.equal(Atomics.load(senal, 0), 2);
    assert.equal(db.prepare('SELECT cupo FROM servicio WHERE id=1').get().cupo, 1);
  } finally {
    db.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('C05: Cancelar con ID inexistente o invalido no altera cupos', () => {
  const db = abrir(':memory:');
  try {
    assert.equal(cancelar(db, 999).status, 404);
    assert.equal(cancelar(db, 0).status, 400);
    assert.equal(cancelar(db, -5).status, 400);
    assert.equal(cancelar(db, 'abc').status, 400);
    assert.equal(db.prepare('SELECT cupo FROM servicio WHERE id=1').get().cupo, 1);
  } finally {
    db.close();
  }
});

test('C06: Reintentar con clave de cita cancelada devuelve 409 y permite nueva reserva', () => {
  const db = abrir(':memory:');
  try {
    const primera = reservar(db, 1, 'clave-cancelada-1', 'Nala');
    assert.equal(primera.status, 201);
    assert.equal(cancelar(db, primera.id).status, 200);
    assert.equal(db.prepare('SELECT cupo FROM servicio WHERE id=1').get().cupo, 1);

    const reintento = reservar(db, 1, 'clave-cancelada-1', 'Nala');
    assert.equal(reintento.status, 409);

    const nueva = reservar(db, 1, 'clave-nueva-2', 'Rocky');
    assert.equal(nueva.status, 201);
    assert.equal(db.prepare('SELECT cupo FROM servicio WHERE id=1').get().cupo, 0);
    assert.equal(db.prepare("SELECT count(*) AS n FROM cita WHERE estado='ACTIVA'").get().n, 1);
  } finally {
    db.close();
  }
});
