import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { abrir, reservar, cancelar } from './clinica.js';

const db = abrir(process.env.VETCARE_DB || 'veterinaria.db');
const rutas = {
  '/': ['public/index.html', 'text/html'],
  '/app.js': ['public/app.js', 'text/javascript']
};

createServer(async (req, res) => {
  function json(status, obj) {
    res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify(obj));
  }
  try {
    if (req.method === 'GET' && Object.hasOwn(rutas, req.url)) {
      const [archivo, tipo] = rutas[req.url];
      res.writeHead(200, { 'Content-Type': tipo + '; charset=utf-8' });
      return res.end(readFileSync(archivo));
    }
    if (req.method === 'GET' && req.url === '/api/servicios') {
      return json(200, db.prepare('SELECT * FROM servicio ORDER BY id').all());
    }
    if (req.method === 'GET' && req.url === '/api/citas') {
      return json(
        200,
        db
          .prepare(
            `SELECT c.id, c.servicio, s.nombre AS servicioNombre, c.mascota, c.estado
             FROM cita c JOIN servicio s ON s.id = c.servicio ORDER BY c.id DESC`
          )
          .all()
      );
    }
    if (req.method === 'POST' && req.url === '/api/citas') {
      let body = '';
      for await (const chunk of req) {
        body += chunk;
        if (body.length > 2048) return json(413, {});
      }
      let datos;
      try {
        datos = JSON.parse(body);
      } catch {
        return json(400, { mensaje: 'JSON inválido.' });
      }
      if (
        !Number.isSafeInteger(datos?.servicio) ||
        typeof datos?.clave !== 'string' ||
        !/^[-\w]{6,80}$/.test(datos.clave)
      ) {
        return json(400, { mensaje: 'Datos inválidos.' });
      }
      const result = reservar(db, datos.servicio, datos.clave, datos.mascota);
      return json(result.status, result);
    }
    const matchCancelar = req.method === 'POST' && req.url.match(/^\/api\/citas\/(\d+)\/cancelar$/);
    if (matchCancelar) {
      const citaId = Number(matchCancelar[1]);
      const result = cancelar(db, citaId);
      return json(result.status, result);
    }
    json(404, { mensaje: 'Ruta no encontrada.' });
  } catch {
    json(500, { mensaje: 'No se pudo completar la operación.' });
  }
}).listen(Number(process.env.PORT || 3000), '127.0.0.1', () =>
  console.log('VetCareEC en http://localhost:' + (process.env.PORT || 3000))
);
