/* mediamplifier: el homepage es un computador de los 90.
   Coordenadas: la escena (#pc) usa los píxeles de la foto, y #os es un escritorio
   virtual de 560 px de ancho que se escala hasta calzar en el vidrio. */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const crea = (tag, clase, html) => {
    const e = document.createElement(tag);
    if (clase) e.className = clase;
    if (html != null) e.innerHTML = html;
    return e;
  };
  const limita = (v, a, b) => Math.max(a, Math.min(b, v));
  const espera = ms => new Promise(r => setTimeout(r, ms));

  const CUERPO = { x: 305, y: 117, w: 1391, h: 1180 };
  const CENICERO = 48; // borde izquierdo del cenicero, lo que más sobresale del PC
  const VIDRIO = { x: 662, y: 204, w: 671, h: 530 };
  const ANCHO_VIRTUAL = 560;
  const IG = 'https://instagram.com/mediamplifier';

  const cuerpo = document.body;
  const vidrio = $('#vidrio'), lente = $('#lente'), cristal = $('#cristal');
  const pc = $('#pc'), os = $('#os'), lista = $('#iconos'), zona = $('#ventanas');
  const tareas = $('#tareas'), menuInicio = $('#inicio-menu'), contextual = $('#contextual'), aviso = $('#aviso');
  const calma = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const params = new URLSearchParams(location.search);

  let cerca = false, compacto = false, W = ANCHO_VIRTUAL, H = 434, escala = 1;
  let encendido = true, ultimoPuntero = 'mouse', turno = 0;

  /* ── Cielo ──
     Parte cuando la página ya cargó, para no demorar al PC. En teléfono, de cerca, la pantalla lo tapa
     entero y se pausa. Con «reducir movimiento» queda quieto en su primer cuadro. */
  const cielo = $('#cielo');
  let cargada = false;
  function volar() {
    if (calma || !cargada || document.hidden) return;
    if (compacto && cerca) cielo.pause();
    else if (cielo.paused) cielo.play().catch(() => {});
  }
  addEventListener('pageshow', () => { cargada = true; volar(); });
  document.addEventListener('visibilitychange', volar);
  addEventListener('touchstart', () => {}, { passive: true }); // sin esto, iOS no hunde los botones al tocarlos
  addEventListener('click', volar, true); // si el teléfono ahorra batería, el video espera al primer toque

  /* ── Vidrio convexo ──
     La imagen se comba como en un tubo: cada punto (u, v) de la pantalla, de -1 a 1, muestra el punto
     doblar(u, v) del escritorio plano. Si cambias estos números, cambia también el borde en style.css. */
  const CURVA = { x: .075, y: .085, borde: .985 };
  const AX = CURVA.borde * (1 - CURVA.x / 2), AY = CURVA.borde * (1 - CURVA.y / 2);
  const doblar = (u, v) => [
    u * (1 + CURVA.x * (Math.min(v * v, 1) - .5)),
    v * (1 + CURVA.y * (Math.min(u * u, 1) - .5)),
  ];

  // Filtro SVG que mueve cada píxel según un mapa: rojo = horizontal, verde = vertical, gris medio = quieto.
  let mapa, nFiltro = 0;
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('aria-hidden', 'true');
  svg.style.cssText = 'position:absolute;width:0;height:0';
  cuerpo.append(svg);
  function combar(w, h) {
    const alcance = Math.max(w * CURVA.x, h * CURVA.y) / 2; // desplazamiento total, en píxeles
    if (!mapa) {
      const n = 128, c = document.createElement('canvas'), g = c.getContext('2d');
      c.width = c.height = n;
      const d = g.createImageData(n, n);
      for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k += 4) {
        const u = (i + .5) / n * 2 - 1, v = (j + .5) / n * 2 - 1, [a, b] = doblar(u, v);
        d.data[k] = 127.5 + 255 * (a - u) * w / 2 / alcance;
        d.data[k + 1] = 127.5 + 255 * (b - v) * h / 2 / alcance;
        d.data[k + 3] = 255;
      }
      g.putImageData(d, 0, 0);
      mapa = c.toDataURL();
    }
    // El filtro toma el píxel más cercano, sin suavizar. En pantallas que no son retina eso rompe las letras:
    // ahí se promedian cuatro muestras corridas un cuarto de píxel.
    const dpr = devicePixelRatio || 1, q = .25 / dpr / alcance;
    const pasos = dpr < 1.5 ? [[-q, -q], [q, -q], [-q, q], [q, q]] : [[0, 0]];
    const mezcla = (a, b, r) => `<feComposite in="${a}" in2="${b}" operator="arithmetic" k1="0" k2=".5" k3=".5" k4="0" result="${r}"/>`;
    const id = 'curva' + ++nFiltro; // id nuevo en cada cambio: Safari no repinta si solo cambian los atributos
    svg.innerHTML = `<filter id="${id}" x="0" y="0" width="${w}" height="${h}" filterUnits="userSpaceOnUse" primitiveUnits="userSpaceOnUse" color-interpolation-filters="sRGB">
      <feImage href="${mapa}" x="0" y="0" width="${w}" height="${h}" preserveAspectRatio="none" result="m"/>
      ${pasos.map(([x, y], i) => `<feComponentTransfer in="m" result="m${i}"><feFuncR type="linear" intercept="${x}"/><feFuncG type="linear" intercept="${y}"/></feComponentTransfer>
      <feDisplacementMap in="SourceGraphic" in2="m${i}" scale="${alcance}" xChannelSelector="R" yChannelSelector="G" result="d${i}"/>`).join('')}
      ${pasos.length > 1 ? mezcla('d0', 'd1', 'a') + mezcla('d2', 'd3', 'b') + mezcla('a', 'b', 'c') : ''}</filter>`;
    lente.style.filter = `url(#${id})`;
  }

  /* El navegador cree que los íconos siguen en su lugar plano. #cristal recibe el mouse, calcula qué hay
     de verdad bajo el cursor y le pasa a ese elemento una copia del evento con la posición corregida. */
  let origen = null, arrastrando = false, bajo = null, sobre = null, pulsado = null;
  function detras(e) {
    const r = vidrio.getBoundingClientRect();
    const [a, b] = doblar((e.clientX - r.left) / r.width * 2 - 1, (e.clientY - r.top) / r.height * 2 - 1);
    const x = r.left + (a + 1) / 2 * r.width, y = r.top + (b + 1) / 2 * r.height;
    return { x, y, el: document.elementsFromPoint(x, y).find(n => n !== cristal && vidrio.contains(n)) || vidrio };
  }
  function traducir(e) {
    if (!e.isTrusted || compacto || (e.target !== cristal && !arrastrando)) return;
    const p = detras(e);
    let el = p.el;
    e.stopImmediatePropagation();
    if (e.type === 'mousedown') { // el foco también va al elemento de atrás
      e.preventDefault();
      const f = el.closest('a[href], button:not(:disabled), [tabindex]');
      if (f) f.focus({ preventScroll: true }); else document.activeElement?.blur();
      return;
    }
    if (e.type === 'pointerdown') {
      origen = el;
      arrastrando = true;
      pulsado = e.button ? null : el.closest('button:not(:disabled)');
      pulsado?.classList.add('pulsado');
    } else if (e.type === 'pointerup' || e.type === 'pointercancel') {
      arrastrando = false;
      pulsado?.classList.remove('pulsado');
    } else if (e.type === 'click' && origen?.isConnected) {
      // como en el navegador: el clic es del elemento común entre donde se apretó y donde se soltó
      const suelta = el;
      el = origen;
      while (!el.contains(suelta)) el = el.parentNode;
    }
    if (el !== bajo) {
      bajo = el;
      cristal.style.cursor = getComputedStyle(el).cursor;
      cristal.title = el.closest('[title]')?.title || '';
      sobre?.classList.remove('sobre');
      sobre = el.closest('.menu button');
      sobre?.classList.add('sobre');
    }
    if (el.closest(':disabled')) return;
    const copia = new e.constructor(e.type, {
      bubbles: true, cancelable: true, composed: true, view: window, detail: e.detail,
      clientX: p.x, clientY: p.y, screenX: e.screenX, screenY: e.screenY, button: e.button, buttons: e.buttons,
      ctrlKey: e.ctrlKey, shiftKey: e.shiftKey, altKey: e.altKey, metaKey: e.metaKey,
      pointerId: e.pointerId, pointerType: e.pointerType, isPrimary: e.isPrimary,
      width: e.width, height: e.height, pressure: e.pressure,
    });
    if (!el.dispatchEvent(copia)) e.preventDefault();
  }
  for (const t of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'mousedown', 'click', 'dblclick', 'contextmenu']) addEventListener(t, traducir, true);
  cristal.addEventListener('pointerleave', () => { sobre?.classList.remove('sobre'); bajo = sobre = null; });
  cristal.addEventListener('wheel', e => {
    if (e.ctrlKey) return; // es el zoom del navegador
    for (let n = detras(e).el; n && n !== vidrio; n = n.parentElement) {
      if ((n.scrollHeight > n.clientHeight || n.scrollWidth > n.clientWidth) && /auto|scroll/.test(getComputedStyle(n).overflow)) {
        e.preventDefault(); // se mueve la ventana, no la página
        return n.scrollBy(e.deltaX, e.deltaY);
      }
    }
  }, { passive: false });

  // El reflejo flota delante de la imagen: se corre al mover el mouse, y la imagen no.
  if (!calma) document.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    vidrio.style.setProperty('--rx', ((.5 - e.clientX / innerWidth) * 34).toFixed(1) + 'px');
    vidrio.style.setProperty('--ry', ((.5 - e.clientY / innerHeight) * 26).toFixed(1) + 'px');
  });

  /* ── Al bajar ──
     El PC sube y sale, el cielo se queda, y llega el texto. El 35 % extra del PC lo mueve style.css; aquí va el
     respaldo para los navegadores que no atan animaciones al scroll. */
  const hoja = $('#hoja'), mesa = $('#mesa'), texto = $('#texto');
  const EXTRA = .35;
  let bajado = 0, alto = cuerpo.clientHeight;
  const atado = window.CSS?.supports('animation-timeline: scroll()');
  hoja.addEventListener('scroll', () => {
    bajado = hoja.scrollTop;
    texto.classList.toggle('visto', bajado > alto * .3); // el parpadeo descansa cuando el texto no se ve
    if (!atado && !calma) mesa.style.transform = bajado > 0 ? `translateY(${-EXTRA * Math.min(bajado, alto)}px)` : '';
  }, { passive: true });

  /* El texto se comba como la pantalla. Son pocas líneas y quedan cerca del centro, donde un tubo casi no curva:
     por eso aquí la curva es aparte. Va letra por letra: cada línea sigue su arco y las letras giran apenas con ella,
     todas del mismo porte.
     El párrafo de verdad queda debajo, transparente, para seleccionarlo, para los lectores de pantalla y buscadores.
     Las letras van dos veces: atrás solo su halo y delante la tinta, así el halo de una no aclara a la vecina. */
  const COMBA = { x: .03, y: .2, giro: .022 }; // giro: lo más que se inclina una letra, en radianes; con más, MEDIAMPLIFIER se ve chueco
  const parrafo = $('p', texto), combado = crea('div');
  combado.id = 'combado';
  combado.setAttribute('aria-hidden', 'true');
  parrafo.after(combado);
  function combarTexto() {
    const caja = parrafo.getBoundingClientRect(), mx = (caja.left + caja.right) / 2, my = (caja.top + caja.bottom) / 2;
    const nodos = document.createTreeWalker(parrafo, NodeFilter.SHOW_TEXT), r = document.createRange(), letras = [];
    while (nodos.nextNode()) {
      const nodo = nodos.currentNode, peso = getComputedStyle(nodo.parentNode).fontWeight;
      [...nodo.data].forEach((letra, i) => {
        if (!letra.trim()) return;
        r.setStart(nodo, i);
        r.setEnd(nodo, i + 1);
        const l = r.getBoundingClientRect();
        letras.push({ letra, peso, w: l.width, h: l.height, x: (l.left + l.right) / 2 - mx, y: (l.top + l.bottom) / 2 - my });
      });
    }
    const medio = Math.max(...letras.map(l => Math.abs(l.x))), tope = Math.max(...letras.map(l => Math.abs(l.y))) || 1;
    const comba = Math.min(COMBA.y, COMBA.giro * medio / 2 / tope), capa = crea('div');
    for (const { letra, peso, w, h, x, y } of letras) {
      const ex = 1 / (1 + COMBA.x * ((y / tope) ** 2 - .5)), t = x * ex / medio, ey = 1 / (1 + comba * (t * t - .5));
      const giro = Math.atan(-2 * y * comba * t / medio * ey * ey), i = crea('i');
      i.textContent = letra;
      i.style.cssText = `width:${w}px;height:${h}px;line-height:${h}px;font-weight:${peso};transform:translate(${x * ex - w / 2}px,${y * ey - h / 2}px) rotate(${giro}rad)`;
      capa.append(i);
    }
    combado.replaceChildren(capa.cloneNode(true), capa);
    texto.classList.add('curvo');
  }

  // Acercarse con la página a medio bajar: la hoja vuelve arriba de una vez y la cámara parte desde donde se veía el PC.
  function volverArriba() {
    if (!hoja.scrollTop) return () => {};
    const antes = pc.getBoundingClientRect().top, t = texto.getBoundingClientRect().top, forma = getComputedStyle(pc).transform;
    hoja.scrollTop = bajado = 0; // antes de la clase «cerca»: después la hoja no baja, y al salir recordaría dónde estaba
    mesa.style.transform = '';
    return () => {
      pc.classList.remove('mueve');
      pc.style.transform = `translateY(${antes - pc.getBoundingClientRect().top}px) ${forma}`;
      texto.animate([{ transform: `translateY(${t - texto.getBoundingClientRect().top}px)` }, { transform: 'none' }], { duration: calma ? 0 : 950, easing: 'cubic-bezier(.62, .02, .16, 1)' });
      pc.getBoundingClientRect(); // fija la partida antes de que empiece el viaje
    };
  }

  /* ── Cámara ── */
  const barraAlto = () => $('#barra').offsetHeight;

  function encuadrar(animar) {
    const vw = cuerpo.clientWidth, vh = cuerpo.clientHeight;
    cuerpo.style.setProperty('--alto', vh + 'px');
    compacto = Math.min(vw, vh) < 600;
    cuerpo.classList.toggle('compacto', compacto);
    $('meta[name=theme-color]').content = compacto && cerca ? '#c0c0c0' : '#5ba3ff'; // la barra del navegador
    // con la pantalla a lo ancho el PC queda más cerca de los textos de arriba y se baja un poco; parada va justo al medio
    const arriba = vw < vh ? 44 : 58, abajo = 88 - arriba, centro = CUERPO.x + CUERPO.w / 2;
    const lejos = Math.min(vw / 1768, (vh - arriba - abajo) / CUERPO.h * .8); // 1768: el PC con aire a los lados
    // en teléfono va solo el PC, al centro; tampoco va el cenicero donde quedaría cortado (tableta parada)
    cuerpo.classList.toggle('sin-cenicero', compacto || vw / 2 / lejos < centro - CENICERO + 20);
    let cx, cy;
    if (!cerca) {
      escala = lejos;
      cx = centro;
      cy = CUERPO.y + CUERPO.h / 2 - (arriba - abajo) / 2 / escala;
      $('#pista').style.setProperty('--base', vh / 2 + (CUERPO.y + CUERPO.h - cy) * escala + 'px'); // dónde termina el PC
    } else {
      escala = compacto
        ? Math.max(vw / VIDRIO.w, vh / VIDRIO.h) * 1.01
        : Math.min(vw * .9 / VIDRIO.w, vh * .9 / VIDRIO.h);
      cx = VIDRIO.x + VIDRIO.w / 2;
      cy = VIDRIO.y + VIDRIO.h / 2 + (compacto ? 0 : 5);
    }
    pc.classList.toggle('mueve', !!animar && !calma);
    pc.style.transform = `translate(${vw / 2 - cx * escala}px, ${vh / 2 - cy * escala}px) scale(${escala})`;
    tramar(!!animar && !calma);
  }

  /* Líneas del CRT: se dibujan a tamaño real de pantalla (deshaciendo la escala de la escena) y con un
     paso de píxeles físicos enteros. Si no, al cambiar el acercamiento aparecen franjas de moiré. */
  function tramar(animar) {
    const lineas = $('#lineas'), dpr = devicePixelRatio || 1;
    const fila = VIDRIO.w * AX / ANCHO_VIRTUAL * escala; // lo que mide en pantalla una fila del escritorio
    const paso = Math.max(Math.round(fila * dpr), Math.round(2 * dpr), 3) / dpr;
    lineas.style.width = VIDRIO.w * escala + 'px';
    lineas.style.height = VIDRIO.h * escala + 'px';
    lineas.style.transform = `scale(${1 / escala})`;
    lineas.style.setProperty('--paso', paso + 'px');
    // mientras la cámara viaja la escala no es la final: las líneas entran al llegar
    if (animar) for (const e of [lineas, $('#fosforo')]) e.animate([{ opacity: 0 }, { opacity: 0, offset: .7 }, { opacity: 1 }], 1050);
  }

  function medir() {
    const lleno = compacto && cerca; // en teléfono, de cerca, la pantalla es la del teléfono: plana
    const ax = lleno ? 1 : AX, ay = lleno ? 1 : AY;
    W = lleno ? cuerpo.clientWidth : ANCHO_VIRTUAL;
    H = lleno ? cuerpo.clientHeight : Math.round(ANCHO_VIRTUAL * VIDRIO.h * AY / (VIDRIO.w * AX));
    os.style.width = W + 'px';
    os.style.height = H + 'px';
    // La lente mide lo que ocupa en pantalla (deshace la escala de la escena), para que la curva salga nítida.
    const w = lleno ? W : Math.round(VIDRIO.w * escala), h = lleno ? H : Math.round(VIDRIO.h * escala);
    const sx = lleno ? 1 / escala : VIDRIO.w / w, sy = lleno ? 1 / escala : VIDRIO.h / h;
    lente.style.width = w + 'px';
    lente.style.height = h + 'px';
    lente.style.transform = `translate(${(VIDRIO.w - w * sx) / 2}px, ${(VIDRIO.h - h * sy) / 2}px) scale(${sx}, ${sy})`;
    os.style.transform = `translate(${w * (1 - ax) / 2}px, ${h * (1 - ay) / 2}px) scale(${w * ax / W}, ${h * ay / H})`;
    if (lleno) lente.style.filter = 'none'; else combar(w, h);
    flecha();
  }

  async function mover(a, viaje = true) { // sin viaje, la cámara ya aparece en su lugar
    if (a === cerca) return;
    const mio = ++turno;
    const partir = volverArriba();
    cerca = a;
    cerrarMenus();
    cuerpo.classList.toggle('cerca', cerca);
    partir();
    sellar();
    const lupa = $('#lupa');
    lupa.title = cerca ? 'Alejar' : 'Acercar';
    lupa.setAttribute('aria-label', lupa.title);
    $('img', lupa).src = `images/iconos/${cerca ? 'alejar' : 'acercar'}.png`;
    encuadrar(viaje);
    if (!cerca) volar();
    if (!compacto || !viaje) { medir(); if (compacto) organizar(); return; }
    // En teléfono la pantalla cambia de resolución: negro un instante, como un monitor real.
    cuerpo.classList.add('cambio-modo');
    await espera(calma ? 0 : 900);
    if (mio !== turno) return;
    medir();
    organizar();
    cuerpo.classList.remove('cambio-modo');
    volar();
  }

  addEventListener('resize', () => {
    const antes = compacto, eraAlto = alto;
    alto = cuerpo.clientHeight;
    // al girar el teléfono se sigue viendo lo mismo: el PC o el texto
    if (bajado) hoja.scrollTop = bajado = bajado < eraAlto ? bajado / eraAlto * alto : alto + bajado - eraAlto;
    encuadrar(false);
    medir();
    combarTexto();
    if (compacto || antes !== compacto) organizar();
    if (compacto) ventanas.forEach(v => v.ajustar?.()); // al girar el teléfono, el trabajo vuelve a caber entero
    volar();
  });

  // Estado al empezar el clic: así "Alejar" o "Apagar" no se deshacen cuando el mismo clic llega a la escena.
  let previo = {};
  addEventListener('click', () => { previo = { encendido, cerca }; }, true);

  $('#mesa').addEventListener('click', e => {
    // composedPath y no closest: al cerrar una ventana, su botón ya no está en el DOM cuando el clic llega aquí.
    const ruta = e.composedPath();
    if (ruta.includes($('#encendido'))) return;
    if (ruta.includes($('#vidrio'))) {
      if (!previo.encendido) encender();
      else if (compacto && !previo.cerca) mover(true);
      return;
    }
    if (cerca) return mover(false);
    if (compacto) return mover(true); // en teléfono, cualquier toque entra
    const r = pc.getBoundingClientRect();
    const x = (e.clientX - r.left) / escala, y = (e.clientY - r.top) / escala;
    if (x > CUERPO.x && x < CUERPO.x + CUERPO.w && y > CUERPO.y && y < CUERPO.y + CUERPO.h) mover(true);
  });

  /* Cursor de flecha, dibujado pixel a pixel y escalado a la resolución del monitor */
  const FLECHA = ['X', 'XX', 'X.X', 'X..X', 'X...X', 'X....X', 'X.....X', 'X......X', 'X.......X', 'X........X',
    'X.....XXXXX', 'X..X..X', 'X.X X..X', 'XX  X..X', 'X    X..X', '     X..X', '      XX'];
  function flecha() {
    if (matchMedia('(pointer: coarse)').matches) return;
    const n = limita(Math.round((compacto && cerca ? 1 : VIDRIO.w / W * escala) * 2), 2, 5);
    const c = document.createElement('canvas');
    c.width = 12 * n; c.height = 18 * n;
    const g = c.getContext('2d');
    FLECHA.forEach((fila, y) => [...fila].forEach((p, x) => {
      if (p === ' ') return;
      g.fillStyle = p === 'X' ? '#000' : '#fff';
      g.fillRect(x * n, y * n, n, n);
    }));
    os.style.setProperty('--flecha', `image-set(url(${c.toDataURL()}) 2x) 0 0, default`);
  }

  const punto = e => {
    const r = os.getBoundingClientRect();
    return { x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height };
  };

  function arrastrar(e, alMover, alSoltar) {
    const ini = punto(e);
    let movido = false;
    const mv = ev => {
      const p = punto(ev), dx = p.x - ini.x, dy = p.y - ini.y;
      if (!movido && Math.hypot(dx, dy) < 3) return;
      movido = true;
      alMover(dx, dy, p, ev);
    };
    const up = ev => {
      removeEventListener('pointermove', mv);
      removeEventListener('pointerup', up);
      removeEventListener('pointercancel', up);
      alSoltar?.(movido, punto(ev), ev);
    };
    addEventListener('pointermove', mv);
    addEventListener('pointerup', up);
    addEventListener('pointercancel', up);
  }

  /* ── Archivos: se leen del HTML ── */
  const archivos = [];
  const carpetas = {
    golf: { nombre: 'Golf', hijos: [] },
    fanzine_arg: { nombre: 'fanzine_arg', hijos: [] },
    fotografia: { nombre: 'Fotografía', hijos: [] },
    papelera: { nombre: 'Papelera', hijos: [] },
  };

  function vestir(a) {
    const img = $('img', a), nombre = $('span', a);
    a.className = 'icono ' + (a.dataset.w ? 'foto' : 'sis');
    a.draggable = false;
    nombre.className = 'nombre';
    const caja = crea('span', 'caja'), figura = crea('span', 'figura');
    figura.append(img); caja.append(figura); a.prepend(caja);
    let item;
    if (a.dataset.w) {
      item = { tipo: 'foto', src: a.getAttribute('href'), mini: img.getAttribute('src'), w: +a.dataset.w, h: +a.dataset.h, proyecto: +a.dataset.proyecto };
      archivos.push(item);
    } else if (a.dataset.carpeta) {
      item = { tipo: 'carpeta', clave: a.dataset.carpeta, proyecto: +a.dataset.proyecto || 0 };
    } else item = { tipo: 'enlace', href: a.href };
    item.nombre = nombre.textContent;
    nombre.innerHTML = nombre.innerHTML.replace(/\.jpg$/, '<wbr>.jpg'); // que la extensión no se corte a la mitad
    item.icono = a;
    a.item = item;
    return item;
  }

  const enEscritorio = Array.from(lista.children);
  enEscritorio.forEach(li => {
    const item = vestir($('a', li));
    item.li = li;
    li.item = item;
    if (item.tipo === 'carpeta') $$(':scope > ul a', li).forEach(a => carpetas[item.clave].hijos.push(vestir(a)));
  });
  const liPapelera = enEscritorio.find(li => li.item.clave === 'papelera');

  function organizar() {
    const lleno = compacto && cerca;
    const alto = H - barraAlto();
    const vis = enEscritorio.filter(li => !li.hidden);
    const trabajos = vis.filter(li => !li.classList.contains('sistema'));
    const sistema = vis.filter(li => li.classList.contains('sistema'));
    const poner = (li, x, y, w) => Object.assign(li.style, { left: x + 'px', top: y + 'px', width: w ? w + 'px' : '' });
    if (lleno) {
      const todos = [...trabajos, ...sistema], ancho = lista.clientWidth - 8, util = lista.clientHeight - 8;
      const cols = Math.max(4, Math.floor(ancho / 92)), cw = ancho / cols, filas = Math.ceil(todos.length / cols);
      // Si caben todos, se reparten. Si no, la última fila queda cortada a la mitad: así se nota que hay más abajo.
      const fh = util / filas >= 87 ? Math.min(98, util / filas) : limita(util / (Math.floor(util / 98) + .5), 87, 104);
      todos.forEach((li, i) => poner(li, 4 + (i % cols) * cw, 8 + Math.floor(i / cols) * fh, cw));
      return;
    }
    const ch = 79, filas = Math.floor((alto - 6) / ch);
    trabajos.forEach((li, i) => poner(li, 5 + Math.floor(i / filas) * 77, 7 + (i % filas) * ch));
    sistema.forEach((li, i) => poner(li, W - 79, alto - (sistema.length - i) * ch + 2));
  }

  /* ── Selección y aperturas ── */
  const elegir = (icono, sumar) => {
    if (!sumar) $$('.elegido', os).forEach(x => x.classList.remove('elegido'));
    icono?.classList.add('elegido');
  };

  function abrir(item) {
    aviso.hidden = true;
    abrir.hecho = true;
    if (item.tipo === 'enlace') return void window.open(item.href, '_blank', 'noopener');
    if (!cerca) mover(true);
    if (item.tipo === 'carpeta') abrirCarpeta(item.clave);
    else abrirFoto(item);
  }

  /* Con el dedo no hay clic derecho: el menú sale al dejar el dedo puesto, y el toque que cierra un menú no abre
     lo que hay debajo. En los dos casos el clic que viene después no cuenta. */
  let tragar = false;
  addEventListener('pointerdown', () => { tragar = false; }, true);
  addEventListener('click', e => {
    if (!tragar || !e.target.closest?.('#os')) return;
    tragar = false;
    e.preventDefault();
    e.stopImmediatePropagation();
  }, true);
  function sostener(e) {
    const deja = () => {
      clearTimeout(espero);
      for (const t of ['pointerup', 'pointercancel', 'pointermove']) removeEventListener(t, mira);
    };
    const mira = ev => { if (ev.type !== 'pointermove' || Math.hypot(ev.clientX - e.clientX, ev.clientY - e.clientY) > 8) deja(); };
    const espero = setTimeout(() => {
      deja();
      if (!e.target.isConnected || !contextual.hidden) return;
      tragar = true;
      ofrecer(e.target, e);
    }, 480);
    for (const t of ['pointerup', 'pointercancel', 'pointermove']) addEventListener(t, mira);
  }

  os.addEventListener('pointerdown', e => {
    ultimoPuntero = e.pointerType || 'mouse';
    const dedo = ultimoPuntero !== 'mouse';
    if (!e.target.closest('.menu, #inicio')) {
      if (dedo && !(menuInicio.hidden && contextual.hidden)) tragar = true;
      cerrarMenus();
    }
    aviso.hidden = true;
    if (e.button !== 0) return;
    const icono = e.target.closest('.icono');
    if (dedo) {
      if (!tragar && (icono || e.target === lista)) sostener(e);
      return;
    }
    if (icono) {
      if (!icono.classList.contains('elegido')) elegir(icono, e.ctrlKey || e.metaKey || e.shiftKey);
      if (lista.contains(icono)) moverIconos(e, icono);
    } else if (e.target === lista) {
      elegir(null);
      enlazar(e);
    } else if (e.target.closest('.carpeta-vista')) elegir(null);
  });

  let recienArrastrado = false;
  function moverIconos(e, icono) {
    const grupo = $$('#iconos .elegido').map(a => ({ li: a.parentNode, x: parseFloat(a.parentNode.style.left), y: parseFloat(a.parentNode.style.top) }));
    const borrables = grupo.filter(g => !g.li.classList.contains('sistema'));
    const sobrePapelera = p => {
      const x = parseFloat(liPapelera.style.left), y = parseFloat(liPapelera.style.top);
      return borrables.length > 0 && !grupo.some(g => g.li === liPapelera) && p.x > x && p.x < x + 74 && p.y > y && p.y < y + 74;
    };
    arrastrar(e, (dx, dy, p) => {
      grupo.forEach(g => {
        g.li.classList.add('arrastra');
        g.li.style.left = limita(g.x + dx, -20, W - 50) + 'px';
        g.li.style.top = limita(g.y + dy, -10, H - barraAlto() - 50) + 'px';
      });
      liPapelera.firstElementChild.classList.toggle('recibe', sobrePapelera(p));
    }, (movido, p) => {
      grupo.forEach(g => g.li.classList.remove('arrastra'));
      liPapelera.firstElementChild.classList.remove('recibe');
      if (!movido) return;
      recienArrastrado = true;
      setTimeout(() => { recienArrastrado = false; });
      if (sobrePapelera(p)) {
        grupo.forEach(g => { g.li.style.left = g.x + 'px'; g.li.style.top = g.y + 'px'; });
        botar(borrables.map(g => g.li));
      }
    });
  }

  function enlazar(e) {
    const a = punto(e), lazo = crea('div');
    lazo.id = 'lazo';
    arrastrar(e, (dx, dy) => {
      const x = Math.min(a.x, a.x + dx), y = Math.min(a.y, a.y + dy), w = Math.abs(dx), h = Math.abs(dy);
      if (!lazo.isConnected) os.append(lazo);
      Object.assign(lazo.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px' });
      enEscritorio.forEach(li => {
        const ix = li.offsetLeft, iy = li.offsetTop;
        li.firstElementChild.classList.toggle('elegido', !li.hidden && ix + 60 > x && ix + 14 < x + w && iy + 66 > y && iy + 6 < y + h);
      });
    }, () => lazo.remove());
  }

  os.addEventListener('click', e => {
    const icono = e.target.closest('.icono');
    if (!icono) return;
    if (e.metaKey || e.ctrlKey || e.shiftKey) return void e.preventDefault();
    e.preventDefault();
    if (recienArrastrado) return;
    if (e.detail === 0 || ultimoPuntero !== 'mouse') { elegir(icono); return abrir(icono.item); }
    if (e.detail === 1) {
      elegir(icono);
      if (!abrir.hecho) avisar(icono);
    }
  });
  os.addEventListener('dblclick', e => {
    const icono = e.target.closest('.icono');
    if (icono && ultimoPuntero === 'mouse') abrir(icono.item);
  });
  os.addEventListener('focusin', e => {
    const icono = e.target.closest?.('.icono');
    if (icono && icono.matches(':focus-visible')) elegir(icono);
  });

  let relojAviso;
  function avisar(icono) {
    clearTimeout(relojAviso);
    relojAviso = setTimeout(() => {
      if (abrir.hecho || !icono.classList.contains('elegido')) return;
      const r = icono.getBoundingClientRect(), p = punto({ clientX: r.left, clientY: r.bottom });
      aviso.textContent = 'Doble clic para abrir';
      aviso.hidden = false;
      aviso.style.left = limita(p.x + 10, 2, W - aviso.offsetWidth - 2) + 'px';
      aviso.style.top = limita(p.y + 2, 2, H - 48) + 'px';
      relojAviso = setTimeout(() => { aviso.hidden = true; }, 2600);
    }, 450);
  }

  /* ── Ventanas ── */
  const ventanas = [];
  let capa = 1, cascada = 0, activa = null;
  const GLIFO = {
    min: '<path d="M0 6h6v2H0z"/>',
    max: '<path d="M0 0h8v8H0zM1 2v5h6V2z" fill-rule="evenodd"/>',
    cerrar: '<path d="M0 0h2v1h1v1h2V1h1V0h2v1H7v1H6v1H5v2h1v1h1v1h1v1H6V7H5V6H3v1H2v1H0V7h1V6h1V5h1V3H2V2H1V1H0z"/>',
  };
  const boton = (v, texto) => `<button data-v="${v}" aria-label="${texto}"><svg viewBox="0 0 8 8">${GLIFO[v]}</svg></button>`;

  function crearVentana({ clave, titulo, icono, w, h, alCerrar }) {
    const el = crea('section', 'ventana');
    el.tabIndex = -1;
    el.setAttribute('role', 'dialog');
    el.innerHTML = `<div class="titulo"><img alt=""><span></span>${boton('min', 'Minimizar')}${boton('max', 'Maximizar')}${boton('cerrar', 'Cerrar')}</div>`;
    const tirador = crea('i', 'tirador');
    el.append(tirador);
    const tarea = crea('button', '', '<img alt=""><span></span>');
    const v = { el, tarea, clave, alCerrar, tocada: false };
    v.agregar = (...n) => tirador.before(...n);
    v.rotular = (t, src) => {
      $('.titulo span', el).textContent = $('span', tarea).textContent = t;
      $('.titulo img', el).src = $('img', tarea).src = src;
      el.setAttribute('aria-label', t);
    };
    v.medida = (w, h, centrar) => {
      const maxH = H - barraAlto();
      w = Math.min(w, W); h = Math.min(h, maxH);
      let x, y;
      if (centrar) {
        const d = (cascada++ % 6) * 14;
        x = (W - w) / 2 + (compacto ? 0 : 45) + d; y = Math.max(0, (maxH - h) / 2 - 12) + d;
      } else {
        x = parseFloat(el.style.left) + (el.offsetWidth - w) / 2; y = parseFloat(el.style.top);
      }
      Object.assign(el.style, { width: w + 'px', height: h + 'px', left: limita(x, 0, W - w) + 'px', top: limita(y, 0, maxH - h) + 'px' });
    };
    v.rotular(titulo, icono);
    zona.append(el);
    tareas.append(tarea);
    ventanas.push(v);
    v.medida(w, h, true);

    el.addEventListener('pointerdown', () => activar(v), true);
    el.addEventListener('focusin', () => { if (activa !== v) activar(v); });
    $('.titulo', el).addEventListener('pointerdown', e => {
      if (e.button || e.target.closest('button') || el.classList.contains('max') || compacto) return;
      const x = el.offsetLeft, y = el.offsetTop;
      arrastrar(e, (dx, dy) => {
        el.style.left = limita(x + dx, 40 - el.offsetWidth, W - 40) + 'px';
        el.style.top = limita(y + dy, 0, H - barraAlto() - 20) + 'px';
      });
    });
    tirador.addEventListener('pointerdown', e => {
      const w0 = el.offsetWidth, h0 = el.offsetHeight;
      v.tocada = true;
      arrastrar(e, (dx, dy) => {
        el.style.width = limita(w0 + dx, 150, W) + 'px';
        el.style.height = limita(h0 + dy, 90, H - barraAlto()) + 'px';
      });
    });
    $('.titulo', el).addEventListener('dblclick', e => { if (!e.target.closest('button')) maximizar(v); });
    $('.titulo', el).addEventListener('click', e => {
      const que = e.target.closest('button')?.dataset.v;
      if (que === 'min') minimizar(v);
      if (que === 'max') maximizar(v);
      if (que === 'cerrar') cerrar(v);
    });
    tarea.addEventListener('click', () => activa === v ? minimizar(v) : activar(v));
    activar(v);
    el.focus({ preventScroll: true });
    return v;
  }

  function activar(v) {
    activa = v;
    ventanas.forEach(o => {
      o.el.classList.toggle('activa', o === v);
      o.tarea.classList.toggle('activa', o === v);
    });
    if (v) { v.el.classList.remove('min'); v.el.style.zIndex = ++capa; }
    sellar();
    rutear();
  }
  const siguiente = () => ventanas.filter(o => !o.el.classList.contains('min')).sort((a, b) => b.el.style.zIndex - a.el.style.zIndex)[0] || null;
  function minimizar(v) { v.el.classList.add('min'); activar(siguiente()); }
  function maximizar(v) { v.el.classList.toggle('max'); }
  function cerrar(v) {
    v.el.remove(); v.tarea.remove();
    ventanas.splice(ventanas.indexOf(v), 1);
    v.alCerrar?.();
    activar(siguiente());
    if (!activa) (v.foco?.isConnected ? v.foco : null)?.focus({ preventScroll: true });
  }

  // La dirección sigue siendo ?project=N, así los enlaces antiguos a cada trabajo funcionan igual.
  function rutear() {
    const n = activa?.item?.proyecto;
    const url = n ? `?project=${n}` : location.pathname;
    if (rutear.listo) history.replaceState({ paso, raiz }, '', url);
    cuerpo.classList.toggle('viendo', !!activa?.item);
  }

  /* ── Botón «atrás» ──
     En teléfono cada paso hacia adentro (acercarse, abrir una ventana) es una entrada del historial. Así «atrás»
     cierra lo último que se abrió, en vez de salir del sitio. `raiz` es el paso en que partió la visita: quien
     llega por un enlace ?project=N ya está adentro, y con «atrás» vuelve al lugar de donde venía. */
  let paso = history.state?.paso || 0, raiz = history.state?.raiz || 0, volviendo = false;
  const hondo = () => cerca ? 1 + ventanas.filter(v => !v.el.classList.contains('min')).length : 0;
  function sellar() {
    if (!rutear.listo || volviendo || !compacto) return;
    const meta = hondo(), hasta = Math.max(meta, raiz);
    while (paso < meta) history.pushState({ paso: ++paso, raiz }, '');
    if (paso > hasta) { volviendo = true; history.go(hasta - paso); return; } // sigue en popstate
    if (meta < raiz) { paso = raiz = meta; rutear(); }
  }
  addEventListener('popstate', e => {
    paso = e.state?.paso || 0;
    if (!volviendo) {
      volviendo = true;
      cerrarMenus();
      while (hondo() > paso) { const v = siguiente(); if (v) cerrar(v); else mover(false); }
    }
    volviendo = false;
    rutear();
    sellar();
  });

  /* ── Visor de imágenes ── */
  const precarga = item => { new Image().src = item.src; };

  function abrirFoto(item) {
    const ya = ventanas.find(v => v.item === item);
    if (ya) { activar(ya); return; }
    const tam = () => {
      const marcoW = 10, marcoH = 53, maxH = H - barraAlto() - 6 - marcoH, maxW = W * .78 - marcoW;
      const k = Math.min(maxH / v.item.h, maxW / v.item.w);
      return [Math.max(206, v.item.w * k + marcoW), v.item.h * k + marcoH];
    };
    let v = { item };
    const [w, h] = tam();
    v = crearVentana({ titulo: item.nombre, icono: 'images/iconos/imagen.png', w, h });
    v.foco = item.icono;
    v.el.classList.add('visor');

    const lienzo = crea('div', 'lienzo ajustada'), img = crea('img');
    lienzo.append(img);
    const pie = crea('div', 'pie', `
      <button data-i="-1" aria-label="Anterior"><svg width="5" height="9" viewBox="0 0 5 9" shape-rendering="crispEdges"><path d="M4 0h1v9H4V8H3V7H2V6H1V5H0V4h1V3h1V2h1V1h1z"/></svg></button>
      <button data-i="1" aria-label="Siguiente"><svg width="5" height="9" viewBox="0 0 5 9" shape-rendering="crispEdges"><path d="M0 0h1v1h1v1h1v1h1v1h1v1H4v1H3v1H2v1H1v1H0z"/></svg></button>
      <span class="dato"></span><button data-z>Ampliar</button>`);
    v.agregar(lienzo, pie);

    v.mostrar = it => {
      v.item = it;
      v.rotular(it.nombre, 'images/iconos/imagen.png');
      ajustar();
      img.style.backgroundImage = `url("${it.mini}")`;
      img.alt = it.nombre.replace(/\.jpg$/, '');
      img.width = it.w; img.height = it.h;
      if (img.getAttribute('src') !== it.src) img.removeAttribute('src'); // mientras baja se ve su miniatura, no el trabajo anterior
      img.src = it.src;
      const i = archivos.indexOf(it), n = archivos.length;
      $('.dato', pie).textContent = `${i + 1} de ${n}`;
      img.onload = () => { precarga(archivos[(i + 1) % n]); precarga(archivos[(i + n - 1) % n]); };
      rutear();
    };
    v.pasar = d => {
      v.mostrar(archivos[(archivos.indexOf(v.item) + d + archivos.length) % archivos.length]);
      if (!v.tocada && !v.el.classList.contains('max')) v.medida(...tam(), false);
    };
    const ampliada = () => lienzo.classList.contains('ampliada');
    const base = () => Math.min(lienzo.clientWidth - 4, (lienzo.clientHeight - 4) * v.item.w / v.item.h); // ancho con que cabe entero, sin el borde de 2 px
    const ajustar = v.ajustar = () => {
      lienzo.className = 'lienzo ajustada';
      img.style.width = img.style.transform = '';
      $('[data-z]', pie).textContent = 'Ampliar';
    };
    const agrandar = ancho => {
      lienzo.className = 'lienzo ampliada';
      img.style.width = ancho + 'px';
      img.style.transform = '';
      $('[data-z]', pie).textContent = 'Ajustar';
    };
    const ampliar = (fx = .5, fy = .5) => {
      const natural = v.item.w / (compacto ? 1 : VIDRIO.w / W * escala), b = base();
      const ancho = Math.max(b * 2, Math.min(natural, b * 4));
      agrandar(ancho);
      lienzo.scrollLeft = fx * ancho - lienzo.clientWidth / 2;
      lienzo.scrollTop = fy * ancho * v.item.h / v.item.w - lienzo.clientHeight / 2;
    };
    const alternar = (fx, fy) => ampliada() ? ajustar() : ampliar(fx, fy);
    // dónde está el trabajo en la pantalla: ajustado, su etiqueta ocupa todo el lienzo pero la imagen no
    const cuadro = () => {
      const r = img.getBoundingClientRect(), rel = v.item.w / v.item.h;
      const w = Math.min(r.width, r.height * rel), h = w / rel;
      return { x: r.left + (r.width - w) / 2, y: r.top + (r.height - h) / 2, w, h, r };
    };
    const enCuadro = p => { const c = cuadro(); return [limita((p.x - c.x) / c.w, 0, 1), limita((p.y - c.y) / c.h, 0, 1)]; };

    pie.addEventListener('click', e => {
      const b = e.target.closest('button');
      if (!b) return;
      if ('z' in b.dataset) alternar(); else v.pasar(+b.dataset.i);
    });
    lienzo.addEventListener('dblclick', e => {
      if (ultimoPuntero === 'mouse') alternar(...enCuadro({ x: e.clientX, y: e.clientY }));
    });
    lienzo.addEventListener('pointerdown', e => {
      if (e.pointerType !== 'mouse') return tocar(e);
      if (e.button || !ampliada() || e.target !== img) return;
      const x = lienzo.scrollLeft, y = lienzo.scrollTop;
      arrastrar(e, (dx, dy) => { lienzo.scrollLeft = x - dx; lienzo.scrollTop = y - dy; });
    });

    /* Con los dedos: deslizar pasa al siguiente, pellizcar o tocar dos veces amplía, y ampliado se recorre con un dedo. */
    const dedos = new Map();
    let gesto = null, toque = null, vuelo = 0;
    const porte = () => lienzo.getBoundingClientRect().width / lienzo.offsetWidth; // píxeles de pantalla por píxel del escritorio
    const animar = (de, a, ms, curva) => img.animate([{ transform: de }, { transform: a }], { duration: calma ? 0 : ms, easing: curva });

    // Lleva la imagen con suavidad desde donde se veía hasta donde quedó
    function acomodar(antes) {
      const c = cuadro(), e = porte(), k = antes.w / c.w;
      const x = (antes.x - c.r.left - (c.x - c.r.left) * k) / e, y = (antes.y - c.r.top - (c.y - c.r.top) * k) / e;
      animar(`translate(${x}px, ${y}px) scale(${k})`, 'none', 200, 'ease-out');
    }
    // El gesto parte de nuevo cada vez que se suma o se levanta un dedo
    function agarrar() {
      const [a, b] = dedos.values(), e = porte();
      if (b) {
        if (!ampliada()) agrandar(base());
        const c = cuadro();
        gesto = { tipo: 'pellizco', e, c, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y) || 1, ancho: c.w / e, k: 1 };
      } else gesto = { tipo: ampliada() ? 'mover' : 'pasar', e, x: a.x, y: a.y, izq: lienzo.scrollLeft, arr: lienzo.scrollTop, dx: 0, vx: 0, vy: 0, ux: a.x, uy: a.y, t: a.t };
    }
    function tocar(e) {
      if (!dedos.size) {
        cancelAnimationFrame(vuelo);
        img.getAnimations().forEach(a => a.cancel());
        for (const t of ['pointermove', 'pointerup', 'pointercancel']) addEventListener(t, seguir);
      }
      if (dedos.size > 1) return;
      dedos.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: e.timeStamp, t0: e.timeStamp });
      if (dedos.size > 1) { toque = null; img.style.transform = ''; }
      agarrar();
    }
    function seguir(e) {
      const p = dedos.get(e.pointerId);
      if (!p) return;
      if (e.type !== 'pointermove') return soltar(e, p);
      Object.assign(p, { x: e.clientX, y: e.clientY, t: e.timeStamp });
      const g = gesto;
      if (g.tipo === 'pellizco') {
        const [a, b] = dedos.values(), x = (a.x + b.x) / 2, y = (a.y + b.y) / 2, tope = base();
        g.k = limita(Math.hypot(a.x - b.x, a.y - b.y) / g.d, tope * .85 / g.ancho, tope * 5 / g.ancho);
        img.style.transform = `translate(${(x - g.x + (g.x - g.c.x) * (1 - g.k)) / g.e}px, ${(y - g.y + (g.y - g.c.y) * (1 - g.k)) / g.e}px) scale(${g.k})`;
        return;
      }
      const dx = (p.x - g.x) / g.e, dy = (p.y - g.y) / g.e, dt = Math.max(1, p.t - g.t);
      g.vx = g.vx * .4 + (p.x - g.ux) / g.e / dt * .6; g.vy = g.vy * .4 + (p.y - g.uy) / g.e / dt * .6;
      g.ux = p.x; g.uy = p.y; g.t = p.t; g.dx = dx;
      if (g.tipo === 'pasar') img.style.transform = `translateX(${dx}px)`;
      else { lienzo.scrollLeft = g.izq - dx; lienzo.scrollTop = g.arr - dy; }
    }
    function soltar(e, p) {
      const g = gesto, cortado = e.type === 'pointercancel';
      dedos.delete(e.pointerId);
      if (!dedos.size) for (const t of ['pointermove', 'pointerup', 'pointercancel']) removeEventListener(t, seguir);
      if (g.tipo === 'pellizco') {
        const antes = cuadro(), ancho = g.ancho * g.k;
        if (ancho < base() * 1.06) ajustar();
        else {
          agrandar(ancho);
          const c = cuadro();
          lienzo.scrollLeft += (c.x - antes.x) / g.e; lienzo.scrollTop += (c.y - antes.y) / g.e;
        }
        acomodar(antes);
        if (dedos.size) agarrar();
        return;
      }
      // dos toques seguidos en el mismo lugar
      if (!cortado && e.timeStamp - p.t0 < 300 && Math.hypot(e.clientX - p.x0, e.clientY - p.y0) < 10) {
        img.style.transform = '';
        if (toque && e.timeStamp - toque.t < 350 && Math.hypot(e.clientX - toque.x, e.clientY - toque.y) < 30) {
          const antes = cuadro(), f = enCuadro({ x: e.clientX, y: e.clientY });
          toque = null;
          alternar(...f);
          acomodar(antes);
        } else toque = { x: e.clientX, y: e.clientY, t: e.timeStamp };
        return;
      }
      toque = null;
      if (g.tipo === 'pasar') {
        const de = `translateX(${g.dx}px)`, d = g.dx < 0 ? 1 : -1;
        img.style.transform = '';
        if (cortado || !(Math.abs(g.dx) > 40 || (Math.abs(g.dx) > 12 && g.vx * -d > .35))) { animar(de, 'none', 180, 'ease-out'); return; }
        const ancho = lienzo.offsetWidth;
        animar(de, `translateX(${-d * ancho}px)`, 120, 'ease-in').finished.catch(() => {}).then(() => {
          if (!v.el.isConnected) return;
          v.pasar(d);
          animar(`translateX(${d * ancho}px)`, 'none', 180, 'ease-out');
        });
        return;
      }
      // ampliado: al soltar sigue de largo un poco
      if (cortado || calma || e.timeStamp - g.t > 60) return;
      let { vx, vy } = g, antes = performance.now(), x = lienzo.scrollLeft, y = lienzo.scrollTop;
      const seguirDeLargo = t => {
        const dt = Math.min(40, Math.max(0, t - antes)), roce = Math.exp(-dt / 325);
        antes = t; x -= vx * dt; y -= vy * dt; vx *= roce; vy *= roce;
        lienzo.scrollLeft = x; lienzo.scrollTop = y;
        if (Math.hypot(vx, vy) > .02 && v.el.isConnected && ampliada()) vuelo = requestAnimationFrame(seguirDeLargo);
      };
      vuelo = requestAnimationFrame(seguirDeLargo);
    }
    v.mostrar(item);
  }

  /* ── Carpetas y papelera ── */
  function abrirCarpeta(clave) {
    const ya = ventanas.find(v => v.clave === clave);
    if (ya) { activar(ya); return; }
    const papelera = clave === 'papelera';
    const icono = () => papelera ? iconoPapelera() : 'images/iconos/carpeta.png';
    const v = crearVentana({ clave, titulo: carpetas[clave].nombre, icono: icono(), w: 270, h: carpetas[clave].hijos.length > 3 ? 226 : 190 }); // con más de 3 archivos, dos filas
    const vista = crea('div', 'carpeta-vista');
    const pie = crea('div', 'pie', '<span class="dato"></span>' + (papelera ? '<button>Restaurar todo</button>' : ''));
    v.agregar(vista, pie);
    if (papelera) $('button', pie).addEventListener('click', () => restaurar(carpetas.papelera.hijos.slice()));
    v.pintar = () => {
      const hijos = carpetas[clave].hijos;
      vista.replaceChildren(...hijos.map(it => {
        const a = it.icono.cloneNode(true);
        a.classList.remove('elegido');
        a.item = it;
        return a;
      }));
      if (!hijos.length) vista.append(crea('p', '', papelera ? 'La papelera está vacía.' : 'Esta carpeta está vacía.'));
      $('.dato', pie).textContent = hijos.length === 1 ? '1 objeto' : `${hijos.length} objetos`;
      if (papelera) { $('button', pie).disabled = !hijos.length; v.rotular('Papelera', icono()); }
    };
    v.foco = enEscritorio.find(li => li.item.clave === clave)?.item.icono;
    v.pintar();
  }

  const iconoPapelera = () => `images/iconos/papelera${carpetas.papelera.hijos.length ? '-llena' : ''}.png`;
  function refrescarPapelera() {
    $('img', liPapelera).src = iconoPapelera();
    ventanas.find(v => v.clave === 'papelera')?.pintar();
  }
  function botar(lis) {
    lis.forEach(li => {
      li.hidden = true;
      li.item.icono.classList.remove('elegido');
      carpetas.papelera.hijos.push(li.item);
    });
    if (compacto) organizar();
    refrescarPapelera();
  }
  function restaurar(items) {
    items.forEach(it => {
      it.li.hidden = false;
      carpetas.papelera.hijos.splice(carpetas.papelera.hijos.indexOf(it), 1);
    });
    if (compacto) organizar();
    refrescarPapelera();
  }

  /* ── Menús ── */
  const botonInicio = $('#inicio');
  function cerrarMenus() {
    menuInicio.hidden = contextual.hidden = true;
    botonInicio.setAttribute('aria-expanded', 'false');
  }
  botonInicio.addEventListener('click', () => {
    const abre = menuInicio.hidden;
    cerrarMenus();
    menuInicio.hidden = !abre;
    botonInicio.setAttribute('aria-expanded', String(abre));
    if (abre && botonInicio.matches(':focus-visible')) $('button', menuInicio).focus();
  });
  const ACCIONES = {
    fotografia: () => { if (!cerca) mover(true); abrirCarpeta('fotografia'); },
    instagram: () => window.open(IG, '_blank', 'noopener'),
    minimizar: () => { ventanas.forEach(v => v.el.classList.add('min')); activar(null); },
    organizar,
    apagar: () => apagar(),
  };
  menuInicio.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    cerrarMenus();
    ACCIONES[b.dataset.accion]();
  });

  os.addEventListener('contextmenu', e => {
    e.preventDefault();
    if (ultimoPuntero !== 'mouse') tragar = true; // Android también lo avisa al dejar el dedo puesto
    ofrecer(e.target, e);
  });
  function ofrecer(donde, e) {
    if (donde.closest('#barra, .menu, #arranque, .titulo, .pie')) return;
    const icono = donde.closest('.icono');
    let opciones;
    if (icono) {
      const it = icono.item, enPapelera = carpetas.papelera.hijos.includes(it);
      if (!icono.classList.contains('elegido')) elegir(icono);
      opciones = [['Abrir', () => abrir(it)]];
      if (it.tipo === 'foto') opciones.push(['Usar como papel tapiz', () => tapizar(it)]);
      if (enPapelera) opciones.push(null, ['Restaurar', () => restaurar([it])]);
      else if (it.li && !it.li.classList.contains('sistema')) {
        opciones.push(null, ['Eliminar', () => botar($$('#iconos .elegido').map(a => a.parentNode).filter(li => !li.classList.contains('sistema')))]);
      }
    } else if (donde === lista) {
      opciones = [['Organizar iconos', organizar], ['Quitar papel tapiz', () => tapizar(null), !tapizar.puesto]];
    } else return;
    cerrarMenus();
    contextual.replaceChildren(...opciones.map(o => {
      if (!o) return crea('hr');
      const b = crea('button');
      b.setAttribute('role', 'menuitem');
      b.textContent = o[0];
      b.disabled = !!o[2];
      b.onclick = () => { cerrarMenus(); o[1](); };
      return b;
    }));
    contextual.hidden = false;
    const p = punto(e);
    contextual.style.left = limita(p.x, 0, W - contextual.offsetWidth) + 'px';
    contextual.style.top = limita(p.y, 0, H - contextual.offsetHeight - 2) + 'px';
  }

  function tapizar(it) {
    tapizar.puesto = !!it;
    cuerpo.classList.toggle('tapizado', !!it);
    cuerpo.classList.remove('gatito');
    $('#fondo').style.background = it ? `url("${it.src}") 0 0 / ${it.w > it.h ? 187 : 112}px auto` : '';
  }
  tapizar.puesto = cuerpo.classList.contains('gatito'); // el de fábrica viene puesto desde el HTML

  /* ── Barra ── */
  $('#lupa').addEventListener('click', () => mover(!cerca));
  const reloj = $('#reloj');
  const marcar = () => {
    const d = new Date();
    reloj.textContent = `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
    setTimeout(marcar, 60100 - d % 60000);
  };
  marcar();

  /* ── Teclado ── */
  addEventListener('keydown', e => {
    if (!encendido) return;
    if (arranque.saltar) { arranque.saltar(); return; }
    if (e.key === 'Escape') {
      if (!menuInicio.hidden || !contextual.hidden) cerrarMenus();
      else if (activa) cerrar(activa);
      else if (cerca) mover(false);
      return;
    }
    const dir = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!dir) return;
    const menu = [menuInicio, contextual].find(m => !m.hidden);
    if (menu) {
      const b = $$('button:not(:disabled)', menu), i = b.indexOf(document.activeElement);
      e.preventDefault();
      return b[(i + dir[1] + b.length) % b.length]?.focus();
    }
    if (activa?.pasar) {
      if ($('.ampliada', activa.el)) return;
      e.preventDefault();
      return activa.pasar(dir[0] || dir[1]);
    }
    const actual = document.activeElement.closest?.('#iconos .icono') || $('#iconos .elegido');
    if (activa || !actual) return;
    e.preventDefault();
    const a = actual.parentNode;
    let mejor = null, menor = Infinity;
    enEscritorio.forEach(li => {
      if (li === a || li.hidden) return;
      const dx = li.offsetLeft - a.offsetLeft, dy = li.offsetTop - a.offsetTop;
      const avance = dx * dir[0] + dy * dir[1], desvio = Math.abs(dx * dir[1]) + Math.abs(dy * dir[0]);
      if (avance > 10 && avance + desvio * 3 < menor) { menor = avance + desvio * 3; mejor = li; }
    });
    if (mejor) { elegir(mejor.firstElementChild); mejor.firstElementChild.focus(); }
  });

  // Bajar y subir con el teclado, si nadie más ocupó la tecla
  addEventListener('keydown', e => {
    if (cerca || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || document.activeElement !== cuerpo) return;
    const pagina = alto * .9;
    const salto = { ArrowDown: 90, ArrowUp: -90, PageDown: pagina, PageUp: -pagina, ' ': e.shiftKey ? -alto : alto, Home: -1e6, End: 1e6 }[e.key];
    if (!salto) return;
    e.preventDefault();
    hoja.scrollBy({ top: salto, behavior: calma ? 'auto' : 'smooth' });
  });

  /* ── Encendido ── */
  const capaArranque = $('#arranque');
  const clase = async (c, ms) => { cuerpo.classList.add(c); await espera(calma ? 0 : ms); cuerpo.classList.remove(c); };

  async function arranque() {
    const bios = $('#bios');
    let saltado = false;
    const salto = new Promise(r => { arranque.saltar = () => { saltado = true; r(); }; });
    const pausa = ms => saltado ? null : Promise.race([espera(ms), salto]);
    capaArranque.className = '';
    capaArranque.hidden = false;
    bios.textContent = '';
    capaArranque.onclick = () => arranque.saltar?.();
    for (const [linea, ms] of [
      ['mediamplifier BIOS\n\n', 180], ['Memoria: 640 KB OK\n', 180],
      [`Buscando archivos: ${archivos.length} JPG\n\n`, 260], ['Iniciando...', 260],
    ]) { bios.textContent += linea; await pausa(ms); }
    capaArranque.classList.add('con-splash');
    await pausa(1500);
    arranque.saltar = null;
    capaArranque.hidden = true;
  }

  async function apagar() {
    if (!encendido) return;
    encendido = false;
    cerrarMenus();
    await clase('apagando', 420);
    cuerpo.classList.add('apagado');
    ventanas.slice().forEach(cerrar);
  }
  async function encender() {
    encendido = true;
    cuerpo.classList.remove('apagado');
    clase('encendiendo', 500);
    if (!calma) await arranque();
  }
  $('#encendido').addEventListener('click', () => { if (encendido) apagar(); else encender(); });

  /* ── Inicio ── */
  encuadrar(false);
  medir();
  combarTexto();
  organizar();
  const pedido = parseInt(params.get('project'), 10);
  const directo = archivos.find(a => a.proyecto === pedido);
  if (directo) {
    mover(true, false);
    abrirFoto(directo);
    abrir.hecho = true;
  } else if (compacto && paso) { // el teléfono recargó la pestaña: se vuelve al escritorio, donde estaba
    mover(true, false);
  } else if (!calma && !sessionStorage.getItem('arranco')) {
    const foto = $('#foto');
    const listo = () => { clase('encendiendo', 500); arranque(); };
    if (foto.complete) listo(); else { capaArranque.hidden = false; foto.addEventListener('load', listo, { once: true }); }
  }
  sessionStorage.setItem('arranco', '1');
  rutear.listo = true;
  if (!history.state && compacto) paso = raiz = hondo();
  rutear();
  sellar();
})();
