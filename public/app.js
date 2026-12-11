const contenedor = document.querySelector('#servicios');
const listaCitas = document.querySelector('#citas');
const estado = document.querySelector('#estado');
const inputMascota = document.querySelector('#mascota');

async function cargar() {
  const [resServicios, resCitas] = await Promise.all([fetch('/api/servicios'), fetch('/api/citas')]);
  if (!resServicios.ok || !resCitas.ok) throw Error();
  const [servicios, citas] = await Promise.all([resServicios.json(), resCitas.json()]);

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

  listaCitas.replaceChildren();
  if (!citas.length) {
    const vacio = document.createElement('p');
    vacio.textContent = 'Aún no hay citas registradas.';
    listaCitas.append(vacio);
    return;
  }
  for (const c of citas) {
    const fila = document.createElement('div');
    fila.className = 'cita-item';
    const info = document.createElement('span');
    info.textContent = `Cita #${c.id} · ${c.mascota} · ${c.servicioNombre} · Estado: ${c.estado}`;
    fila.append(info);
    if (c.estado === 'ACTIVA') {
      const btnCancelar = document.createElement('button');
      btnCancelar.className = 'secundario';
      btnCancelar.textContent = 'Cancelar cita';
      btnCancelar.onclick = async () => {
        btnCancelar.disabled = true;
        try {
          const r = await fetch(`/api/citas/${c.id}/cancelar`, { method: 'POST' });
          const res = await r.json();
          estado.textContent = r.ok
            ? `Cita #${c.id} cancelada y cupo repuesto.`
            : res.mensaje || 'No se pudo cancelar la cita.';
        } catch {
          estado.textContent = 'Error de conexión al intentar cancelar la cita.';
        }
        await cargar();
      };
      fila.append(btnCancelar);
    }
    listaCitas.append(fila);
  }
}

function USD(valor) {
  return new Intl.NumberFormat('es-EC', { style: 'currency', currency: 'USD' }).format(valor);
}

cargar().catch(() => (estado.textContent = 'No se pudo cargar el catálogo de servicios. Actualiza la página.'));
