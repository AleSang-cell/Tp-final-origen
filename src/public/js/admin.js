/* =============================================================================
   Cafetería Origen — lógica del panel de administración
   ============================================================================= */
import { consultar, subirImagen } from './graphql.js';

(function () {
  'use strict';

  var API = '/api';
  var usuario = null;
  var productosCache = {};

  function $(sel) { return document.querySelector(sel); }
  function $$(sel) { return Array.prototype.slice.call(document.querySelectorAll(sel)); }

  function money(valor) {
    return Number(valor || 0).toLocaleString('es-AR', { style: 'currency', currency: 'ARS' });
  }

  /** Pestañas válidas del panel (lista blanca para el parámetro ?vista=). */
  var VISTAS = ['resumen', 'pedidos', 'productos', 'reportes', 'usuarios', 'herramientas'];

  /**
   * Crea un elemento del DOM. El texto entra con textContent y los atributos
   * con setAttribute: lo que venga del servidor o de la URL se muestra siempre
   * como texto, nunca se interpreta como HTML (evita el XSS).
   */
  function crear(tag, opciones, hijos) {
    var nodo = document.createElement(tag);
    var op = opciones || {};
    if (op.className) nodo.className = op.className;
    if (op.text != null) nodo.textContent = String(op.text);
    if (op.attrs) {
      Object.keys(op.attrs).forEach(function (nombre) {
        nodo.setAttribute(nombre, String(op.attrs[nombre]));
      });
    }
    (hijos || []).forEach(function (hijo) {
      if (hijo == null) return;
      nodo.appendChild(typeof hijo === 'string' ? document.createTextNode(hijo) : hijo);
    });
    return nodo;
  }

  /** Párrafo de "lista vacía". */
  function vacio(texto) {
    return crear('p', { className: 'empty', text: texto });
  }

  /** Reemplaza el contenido de un contenedor por una lista de nodos. */
  function pintar(contenedor, nodos) {
    contenedor.replaceChildren.apply(contenedor, nodos);
  }

  /** Arma un <thead> con una fila de encabezados. Cada columna: 'Texto' o ['Texto', 'clase']. */
  function encabezado(columnas) {
    return crear('thead', null, [
      crear('tr', null, columnas.map(function (c) {
        return Array.isArray(c) ? crear('th', { className: c[1], text: c[0] }) : crear('th', { text: c });
      })),
    ]);
  }

  /** Arma un <select> con las opciones dadas y marca la actual. */
  function selector(clase, atributos, opciones, actual) {
    return crear('select', { className: clase, attrs: atributos }, opciones.map(function (valor) {
      var opcion = crear('option', { text: valor, attrs: { value: valor } });
      if (valor === actual) opcion.selected = true;
      return opcion;
    }));
  }

  /** Pinta una grilla de KPIs ({ label, value }) como texto. */
  function pintarKpis(contenedor, kpis) {
    pintar(contenedor, kpis.map(function (k) {
      return crear('div', { className: 'kpi' }, [
        crear('div', { className: 'kpi-label', text: k.label }),
        crear('div', { className: 'kpi-value', text: k.value }),
      ]);
    }));
  }

  /* ------------------------------------------------------------- anti-CSRF */
  var tokenCsrf = null;

  /** Pide el token anti-CSRF al servidor (y lo guarda para reusarlo). */
  function obtenerTokenCsrf(renovar) {
    if (tokenCsrf && !renovar) return Promise.resolve(tokenCsrf);
    return fetch(API + '/csrf-token')
      .then(function (res) { return res.json(); })
      .then(function (data) {
        tokenCsrf = data.token || null;
        return tokenCsrf;
      });
  }

  function pedir(url, opciones) {
    return fetch(API + url, opciones).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (data) {
        return { ok: res.ok, status: res.status, data: data };
      });
    });
  }

  /** Copia las opciones del fetch agregando la cabecera X-CSRF-Token. */
  function conToken(opciones, token) {
    var cabeceras = Object.assign({}, opciones.headers || {}, { 'X-CSRF-Token': token || '' });
    return Object.assign({}, opciones, { headers: cabeceras });
  }

  /**
   * Hace una petición a la API. Las que cambian estado (POST, PUT, PATCH,
   * DELETE) llevan el token anti-CSRF; si el servidor responde 403 (token
   * vencido o de otra sesión) se pide uno nuevo y se reintenta una vez.
   */
  function api(url, opciones) {
    var op = opciones || {};
    var metodo = (op.method || 'GET').toUpperCase();
    if (metodo === 'GET' || metodo === 'HEAD') return pedir(url, op);

    return obtenerTokenCsrf(false).then(function (token) {
      return pedir(url, conToken(op, token));
    }).then(function (resp) {
      if (resp.status !== 403) return resp;
      return obtenerTokenCsrf(true).then(function (token) {
        return pedir(url, conToken(op, token));
      });
    });
  }

  function patchJSON(url, cuerpo) {
    return api(url, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(cuerpo || {}),
    });
  }

  function feedback(el, mensaje, ok) {
    el.className = 'form-feedback ' + (ok ? 'is-ok' : 'is-error');
    el.textContent = mensaje;
  }

  /* ------------------------------------------------------------------ login */
  const YO = { operationName: 'SesionPanel', query: 'query SesionPanel { yo { id usuario rol } }' };
  const LOGIN = {
    operationName: 'Login',
    query: `mutation Login($usuario: String!, $contrasena: String!) {
      login(usuario: $usuario, contrasena: $contrasena) { id usuario rol }
    }`,
  };
  const LOGOUT = { operationName: 'Logout', query: 'mutation Logout { logout }' };
  const esAdmin = () => usuario?.rol === 'ADMIN';
  const puedeCambiar = () => esAdmin() || usuario?.rol === 'BARISTA';

  function mostrarIngreso(mensaje = '') {
    usuario = null;
    tokenCsrf = null;
    productosCache = {};
    ventas = null;
    $('#vista-login').hidden = false;
    $('#vista-panel').hidden = true;
    $('#admin-user').replaceChildren();
    $('#panel-bienvenida').textContent = 'Panel';
    $$('form').forEach(form => form.reset());
    limpiarFormularioProducto();
    $$('table, .kpi-grid, .form-feedback').forEach(nodo => nodo.replaceChildren());
    feedback($('#login-feedback'), mensaje, false);
  }

  // Si se cerró la sesión durante una consulta, su respuesta ya no pertenece a esta vista.
  function informarError(sesion, error, caja) {
    if (sesion !== usuario) return;
    const vencida = error.status === 401 ||
      error.errores?.some(e => e.extensions?.code === 'UNAUTHENTICATED');
    if (vencida) mostrarIngreso(error.message);
    else feedback(caja, error.message, false);
  }

  async function iniciarSesion(evento) {
    evento.preventDefault();
    const boton = $('#form-login button');
    if (boton.disabled) return;
    boton.disabled = true;
    try {
      const { login } = await consultar(LOGIN, {
        usuario: $('#login-usuario').value.trim(),
        contrasena: $('#login-password').value,
      });
      mostrarPanel(login);
    } catch (error) {
      feedback($('#login-feedback'), error.message, false);
    } finally {
      $('#login-password').value = '';
      boton.disabled = false;
    }
  }

  async function cerrarSesion() {
    const sesion = usuario;
    $('#btn-logout').disabled = true;
    try {
      const { logout } = await consultar(LOGOUT);
      if (!logout) throw new Error('No se pudo cerrar la sesión.');
      if (sesion === usuario) mostrarIngreso();
    } catch (error) {
      informarError(sesion, error, $('#panel-feedback'));
    } finally {
      $('#btn-logout').disabled = false;
    }
  }

  function mostrarPanel(persona) {
    if (!persona) return mostrarIngreso();
    if (!['ADMIN', 'BARISTA', 'MOZO'].includes(persona.rol)) {
      return mostrarIngreso('Tu cuenta no tiene acceso al panel.');
    }
    usuario = persona;
    tokenCsrf = null;
    $('#vista-login').hidden = true;
    $('#vista-panel').hidden = false;
    $('#admin-user').textContent = persona.usuario + ' · ' + persona.rol;
    $('#panel-bienvenida').textContent = 'Hola, ' + persona.usuario;
    $$('.tab').forEach(tab => { tab.hidden = !esAdmin() && tab.dataset.vista !== 'pedidos'; });
    const vista = new URLSearchParams(window.location.search).get('vista');
    mostrarVista(VISTAS.includes(vista) ? vista : 'resumen');
    cargarTodo();
  }

  function cargarTodo() {
    if (!usuario) return;
    cargarPedidos();
    if (!esAdmin()) return;
    cargarResumen();
    cargarProductos();
    cargarUsuarios();
  }

  /* ---------------------------------------------------------------- resumen */
  const RESUMEN = {
    operationName: 'ResumenVentas',
    query: `query ResumenVentas {
      resumenVentas {
        facturado pedidos ticketPromedio
        masVendido { nombre tipo unidades }
        unidadesPorTipo { tipo unidades }
      }
    }`,
  };
  let versionResumen = 0;

  async function cargarResumen() {
    const sesion = usuario;
    const version = ++versionResumen;
    const vistas = [$('#kpis'), $('#kpis-reportes')];
    try {
      const { resumenVentas: resumen } = await consultar(RESUMEN);
      if (sesion !== usuario || version !== versionResumen) return;
      const mas = resumen.masVendido;
      const kpis = [
        { label: 'Facturación', value: money(resumen.facturado) },
        { label: 'Pedidos registrados', value: resumen.pedidos },
        { label: 'Ticket promedio', value: money(resumen.ticketPromedio) },
        { label: 'Más vendido', value: mas ? `${mas.nombre} · ${mas.tipo} (${mas.unidades})` : '—' },
        ...resumen.unidadesPorTipo.map(fila => ({ label: 'Unidades de ' + fila.tipo, value: fila.unidades })),
      ];
      vistas.forEach(vista => pintarKpis(vista, kpis));
    } catch (error) {
      if (sesion !== usuario || version !== versionResumen) return;
      vistas.forEach(vista => vista.replaceChildren(vacio(error.message)));
      informarError(sesion, error, $('#panel-feedback'));
    }
  }

  /* --------------------------------------------------------------- pedidos */
  /** Devuelve los nodos de la tabla de pedidos ([thead, tbody]) o un aviso de vacío. */
  function tablaPedidos(filas, conAcciones) {
    if (!filas || filas.length === 0) return [vacio('No hay pedidos.')];

    var columnas = ['#', 'Mesa', 'Cliente', 'Estado', ['Total', 'num'], 'Fecha'];
    if (conAcciones) columnas.push('Acciones');

    var cuerpo = crear('tbody', null, filas.map(function (p) {
      return crear('tr', null, [
        crear('td', { text: p.id }),
        crear('td', { text: p.mesa }),
        crear('td', { text: p.cliente }),
        crear('td', null, [crear('span', { className: 'badge badge-' + p.estado, text: p.estado })]),
        crear('td', { className: 'num', text: money(p.total) }),
        crear('td', { text: new Date(p.creado_en).toLocaleString('es-AR') }),
        conAcciones
          ? crear('td', null, [
            selector('sel-estado', { 'data-pedido': p.id }, ['abierto', 'preparando', 'listo', 'entregado'], p.estado),
          ])
          : null,
      ]);
    }));

    return [encabezado(columnas), cuerpo];
  }

  // TP4 hasta que estén integrados pedidos y cambiarEstadoPedido.
  async function cargarPedidos() {
    const sesion = usuario;
    if (!sesion) return;
    try {
      const resp = await api('/pedidos');
      if (usuario !== sesion) return;
      if (!resp.ok) throw Object.assign(new Error(resp.data.error || 'No se pudieron cargar los pedidos.'), { status: resp.status });
      const pedidos = resp.data.pedidos || [];
      pintar($('#tabla-pedidos'), tablaPedidos(pedidos, puedeCambiar()));
      if (esAdmin()) pintar($('#tabla-ultimos'), tablaPedidos(pedidos.slice(0, 5), false));
    } catch (error) {
      informarError(sesion, error, $('#panel-feedback'));
    }
  }

  async function cambiarEstado(evento) {
    const select = evento.target.closest('.sel-estado');
    if (!select || select.disabled || !puedeCambiar()) return;
    const sesion = usuario;
    select.disabled = true;
    try {
      const resp = await patchJSON('/pedidos/' + select.dataset.pedido + '/estado', { estado: select.value });
      if (!resp.ok) throw Object.assign(new Error(resp.data.error || 'No se pudo cambiar el estado.'), { status: resp.status });
    } catch (error) {
      informarError(sesion, error, $('#panel-feedback'));
    } finally {
      select.disabled = false;
      if (usuario === sesion) cargarPedidos();
    }
  }

  /* ------------------------------------------------------------- productos */
  const PRODUCTOS = {
    operationName: 'ProductosPanel',
    query: `query ProductosPanel {
      productos { id nombre tipo precio tamanio gramosCafe variedad { nombre } }
    }`,
  };
  const CREAR_PRODUCTO = {
    operationName: 'CrearProducto',
    query: 'mutation CrearProducto($input: ProductoInput!) { crearProducto(input: $input) { id nombre precio } }',
  };
  const ACTUALIZAR_PRODUCTO = {
    operationName: 'ActualizarProducto',
    query: `mutation ActualizarProducto($id: ID!, $input: ProductoInput!) {
      actualizarProducto(id: $id, input: $input) { id nombre precio }
    }`,
  };
  const ELIMINAR_PRODUCTO = {
    operationName: 'EliminarProducto',
    query: 'mutation EliminarProducto($id: ID!) { eliminarProducto(id: $id) { id } }',
  };
  const tipos = { espresso: 'EXPRESO', filtrado: 'FILTRADO', pasteleria: 'PASTELERIA' };
  let versionCatalogo = 0;

  async function cargarProductos() {
    const sesion = usuario;
    const version = ++versionCatalogo;
    try {
      const { productos } = await consultar(PRODUCTOS);
      if (sesion !== usuario || version !== versionCatalogo) return;
      productosCache = Object.fromEntries(productos.map(p => [p.id, p]));
      const filas = productos.map(p => crear('tr', null, [
        crear('td', { text: p.id }),
        crear('td', { text: p.nombre }),
        crear('td', { text: p.tipo }),
        crear('td', { text: p.variedad?.nombre || '—' }),
        crear('td', { className: 'num', text: money(p.precio) }),
        crear('td', null, [
          crear('button', { className: 'btn btn-ghost', text: 'Editar', attrs: { 'data-editar': p.id } }),
          ' ',
          crear('button', { className: 'link-danger', text: 'Dar de baja', attrs: { 'data-borrar': p.id } }),
        ]),
      ]));
      pintar($('#tabla-productos'), [
        encabezado(['#', 'Nombre', 'Tipo', 'Origen', ['Precio', 'num'], 'Acciones']),
        crear('tbody', null, filas),
      ]);
    } catch (error) {
      if (version === versionCatalogo) informarError(sesion, error, $('#producto-feedback'));
    }
  }

  function ajustarTipo() {
    const cafe = $('#p-tipo').value !== 'pasteleria';
    for (const campo of $$('#p-variedad, #p-tamano, #p-gramos')) {
      campo.disabled = !cafe;
      campo.required = cafe;
    }
  }

  function limpiarFormularioProducto() {
    $('#form-producto').reset();
    $('#producto-id').value = '';
    $('#aviso-edicion').hidden = true;
    $('#producto-feedback').textContent = '';
    ajustarTipo();
  }

  function editarProducto(p) {
    limpiarFormularioProducto();
    $('#producto-id').value = p.id;
    $('#p-nombre').value = p.nombre;
    $('#p-tipo').value = Object.keys(tipos).find(k => tipos[k] === p.tipo);
    $('#p-variedad').value = p.variedad?.nombre || '';
    $('#p-tamano').value = p.tamanio || '';
    $('#p-gramos').value = p.gramosCafe ?? '';
    $('#aviso-edicion').hidden = false;
    ajustarTipo();
    $('#p-precio-base').focus();
  }

  function leerProducto() {
    const input = {
      tipo: tipos[$('#p-tipo').value],
      nombre: $('#p-nombre').value.trim(),
      precioBase: $('#p-precio-base').valueAsNumber,
      descripcion: $('#p-descripcion').value,
    };
    if ($('#p-precio-gramo').value !== '') input.precioPorGramo = $('#p-precio-gramo').valueAsNumber;
    if (input.tipo !== 'PASTELERIA') {
      input.origen = $('#p-variedad').value;
      input.tamanio = $('#p-tamano').value.trim();
      input.gramosCafe = $('#p-gramos').valueAsNumber;
      if (!input.origen || !input.tamanio || input.tamanio.length > 30 ||
          !Number.isInteger(input.gramosCafe) || input.gramosCafe < 1 || input.gramosCafe > 100) {
        throw new Error('Elegí un origen, un tamaño de hasta 30 caracteres y entre 1 y 100 gramos.');
      }
    }
    if (input.nombre.length < 2 || input.nombre.length > 80 || input.descripcion.length > 300) {
      throw new Error('Usá de 2 a 80 caracteres para el nombre y hasta 300 para la descripción.');
    }
    const precioValido = n => Number.isInteger(n) && n >= 0 && n <= 1000000;
    if (!precioValido(input.precioBase) || (input.precioPorGramo !== undefined && !precioValido(input.precioPorGramo))) {
      throw new Error('Completá el precio base. Los precios deben ser enteros de 0 a 1.000.000.');
    }
    if ($('#producto-id').value && !$('#p-confirmar').checked) {
      throw new Error('Confirmá los precios y la descripción antes de guardar la edición.');
    }
    return input;
  }

  async function guardarProducto(evento) {
    evento.preventDefault();
    const sesion = usuario;
    const boton = $('#form-producto button[type="submit"]');
    if (!esAdmin() || boton.disabled) return;
    const id = $('#producto-id').value;
    const caja = $('#producto-feedback');
    boton.disabled = true;
    try {
      const input = leerProducto();
      const datos = id
        ? await consultar(ACTUALIZAR_PRODUCTO, { id, input })
        : await consultar(CREAR_PRODUCTO, { input });
      if (sesion !== usuario) return;
      const producto = id ? datos.actualizarProducto : datos.crearProducto;
      limpiarFormularioProducto();
      feedback(caja, `${producto.nombre} guardado por ${money(producto.precio)}.`, true);
      await cargarProductos();
    } catch (error) {
      informarError(sesion, error, caja);
    } finally {
      boton.disabled = false;
    }
  }

  async function accionProducto(evento) {
    const boton = evento.target.closest('button');
    if (!boton || boton.disabled || !esAdmin()) return;
    if (boton.dataset.editar) return editarProducto(productosCache[boton.dataset.editar]);
    const id = boton.dataset.borrar;
    if (!id || !confirm('¿Dar de baja el producto #' + id + '?')) return;
    const sesion = usuario;
    boton.disabled = true;
    try {
      await consultar(ELIMINAR_PRODUCTO, { id });
      if (sesion !== usuario) return;
      if ($('#producto-id').value === id) limpiarFormularioProducto();
      feedback($('#producto-feedback'), 'Producto dado de baja.', true);
      await cargarProductos();
    } catch (error) {
      informarError(sesion, error, $('#producto-feedback'));
    } finally {
      boton.disabled = false;
    }
  }

  /* ---------------------------------------------------------------- upload */
  async function subirArchivo(evento) {
    evento.preventDefault();
    const sesion = usuario;
    const boton = $('#form-upload button');
    if (!esAdmin() || boton.disabled) return;
    const caja = $('#upload-feedback');
    const archivo = $('#archivo-subida').files[0];
    if (!archivo) return feedback(caja, 'Elegí una imagen primero.', false);

    boton.disabled = true;
    caja.className = 'form-feedback';
    caja.textContent = 'Subiendo imagen…';
    try {
      const { url, bytes } = await subirImagen(archivo);
      if (sesion !== usuario) return;
      feedback(caja, `Imagen guardada en ${url} (${bytes} bytes).`, true);
      $('#form-upload').reset();
    } catch (error) {
      informarError(sesion, error, caja);
    } finally {
      boton.disabled = false;
    }
  }

  /* -------------------------------------------------------------- reportes */
  const REPORTE = {
    operationName: 'Reporte',
    query: `query Reporte($desde: String, $hasta: String) {
      reportePorOrigen(desde: $desde, hasta: $hasta) { origen unidades facturado }
    }`,
  };
  let ventas = null;

  function pintarVentas() {
    if (!ventas || !esAdmin()) return;
    const origen = $('#reporte-variedad').value;
    const filas = ventas.filter(v => !origen || origen === v.origen);
    const cuerpo = crear('tbody', null, filas.map(v => crear('tr', null, [
      crear('td', { text: v.origen }),
      crear('td', { className: 'num', text: v.unidades }),
      crear('td', { className: 'num', text: money(v.facturado) }),
    ])));
    pintar($('#tabla-ventas'), [
      encabezado(['Origen', ['Unidades', 'num'], ['Total', 'num']]), cuerpo,
    ]);
    feedback($('#reporte-feedback'), filas.length ? 'Totales por origen.' : 'Sin ventas para estos filtros.', true);
  }

  async function consultarVentas() {
    const sesion = usuario;
    const boton = $('#btn-reporte-variedad');
    if (!esAdmin() || boton.disabled) return;
    boton.disabled = true;
    const variables = {};
    if ($('#reporte-desde').value) variables.desde = $('#reporte-desde').value;
    if ($('#reporte-hasta').value) variables.hasta = $('#reporte-hasta').value;
    try {
      const { reportePorOrigen } = await consultar(REPORTE, variables);
      if (usuario !== sesion) return;
      ventas = reportePorOrigen;
      pintarVentas();
    } catch (error) {
      if (usuario !== sesion) return;
      ventas = null;
      $('#tabla-ventas').replaceChildren();
      informarError(sesion, error, $('#reporte-feedback'));
    } finally {
      boton.disabled = false;
    }
  }

  /* -------------------------------------------------------------- usuarios */
  const USUARIOS = { operationName: 'Usuarios', query: 'query Usuarios { usuarios { id usuario rol } }' };
  const CAMBIAR_ROL = {
    operationName: 'CambiarRol',
    query: `mutation CambiarRol($usuarioId: ID!, $rol: Rol!) {
      cambiarRol(usuarioId: $usuarioId, rol: $rol) { id usuario rol }
    }`,
  };

  async function cargarUsuarios() {
    const sesion = usuario;
    try {
      const { usuarios } = await consultar(USUARIOS);
      if (sesion !== usuario) return;
      const filas = usuarios.map(u => crear('tr', null, [
        crear('td', { text: u.id }),
        crear('td', { text: u.usuario }),
        crear('td', null, [crear('span', { className: 'badge', text: u.rol })]),
        crear('td', null, [u.id === sesion.id ? 'Tu cuenta' :
          selector('sel-rol', { 'data-usuario': u.id, 'aria-label': 'Rol de ' + u.usuario },
            ['CLIENTE', 'MOZO', 'BARISTA', 'ADMIN'], u.rol)]),
      ]));
      pintar($('#tabla-usuarios'), [
        encabezado(['#', 'Usuario', 'Rol', 'Acciones']), crear('tbody', null, filas),
      ]);
    } catch (error) {
      informarError(sesion, error, $('#usuarios-feedback'));
    }
  }

  async function cambiarRol(evento) {
    const select = evento.target.closest('.sel-rol');
    if (!esAdmin() || !select || select.disabled || select.dataset.usuario === usuario.id) return;
    const sesion = usuario;
    const rol = select.closest('tr').querySelector('.badge');
    select.disabled = true;
    try {
      const datos = await consultar(CAMBIAR_ROL, { usuarioId: select.dataset.usuario, rol: select.value });
      if (sesion !== usuario) return;
      rol.textContent = datos.cambiarRol.rol;
      feedback($('#usuarios-feedback'), 'Rol actualizado.', true);
    } catch (error) {
      informarError(sesion, error, $('#usuarios-feedback'));
    } finally {
      select.value = rol.textContent;
      select.disabled = false;
    }
  }

  const CAMBIAR_CONTRASENA = {
    operationName: 'CambiarContrasena',
    query: 'mutation CambiarContrasena($nueva: String!) { cambiarContrasena(nueva: $nueva) }',
  };

  async function cambiarPassword(evento) {
    evento.preventDefault();
    const sesion = usuario;
    const boton = $('#form-password button');
    if (!esAdmin() || boton.disabled) return;
    const caja = $('#password-feedback');
    const campo = $('#nueva-password');
    const nueva = campo.value;
    if (nueva.length < 12 || nueva.length > 128) {
      return feedback(caja, 'Usá entre 12 y 128 caracteres, incluidos los espacios.', false);
    }
    boton.disabled = true;
    try {
      const { cambiarContrasena } = await consultar(CAMBIAR_CONTRASENA, { nueva });
      if (sesion !== usuario) return;
      if (!cambiarContrasena) throw new Error('No se pudo actualizar la contraseña.');
      campo.value = '';
      feedback(caja, 'Contraseña actualizada.', true);
    } catch (error) {
      informarError(sesion, error, caja);
    } finally {
      boton.disabled = false;
    }
  }

  /* ----------------------------------------------------------- herramientas */
  const PROBAR_CONEXION = {
    operationName: 'ProbarConexion',
    query: 'mutation ProbarConexion($host: String!) { probarConexion(host: $host) }',
  };

  async function probarConexion(evento) {
    evento.preventDefault();
    const boton = $('#form-conexion button');
    if (!esAdmin() || boton.disabled) return;
    const sesion = usuario;
    const salida = $('#salida-conexion');
    boton.disabled = true;
    salida.textContent = 'Probando…';
    try {
      const datos = await consultar(PROBAR_CONEXION, { host: $('#conexion-host').value.trim() });
      if (sesion === usuario) salida.textContent = datos.probarConexion ? 'Conexión exitosa.' : 'Sin respuesta.';
    } catch (error) {
      informarError(sesion, error, salida);
    } finally {
      boton.disabled = false;
    }
  }

  /* ------------------------------------------------------------------ tabs */
  /** Activa la pestaña y el panel de la vista indicada. */
  function mostrarVista(vista) {
    if (!esAdmin()) vista = 'pedidos';
    $$('.tab').forEach(function (t) {
      t.classList.toggle('is-active', t.getAttribute('data-vista') === vista);
    });
    $$('.tab-panel').forEach(function (p) {
      p.classList.toggle('is-active', p.getAttribute('data-panel') === vista);
    });
  }

  function activarTab(evento) {
    var tab = evento.target.closest('.tab');
    if (!tab) return;
    mostrarVista(tab.getAttribute('data-vista'));
  }

  /* ------------------------------------------------------------------ init */
  async function init() {
    $('#form-login').addEventListener('submit', iniciarSesion);
    $('#btn-logout').addEventListener('click', cerrarSesion);
    $('#btn-refrescar').addEventListener('click', cargarTodo);
    $('#tabs').addEventListener('click', activarTab);
    $('#tabla-pedidos').addEventListener('change', cambiarEstado);
    $('#tabla-productos').addEventListener('click', accionProducto);
    $('#p-tipo').addEventListener('change', ajustarTipo);
    ajustarTipo();
    $('#form-producto').addEventListener('submit', guardarProducto);
    $('#btn-limpiar-producto').addEventListener('click', limpiarFormularioProducto);
    $('#form-upload').addEventListener('submit', subirArchivo);
    $('#form-password').addEventListener('submit', cambiarPassword);
    $('#btn-reporte-variedad').addEventListener('click', consultarVentas);
    $('#tabla-usuarios').addEventListener('change', cambiarRol);
    $('#form-conexion').addEventListener('submit', probarConexion);
    $('#reporte-variedad').addEventListener('change', pintarVentas);

    $('#form-login button').disabled = true;
    try {
      mostrarPanel((await consultar(YO)).yo);
    } catch (error) {
      mostrarIngreso(error.message);
    } finally {
      $('#form-login button').disabled = false;
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
