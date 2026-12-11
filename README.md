# VetCareEC (`VeterinariaCursoGit`)

Proyecto didáctico local de gestión y reserva de citas para una clínica veterinaria en Ecuador.
Requiere **Node.js 24** (utiliza `node:sqlite` y `node:test` nativos, sin dependencias externas).

## Ejecución local
Desde la carpeta del proyecto ejecute:
```powershell
npm test
npm start
```
Luego abra `http://localhost:3000`. La base de datos SQLite (`veterinaria.db`) se crea automáticamente en el primer arranque. Los precios se expresan en dólares estadounidenses (USD) y el registro de citas es de demostración.

## Reglas de negocio principales
1. **Catálogo de servicios con cupos diarios:** cada servicio veterinario mantiene un cupo entero no negativo (`cupo >= 0`).
2. **Reserva transaccional e idempotente:** la reserva de una cita y el descuento de cupo se ejecutan dentro de una misma transacción (`BEGIN IMMEDIATE`). Un reintento con la misma `clave` y mismo servicio devuelve el mismo comprobante (`200`) sin duplicar la cita ni descontar otro cupo; reutilizar la clave en otro servicio se rechaza con `409`.
3. **Concurrencia sin sobreventa:** dos solicitudes simultáneas que compiten por el último cupo solo confirman una cita (`201`) y rechazan la otra (`409`).
4. **Cancelación controlada con reposición de cupo (Proyecto Integrador):** una cita activa puede cancelarse una única vez, reponiendo `+1` al cupo del servicio y evitando duplicar reposiciones o reutilizar claves canceladas.

## Estructura del repositorio
- `clinica.js`: acceso SQLite y reglas de negocio de servicios y citas.
- `clinica.test.js`: pruebas automatizadas con `node:test` (casos positivos, negativos, límite y concurrencia).
- `server.js`: servidor HTTP local y API JSON (`/api/servicios`, `/api/citas`).
- `public/`: interfaz web ligera (`index.html`, `app.js`).
- `.github/`: `CODEOWNERS`, `copilot-instructions.md`, agentes especializados en `.github/agents/` y flujo de CI/CD en `.github/workflows/entrega.yml`.
