import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { abrir } from './clinica.js';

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
    json(404, { mensaje: 'Ruta no encontrada.' });
  } catch {
    json(500, { mensaje: 'No se pudo completar la operación.' });
  }
}).listen(Number(process.env.PORT || 3000), '127.0.0.1', () =>
  console.log('VetCareEC en http://localhost:' + (process.env.PORT || 3000))
);
