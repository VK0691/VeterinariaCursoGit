import test from 'node:test';
import assert from 'node:assert/strict';
import { abrir, reservar } from './clinica.js';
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
