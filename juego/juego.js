/* Pantallas, controles, sonido, puntaje y tabla de récords. */
(function () {
  'use strict';
  const { Mundo, Expedicion, ejecutar, leerRobot, describir, ORIENTACIONES, DX, DY, MAX_INSTRUCCIONES, MAX_COLA } = Motor;
  const { C, SPR, texto } = Graficos;
  const cv = document.getElementById('pantalla');
  const g = cv.getContext('2d');
  const W = cv.width, H = cv.height, T = 24; // T: lado de una celda
  const calmo = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- puntaje ---------- */
  const ROBOTS_INICIALES = 3, PUNTOS_MUESTRA = 100, PUNTOS_BATERIA = 10, PUNTOS_SIN_PERDIDAS = 1000;
  const CLAVE = 'martian-robots.puntajes';
  const PREDETERMINADOS = [
    ['ARE', 20000, 5], ['FOB', 16000, 5], ['DEI', 13000, 4], ['VIK', 10500, 4], ['SOJ', 8000, 3],
    ['SPI', 6500, 3], ['OPP', 5000, 2], ['CUR', 3500, 2], ['ZHU', 2000, 1], ['MAR', 1000, 1]
  ].map(([nombre, puntos, nivel]) => ({ nombre, puntos, nivel }));

  function leerTabla() {
    try {
      const t = JSON.parse(localStorage.getItem(CLAVE));
      if (Array.isArray(t) && t.length && t.every(f => typeof f.nombre === 'string' && Number.isFinite(f.puntos))) return t.slice(0, 10);
    } catch (e) { /* sin almacenamiento: se usa la tabla de fábrica */ }
    return PREDETERMINADOS.slice();
  }
  let tabla = leerTabla();
  function guardarTabla() {
    try { localStorage.setItem(CLAVE, JSON.stringify(tabla)); } catch (e) { /* queda solo en memoria */ }
  }
  const entraEnTabla = p => p > 0 && (tabla.length < 10 || p > tabla[tabla.length - 1].puntos);

  /* ---------- sonido ---------- */
  let audio = null, silencio = false;
  function despertarAudio() {
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      if (audio.state === 'suspended') audio.resume();
    } catch (e) { audio = null; }
  }
  function nota(frec, dur, op) {
    if (!audio || silencio) return;
    const { onda = 'square', vol = 0.05, en = 0, hasta = 0 } = op || {};
    const t = audio.currentTime + en, o = audio.createOscillator(), v = audio.createGain();
    o.type = onda;
    o.frequency.setValueAtTime(frec, t);
    if (hasta) o.frequency.exponentialRampToValueAtTime(hasta, t + dur);
    v.gain.setValueAtTime(vol, t);
    v.gain.exponentialRampToValueAtTime(0.0005, t + dur);
    o.connect(v).connect(audio.destination);
    o.start(t);
    o.stop(t + dur);
  }
  const arpegio = (notas, paso, op) => notas.forEach((f, i) => nota(f, paso * 1.6, Object.assign({ en: i * paso }, op)));
  const SONIDO = {
    giro: () => nota(330, 0.05),
    avance: () => nota(196, 0.07, { onda: 'triangle', vol: 0.12 }),
    choque: () => nota(90, 0.12),
    ignorada: () => arpegio([523, 392], 0.06),
    muestra: () => arpegio([659, 880, 1319], 0.05),
    abierta: () => arpegio([523, 659, 784, 1047], 0.09),
    caida: () => nota(700, 0.9, { hasta: 60 }),
    marciano: () => { nota(160, 0.5, { onda: 'sawtooth', hasta: 45, vol: 0.08 }); nota(420, 0.4, { hasta: 70 }); },
    bateria: () => arpegio([330, 262, 196, 131], 0.13),
    despejado: () => arpegio([523, 523, 659, 784, 659, 784, 1047], 0.11),
    empezar: () => arpegio([262, 392, 523, 784], 0.08),
    extra: () => arpegio([784, 988, 1175, 1568], 0.07),
    cuenta: () => nota(880, 0.03, { vol: 0.03 }),
    fin: () => arpegio([392, 370, 349, 330, 262], 0.18),
    menu: () => nota(440, 0.05),
    apuro: () => nota(988, 0.06, { vol: 0.03 })
  };
  const BAJO = [110, 0, 110, 131, 0, 110, 98, 0, 87, 0, 87, 110, 0, 98, 104, 0];

  /* ---------- estado ---------- */
  const J = { pantalla: 'titulo', t: 0, pagina: 0, puntos: 0, nivel: 0, robots: 0, exp: null, pausa: false, carteles: [] };
  function ir(pantalla) { J.pantalla = pantalla; J.t = 0; rotuloOk(); }

  function sumar(p) { J.puntos += p; }
  function empezarPartida() {
    Object.assign(J, { puntos: 0, nivel: 0, robots: ROBOTS_INICIALES, pausa: false });
    SONIDO.empezar();
    cargarNivel(0);
  }
  function cargarNivel(i) {
    J.nivel = i;
    J.exp = new Expedicion(NIVELES[i]);
    J.perdidosNivel = 0;
    J.carteles = [];
    prepararFondo(J.exp.mundo);
    ir('intro');
  }
  function terminar(gano) {
    J.gano = gano;
    if (!gano) SONIDO.fin();
    ir('final');
  }
  function trasFinal() {
    if (entraEnTabla(J.puntos)) {
      J.letras = ['A', 'A', 'A'];
      J.cursor = 0;
      ir('iniciales');
    } else irTitulo(1);
  }
  function anotar() {
    const fila = { nombre: J.letras.join(''), puntos: J.puntos, nivel: J.nivel + 1 };
    tabla.push(fila);
    tabla.sort((a, b) => b.puntos - a.puntos);
    tabla = tabla.slice(0, 10);
    guardarTabla();
    J.nueva = fila;
    SONIDO.extra();
    irTitulo(1);
  }
  function irTitulo(pagina) { J.pagina = pagina; J.exp = null; J.demo = null; ir('titulo'); }

  /* ---------- demostración: el ejemplo del enunciado ---------- */
  const DEMO = [['1 1 E', 'RFRFRFRF'], ['3 2 N', 'FRRFLLFFRRFLL'], ['0 3 W', 'LLFFFLFLFL']];
  function nuevaDemo() {
    return { mundo: new Mundo(5, 3), i: 0, paso: 0, espera: 50, robot: leerRobot(DEMO[0][0]), salida: [], cayendo: 0 };
  }
  function tickDemo(d) {
    if (d.cayendo) d.cayendo++;
    if (--d.espera > 0) return;
    const [, prog] = DEMO[d.i];
    if (d.paso < prog.length && !d.robot.perdido) {
      ejecutar(d.robot, prog[d.paso++], d.mundo);
      if (d.robot.perdido) d.cayendo = 1;
      d.espera = 16;
    } else if (d.salida.length === d.i) {
      d.salida.push(describir(d.robot));
      d.espera = 55;
    } else if (d.i < DEMO.length - 1) {
      d.i++;
      d.paso = 0;
      d.cayendo = 0;
      d.robot = leerRobot(DEMO[d.i][0]);
      d.espera = 30;
    }
  }

  /* ---------- un tick de juego ---------- */
  function tick() {
    if (J.pausa) return;
    J.t++;
    J.carteles = J.carteles.filter(c => ++c.t < 50);
    if (J.pantalla === 'titulo') {
      if (!J.demo) J.demo = nuevaDemo();
      if (J.pagina === 0) tickDemo(J.demo);
      if (J.t > [1150, 540, 720][J.pagina]) { J.pagina = (J.pagina + 1) % 3; J.t = 0; J.demo = null; J.nueva = null; }
    } else if (J.pantalla === 'intro') {
      if (J.t > 210) ir('jugando');
    } else if (J.pantalla === 'jugando') tickJuego();
    else if (J.pantalla === 'perdido') {
      if (J.t > 135) {
        if (J.robots > 0) { J.exp.enviarRobot(); ir('jugando'); }
        else terminar(false);
      }
    } else if (J.pantalla === 'despejado') tickDespejado();
    else if (J.pantalla === 'final' && J.t > 480) trasFinal();
  }

  function tickJuego() {
    const e = J.exp;
    // Mantener una flecha apretada repite la orden, sin llenar la cola.
    if (apretada && ++apretadaT > 16 && e.cola.length === 0 && e.robot.ocupado <= 2) e.ordenar(LETRA[apretada]);
    for (const ev of e.tick()) {
      if (ev.tipo === 'perdido') {
        SONIDO[ev.causa]();
        J.robots--;
        J.perdidosNivel++;
        apretada = null;
        ir('perdido');
        return;
      }
      if (SONIDO[ev.tipo]) SONIDO[ev.tipo]();
      if (ev.tipo === 'muestra') {
        const p = PUNTOS_MUESTRA * (J.nivel + 1);
        sumar(p);
        J.carteles.push({ x: ev.x, y: ev.y, s: '+' + p, t: 0 });
      } else if (ev.tipo === 'ignorada') J.carteles.push({ x: e.robot.x, y: e.robot.y, s: 'RASTRO', t: 0 });
      else if (ev.tipo === 'despejado') {
        apretada = null;
        J.cuenta = [
          { n: 'BONUS DE TIEMPO', v: e.bonus },
          { n: 'BATERÍA ' + e.bateria + ' X ' + PUNTOS_BATERIA, v: e.bateria * PUNTOS_BATERIA }
        ];
        if (!J.perdidosNivel) J.cuenta.push({ n: 'NINGÚN ROBOT PERDIDO', v: PUNTOS_SIN_PERDIDAS });
        J.cuenta.forEach(c => sumar(c.v));
        J.robots++;
        ir('despejado');
        return;
      }
    }
    if (e.reloj % 11 === 0) {
      const f = BAJO[(e.reloj / 11) % BAJO.length];
      if (f) nota(f * (e.abierta ? 1.5 : 1), 0.13, { onda: 'triangle', vol: 0.07 });
    }
    if (e.bateria <= 15 && e.reloj % 45 === 0) SONIDO.apuro();
  }

  function tickDespejado() {
    if (J.t > 40 && (J.t - 40) % 30 === 0 && (J.t - 40) / 30 <= J.cuenta.length) SONIDO.cuenta();
    if (J.t === 40 + 30 * (J.cuenta.length + 1)) SONIDO.extra();
    if (J.t > 330) seguirNivel();
  }
  function seguirNivel() {
    if (J.nivel + 1 < NIVELES.length) cargarNivel(J.nivel + 1);
    else terminar(true);
  }

  /* ---------- controles ---------- */
  const LETRA = { izq: 'L', der: 'R', arriba: 'F' };
  let apretada = null, apretadaT = 0;
  const TECLAS = {
    ArrowLeft: 'izq', ArrowRight: 'der', ArrowUp: 'arriba', ArrowDown: 'abajo', Enter: 'ok', ' ': 'ok',
    a: 'izq', d: 'der', w: 'arriba', s: 'abajo', l: 'izq', r: 'der', f: 'arriba',
    p: 'pausa', Escape: 'salir', m: 'sonido', Backspace: 'abajo'
  };

  function pulsar(b) {
    despertarAudio();
    if (b === 'sonido') { silencio = !silencio; return; }
    if (J.pausa) {
      if (b === 'salir') { J.pausa = false; irTitulo(0); }
      else if (b === 'pausa' || b === 'ok') J.pausa = false;
      return;
    }
    switch (J.pantalla) {
      case 'titulo':
        if (b === 'ok') empezarPartida();
        else if (b === 'izq' || b === 'der') {
          J.pagina = (J.pagina + (b === 'der' ? 1 : 2)) % 3;
          J.t = 0; J.demo = null; J.nueva = null;
          SONIDO.menu();
        }
        break;
      case 'intro':
        if (b === 'ok' && J.t > 15) ir('jugando');
        break;
      case 'jugando':
        if (LETRA[b]) { J.exp.ordenar(LETRA[b]); apretada = b; apretadaT = 0; }
        else if (b === 'abajo') J.exp.cola = [];
        // sigue abajo
      case 'perdido':
        if (b === 'pausa' || b === 'salir') { J.pausa = true; apretada = null; }
        break;
      case 'despejado':
        if (b === 'ok' && J.t > 60) seguirNivel();
        break;
      case 'final':
        if (b === 'ok' && J.t > 60) trasFinal();
        break;
      case 'iniciales': {
        const n = J.letras[J.cursor].charCodeAt(0) - 65;
        if (b === 'arriba') J.letras[J.cursor] = String.fromCharCode(65 + (n + 1) % 26);
        else if (b === 'abajo') J.letras[J.cursor] = String.fromCharCode(65 + (n + 25) % 26);
        else if (b === 'izq') J.cursor = Math.max(0, J.cursor - 1);
        else if (b === 'der') J.cursor = Math.min(2, J.cursor + 1);
        else if (b === 'ok') { if (J.t > 20) anotar(); return; }
        SONIDO.menu();
      }
    }
  }
  const soltar = b => { if (apretada === b) apretada = null; };

  addEventListener('keydown', ev => {
    if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
    if (ev.target.tagName === 'BUTTON' && (ev.key === 'Enter' || ev.key === ' ')) return;
    if (J.pantalla === 'iniciales' && !J.pausa) {
      if (/^[a-z]$/i.test(ev.key)) {
        J.letras[J.cursor] = ev.key.toUpperCase();
        J.cursor = Math.min(2, J.cursor + 1);
        SONIDO.menu();
        ev.preventDefault();
        return;
      }
      if (ev.key === 'Backspace') { J.cursor = Math.max(0, J.cursor - 1); ev.preventDefault(); return; }
      if (ev.repeat && ev.key === 'Enter') return;
    } else if (ev.repeat) { if (TECLAS[ev.key]) ev.preventDefault(); return; }
    const b = TECLAS[ev.key.length === 1 ? ev.key.toLowerCase() : ev.key];
    if (b) { ev.preventDefault(); pulsar(b); }
  });
  addEventListener('keyup', ev => soltar(TECLAS[ev.key.length === 1 ? ev.key.toLowerCase() : ev.key]));
  addEventListener('blur', () => {
    apretada = null;
    if (J.pantalla === 'jugando') J.pausa = true;
  });

  const botones = [...document.querySelectorAll('#mandos button')];
  const botonOk = botones.find(b => b.dataset.tecla === 'ok');
  botones.forEach(b => {
    b.addEventListener('pointerdown', ev => { ev.preventDefault(); pulsar(b.dataset.tecla); });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(n => b.addEventListener(n, () => soltar(b.dataset.tecla)));
    b.addEventListener('click', ev => { if (ev.detail === 0) { pulsar(b.dataset.tecla); soltar(b.dataset.tecla); } }); // teclado
  });
  function rotuloOk() {
    botonOk.textContent = { titulo: 'Empezar', iniciales: 'Anotar' }[J.pantalla] || 'Seguir';
  }
  cv.addEventListener('pointerdown', () => { if (J.pantalla === 'titulo' || J.pausa) pulsar('ok'); });

  /* ---------- dibujo del terreno ---------- */
  let fondo = null, OX = 0, OY = 0;
  const azar = (x, y, n) => { // ruido fijo por celda, para que el suelo no titile
    const s = Math.sin(x * 127.1 + y * 311.7 + n * 74.7) * 43758.5453;
    return s - Math.floor(s);
  };
  const estrellas = Array.from({ length: 70 }, (_, i) => ({ x: azar(i, 1, 1) * W, y: azar(i, 2, 2) * H, v: 0.02 + azar(i, 3, 3) * 0.06 }));

  function prepararFondo(m) {
    const an = (m.maxX + 1) * T, al = (m.maxY + 1) * T;
    OX = Math.round((W - an) / 2);
    OY = 27 + Math.round((213 - al - 14) / 2);
    fondo = pintarTerreno(m);
  }
  function pintarTerreno(m) {
    const an = (m.maxX + 1) * T, al = (m.maxY + 1) * T, c = document.createElement('canvas');
    c.width = an;
    c.height = al + 14;
    const q = c.getContext('2d');
    // Acantilado del borde sur
    q.fillStyle = C.oxido; q.fillRect(0, al, an, 6);
    for (let x = 0; x < an; x += 4) {
      q.fillStyle = C.oxido; q.fillRect(x, al, 4, 5 + Math.floor(azar(x, 0, 5) * 6));
      q.fillStyle = C.sombra; q.fillRect(x, al + 4 + Math.floor(azar(x, 1, 6) * 4), 4, 3);
    }
    for (let y = 0; y <= m.maxY; y++) for (let x = 0; x <= m.maxX; x++) {
      const px = x * T, py = (m.maxY - y) * T;
      q.fillStyle = (x + y) % 2 ? C.rojo : '#c24e33';
      q.fillRect(px, py, T, T);
      for (let i = 0; i < 5; i++) {
        q.fillStyle = i < 3 ? C.oxido : C.naranja;
        q.fillRect(px + Math.floor(azar(x, y, i) * 22), py + Math.floor(azar(x, y, i + 9) * 22), i % 2 ? 2 : 1, 1);
      }
      if (m.crateres.has(x + ',' + y)) {
        const e = [6, 3, 2, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 2, 3, 6]; // contorno redondeado
        e.forEach((s, f) => {
          q.fillStyle = C.arena; q.fillRect(px + 1 + s, py + 2 + f, 22 - 2 * s, 1);
        });
        e.slice(1, -1).forEach((s, f) => {
          q.fillStyle = f < 6 ? C.sombra : C.abismo; q.fillRect(px + 3 + s, py + 3 + f, 18 - 2 * s, 1);
        });
      } else if (m.rocas.has(x + ',' + y)) q.drawImage(SPR.roca, px + 3, py + 6);
    }
    // Filo iluminado: marca con claridad dónde termina el mundo
    q.fillStyle = C.arena;
    q.fillRect(0, 0, an, 1); q.fillRect(0, 0, 1, al); q.fillRect(an - 1, 0, 1, al); q.fillRect(0, al - 1, an, 1);
    return c;
  }

  function dibujarCielo() {
    g.fillStyle = C.abismo;
    g.fillRect(0, 0, W, H);
    for (const s of estrellas) {
      if (!calmo) s.y = (s.y + s.v) % H;
      g.fillStyle = s.v > 0.055 ? C.gris : C.ciruela;
      g.fillRect(Math.floor(s.x), Math.floor(s.y), 1, 1);
    }
  }
  const pantX = x => OX + x * T, pantY = (m, y) => OY + (m.maxY - y) * T;

  function dibujarRastros(m, t) {
    for (const k of m.rastros) {
      const [x, y] = k.split(',').map(Number), px = Math.round(pantX(x)), py = Math.round(pantY(m, y));
      g.fillStyle = C.teal;
      const c = 1 + (Math.floor(t / 14) % 3);
      [[c, c], [23 - c, c], [c, 23 - c], [23 - c, 23 - c]].forEach(([a, b], i) => {
        const sx = i % 2 ? -1 : 1, sy = i > 1 ? -1 : 1;
        g.fillRect(px + a - (sx < 0 ? 5 : 0), py + b, 6, 1);
        g.fillRect(px + a, py + b - (sy < 0 ? 5 : 0), 1, 6);
      });
      g.fillStyle = C.cian;
      g.fillRect(px + 11, py + 11, 2, 2);
      g.fillRect(px + 8, py + 8, 1, 1); g.fillRect(px + 15, py + 8, 1, 1);
      g.fillRect(px + 8, py + 15, 1, 1); g.fillRect(px + 15, py + 15, 1, 1);
    }
  }
  function dibujarFlecha(m, r) { // indica la celda a la que apunta el robot
    const cx = Math.round(pantX(r.x + DX[r.d] * 0.8)) + 12, cy = Math.round(pantY(m, r.y + DY[r.d] * 0.8)) + 12;
    // Primero el contorno oscuro y encima la punta clara
    for (const [color, n, atras] of [[C.abismo, 7, 1], [C.hueso, 5, 0]]) {
      g.fillStyle = color;
      for (let i = 0; i < n; i++) {
        const a = n - i, k = i - atras - 2;
        if (r.d === 0) g.fillRect(cx - a, cy - k, a * 2, 1);
        else if (r.d === 2) g.fillRect(cx - a, cy + k, a * 2, 1);
        else if (r.d === 1) g.fillRect(cx + k, cy - a, 1, a * 2);
        else g.fillRect(cx - k, cy - a, 1, a * 2);
      }
    }
  }
  function dibujarCapsula(m, c, abierta, t) {
    const x = pantX(c.x), y = pantY(m, c.y);
    g.fillStyle = C.abismo; g.fillRect(x + 3, y + 2, 18, 19);
    g.fillStyle = abierta ? C.hueso : C.gris; g.fillRect(x + 4, y + 3, 16, 17);
    g.fillStyle = C.ciruela; g.fillRect(x + 7, y + 7, 10, 13);
    if (abierta) {
      g.fillStyle = Math.floor(t / 12) % 2 ? C.cian : C.teal; g.fillRect(x + 8, y + 8, 8, 12);
      g.fillStyle = C.hueso; for (let i = 0; i < 4; i++) g.fillRect(x + 8 + i, y + 11 + i, 8 - 2 * i, 1);
    } else {
      g.fillStyle = C.alarma; g.fillRect(x + 11, y + 11, 2, 4);
    }
    g.fillStyle = C.abismo; g.fillRect(x + 1, y + 20, 5, 2); g.fillRect(x + 18, y + 20, 5, 2);
  }
  function dibujarRobot(m, x, y, d, t, cayendo) {
    const px = pantX(x) + 4, py = pantY(m, y) + 2;
    if (!cayendo) {
      g.fillStyle = C.sombra; g.fillRect(Math.round(px) + 1, Math.round(py) + 15, 14, 3);
      g.drawImage(SPR.robot[d], Math.round(px), Math.round(py));
      return;
    }
    const k = Math.min(1, t / 70), s = Math.round(16 * (1 - k));
    if (s < 1) return;
    const avance = Math.min(1, t / 12);
    const cx = px + 8 + DX[d] * T * avance, cy = py + 8 - DY[d] * T * avance + (calmo ? 0 : k * k * 20);
    g.drawImage(SPR.robot[(d + (calmo ? 0 : Math.floor(t / 8))) % 4], Math.round(cx - s / 2), Math.round(cy - s / 2), s, s);
  }

  /* ---------- tormenta ---------- */
  function fuerzaTormenta(e) { // 0 despejado, 1 cerrado
    const tt = e.nivel.tormenta;
    if (!tt) return 0;
    const s = (e.reloj / 60) % (tt[0] + tt[1]);
    if (s < tt[0]) return 0;
    return Math.min(1, s - tt[0], tt[0] + tt[1] - s);
  }
  function dibujarTormenta(e, x, y, f) {
    const cx = pantX(x) + 12, cy = pantY(e.mundo, y) + 12, an = fondo.width, al = fondo.height - 14, r = 190 - 146 * f;
    const corre = calmo ? 0 : Math.floor(e.reloj / 6);
    for (let py = 0; py < al; py += 4) for (let px = 0; px < an; px += 4) {
      const dx = OX + px + 2 - cx, dy = OY + py + 2 - cy;
      const borde = Math.sqrt(dx * dx + dy * dy) - r;
      if (borde < 0) continue;
      const n = azar((px >> 2) + corre, py >> 2, 3);
      if (borde < 10 && n < 0.5) continue;
      g.fillStyle = n < 0.33 ? C.arena : n < 0.6 ? '#e09250' : C.naranja;
      g.fillRect(OX + px, OY + py, 4, 4);
    }
  }

  /* ---------- pantallas ---------- */
  const num = (n, l) => String(n).padStart(l || 6, '0');

  function dibujarHud(e) {
    g.fillStyle = C.abismo; g.fillRect(0, 0, W, 25);
    texto(g, 'PUNTOS', 8, 4, C.arena);
    texto(g, num(J.puntos), 8, 14, C.hueso);
    texto(g, 'RÉCORD', W / 2, 4, C.arena, { alin: 'centro' });
    texto(g, num(Math.max(tabla[0].puntos, J.puntos)), W / 2, 14, C.hueso, { alin: 'centro' });
    texto(g, 'BONUS', 252, 4, C.arena);
    texto(g, num(e.bonus, 4), 252, 14, C.hueso);
    texto(g, 'NIVEL ' + (J.nivel + 1), W - 8, 4, C.arena, { alin: 'der' });
    const libres = Math.max(0, J.robots - (J.pantalla === 'perdido' ? 0 : 1));
    if (libres > 5) { texto(g, 'X' + libres, W - 8, 14, C.hueso, { alin: 'der' }); g.drawImage(SPR.mini, W - 32, 14); }
    else for (let i = 0; i < libres; i++) g.drawImage(SPR.mini, W - 17 - i * 11, 14);

    // Consola: cola de instrucciones, batería y telemetría con el formato original
    const y = 243;
    g.fillStyle = C.ciruela; g.fillRect(0, y - 3, W, 1);
    g.fillStyle = C.abismo; g.fillRect(0, y - 2, W, H - y + 2);
    const pasadas = e.historial.slice(-9);
    texto(g, 'ÓRDENES', 8, y + 6, C.arena);
    texto(g, pasadas, 114, y + 6, C.gris, { alin: 'der' });
    const actual = e.cola.length ? e.cola.join('') : '';
    for (let i = 0; i < MAX_COLA; i++) {
      g.fillStyle = C.ciruela; g.fillRect(122 + i * 11, y + 14, 8, 1);
      if (actual[i]) texto(g, actual[i], 123 + i * 11, y + 5, i ? C.hueso : C.cian);
    }
    texto(g, describir(e.robot), W - 8, y + 6, e.robot.perdido ? C.alarma : C.cian, { alin: 'der' });
    texto(g, 'BATERÍA', 8, y + 24, C.arena);
    const poca = e.bateria <= 20;
    for (let i = 0; i < 50; i++) {
      g.fillStyle = i * 2 < e.bateria ? (poca ? C.alarma : C.teal) : C.ciruela;
      g.fillRect(58 + i * 5, y + 23, 4, 9);
    }
    texto(g, e.bateria, 314, y + 24, poca ? C.alarma : C.hueso);
    g.drawImage(SPR.muestra, W - 47, y + 22);
    texto(g, (e.total - e.muestras.size) + '/' + e.total, W - 8, y + 24, C.hueso, { alin: 'der' });
  }

  function dibujarNivel() {
    const e = J.exp, m = e.mundo, r = e.robot, t = J.t;
    const cayendo = J.pantalla === 'perdido' && e.causa === 'caida';
    dibujarCielo();
    g.save();
    if (J.pantalla === 'perdido' && t < 14 && !calmo) g.translate(t % 4 < 2 ? 2 : -2, 0);
    g.drawImage(fondo, OX, OY);
    let x = r.x, y = r.y;
    if (r.ocupado > 0 && !r.perdido) {
      const k = r.ocupado / r.dura;
      x += (r.px - r.x) * k; y += (r.py - r.y) * k;
      if (r.accion === 'choque' || r.accion === 'ignorada') {
        const golpe = Math.sin(k * Math.PI) * 0.18;
        x += DX[r.d] * golpe; y += DY[r.d] * golpe;
      }
    }
    dibujarCapsula(m, e.capsula, e.abierta, e.reloj);
    const f = J.pantalla === 'jugando' || J.pantalla === 'perdido' ? fuerzaTormenta(e) : 0;
    for (const c of e.marcianos) {
      const k = Math.max(0, 1 - (c.dura - c.espera) / 16);
      const mx = c.x + (c.px - c.x) * k, my = c.y + (c.py - c.y) * k;
      g.drawImage(SPR[c.tipo][Math.floor(e.reloj / 12) % 2], Math.round(pantX(mx)) + 4, Math.round(pantY(m, my)) + 5);
    }
    if (f > 0) dibujarTormenta(e, x, y, f);
    dibujarRastros(m, e.reloj + t);
    for (const k of e.muestras) {
      const [sx, sy] = k.split(',').map(Number);
      g.drawImage(SPR.muestra, pantX(sx) + 7, pantY(m, sy) + 6 + (calmo ? 0 : Math.floor(e.reloj / 20 + sx) % 2));
    }
    if (f > 0 && e.abierta) dibujarCapsula(m, e.capsula, true, e.reloj);

    if (J.pantalla === 'jugando' && !r.ocupado) dibujarFlecha(m, r);
    const titila = e.protegido > 0 && J.pantalla === 'jugando' && Math.floor(e.reloj / 5) % 2;
    if (J.pantalla === 'perdido' && !cayendo) {
      if (e.causa === 'bateria') dibujarRobot(m, r.x, r.y, r.d, 0, false);
      else explosion(pantX(r.x) + 12, pantY(m, r.y) + 12, t);
    } else if (!titila && J.pantalla !== 'despejado') dibujarRobot(m, x, y, r.d, t, cayendo);

    for (const c of J.carteles) {
      const px = Math.max(20, Math.min(W - 20, pantX(c.x) + 12)), py = pantY(m, c.y) - 4 - Math.floor(c.t / 4);
      texto(g, c.s, px + 1, py + 1, C.abismo, { alin: 'centro' });
      texto(g, c.s, px, py, C.cian, { alin: 'centro' });
    }
    g.restore();
    dibujarHud(e);

    if (J.pantalla === 'perdido' && t > 40) {
      cartel([
        [describir(r), C.alarma, 2],
        [{ caida: 'DEJÓ UN RASTRO QUE PROTEGE ESA CELDA', marciano: 'LO ATRAPÓ UN MARCIANO', bateria: 'SE QUEDÓ SIN BATERÍA' }[e.causa], C.hueso, 1]
      ], pantY(m, r.y) > 125 ? 68 : 200); // lejos del robot, para no tapar la caída
    } else if (J.pantalla === 'intro') {
      const n = NIVELES[J.nivel];
      cartel([['NIVEL ' + (J.nivel + 1), C.arena, 1], [n.nombre, C.hueso, 2]].concat(n.consejo.map(c => [c, C.cian, 1])));
    } else if (J.pantalla === 'despejado') {
      const l = [['NIVEL ' + (J.nivel + 1) + ' COMPLETO', C.hueso, 2]];
      J.cuenta.forEach((c, i) => l.push([t >= 40 + 30 * (i + 1) ? c.n.padEnd(21) + String(c.v).padStart(5) : '', C.arena, 1]));
      l.push([t >= 40 + 30 * (J.cuenta.length + 1) ? '+1 ROBOT' : '', C.cian, 1]);
      cartel(l);
    }
    if (J.pausa) cartel([['PAUSA', C.hueso, 2], ['ENTER SIGUE   ESC SALE AL TÍTULO', C.arena, 1]]);
  }

  function explosion(cx, cy, t) {
    if (t > 40) return;
    for (let i = 0; i < 14; i++) {
      const a = i / 14 * Math.PI * 2, r = t * (0.4 + azar(i, 0, 1) * 0.7), s = t < 20 ? 3 : 2;
      g.fillStyle = [C.hueso, C.alarma, C.arena][i % 3];
      g.fillRect(Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r), s, s);
    }
  }

  function cartel(lineas, centro) {
    const alto = lineas.reduce((s, l) => s + 7 * l[2] + 8, 12);
    const ancho = Math.max(...lineas.map(l => l[0].length * 6 * l[2])) + 28;
    const x = Math.round((W - ancho) / 2);
    let y = Math.round((centro || 132) - alto / 2);
    g.fillStyle = C.abismo; g.fillRect(x, y, ancho, alto);
    g.fillStyle = C.arena; g.fillRect(x, y, ancho, 1);
    g.fillStyle = C.rojo; g.fillRect(x, y + alto, ancho, 3);
    g.fillStyle = C.sombra; g.fillRect(x, y + alto + 3, ancho, 2);
    y += 11;
    for (const [s, color, esc] of lineas) {
      texto(g, s, W / 2, y, color, { alin: 'centro', esc });
      y += 7 * esc + 8;
    }
  }

  /** Letras como mesetas: cara de arena arriba y acantilado de óxido debajo. */
  function logo(s, y, esc) {
    for (let i = 6; i > 0; i--) texto(g, s, W / 2, y + i, i > 3 ? C.sombra : C.rojo, { alin: 'centro', esc });
    texto(g, s, W / 2, y, C.arena, { alin: 'centro', esc });
  }

  let fondoDemo = null;
  function dibujarTitulo() {
    dibujarCielo();
    if (J.pagina === 0) paginaDemo();
    else if (J.pagina === 1) paginaTabla();
    else paginaAyuda();
    if (Math.floor(J.t / 32) % 2 === 0 || calmo) {
      texto(g, document.body.classList.contains('tactil') ? 'TOCA EMPEZAR PARA JUGAR' : 'ENTER PARA JUGAR', W / 2, 262, C.hueso, { alin: 'centro' });
    }
    texto(g, '←', 8, 262, C.gris);
    texto(g, '→', W - 8, 262, C.gris, { alin: 'der' });
    texto(g, silencio ? 'M ACTIVA EL SONIDO' : 'M SILENCIA', W / 2, 276, C.gris, { alin: 'centro' });
  }

  function paginaDemo() {
    logo('MARTIAN', 14, 5);
    logo('ROBOTS', 62, 5);
    const d = J.demo;
    if (!d) return;
    const m = d.mundo, r = d.robot;
    if (!fondoDemo) fondoDemo = pintarTerreno(m);
    OX = 34; OY = 122;
    g.drawImage(fondoDemo, OX, OY);
    dibujarRastros(m, J.t);
    if (r.perdido) dibujarRobot(m, r.x, r.y, r.d, d.cayendo, true);
    else { dibujarFlecha(m, r); dibujarRobot(m, r.x, r.y, r.d, 0, false); }
    const x = 202;
    let y = 124;
    DEMO.forEach(([inicio, prog], i) => {
      if (i > d.i) return;
      texto(g, inicio, x, y, C.arena);
      const n = i < d.i ? prog.length : d.paso;
      texto(g, prog.slice(0, n), x + 42, y, C.gris);
      texto(g, prog.slice(n), x + 42 + n * 6, y, C.hueso);
      if (d.salida[i]) texto(g, '= ' + d.salida[i], x, y + 13, d.salida[i].includes('LOST') ? C.alarma : C.cian);
      y += 36;
    });
  }

  function paginaTabla() {
    texto(g, 'MEJORES PUNTAJES', W / 2, 18, C.arena, { alin: 'centro', esc: 2 });
    texto(g, 'PUESTO', 72, 48, C.gris);
    texto(g, 'PUNTOS', 190, 48, C.gris, { alin: 'der' });
    texto(g, 'NOMBRE', 214, 48, C.gris);
    texto(g, 'NIVEL', 312, 48, C.gris, { alin: 'der' });
    tabla.forEach((f, i) => {
      const y = 66 + i * 18, mia = f === J.nueva;
      const col = mia ? (Math.floor(J.t / 10) % 2 ? C.cian : C.hueso) : [C.arena, C.naranja, C.naranja][i] || C.hueso;
      texto(g, String(i + 1).padStart(2), 84, y, col);
      texto(g, num(f.puntos), 190, y, col, { alin: 'der' });
      texto(g, f.nombre, 223, y, col);
      texto(g, f.nivel || 1, 300, y, col, { alin: 'der' });
    });
  }

  function paginaAyuda() {
    texto(g, 'CÓMO SE JUEGA', W / 2, 18, C.arena, { alin: 'centro', esc: 2 });
    const fila = (y, dibuja, a, b) => { dibuja(y); texto(g, a, 70, y, C.hueso); if (b) texto(g, b, 70, y + 12, C.gris); };
    const teclas = s => y => texto(g, s, 26, y + 1, C.cian, { esc: 1 });
    fila(46, teclas('←  →'), 'GIRAR A IZQUIERDA (L) O DERECHA (R)');
    fila(62, teclas('  ↑'), 'AVANZAR UNA CELDA (F)');
    fila(78, teclas('  ↓'), 'BORRAR LAS ÓRDENES EN ESPERA');
    fila(102, y => g.drawImage(SPR.muestra, 34, y - 2), 'JUNTA TODAS LAS MUESTRAS', 'DESPUÉS ENTRA EN LA CÁPSULA');
    fila(134, y => g.drawImage(SPR.robot[2], 31, y - 1), 'CADA ROBOT ACEPTA 100 ÓRDENES', 'GIRAR TAMBIÉN GASTA BATERÍA');
    fila(166, y => {
      const m = { maxY: 0, rastros: new Set(['0,0']) };
      const a = OX, b = OY;
      OX = 27; OY = y - 5;
      dibujarRastros(m, J.t);
      OX = a; OY = b;
    }, 'SI UN ROBOT CAE, DEJA UN RASTRO', 'DESDE AHÍ YA NO SE CAE NINGÚN OTRO');
    fila(198, y => g.drawImage(SPR.patrulla[Math.floor(J.t / 12) % 2], 31, y), 'LOS MARCIANOS ATRAPAN ROBOTS', 'PERO NO PISAN LOS RASTROS');
    texto(g, 'P PAUSA', W / 2, 236, C.arena, { alin: 'centro' });
  }

  function dibujarFinal() {
    dibujarCielo();
    if (J.gano) {
      logo('¡MISIÓN', 46, 5); logo('CUMPLIDA!', 104, 5);
      texto(g, 'LAS CINCO REGIONES ESTÁN EXPLORADAS', W / 2, 162, C.cian, { alin: 'centro' });
    } else {
      logo('FIN DEL', 46, 5); logo('JUEGO', 104, 5);
      texto(g, 'NO QUEDAN ROBOTS EN ÓRBITA', W / 2, 162, C.cian, { alin: 'centro' });
    }
    texto(g, 'PUNTAJE', W / 2, 188, C.arena, { alin: 'centro' });
    texto(g, num(J.puntos), W / 2, 202, C.hueso, { alin: 'centro', esc: 3 });
    if (J.t > 60) texto(g, 'ENTER PARA SEGUIR', W / 2, 262, C.gris, { alin: 'centro' });
  }

  function dibujarIniciales() {
    dibujarCielo();
    const puesto = tabla.filter(f => f.puntos >= J.puntos).length + 1;
    texto(g, 'ENTRASTE EN LA TABLA', W / 2, 34, C.arena, { alin: 'centro', esc: 2 });
    texto(g, 'PUESTO ' + puesto + '   ' + num(J.puntos) + ' PUNTOS', W / 2, 64, C.hueso, { alin: 'centro' });
    J.letras.forEach((l, i) => {
      const x = 117 + i * 54, activa = i === J.cursor;
      for (let k = 5; activa && k > 0; k--) texto(g, l, x, 112 + k, C.rojo, { esc: 7 });
      texto(g, l, x, 112, activa ? C.arena : C.gris, { esc: 7 });
      if (activa) {
        texto(g, '↑', x + 15, 98, C.cian);
        texto(g, '↓', x + 15, 174, C.cian);
      }
    });
    texto(g, 'ESCRIBE TUS INICIALES O USA LAS FLECHAS', W / 2, 206, C.hueso, { alin: 'centro' });
    texto(g, 'ENTER LAS ANOTA', W / 2, 222, C.gris, { alin: 'centro' });
  }

  function dibujar() {
    if (J.pantalla === 'titulo') dibujarTitulo();
    else if (J.pantalla === 'final') dibujarFinal();
    else if (J.pantalla === 'iniciales') dibujarIniciales();
    else dibujarNivel();
  }

  /* ---------- tamaño y bucle ---------- */
  function ajustar() {
    const tactil = matchMedia('(pointer: coarse)').matches;
    document.body.classList.toggle('tactil', tactil);
    const lado = tactil && innerWidth > innerHeight && innerHeight <= 520;
    const an = innerWidth - (lado ? 210 : 0), al = innerHeight - (tactil && !lado ? 150 : 0);
    let k = Math.min(an / W, al / H) * (devicePixelRatio || 1);
    if (k >= 2) k = Math.floor(k); // píxeles parejos cuando hay lugar
    k /= devicePixelRatio || 1;
    cv.style.width = W * k + 'px';
    cv.style.height = H * k + 'px';
  }
  addEventListener('resize', ajustar);
  ajustar();

  let antes = performance.now(), resto = 0;
  function cuadro(ahora) {
    resto = Math.min(resto + ahora - antes, 100);
    antes = ahora;
    while (resto >= 1000 / 60) { tick(); resto -= 1000 / 60; }
    dibujar();
    requestAnimationFrame(cuadro);
  }
  window.MartianRobots = J; // para inspeccionar desde la consola
  requestAnimationFrame(cuadro);
})();
