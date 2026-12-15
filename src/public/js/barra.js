import { consultar } from './graphql.js';

const SESION = { operationName: 'SesionBarra', query: 'query SesionBarra { yo { usuario rol } }' };
const LOGIN = {
  operationName: 'LoginBarra',
  query: `mutation LoginBarra($usuario: String!, $contrasena: String!) {
    login(usuario: $usuario, contrasena: $contrasena) { usuario rol }
  }`,
};
const LOGOUT = { operationName: 'LogoutBarra', query: 'mutation LogoutBarra { logout }' };

const $ = selector => document.querySelector(selector);
const aviso = $('#aviso');
const ingreso = $('#ingreso');
const trabajo = $('#trabajo');
const cola = $('#cola');
let sesion = 0;
let reloj;
let leyendo = false;
let pedidos = new Map();

const COLA = {
  operationName: 'ColaBarra',
  query: `query ColaBarra {
    pendientes: pedidos(estado: PENDIENTE, limite: 50) { ...FichaBarra }
    enPreparacion: pedidos(estado: EN_PREPARACION, limite: 50) { ...FichaBarra }
  }
  fragment FichaBarra on Pedido {
    id estado creadoEn mesa { numero } items { cantidad producto { nombre } }
  }`,
};

function nodo(tipo, texto, clase) {
  const elemento = document.createElement(tipo);
  elemento.textContent = texto;
  if (clase) elemento.className = clase;
  return elemento;
}

function tarjeta(p) {
  const tarjeta = nodo('article', '', 'product-card');
  tarjeta.dataset.id = p.id;
  const hora = nodo('time', new Date(p.creadoEn).toLocaleTimeString('es-AR'));
  hora.dateTime = p.creadoEn;
  tarjeta.append(
    nodo('h2', '#' + p.id + ' · ' + (p.mesa ? 'Mesa ' + p.mesa.numero : 'Retiro en barra'), 'product-name'),
    hora,
    nodo('span', p.estado, p.estado === 'PENDIENTE' ? 'badge badge-abierto' : 'badge badge-preparando')
  );
  const lista = nodo('ul', '');
  for (const item of p.items) lista.append(nodo('li', item.cantidad + ' × ' + item.producto.nombre));
  tarjeta.append(lista);
  if (trabajo.dataset.operar === 'true') {
    const boton = nodo('button', p.estado === 'PENDIENTE' ? 'Preparar' : 'Marcar listo', 'btn btn-primary');
    boton.disabled = enCurso.has(p.id) || porConfirmar.has(p.id);
    boton.addEventListener('click', () => avanzar(p, boton));
    tarjeta.append(boton);
  }
  return tarjeta;
}

function pintar() {
  const ordenados = [...pedidos.values()].sort((a, b) =>
    Date.parse(a.creadoEn) - Date.parse(b.creadoEn) || Number(a.id) - Number(b.id));
  cola.replaceChildren(...ordenados.map(tarjeta));
  if (!ordenados.length) cola.append(nodo('p', 'Sin pedidos por preparar.', 'empty'));
}

const AVANZAR = {
  operationName: 'AvanzarPedido',
  query: `mutation AvanzarPedido($id: ID!, $estado: EstadoPedido!) {
    cambiarEstadoPedido(id: $id, estado: $estado) { id estado }
  }`,
};
const enCurso = new Set();
const porConfirmar = new Set();
let version = 0;
let releer = false;

function informar(error) {
  const denegado = error.errores?.some(e => ['UNAUTHENTICATED', 'FORBIDDEN'].includes(e.extensions?.code));
  if (denegado || [401, 403].includes(error.status)) mostrar(null);
  aviso.textContent = error.message;
}

