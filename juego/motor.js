/*
 * Motor de Martian Robots: reglas puras, sin pantalla ni sonido.
 * Es la traducción de HT.Martian.Robots.Core (rama dev):
 *   Enviroment -> Mundo, MoveForward/TurnLeft/TurnRightCommand -> ejecutar(),
 *   RobotService + TextFileService -> correrPrograma().
 * Funciona en el navegador (window.Motor) y en Node (require).
 */
(function (raiz, fabrica) {
  if (typeof module === 'object' && module.exports) module.exports = fabrica();
  else raiz.Motor = fabrica();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const ORIENTACIONES = ['N', 'E', 'S', 'W'];
  const DX = [0, 1, 0, -1];
  const DY = [1, 0, -1, 0];
  const MAX_INSTRUCCIONES = 100; // mismo límite que RobotService

  // Duraciones en ticks (60 por segundo)
  const T_AVANCE = 14, T_GIRO = 9, T_PATRULLA = 32, T_CAZADOR = 40;
  const T_PROTEGIDO = 100, MAX_COLA = 12;
  const BONUS_INICIAL = 3000;

  class Mundo {
    /** maxX y maxY son la esquina superior derecha, como en data.txt. */
    constructor(maxX, maxY) {
      this.maxX = maxX;
      this.maxY = maxY;
      this.rocas = new Set();
      this.crateres = new Set();
      this.rastros = new Set();
    }
    contiene(x, y) { return x >= 0 && y >= 0 && x <= this.maxX && y <= this.maxY; }
    esVacio(x, y) { return !this.contiene(x, y) || this.crateres.has(x + ',' + y); }
    esRoca(x, y) { return this.rocas.has(x + ',' + y); }
    tieneRastro(x, y) { return this.rastros.has(x + ',' + y); }
  }

  /** Ejecuta una instrucción y devuelve qué pasó. */
  function ejecutar(robot, instruccion, mundo) {
    if (instruccion === 'L') { robot.d = (robot.d + 3) % 4; return 'giro'; }
    if (instruccion === 'R') { robot.d = (robot.d + 1) % 4; return 'giro'; }
    if (instruccion !== 'F') throw new Error('Instrucción desconocida: ' + instruccion);

    const nx = robot.x + DX[robot.d], ny = robot.y + DY[robot.d];
    if (mundo.esVacio(nx, ny)) {
      // El rastro queda en la última celda pisada y anula cualquier salto desde ahí.
      if (mundo.tieneRastro(robot.x, robot.y)) return 'ignorada';
      mundo.rastros.add(robot.x + ',' + robot.y);
      robot.perdido = true;
      return 'perdido';
    }
    if (mundo.esRoca(nx, ny)) return 'choque';
    robot.x = nx;
    robot.y = ny;
    return 'avance';
  }

  function leerRobot(texto) {
    const [x, y, o] = texto.trim().split(/\s+/);
    return { x: +x, y: +y, d: ORIENTACIONES.indexOf(o), perdido: false };
  }

  function describir(r) {
    return r.x + ' ' + r.y + ' ' + ORIENTACIONES[r.d] + (r.perdido ? ' LOST' : '');
  }

  /** Procesa un archivo con el formato original de Input/data.txt. */
  function correrPrograma(texto) {
    const lineas = texto.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    const [mx, my] = lineas[0].split(/\s+/).map(Number);
    const mundo = new Mundo(mx, my);
    const salida = [];
    for (let i = 1; i + 1 < lineas.length; i += 2) {
      const r = leerRobot(lineas[i]);
      if (lineas[i + 1].length > MAX_INSTRUCCIONES) {
        salida.push(describir(r) + ' TOO MANY INST');
        continue;
      }
      for (const c of lineas[i + 1]) {
        if (r.perdido) break;
        ejecutar(r, c, mundo);
      }
      salida.push(describir(r));
    }
    return salida;
  }

  /** Una partida en curso dentro de un nivel. Avanza de a un tick. */
  class Expedicion {
    constructor(nivel) {
      this.nivel = nivel;
      const filas = nivel.mapa;
      this.mundo = new Mundo(filas[0].length - 1, filas.length - 1);
      this.muestras = new Set();
      this.marcianosInicio = [];
      filas.forEach((fila, i) => {
        const y = filas.length - 1 - i; // la primera fila es el norte
        [...fila].forEach((c, x) => {
          const k = x + ',' + y;
          if (c === '#') this.mundo.rocas.add(k);
          else if (c === 'O') this.mundo.crateres.add(k);
          else if (c === '*') this.muestras.add(k);
          else if (c === 'B') this.capsula = { x, y };
          else if (c === 'h') this.marcianosInicio.push({ tipo: 'patrulla', x, y, d: 1 });
          else if (c === 'v') this.marcianosInicio.push({ tipo: 'patrulla', x, y, d: 2 });
          else if (c === 'c') this.marcianosInicio.push({ tipo: 'cazador', x, y, d: 2 });
        });
      });
      this.total = this.muestras.size;
      this.bonus = BONUS_INICIAL;
      this.enviados = 0;
      this.reloj = 0;
      this.enviarRobot();
    }

    get abierta() { return this.muestras.size === 0; }

    enviarRobot() {
      const r = leerRobot(this.nivel.robots[this.enviados % this.nivel.robots.length]);
      this.enviados++;
      this.robot = Object.assign(r, { px: r.x, py: r.y, pd: r.d, ocupado: 0, dura: 1, accion: '' });
      this.cola = [];
      this.historial = '';
      this.bateria = MAX_INSTRUCCIONES;
      this.protegido = T_PROTEGIDO;
      this.estado = 'activo';
      this.marcianos = this.marcianosInicio.map(m =>
        Object.assign({}, m, { px: m.x, py: m.y, dura: m.tipo === 'cazador' ? T_CAZADOR : T_PATRULLA, espera: 0 }));
      this.marcianos.forEach(m => { m.espera = m.dura; });
    }

    ordenar(c) {
      if (this.estado !== 'activo' || this.cola.length >= MAX_COLA || this.cola.length >= this.bateria) return false;
      this.cola.push(c);
      return true;
    }

    tick() {
      const ev = [];
      if (this.estado !== 'activo') return ev;
      const r = this.robot;
      this.reloj++;
      if (this.protegido > 0) this.protegido--;
      if (this.reloj % 12 === 0 && this.bonus > 0) this.bonus -= 10;

      if (r.ocupado > 0 && --r.ocupado === 0) this.llegar(ev);
      if (this.estado === 'activo' && r.ocupado === 0) {
        if (this.cola.length) this.siguiente(ev);
        else if (this.bateria === 0) this.perder('bateria', ev);
      }
      if (this.estado === 'activo') this.moverMarcianos(ev);
      return ev;
    }

    siguiente(ev) {
      const r = this.robot, c = this.cola.shift();
      r.px = r.x; r.py = r.y; r.pd = r.d;
      this.bateria--;
      this.historial += c;
      const que = ejecutar(r, c, this.mundo);
      r.accion = que;
      r.dura = r.ocupado = que === 'giro' ? T_GIRO : T_AVANCE;
      if (que === 'perdido') { this.perder('caida', ev); return; }
      ev.push({ tipo: que });
    }

    llegar(ev) {
      const r = this.robot, k = r.x + ',' + r.y;
      r.px = r.x; r.py = r.y; r.pd = r.d;
      if (this.muestras.delete(k)) {
        ev.push({ tipo: 'muestra', x: r.x, y: r.y });
        if (this.abierta) ev.push({ tipo: 'abierta' });
      }
      if (this.abierta && r.x === this.capsula.x && r.y === this.capsula.y) {
        this.estado = 'despejado';
        ev.push({ tipo: 'despejado' });
      }
    }

    perder(causa, ev) {
      this.robot.perdido = true;
      this.estado = 'perdido';
      this.causa = causa;
      this.cola = [];
      ev.push({ tipo: 'perdido', causa });
    }

    libre(x, y) { // celdas que un marciano se anima a pisar
      return !this.mundo.esVacio(x, y) && !this.mundo.esRoca(x, y) && !this.mundo.tieneRastro(x, y);
    }

    moverMarcianos(ev) {
      const r = this.robot;
      for (const m of this.marcianos) {
        if (--m.espera <= 0) {
          m.px = m.x; m.py = m.y;
          m.espera = m.dura;
          if (m.tipo === 'cazador') {
            const d = this.rumboHacia(m, r);
            if (d >= 0) { m.d = d; m.x += DX[d]; m.y += DY[d]; }
          } else {
            if (!this.libre(m.x + DX[m.d], m.y + DY[m.d])) m.d = (m.d + 2) % 4;
            if (this.libre(m.x + DX[m.d], m.y + DY[m.d])) { m.x += DX[m.d]; m.y += DY[m.d]; }
          }
        }
        if (this.protegido > 0) continue;
        const juntos = m.x === r.x && m.y === r.y;
        const cruce = r.ocupado > 0 && m.dura - m.espera < T_AVANCE &&
          m.x === r.px && m.y === r.py && m.px === r.x && m.py === r.y;
        if (juntos || cruce) { this.perder('marciano', ev); return; }
      }
    }

    /** Primer paso del camino más corto; -1 si no hay forma de llegar. */
    rumboHacia(m, r) {
      const visto = new Set([m.x + ',' + m.y]);
      let borde = [[m.x, m.y, -1]];
      while (borde.length) {
        const prox = [];
        for (const [x, y, primero] of borde) {
          if (x === r.x && y === r.y) return primero;
          for (let d = 0; d < 4; d++) {
            const nx = x + DX[d], ny = y + DY[d], k = nx + ',' + ny;
            if (visto.has(k) || !this.libre(nx, ny)) continue;
            visto.add(k);
            prox.push([nx, ny, primero < 0 ? d : primero]);
          }
        }
        borde = prox;
      }
      return -1;
    }
  }

  return {
    Mundo, Expedicion, ejecutar, leerRobot, describir, correrPrograma,
    ORIENTACIONES, DX, DY, MAX_INSTRUCCIONES, MAX_COLA, BONUS_INICIAL
  };
});
