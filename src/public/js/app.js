/* =============================================================================
   Cafetería Origen — lógica del sitio público
   ============================================================================= */
import { consultar } from './graphql.js';

(function () {
  'use strict';

  var API = '/api';
  var CARRITO_KEY = 'origen.carrito';

  var estado = {
    tipo: '',
    variedad: '',
    q: '',
    carrito: cargarCarrito(),
  };

  /* ---------------------------------------------------------------- utils */
  function $(sel) { return document.querySelector(sel); }

  function money(valor) {
    var n = Number(valor || 0);
    return n.toLocaleString('es-AR', { style: 'currency', currency: 'ARS' });
  }

  /**
   * Crea un elemento del DOM. Todo el texto entra con textContent y los
   * atributos con setAttribute: lo que venga del servidor o del usuario se
   * muestra siempre como texto, nunca se interpreta como HTML (evita el XSS).
   *
   *   crear('span', { className: 'tag', text: p.tipo })
   *   crear('div', { attrs: { 'data-id': 3 } }, [hijo1, 'texto', hijo2])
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

  /** Párrafo de "lista vacía" que se usa en varias secciones. */
  function vacio(texto) {
    return crear('p', { className: 'empty', text: texto });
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
   * DELETE) llevan el token anti-CSRF; si el servidor lo rechaza (por ejemplo,
   * porque cambió la sesión) se pide uno nuevo y se reintenta una vez.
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

  function postJSON(url, cuerpo) {
    return api(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(cuerpo || {}),
    });
  }

  function guardarCarrito() {
    try {
      localStorage.setItem(CARRITO_KEY, JSON.stringify(estado.carrito));
    } catch (e) { /* almacenamiento no disponible */ }
  }

  function cargarCarrito() {
    try {
      return JSON.parse(localStorage.getItem(CARRITO_KEY)) || [];
    } catch (e) {
      return [];
    }
  }

  /* ------------------------------------------------------------- catálogo */
  const MENU = {
    operationName: 'Menu',
    query: `query Menu($filtro: FiltroProductos) {
      productos(filtro: $filtro) { id nombre tipo precio tamanio variedad { nombre descripcion } }
    }`,
  };
  const tipos = { espresso: 'EXPRESO', filtrado: 'FILTRADO', pasteleria: 'PASTELERIA' };
  let versionMenu = 0;
  let temporizador;

  async function cargarProductos() {
    clearTimeout(temporizador);
    const version = ++versionMenu;
    const filtro = {};
    if (estado.tipo) filtro.tipo = tipos[estado.tipo];
    if (estado.variedad) filtro.origen = estado.variedad;
    if (estado.q.trim()) filtro.texto = estado.q.trim();
    try {
      const { productos } = await consultar(MENU, { filtro });
      if (version !== versionMenu) return;
      renderProductos(productos);
      renderResultado(filtro, productos.length);
    } catch (error) {
      if (version !== versionMenu) return;
      $('#resultado-busqueda').textContent = '';
      renderErrorProductos(error.message);
    }
  }

  function renderProductos(productos) {
    var grid = $('#productos-grid');

    if (!productos || productos.length === 0) {
      grid.replaceChildren(vacio('No encontramos productos con esos filtros.'));
      return;
    }

    // Nombres y descripciones vienen de la base (el admin los puede cargar):
    // se insertan como texto, nunca como HTML.
    grid.replaceChildren.apply(grid, productos.map(function (p) {
      window.__productos[p.id] = p;
      var tags = [crear('span', { className: 'tag', text: p.tipo })];
      if (p.variedad) tags.push(crear('span', { className: 'tag tag-origen', text: p.variedad.nombre }));
      if (p.tamanio) tags.push(crear('span', { className: 'tag', text: p.tamanio }));

      return crear('article', { className: 'product-card' }, [
        crear('div', { className: 'product-top' }, [
          crear('h3', { className: 'product-name', text: p.nombre }),
          crear('span', { className: 'product-price', text: money(p.precio) }),
        ]),
        crear('div', { className: 'product-tags' }, tags),
        p.variedad && crear('p', { className: 'product-desc', text: p.variedad.descripcion }),
        crear('button', {
          className: 'btn btn-ghost btn-agregar',
          text: 'Agregar',
          attrs: { 'data-id': p.id },
        }),
      ]);
    }));
  }

  function renderResultado(filtros, total) {
    var el = $('#resultado-busqueda');

    if (filtros && filtros.texto) {
      el.replaceChildren(
        'Resultados para ',
        crear('strong', { text: filtros.texto }),
        ' — ' + total + ' producto(s)'
      );
    } else {
      el.textContent = total + ' producto(s) en el menú';
    }
  }

  function renderErrorProductos(mensaje) {
    $('#productos-grid').replaceChildren(
      vacio('No se pudo cargar el menú: ' + (mensaje || 'error desconocido'))
    );
  }

  /* --------------------------------------------------------------- carrito */
  function agregarAlCarrito(productoId) {
    var existente = null;
    for (var i = 0; i < estado.carrito.length; i++) {
      if (String(estado.carrito[i].id) === String(productoId)) existente = estado.carrito[i];
    }
    if (existente) {
      existente.cantidad += 1;
    } else {
      estado.carrito.push({
        id: productoId,
        nombre: window.__productos[productoId] ? window.__productos[productoId].nombre : 'Producto',
        precio: window.__productos[productoId] ? window.__productos[productoId].precio : 0,
        cantidad: 1,
      });
    }
    guardarCarrito();
    renderCarrito();
  }

  function cambiarCantidad(indice, delta) {
    var item = estado.carrito[indice];
    if (!item) return;
    item.cantidad += delta;
    if (item.cantidad <= 0) estado.carrito.splice(indice, 1);
    guardarCarrito();
    renderCarrito();
  }

  function quitarDelCarrito(indice) {
    estado.carrito.splice(indice, 1);
    guardarCarrito();
    renderCarrito();
  }

  function renderCarrito() {
    var cont = $('#carrito');
    var lista = $('#resumen-carrito');
    var total = 0;

    if (estado.carrito.length === 0) {
      cont.replaceChildren(vacio('El carrito está vacío.'));
      lista.replaceChildren();
      $('#resumen-total').textContent = money(0);
      return;
    }

    // El carrito sale de localStorage (lo puede editar cualquiera): todo como texto.
    cont.replaceChildren.apply(cont, estado.carrito.map(function (item, i) {
      var subtotal = item.precio * item.cantidad;
      total += subtotal;
      return crear('div', { className: 'cart-item' }, [
        crear('div', null, [
          crear('div', { className: 'cart-item-name', text: item.nombre }),
          crear('div', { className: 'cart-item-meta', text: money(item.precio) + ' c/u' }),
        ]),
        crear('div', { className: 'qty-control' }, [
          crear('button', { text: '−', attrs: { type: 'button', 'data-acc': 'menos', 'data-i': i } }),
          crear('span', { text: item.cantidad }),
          crear('button', { text: '+', attrs: { type: 'button', 'data-acc': 'mas', 'data-i': i } }),
        ]),
        crear('div', null, [
          crear('div', { className: 'cart-item-price', text: money(subtotal) }),
          crear('button', {
            className: 'link-danger',
            text: 'Quitar',
            attrs: { type: 'button', 'data-acc': 'quitar', 'data-i': i },
          }),
        ]),
      ]);
    }));

    lista.replaceChildren.apply(lista, estado.carrito.map(function (item) {
      return crear('li', null, [
        crear('span', { text: item.nombre + ' × ' + item.cantidad }),
        crear('span', { text: money(item.precio * item.cantidad) }),
      ]);
    }));

    $('#resumen-total').textContent = money(total);
  }

  /* ---------------------------------------------------------------- pedidos */
  function enviarPedido(evento) {
    evento.preventDefault();
    var feedback = $('#pedido-feedback');
    feedback.className = 'form-feedback';
    feedback.textContent = 'Enviando…';

    postJSON('/pedidos', {
      mesa: $('#pedido-mesa').value,
      cliente: $('#pedido-cliente').value,
      items: estado.carrito.map(function (item) {
        return { productoId: item.id, cantidad: item.cantidad };
      }),
    }).then(function (resp) {
      if (!resp.ok) {
        feedback.className = 'form-feedback is-error';
        feedback.textContent = 'No pudimos enviar el pedido: ' + (resp.data.error || 'error desconocido');
        return;
      }
      feedback.className = 'form-feedback is-ok';
      feedback.textContent = '¡Pedido #' + resp.data.id + ' recibido! Total ' + money(resp.data.total) +
        '. Te atendemos en la mesa ' + resp.data.mesa + '.';
      estado.carrito = [];
      guardarCarrito();
      renderCarrito();
      $('#form-pedido').reset();
    }).catch(function () {
      feedback.className = 'form-feedback is-error';
      feedback.textContent = 'Error de conexión con el servidor.';
    });
  }

  /* --------------------------------------------------------------- sesión */
  const YO = { operationName: 'Yo', query: 'query Yo { yo { id usuario rol } }' };
  const LOGIN = {
    operationName: 'Login',
    query: `mutation Login($usuario: String!, $contrasena: String!) {
      login(usuario: $usuario, contrasena: $contrasena) { id usuario rol }
    }`,
  };
  const LOGOUT = { operationName: 'Logout', query: 'mutation Logout { logout }' };

  function mostrarSesion(persona) {
    estado.persona = persona;
    tokenCsrf = null;
    $('#form-login').hidden = !!persona;
    $('#sesion-activa').hidden = !persona;
    $('#sesion-usuario').textContent = persona?.usuario || '';
    $('#form-resena button').disabled = !persona;
  }

  async function recuperarSesion() {
    try {
      mostrarSesion((await consultar(YO)).yo);
    } catch (error) {
      mostrarSesion(null);
      $('#sesion-feedback').textContent = error.message;
    }
  }

  async function cambiarSesion(evento) {
    evento.preventDefault();
    const salir = evento.currentTarget === $('#salir');
    const boton = salir ? $('#salir') : $('#form-login button');
    if (boton.disabled) return;
    boton.disabled = true;
    $('#sesion-feedback').textContent = '';
    try {
      if (salir) {
        const { logout } = await consultar(LOGOUT);
        if (!logout) throw new Error('No se pudo cerrar la sesión.');
        mostrarSesion(null);
      } else {
        const { login } = await consultar(LOGIN, {
          usuario: $('#usuario').value.trim(),
          contrasena: $('#contrasena').value,
        });
        mostrarSesion(login);
      }
    } catch (error) {
      $('#sesion-feedback').textContent = error.message;
    } finally {
      $('#contrasena').value = '';
      boton.disabled = false;
    }
  }

  /* --------------------------------------------------------------- reseñas */
  const RESENAS = {
    operationName: 'Resenas',
    query: 'query Resenas { resenas { autor texto puntaje } }',
  };
  const CREAR_RESENA = {
    operationName: 'CrearResena',
    query: `mutation CrearResena($texto: String!, $puntaje: Int!) {
      crearResena(texto: $texto, puntaje: $puntaje) { id }
    }`,
  };
  let versionResenas = 0;

  async function cargarReseñas() {
    const cont = $('#lista-resenas');
    const version = ++versionResenas;
    try {
      const { resenas } = await consultar(RESENAS);
      if (version !== versionResenas) return;
      if (!resenas.length) {
        cont.replaceChildren(vacio('Todavía no hay reseñas. ¡Sé el primero!'));
        return;
      }
      cont.replaceChildren(...resenas.slice(0, 50).map(c =>
        crear('article', { className: 'review' }, [
          crear('div', { className: 'review-head' }, [
            crear('span', { className: 'review-author', text: c.autor }),
            crear('span', { className: 'review-stars', text: '★'.repeat(c.puntaje) }),
          ]),
          crear('p', { className: 'review-text', text: c.texto }),
        ])
      ));
    } catch (error) {
      if (version === versionResenas) cont.replaceChildren(vacio(error.message));
    }
  }

  async function enviarReseña(evento) {
    evento.preventDefault();
    const boton = $('#form-resena button');
    if (!estado.persona || boton.disabled) return;
    const feedback = $('#resena-feedback');
    const texto = $('#resena-texto').value.trim();
    const puntaje = Number($('#resena-calificacion').value);
    feedback.className = 'form-feedback is-error';
    if (!texto || texto.length > 500 || !Number.isInteger(puntaje) || puntaje < 1 || puntaje > 5) {
      feedback.textContent = 'Escribí de 1 a 500 caracteres y elegí de 1 a 5 estrellas.';
      return;
    }

    boton.disabled = true;
    $('#salir').disabled = true;
    feedback.textContent = 'Publicando…';
    try {
      await consultar(CREAR_RESENA, { texto, puntaje });
      feedback.className = 'form-feedback is-ok';
      feedback.textContent = '¡Gracias por tu reseña!';
      $('#form-resena').reset();
      cargarReseñas();
    } catch (error) {
      if (error.errores?.some(e => e.extensions?.code === 'UNAUTHENTICATED') || error.status === 401) {
        mostrarSesion(null);
        $('#usuario').focus();
      }
      feedback.textContent = error.message;
    } finally {
      boton.disabled = !estado.persona;
      $('#salir').disabled = false;
    }
  }

  /* ------------------------------------------------------------- listeners */
  function init() {
    window.__productos = {};

    // Filtros
    document.querySelectorAll('.chip').forEach(function (chip) {
      chip.addEventListener('click', function () {
        document.querySelectorAll('.chip').forEach(function (c) { c.classList.remove('is-active'); });
        chip.classList.add('is-active');
        estado.tipo = chip.getAttribute('data-tipo');
        cargarProductos();
      });
    });

    $('#filtro-variedad').addEventListener('change', function (e) {
      estado.variedad = e.target.value;
      cargarProductos();
    });

    $('#filtro-busqueda').addEventListener('input', function (e) {
      versionMenu++; // Invalida las respuestas en vuelo durante los 250 ms de espera.
      estado.q = e.target.value;
      clearTimeout(temporizador);
      temporizador = setTimeout(cargarProductos, 250);
    });

    // Carrito (delegación de eventos)
    $('#productos-grid').addEventListener('click', function (e) {
      var btn = e.target.closest('.btn-agregar');
      if (!btn) return;
      agregarAlCarrito(btn.getAttribute('data-id'));
    });

    $('#carrito').addEventListener('click', function (e) {
      var btn = e.target.closest('button');
      if (!btn) return;
      var i = Number(btn.getAttribute('data-i'));
      var accion = btn.getAttribute('data-acc');
      if (accion === 'mas') cambiarCantidad(i, 1);
      else if (accion === 'menos') cambiarCantidad(i, -1);
      else if (accion === 'quitar') quitarDelCarrito(i);
    });

    $('#form-pedido').addEventListener('submit', enviarPedido);
    $('#form-login').addEventListener('submit', cambiarSesion);
    $('#salir').addEventListener('click', cambiarSesion);
    $('#form-resena').addEventListener('submit', enviarReseña);

    // Carga inicial
    recuperarSesion();
    cargarProductos();
    cargarReseñas();
    renderCarrito();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
