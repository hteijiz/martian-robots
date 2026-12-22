// Ejecutar con: node pruebas.js
const assert = require('assert');
const M = require('./motor.js');
const NIVELES = require('./niveles.js');

let n = 0;
function prueba(nombre, f) { f(); n++; console.log('ok  ' + nombre); }

prueba('Input/data.txt de la rama dev', () => {
  const entrada = '5 3\n1 1 E\nRFRFRFRF\n3 2 N\nFRRFLLFFRRFLL\n0 3 W\nLLFFFRFLFL\n1 1 S\nLFFLFRFF';
  assert.deepStrictEqual(M.correrPrograma(entrada), ['1 1 E', '3 3 N LOST', '4 2 N', '5 2 E']);
});
prueba('el ejemplo clásico del enunciado (usa el rastro)', () => {
  const entrada = '5 3\n1 1 E\nRFRFRFRF\n3 2 N\nFRRFLLFFRRFLL\n0 3 W\nLLFFFLFLFL';
  assert.deepStrictEqual(M.correrPrograma(entrada), ['1 1 E', '3 3 N LOST', '2 3 S']);
});
prueba('el rastro protege la celda en cualquier dirección (esquina)', () => {
  assert.deepStrictEqual(M.correrPrograma('2 2\n2 2 N\nF\n2 2 E\nFFL'), ['2 2 N LOST', '2 2 N']);
});
prueba('más de 100 instrucciones se rechazan', () => {
  assert.deepStrictEqual(M.correrPrograma('5 5\n1 1 N\n' + 'L'.repeat(101)), ['1 1 N TOO MANY INST']);
});
prueba('los marcianos no entran en celdas con rastro', () => {
  const e = new M.Expedicion({ robots: ['0 0 N'], mapa: ['..c..', '*...B'] });
  e.mundo.rastros.add('0,0');
  for (let i = 0; i < 3000; i++) e.tick();
  assert.strictEqual(e.estado, 'activo');
});
prueba('sin rastro, el cazador atrapa a un robot quieto', () => {
  const e = new M.Expedicion({ robots: ['0 0 N'], mapa: ['..c..', '*...B'] });
  for (let i = 0; i < 3000; i++) e.tick();
  assert.strictEqual(e.causa, 'marciano');
});
prueba('quedarse sin batería pierde el robot', () => {
  const e = new M.Expedicion({ robots: ['0 0 N'], mapa: ['.*', '.B'] });
  for (let i = 0; i < 3000; i++) { e.ordenar('L'); e.tick(); }
  assert.strictEqual(e.causa, 'bateria');
});

// Un jugador automático resuelve cada nivel con el motor real, marcianos incluidos.
function copiar(e) {
  const c = Object.create(M.Expedicion.prototype);
  Object.assign(c, e);
  c.robot = { ...e.robot };
  c.marcianos = e.marcianos.map(m => ({ ...m }));
  c.muestras = new Set(e.muestras);
  c.cola = [];
  c.mundo = Object.assign(Object.create(M.Mundo.prototype), e.mundo, { rastros: new Set(e.mundo.rastros) });
  return c;
}
function resolver(e) {
  while (e.estado === 'activo') {
    const faltan = e.muestras.size;
    let borde = [e], meta = null;
    const visto = new Set();
    for (let paso = 0; paso < 60 && !meta && borde.length; paso++) {
      const prox = [];
      for (const s of borde) {
        for (const c of 'FLR') {
          const t = copiar(s);
          t.ordenar(c);
          do t.tick(); while (t.estado === 'activo' && t.robot.ocupado > 0);
          if (t.estado === 'perdido') continue;
          if (t.muestras.size < faltan || t.estado === 'despejado') { meta = t; break; }
          const r = t.robot;
          const k = [r.x, r.y, r.d, ...t.marcianos.map(m => m.x + '.' + m.y)].join();
          if (visto.has(k)) continue;
          visto.add(k);
          prox.push(t);
        }
        if (meta) break;
      }
      borde = prox;
    }
    if (!meta) return null;
    e = meta;
  }
  return e.estado === 'despejado' ? e : null;
}
NIVELES.forEach((nivel, i) => {
  nivel.robots.forEach(inicio => {
    prueba(`nivel ${i + 1} (${nivel.nombre}) se puede ganar desde ${inicio}`, () => {
      const ancho = nivel.mapa[0].length;
      assert(nivel.mapa.every(f => f.length === ancho), 'filas de distinto largo');
      const [x, y] = inicio.split(' ').map(Number);
      assert.strictEqual(nivel.mapa[nivel.mapa.length - 1 - y][x], '.', 'aterriza sobre algo');
      const fin = resolver(new M.Expedicion({ ...nivel, robots: [inicio] }));
      assert(fin, 'sin solución');
      console.log(`      ${fin.historial.length} instrucciones, ${(fin.reloj / 60).toFixed(0)} s, bonus ${fin.bonus}`);
    });
  });
});
console.log(`\n${n} pruebas correctas`);
