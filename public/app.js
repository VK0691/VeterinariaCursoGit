const contenedor = document.querySelector('#servicios');
const estado = document.querySelector('#estado');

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
    contenedor.append(tarjeta);
  }
}

function USD(valor) {
  return new Intl.NumberFormat('es-EC', { style: 'currency', currency: 'USD' }).format(valor);
}

cargar().catch(() => (estado.textContent = 'No se pudo cargar el catálogo de servicios. Actualiza la página.'));
