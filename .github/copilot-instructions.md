Use Node.js 24 y SQLite nativo (node:sqlite) sin dependencias externas.
Reglas obligatorias de VetCareEC:
1. Toda operación que modifique cupos o estados de citas debe ejecutarse en una transacción BEGIN IMMEDIATE.
2. Un reintento confirmado con la misma clave para una cita ACTIVA devuelve el mismo comprobante (200); nunca debe duplicar citas ni descontar cupos adicionales.
3. Antes de proponer cambios, defina el alcance, los archivos permitidos y los criterios de aceptación (casos positivos, negativos y de límite).
4. Nunca modifique pruebas existentes para ocultar fallos ni reporte resultados simulados como ejecución real.
5. Nunca realice operaciones directas ni push sobre main; toda propuesta entra mediante rama dedicada y Pull Request sujeto a revisión humana.
6. Use exclusivamente datos ficticios de prueba y solicite aprobación humana antes de integrar.
