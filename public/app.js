const contenedor = document.querySelector('#servicios');
const estado = document.querySelector('#estado');
const inputMascota = document.querySelector('#mascota');

async function cargar() {
  const respuesta = await fetch('/api/servicios');
  if (!respuesta.ok) throw Error();
  const servicios = await respuesta.json();
  contenedor.replaceChildren();
  for (const servicio of servicios) {
    const tarjeta = document.createElement('article');
    const texto = (tipo, valor) => {
      const el = document.createElement(tipo);
      el.textContent = valor;
      tarjeta.append(el);
    };
    texto('small', servicio.sede);
    texto('h2', servicio.nombre);
    texto('p', USD(servicio.precio) + ' · ' + servicio.cupo + ' cupos disponibles');

    const boton = document.createElement('button');
    const llave = 'cita-' + servicio.id;
    const pendiente = sessionStorage.getItem(llave);
    boton.disabled = !servicio.cupo && !pendiente;
    boton.textContent = pendiente ? 'Consultar mi cita' : servicio.cupo ? 'Reservar cita' : 'Sin cupo';
    boton.onclick = async () => {
      boton.disabled = true;
      const clave = sessionStorage.getItem(llave) || crypto.randomUUID();
      sessionStorage.setItem(llave, clave);
      const mascota = inputMascota.value.trim() || 'Mascota';
      try {
        const r = await fetch('/api/citas', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ servicio: servicio.id, clave, mascota })
        });
        const cita = await r.json();
        if (!r.ok && r.status !== 409) throw Error();
        sessionStorage.removeItem(llave);
        estado.textContent = r.ok
          ? `Cita #${cita.id} confirmada para ${mascota} (${servicio.nombre}).`
          : cita.mensaje;
      } catch {
        estado.textContent = 'La respuesta se interrumpió. Consulta la misma cita para recuperar su resultado.';
      }
      try {
        await cargar();
      } catch {
        boton.disabled = false;
      }
    };
    tarjeta.append(boton);
    contenedor.append(tarjeta);
  }
}

function USD(valor) {
  return new Intl.NumberFormat('es-EC', { style: 'currency', currency: 'USD' }).format(valor);
}

cargar().catch(() => (estado.textContent = 'No se pudo cargar el catálogo de servicios. Actualiza la página.'));
