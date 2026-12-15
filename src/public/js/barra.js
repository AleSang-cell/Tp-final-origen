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

function limpiar() {
  sesion++;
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
