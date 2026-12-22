/* El PC en 3D, dibujado en vivo como lo hacía PlayStation 1:
   - 320 píxeles de ancho, sin suavizado;
   - los vértices caen en píxeles enteros, por eso tiembla al moverse la cámara;
   - las texturas se estiran sin corregir la perspectiva, por eso se tuercen;
   - pocos colores, con la matriz de tramado de la consola.
   La cámara se mueve respecto del plano del vidrio: la pantalla no se corre y calza siempre con #vidrio.
   Las teclas se hunden al pasarles el mouse por encima, y del cenicero sube humo.
   Sin WebGL 2 queda la imagen fija (#foto), que es el mismo modelo. */
(() => {
  const M = window.PC_PS1, pc = document.getElementById('pc'), cuerpo = document.body;
  if (!M || !pc) return;
  const W = 320, H = 227, N = 6.25, PASO = 12;
  const lienzo = document.createElement('canvas');
  lienzo.id = 'ps1';
  lienzo.setAttribute('aria-hidden', 'true');
  const gl = lienzo.getContext('webgl2', { antialias: false, depth: false, powerPreference: 'low-power' });
  if (!gl) return;
  const quieto = matchMedia('(prefers-reduced-motion: reduce)');

  const VERT = `#version 300 es
    precision highp float;
    layout(location=0) in vec3 mil; layout(location=1) in vec2 uv; layout(location=2) in vec4 rec;
    layout(location=3) in vec4 tro; layout(location=4) in vec3 luz; layout(location=5) in float marca;
    layout(location=6) in float tecla;
    uniform vec3 ojo; uniform float hundida[${M.teclas + 1}];
    out vec2 vUV; out vec3 vLuz; out float vBrillo; out vec2 vPiso;
    flat out vec4 vRec; flat out vec4 vTro; flat out float vTipo;
    void main() {
      vec3 p = mil / 1000.;
      float h = hundida[int(tecla)];
      p.yz += h * vec2(.04, -.36);
      float iw = 1. / (p.y - ojo.y), k = -ojo.y * iw;
      vec2 e = vec2(1000. + 100. * (ojo.x + (p.x - ojo.x) * k), 707. - 100. * (ojo.z + (p.z - ojo.z) * k));
      e = floor(e / ${N} + .5);
      gl_Position = vec4(e.x / ${W}. * 2. - 1., 1. - e.y / ${H}. * 2., 1. - (iw - .014) / .012 * 2., 1.);
      vUV = uv / 64.; vLuz = luz / 128. * (1. - h * .26); vRec = rec; vTro = tro; vPiso = p.xy;
      vTipo = marca == 255. ? 1. : 0.; vBrillo = marca == 255. ? 0. : marca / 250.;
    }`;
  const FRAG = `#version 300 es
    precision highp float; precision highp int;
    in vec2 vUV; in vec3 vLuz; in float vBrillo; in vec2 vPiso;
    flat in vec4 vRec; flat in vec4 vTro; flat in float vTipo;
    uniform sampler2D atlas; uniform vec4 brillo; uniform vec3 led; uniform vec4 huella; uniform vec3 cenicero; uniform int piso;
    out vec4 sale;
    const float TRAMA[16] = float[](-4.,0.,-3.,1., 2.,-2.,3.,-1., -3.,1.,-4.,0., 3.,-1.,2.,-2.);
    const float BAYER[16] = float[](0.,8.,2.,10., 12.,4.,14.,6., 3.,11.,1.,9., 15.,7.,13.,5.);
    void main() {
      ivec2 c = ivec2(int(gl_FragCoord.x), ${H - 1} - int(gl_FragCoord.y));
      int i = (c.y & 3) * 4 + (c.x & 3);
      if (piso > 0) {
        float dx = max(max(huella.x + .35 - vPiso.x, vPiso.x - huella.y + .35), 0.) / 1.15;
        float dy = vPiso.y < huella.z ? (huella.z - vPiso.y) / 2.9 : max(vPiso.y - huella.w + 1.2, 0.) / 3.4;
        float s = 1. - length(vec2(dx, dy));
        if (piso > 1) s = 1. - max(length(vPiso - cenicero.xy + vec2(.12, -.25)) - cenicero.z * .8, 0.) / .75;
        float a = floor(clamp(s, 0., 1.) * 3.4 + (BAYER[i] + .5) / 16.) / 4. * .588;
        if (a <= 0.) discard;
        sale = vec4(vec3(40., 30., 16.) / 255. * a, a);
        return;
      }
      vec2 t = mod(clamp(floor(vUV), vRec.xy, vRec.zw), vTro.zw) + vTro.xy;
      if (vTipo > .5 && led.z < .5) t.y += 2.;
      vec3 col = texelFetch(atlas, ivec2(t), 0).rgb * 255. * vLuz;
      col = mix(col, brillo.rgb, vBrillo * brillo.a);
      if (vTipo < .5 && led.z > .5) {
        float h = max(1. - length((vec2(c) + .5 - led.xy) * vec2(1., 1.15)) * ${N} / 40., 0.);
        col += h * h * vec3(66., 150., 30.);
      }
      col = floor(clamp(col + TRAMA[i] * ${PASO / 8}, 0., 255.) / ${PASO}.);
      sale = vec4(col / ${Math.floor(255 / PASO)}., 1.);
    }`;

  /* ── Humo ──
     Dos hebras muy finas de humo: cintas que miran a la cámara, rectas abajo y ondulantes arriba,
     con la misma trama del resto. El video de pc-90s/video usa estos mismos dos programas. */
  const HUMO_V = `#version 300 es
    precision highp float;
    uniform vec3 ojo, brasa; uniform vec2 der, ade, C, prof; uniform float F, seg, hebra; uniform vec4 malla;
    out vec2 q;
    void main() {
      float s = float(gl_VertexID >> 1) / 32., lado = float(gl_VertexID & 1) * 2. - 1., n = hebra;
      float z = s * (5.8 - n * 1.4), f = z * 1.55 - seg * 1.3 + n * 2.3, abre = smoothstep(.06, .85, s);
      vec2 c = vec2(sin(f) * .30 + sin(f * .47 + 1.7 + n) * .44, cos(f * .8 + n) * .35) * abre;
      c.x += s * .45 - n * .28 * abre; // hacia el PC: por el otro lado se saldría del lienzo
      float ancho = mix(.035, .40, s) * (.78 + .22 * sin(f * 1.6 + 1.));
      vec3 p = brasa + vec3(c + der * lado * ancho, z), d = p - ojo;
      float w = dot(d.xy, ade);
      vec2 e = floor((C + F * vec2(dot(d.xy, der), -d.z) / w) / ${N} + .5) - malla.xy;
      gl_Position = vec4(e.x / malla.z * 2. - 1., 1. - e.y / malla.w * 2., 1. - (1. / w - prof.x) / (prof.y - prof.x) * 2., 1.);
      q = vec2(lado, s);
    }`;
  const HUMO_F = `#version 300 es
    precision highp float; precision highp int;
    in vec2 q; uniform float seg, hebra; uniform vec4 malla; out vec4 sale;
    const float BAYER[16] = float[](0.,8.,2.,10., 12.,4.,14.,6., 3.,11.,1.,9., 15.,7.,13.,5.);
    float azar(vec2 p) { p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 7.13); }
    float ruido(vec2 p) {
      vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
      return mix(mix(azar(i), azar(i + vec2(1, 0)), f.x), mix(azar(i + vec2(0, 1)), azar(i + 1.), f.x), f.y);
    }
    void main() {
      ivec2 c = ivec2(int(gl_FragCoord.x), int(malla.w) - 1 - int(gl_FragCoord.y)) + ivec2(malla.xy);
      float b = (BAYER[(c.y & 3) * 4 + (c.x & 3)] + .5) / 16., s = q.y;
      float hilo = 1. - q.x * q.x, r = ruido(vec2(q.x * 1.3 + hebra * 9. + 20., s * 8. - seg * 1.5 + 4000.));
      float d = hilo * mix(1., .25 + r * 1.25, smoothstep(.05, .5, s)) * smoothstep(0., .02, s) * (1. - smoothstep(.35, 1., s));
      float a = floor(clamp(d * (1. - hebra * .4), 0., 1.) * 5. + b) / 5. * .46; // apenas un velo; la segunda hebra, más tenue
      if (a <= 0.) discard;
      float luz = floor(clamp(d * 1.3 + .1, 0., 1.) * 3. + b) / 3.; // el borde más gris, para que se vea también sobre las nubes
      sale = vec4(mix(vec3(.60, .63, .72), vec3(.98, .98, 1.), luz) * a, a);
    }`;

  const compila = (tipo, texto) => {
    const s = gl.createShader(tipo);
    gl.shaderSource(s, texto); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  };
  const arma = (v, f) => {
    const p = gl.createProgram();
    gl.attachShader(p, compila(gl.VERTEX_SHADER, v));
    gl.attachShader(p, compila(gl.FRAGMENT_SHADER, f));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    return p;
  };
  let prog, humo;
  try { prog = arma(VERT, FRAG); humo = arma(HUMO_V, HUMO_F); } catch (e) { console.warn('PC en 3D:', e.message); return; }
  const u = n => gl.getUniformLocation(prog, n), uh = n => gl.getUniformLocation(humo, n);
  const U = { ojo: u('ojo'), brillo: u('brillo'), led: u('led'), huella: u('huella'), piso: u('piso'), hundida: u('hundida'), cenicero: u('cenicero') };
  const UH = { ojo: uh('ojo'), C: uh('C'), seg: uh('seg'), hebra: uh('hebra') };
  gl.useProgram(humo); // lo que no cambia: la cámara siempre mira de frente
  gl.uniform3f(uh('brasa'), ...M.humo); gl.uniform2f(uh('der'), 1, 0); gl.uniform2f(uh('ade'), 0, 1);
  gl.uniform2f(uh('prof'), .014, .026); gl.uniform1f(uh('F'), -100 * M.camara[1]); gl.uniform4f(uh('malla'), 0, 0, W, H);
  gl.useProgram(prog);

  /* geometría: las caras del modelo y, al final, dos cuadrados en el piso para las sombras: la del PC y la del cenicero */
  const datos = Uint8Array.from(atob(M.vertices), c => c.charCodeAt(0));
  const todo = new Uint8Array(datos.length + 192);
  todo.set(datos);
  const [x0, x1, y0, y1] = M.huella, esquinas = [[x0 - 1.5, y0 - 3.2], [x1 + 1.5, y0 - 3.2], [x1 + 1.5, y1 + 3], [x0 - 1.5, y1 + 3]];
  const [ex, ey] = M.cenicero;
  esquinas.push([ex - 2.3, ey - 2], [ex + 2.1, ey - 2], [ex + 2.1, ey + 2.3], [ex - 2.3, ey + 2.3]);
  const dv = new DataView(todo.buffer, datos.length);
  esquinas.forEach(([x, y], i) => [x, y, M.piso + (i > 3 ? .02 : 0)].forEach((v, j) => dv.setInt16(i * 24 + j * 2, Math.round(v * 1000), true)));
  const orden = new Uint16Array((M.caras + 2) * 6);
  for (let i = 0; i < M.caras + 2; i++) orden.set([0, 1, 3, 1, 2, 3].map(v => v + i * 4), i * 6);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, todo, gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, orden, gl.STATIC_DRAW);
  [[3, gl.SHORT, 0], [2, gl.SHORT, 6], [4, gl.UNSIGNED_BYTE, 10], [4, gl.UNSIGNED_BYTE, 14], [3, gl.UNSIGNED_BYTE, 18], [1, gl.UNSIGNED_BYTE, 21], [1, gl.UNSIGNED_BYTE, 22]]
    .forEach(([n, tipo, d], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, tipo, false, 24, d); });

  /* se dibuja en 320 × 227 y de ahí se copia al lienzo */
  const fb = gl.createFramebuffer(), color = gl.createRenderbuffer(), fondo = gl.createRenderbuffer();
  gl.bindRenderbuffer(gl.RENDERBUFFER, color); gl.renderbufferStorage(gl.RENDERBUFFER, gl.RGBA8, W, H);
  gl.bindRenderbuffer(gl.RENDERBUFFER, fondo); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, W, H);
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, color);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, fondo);

  /* ── Cámara ── */
  const [CX, CY, CZ] = M.camara, LED = [2.655, -.06, -.68];
  const cam = { x: 0, z: 0 }, meta = { x: 0, z: 0 };
  const punto = ([x, y, z], ox, oz) => {
    const k = -CY / (y - CY);
    return [(1000 + 100 * (ox + (x - ox) * k)) / N, (707 - 100 * (oz + (z - oz) * k)) / N];
  };
  let escala = 1, viva = false, seg = 8; // seg: el reloj del humo
  function dibujar() {
    const ox = CX + cam.x, oz = CZ + cam.z, c = cuerpo.classList;
    const apagado = c.contains('apagado') || c.contains('apagando'), sin = c.contains('sin-cenicero');
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.viewport(0, 0, W, H);
    gl.enable(gl.DEPTH_TEST);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniform3f(U.ojo, ox, CY, oz);
    gl.uniform3f(U.led, ...punto(LED, ox, oz), apagado ? 0 : 1);
    gl.uniform4f(U.huella, x0, x1, y0, y1);
    gl.uniform3f(U.cenicero, ...M.cenicero);
    /* la pantalla ilumina el marco: de rosado con el gatito, de turquesa sin él */
    if (c.contains('gatito')) gl.uniform4f(U.brillo, 255, 112, 168, apagado ? 0 : .42);
    else gl.uniform4f(U.brillo, 40, 205, 200, apagado ? 0 : .42);
    gl.uniform1fv(U.hundida, hundida);
    gl.uniform1i(U.piso, 0);
    gl.drawElements(gl.TRIANGLES, (sin ? delPC : M.caras) * 6, gl.UNSIGNED_SHORT, 0);
    gl.uniform1i(U.piso, 1);
    gl.drawElements(gl.TRIANGLES, 6, gl.UNSIGNED_SHORT, M.caras * 12);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);
    if (!sin) {
      gl.uniform1i(U.piso, 2);
      gl.drawElements(gl.TRIANGLES, 6, gl.UNSIGNED_SHORT, M.caras * 12 + 12);
      gl.useProgram(humo);
      gl.uniform3f(UH.ojo, ox, CY, oz);
      gl.uniform2f(UH.C, 1000 + 100 * ox, 707 - 100 * oz);
      gl.uniform1f(UH.seg, seg);
      for (const n of [1, 0]) { gl.uniform1f(UH.hebra, n); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 66); }
      gl.useProgram(prog);
    }
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fb);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
    gl.blitFramebuffer(0, 0, W, H, 0, 0, W * escala, H * escala, gl.COLOR_BUFFER_BIT, gl.NEAREST);
  }

  /* ── Teclas ──
     Para saber cuál está bajo el mouse se usan sus caras en reposo: si se usaran hundidas,
     la tecla se escaparía del mouse al bajar y quedaría tiritando. */
  const hundida = new Float32Array(M.teclas + 1), suelta = new Float64Array(M.teclas + 1), teclas = [];
  const vista = new DataView(datos.buffer);
  /* las caras del cenicero son las últimas del modelo, a la izquierda de todo: sin ellas queda solo el PC */
  let delPC = M.caras;
  while (delPC && [0, 1, 2, 3].every(v => vista.getInt16((delPC - 1) * 96 + v * 24, true) / 1000 < x0)) delPC--;
  for (let i = 0; i < M.caras; i++) {
    const k = vista.getUint8(i * 96 + 22);
    if (!k) continue;
    const t = teclas[k - 1] ||= { k, caras: [], y: 0 };
    t.caras.push([0, 1, 2, 3].map(v => [0, 2, 4].map(d => vista.getInt16(i * 96 + v * 24 + d, true) / 1000)));
  }
  teclas.forEach(t => { t.y = Math.min(...t.caras.flat().map(v => v[1])); });
  teclas.sort((a, b) => a.y - b.y); // las de adelante tapan a las de atrás

  const dentro = (q, x, y) => {
    let r = false;
    for (let i = 0, j = 3; i < 4; j = i++) {
      const [a, b] = q[i], [c, d] = q[j];
      if (b > y !== d > y && x < (c - a) * (y - b) / (d - b) + a) r = !r;
    }
    return r;
  };
  /* las caras de cada tecla en píxeles de consola, según dónde está la cámara */
  const proyectar = () => teclas.map(t => ({ k: t.k, caras: t.caras.map(q => q.map(v => punto(v, CX + cam.x, CZ + cam.z))) }));
  const cual = (teclado, x, y) => teclado.find(t => t.caras.some(q => dentro(q, x, y)))?.k || 0;

  let mouse = null, encima = 0;
  const tocar = k => { encima = k; if (k) suelta[k] = performance.now() + 90; };
  /* recorre el camino desde el punto anterior, para que un mouse rápido no se salte teclas */
  function pasar(x, y, desde) {
    if (y < 150 && (!desde || desde[1] < 150)) { encima = 0; return; }
    const teclado = proyectar(), n = desde ? Math.min(60, Math.ceil(Math.hypot(x - desde[0], y - desde[1]) / 2)) : 0;
    for (let i = 1; i < n; i++) tocar(cual(teclado, desde[0] + (x - desde[0]) * i / n, desde[1] + (y - desde[1]) * i / n));
    tocar(cual(teclado, x, y));
  }
  /* un paso de la animación: baja en dos cuadros y vuelve en unos seis */
  function teclear(t) {
    let sigue = false;
    for (let k = 1; k <= M.teclas; k++) {
      const abajo = k === encima || t < suelta[k], a = hundida[k], b = abajo ? 1 : 0;
      if (a === b) { if (abajo && k !== encima) sigue = true; continue; }
      const v = a + (b - a) * (abajo ? .7 : .4);
      hundida[k] = Math.abs(b - v) < .06 ? b : v;
      sigue = true;
    }
    return sigue;
  }

  /* El humo se mueve solo, así que obliga a dibujar siempre. Se detiene cuando no se ve: de cerca, con el
     cenicero fuera de la ventana (también al bajar la página) o quitado (teléfonos), o con «reducir movimiento», que lo deja quieto. */
  let cerca = cuerpo.classList.contains('cerca'), viaja = 0, aLaVista = false, fuera = false;
  const humea = t => aLaVista && !quieto.matches && !cuerpo.classList.contains('sin-cenicero') && (!cerca || t < viaja);
  const asomado = () => {
    const r = pc.getBoundingClientRect(), [x] = punto([ex + M.cenicero[2], ey, M.piso], CX, CZ);
    fuera = r.bottom < 0; // al bajar, el PC sale por arriba y no hay nada que dibujar
    aLaVista = !fuera && r.left + x / W * r.width > 0;
  };

  /* 30 cuadros por segundo, y solo mientras algo se mueve */
  let pedido = 0, ultimo = 0;
  function cuadro(t) {
    pedido = 0;
    if (t - ultimo < 30) { pedir(); return; }
    ultimo = t;
    const dx = meta.x - cam.x, dz = meta.z - cam.z, llega = Math.hypot(dx, dz) < .012;
    cam.x = llega ? meta.x : cam.x + dx * .13;
    cam.z = llega ? meta.z : cam.z + dz * .13;
    if (!llega && mouse) pasar(mouse[0], mouse[1]); // el teclado se corre aunque el mouse esté quieto
    const sigue = teclear(t), humo = humea(t);
    if (humo) seg = t / 1000 % 3600 + 8;
    dibujar();
    if (!llega || sigue || humo) pedir();
  }
  const pedir = () => { if (viva && !pedido) pedido = requestAnimationFrame(cuadro); };

  /* de cerca, cada píxel del lienzo se amplía sin suavizar; de lejos y sin retina
     se copia 4 veces más grande, para que todos los píxeles se vean del mismo porte */
  function ajustar() {
    if (!cerca) { asomado(); pedir(); }
    const porte = pc.getBoundingClientRect().width / W * devicePixelRatio, e = porte < 5 ? 4 : 1;
    if (e === escala && lienzo.width === W * e) return;
    escala = e;
    lienzo.width = W * e; lienzo.height = H * e;
    lienzo.style.imageRendering = e === 1 ? 'pixelated' : 'auto';
    if (viva) dibujar();
  }

  const atlas = new Image();
  atlas.onload = () => {
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, atlas);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    viva = true;
    if (!quieto.matches) { cam.x = -4; cam.z = 1.6; } // la cámara entra desde un costado
    ajustar();
    dibujar();
    pc.querySelector('picture').after(lienzo);
    pc.classList.add('ps1');
    pedir();
  };
  atlas.src = M.atlas;

  addEventListener('pointermove', e => {
    if (!viva || fuera || !e.isTrusted || e.pointerType !== 'mouse') return;
    if (e.target.closest?.('#vidrio')) { // en la pantalla manda el escritorio: se sueltan las teclas
      if (encima) { encima = 0; pedir(); }
      mouse = null;
      return;
    }
    const r = pc.getBoundingClientRect(), antes = mouse;
    mouse = [(e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.width * W];
    pasar(mouse[0], mouse[1], antes);
    if (!quieto.matches) {
      meta.x = (e.clientX / innerWidth - .5) * 6.4;
      /* hacia abajo la cámara también sube, para asomarse sobre el teclado */
      const y = e.clientY / innerHeight - .5;
      meta.z = y < 0 ? -y * 2.6 : y * 4;
    }
    pedir();
  }, { passive: true, capture: true }); // antes que #cristal, que se queda con el evento
  document.documentElement.addEventListener('mouseleave', () => { mouse = null; encima = 0; meta.x = meta.z = 0; pedir(); });

  new MutationObserver(() => {
    const ahora = cuerpo.classList.contains('cerca');
    if (ahora !== cerca) viaja = performance.now() + 1100; // mientras la cámara se acerca, el humo todavía se ve
    if (ahora !== cerca && !quieto.matches) { cam.x += ahora ? 2.6 : -2.6; cam.z += .8; } // al acercarse, la cámara se sacude
    cerca = ahora;
    pedir();
  }).observe(cuerpo, { attributes: true, attributeFilter: ['class'] });
  addEventListener('resize', ajustar);
  document.querySelector('#hoja').addEventListener('scroll', () => { const v = aLaVista; asomado(); if (aLaVista && !v) pedir(); }, { passive: true });
  pc.addEventListener('transitionend', e => { if (e.target === pc) ajustar(); });
  /* escritorio.js ubica el PC después de que este archivo parte: si cambia de lugar sin animación, se mide de nuevo */
  new MutationObserver(() => { if (!pc.getAnimations().length) ajustar(); }).observe(pc, { attributes: true, attributeFilter: ['style'] });

  lienzo.addEventListener('webglcontextlost', () => { viva = false; pc.classList.remove('ps1'); lienzo.remove(); });
})();
