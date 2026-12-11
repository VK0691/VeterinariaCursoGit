import { DatabaseSync } from 'node:sqlite';

export function abrir(ruta) {
  const db = new DatabaseSync(ruta);
  db.exec(`PRAGMA busy_timeout=5000;
    CREATE TABLE IF NOT EXISTS servicio(
      id INTEGER PRIMARY KEY,
      nombre TEXT NOT NULL,
      sede TEXT NOT NULL,
      precio INTEGER NOT NULL,
      cupo INTEGER NOT NULL CHECK(cupo>=0)
    );
    CREATE TABLE IF NOT EXISTS cita(
      id INTEGER PRIMARY KEY,
      clave TEXT UNIQUE NOT NULL,
      servicio INTEGER NOT NULL,
      mascota TEXT NOT NULL DEFAULT 'Mascota',
      estado TEXT NOT NULL DEFAULT 'ACTIVA' CHECK(estado IN ('ACTIVA','CANCELADA'))
    );
    INSERT OR IGNORE INTO servicio VALUES
      (1,'Consulta General','Ambato',20,1),
      (2,'Vacunación Antirrábica','Quito',15,10),
      (3,'Desparasitación Integral','Cuenca',12,8);`);
  return db;
}

export function reservar(db, servicio, clave, mascota = 'Mascota') {
  db.exec('BEGIN IMMEDIATE');
  try {
    const previa = db.prepare('SELECT id, servicio, estado FROM cita WHERE clave=?').get(clave);
    let resultado;
    if (previa) {
      if (previa.estado === 'CANCELADA') {
        resultado = { status: 409, mensaje: 'La cita asociada a esta clave ya fue cancelada.' };
      } else {
        resultado =
          previa.servicio === servicio
            ? { status: 200, id: previa.id }
            : { status: 409, mensaje: 'La clave corresponde a otro servicio.' };
      }
    } else if (db.prepare('UPDATE servicio SET cupo=cupo-1 WHERE id=? AND cupo>0').run(servicio).changes) {
      const nombreMascota = typeof mascota === 'string' && mascota.trim() ? mascota.trim().slice(0, 60) : 'Mascota';
      const cita = db
        .prepare('INSERT INTO cita(clave, servicio, mascota) VALUES(?, ?, ?)')
        .run(clave, servicio, nombreMascota);
      resultado = { status: 201, id: Number(cita.lastInsertRowid) };
    } else {
      resultado = { status: 409, mensaje: 'Cupos agotados o servicio no disponible.' };
    }
    db.exec('COMMIT');
    return resultado;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

export function cancelar(db, citaId) {
  if (!Number.isSafeInteger(citaId) || citaId <= 0) {
    return { status: 400, mensaje: 'Identificador de cita inválido.' };
  }
  db.exec('BEGIN IMMEDIATE');
  try {
    const cita = db.prepare('SELECT id, servicio, estado FROM cita WHERE id=?').get(citaId);
    let resultado;
    if (!cita) {
      resultado = { status: 404, mensaje: 'Cita no encontrada.' };
    } else if (cita.estado === 'CANCELADA') {
      resultado = { status: 409, mensaje: 'La cita ya fue cancelada previamente.' };
    } else {
      db.prepare("UPDATE cita SET estado='CANCELADA' WHERE id=?").run(citaId);
      db.prepare('UPDATE servicio SET cupo=cupo+1 WHERE id=?').run(cita.servicio);
      resultado = { status: 200, id: cita.id, estado: 'CANCELADA' };
    }
    db.exec('COMMIT');
    return resultado;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}
