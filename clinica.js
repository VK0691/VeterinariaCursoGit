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