async function avanzar(p, boton) {
  if (trabajo.hidden || trabajo.dataset.operar !== 'true' || boton.disabled || pedidos.get(p.id) !== p) return;
  const actual = sesion;
  const estado = p.estado === 'PENDIENTE' ? 'EN_PREPARACION' : 'LISTO';
  enCurso.add(p.id);
  boton.disabled = true;
  aviso.textContent = '';
  try {
    const { cambiarEstadoPedido: confirmado } = await consultar(AVANZAR, { id: p.id, estado });
    if (actual !== sesion) return;
    if (confirmado.estado === 'LISTO') pedidos.delete(p.id);
    else pedidos.set(p.id, { ...p, estado: confirmado.estado });
  } catch (error) {
    if (sesion !== actual) return;
    informar(error);
    if (sesion !== actual) return;
    porConfirmar.add(p.id);
    releer = true;
  } finally {
    if (sesion === actual) {
      version++;
      enCurso.delete(p.id);
      pintar();
      if (releer) actualizar();
    }
  }
}

async function actualizar() {
  if (leyendo || trabajo.hidden || enCurso.size) return;
  const lectura = version;
  if (!releer && !porConfirmar.size) aviso.textContent = '';
  releer = false;
  const actual = sesion;
  leyendo = true;
  try {
    const { pendientes, enPreparacion } = await consultar(COLA);
    if (sesion !== actual || version !== lectura || enCurso.size) return;
    porConfirmar.clear();
    pedidos = new Map([...pendientes, ...enPreparacion]
      .filter(p => ['PENDIENTE', 'EN_PREPARACION'].includes(p.estado))
      .map(p => [p.id, p]));
    pintar();
  } catch (error) {
    if (sesion === actual) informar(error);
  } finally {
    if (sesion === actual) {
      leyendo = false;
      if (releer) actualizar();
    }
  }
}

function limpiar() {
  sesion++;
  clearInterval(reloj);
  leyendo = false;
  pedidos.clear();
  releer = false;
  enCurso.clear();
  porConfirmar.clear();
  trabajo.hidden = true;
  ingreso.hidden = true;
  $('#salir').hidden = true;
  $('#identidad').textContent = '';
  aviso.textContent = '';
  cola.replaceChildren();
}

function mostrar(persona) {
  limpiar();
  if (!persona) {
    ingreso.hidden = false;
    return;
  }
  $('#salir').hidden = false;
  $('#identidad').textContent = persona.usuario + ' · ' + persona.rol;
  if (!['MOZO', 'BARISTA', 'ADMIN'].includes(persona.rol)) {
    aviso.textContent = 'Tu cuenta no tiene permiso para acceder a la barra.';
    return;
  }
  trabajo.dataset.operar = String(persona.rol !== 'MOZO');
  trabajo.hidden = false;
  actualizar();
  reloj = setInterval(actualizar, 10000);
}

async function autenticar(operacion, variables, campo) {
  const actual = sesion;
  try {
    const datos = await consultar(operacion, variables);
    if (actual === sesion) mostrar(datos[campo]);
  } catch (error) {
    if (actual !== sesion) return;
    mostrar(null);
    aviso.textContent = error.message;
  }
}

ingreso.addEventListener('submit', async evento => {
  evento.preventDefault();
  const boton = ingreso.querySelector('button');
  if (boton.disabled) return;
  boton.disabled = true;
  await autenticar(LOGIN, { usuario: $('#usuario').value.trim(), contrasena: $('#clave').value }, 'login');
  ingreso.reset();
  boton.disabled = false;
});

$('#salir').addEventListener('click', async () => {
  limpiar();
  const actual = sesion;
  try {
    const { logout } = await consultar(LOGOUT);
    if (!logout) throw new Error('No se pudo cerrar la sesión.');
    if (actual === sesion) mostrar(null);
  } catch (error) {
    if (actual === sesion) {
      mostrar(null);
      aviso.textContent = error.message;
    }
  }
});

window.addEventListener('pagehide', limpiar);
window.addEventListener('pageshow', evento => {
  if (evento.persisted) autenticar(SESION, {}, 'yo');
});
autenticar(SESION, {}, 'yo');
