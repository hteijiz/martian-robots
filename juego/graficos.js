/* Paleta, letra de 5x7 y sprites, todo dibujado por código. */
(function () {
  'use strict';
  const C = {
    abismo: '#1b1030', ciruela: '#3a1b4a', sombra: '#5a2038', oxido: '#8f3230', rojo: '#b8452f',
    naranja: '#d9683a', arena: '#f2b66b', hueso: '#fbe9c6', teal: '#2fb5a0', cian: '#9ff5e4',
    azul: '#4a7be8', alarma: '#ff4d8d', gris: '#8b7a9e'
  };

  // Cada letra son 5 columnas en hexadecimal; el bit 0 es la fila de arriba.
  const F = {
    '!':'00005F0000','"':'0007000700','%':'2313086462',"'":'0005030000','(':'001C224100',')':'0041221C00',
    '+':'08083E0808',',':'0050300000','-':'0808080808','.':'0060600000','/':'2010080402',
    0:'3E5149453E',1:'00427F4000',2:'4261514946',3:'2141454B31',4:'1814127F10',5:'2745454539',
    6:'3C4A494930',7:'0171090503',8:'3649494936',9:'064949291E',':':'0036360000','=':'1414141414','?':'0201510906',
    A:'7E1111117E',B:'7F49494936',C:'3E41414122',D:'7F4141221C',E:'7F49494941',F:'7F09090901',G:'3E4149497A',
    H:'7F0808087F',I:'00417F4100',J:'2040413F01',K:'7F08142241',L:'7F40404040',M:'7F020C027F',N:'7F0408107F',
    O:'3E4141413E',P:'7F09090906',Q:'3E4151215E',R:'7F09192946',S:'4649494931',T:'01017F0101',U:'3F4040403F',
    V:'1F2040201F',W:'3F4038403F',X:'6314081463',Y:'0708700807',Z:'6151494543',
    '¡':'00007D0000','¿':'3048454020','←':'081C2A0808','→':'08082A1C08','↑':'04027F0204','↓':'10207F2010','_':'4040404040'
  };
  const ACENTOS = { 'Á':'A', 'É':'E', 'Í':'I', 'Ó':'O', 'Ú':'U', 'Ñ':'N' };
  const GLIFOS = {};
  function armar(hex) {
    const px = [];
    for (let c = 0; c < 5; c++) {
      const b = parseInt(hex.substr(c * 2, 2), 16);
      for (let f = 0; f < 7; f++) if (b >> f & 1) px.push([c, f]);
    }
    return px;
  }
  for (const k in F) GLIFOS[k] = armar(F[k]);
  for (const k in ACENTOS) {
    GLIFOS[k] = GLIFOS[ACENTOS[k]].concat(k === 'Ñ' ? [[1, -2], [2, -2], [3, -2]] : [[3, -3], [2, -2]]);
  }

  function texto(g, s, x, y, color, op) {
    const { alin = 'izq', esc = 1 } = op || {};
    s = String(s).toUpperCase();
    const ancho = (s.length * 6 - 1) * esc;
    if (alin === 'centro') x = Math.round(x - ancho / 2);
    else if (alin === 'der') x -= ancho;
    g.fillStyle = color;
    for (const ch of s) {
      const px = GLIFOS[ch];
      if (px) for (const [c, f] of px) g.fillRect(x + c * esc, y + f * esc, esc, esc);
      x += 6 * esc;
    }
  }

  const TINTAS = {
    k: C.abismo, b: C.hueso, w: C.ciruela, t: C.cian, g: C.gris, y: C.naranja, a: C.arena,
    m: C.alarma, z: C.azul, c: C.cian, C: C.teal, r: C.rojo
  };
  function sprite(filas, tintas) {
    const mapa = Object.assign({}, TINTAS, tintas);
    const cv = document.createElement('canvas');
    cv.width = Math.max(...filas.map(f => f.length));
    cv.height = filas.length;
    const g = cv.getContext('2d');
    filas.forEach((fila, y) => [...fila].forEach((ch, x) => {
      if (mapa[ch]) { g.fillStyle = mapa[ch]; g.fillRect(x, y, 1, 1); }
    }));
    return cv;
  }
  const espejo = filas => filas.map(f => f + [...f].reverse().join(''));
  const voltear = filas => filas.map(f => [...f].reverse().join(''));

  const CUERPO = ['kkgbbbbb', 'kgkbbyyb', 'kgkbbbbb', '.kkkkkkk', '.kggkggk', '.kggkggk', '..kk.kk.'];
  const frente = ['.......t', '.......k', '..kkkkkk', '.kbbbbbb', '.kbwwwww', '.kbwttww', '.kbwttww', '.kbbbbbb', '..kkkkkk'].concat(CUERPO);
  const espalda = ['.......t', '.......k', '..kkkkkk', '.kbbbbbb', '.kbbbbbb', '.kbbgggg', '.kbbbbbb', '.kbbgggg', '..kkkkkk',
    'kkgbbbbb', 'kgkbgggg', 'kgkbbbbb', '.kkkkkkk', '.kggkggk', '.kggkggk', '..kk.kk.'];
  const lado = [
    '.....t..........', '.....k..........', '...kkkkkkkkk....', '..kbbbbbbbbbk...', '..kbbbbwwwwwwk..', '..kbbbbwwttwwk..',
    '..kbbbbwwttwwk..', '..kbbbbbbbbbk...', '...kkkkkkkkk....', '...kbbbbbbbk....', '...kbbgggggkk...', '...kbbbbbbbk....',
    '..kkkkkkkkkkk...', '.kggkggkggkggk..', '.kggkggkggkggk..', '..kk.kk.kk.kk...'
  ];
  const marcianoA = ['..k.....', '.kmk.kkk', '..kmkmmm', '..kmmmmm', '.kmmmmmm', 'kmmbbmmm', 'kmmbkmmm', 'kmmmmmmm', 'kmmmkkkk',
    '.kmmmmmm', '..kmmmmm', '..kmmkmm', '.kmmk.km', '.kkk..kk'];
  const marcianoB = marcianoA.slice(0, 11).concat(['.kmmkkmm', 'kmmk..km', 'kkk...kk']);

  const SPR = {
    robot: [sprite(espejo(espalda)), sprite(lado), sprite(espejo(frente)), sprite(voltear(lado))], // N E S W
    patrulla: [sprite(espejo(marcianoA)), sprite(espejo(marcianoB))],
    cazador: [sprite(espejo(marcianoA), { m: C.azul }), sprite(espejo(marcianoB), { m: C.azul })],
    muestra: sprite(espejo(['....k', '...kc', '..kcc', '.kccc', 'kcccb', 'kCccb', 'kCCcc', '.kCCc', '..kCC', '...kC', '....k'])),
    roca: sprite([
      '......kkkkk.......', '....kkaaaaakk.....', '...kaaaaaaaaykk...', '..kaaaaaaayyyyrk..', '..kaaaaayyyyyyrk..', '.kaaaayyyyyyyrrrk.',
      '.kaayyyyyyryyrrrk.', '.kyyyyyyyrrrrrrrk.', 'kyyyyyyrrrrrrrrrrk', 'kyyryyrrrrrrrrrrrk', 'krrrrrrrrrrrrrrrrk', '.kkkkkkkkkkkkkkkk.'
    ]),
    mini: sprite(['..kkkkk..', '.kbbbbbk.', '.kbwtwbk.', '.kbbbbbk.', '..kkkkk..', '.kgkgkgk.', '..k.k.k..'])
  };

  window.Graficos = { C, SPR, texto };
})();
