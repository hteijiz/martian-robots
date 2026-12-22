/*
 * Los cinco niveles. La primera fila del mapa es el norte (Y máxima).
 *   .  suelo      #  roca        O  cráter      *  muestra     B  cápsula
 *   h  marciano que patrulla en horizontal      v  en vertical
 *   c  marciano cazador (persigue al robot)
 * robots: posiciones de aterrizaje "X Y orientación", se usan en orden.
 * tormenta: segundos [despejado, con polvo] que se van alternando.
 */
(function (raiz, niveles) {
  if (typeof module === 'object' && module.exports) module.exports = niveles;
  else raiz.NIVELES = niveles;
})(typeof self !== 'undefined' ? self : this, [
  {
    nombre: 'Meseta 5 3',
    consejo: ['Junta las muestras y vuelve a', 'la cápsula. No pises el vacío.'],
    robots: ['1 1 E', '3 2 N', '0 3 W'], // los del data.txt original
    mapa: [
      '..*..*',
      '......',
      '...*..',
      '*....B'
    ]
  },
  {
    nombre: 'Valles Marineris',
    consejo: ['Los cráteres también tragan', 'robots. Las rocas solo frenan.'],
    robots: ['0 0 N', '3 2 E', '1 5 E'],
    mapa: [
      '*......*',
      '..O.#O..',
      '..O..*..',
      '.#...O#.',
      '*..O...*',
      '...O.*.B'
    ]
  },
  {
    nombre: 'Cydonia',
    consejo: ['Hay patrullas marcianas. Nunca', 'pisan una celda con rastro.'],
    robots: ['0 3 N', '9 3 W', '6 0 N'],
    mapa: [
      '*...v....*',
      '.#.....#..',
      '...h....O.',
      '.O..*..#..',
      '......h...',
      '.#..O...#.',
      '*...B....*'
    ]
  },
  {
    nombre: 'Tormenta en Hellas',
    consejo: ['El polvo tapa el terreno.', 'Memoriza dónde están los cráteres.'],
    robots: ['0 0 E', '10 3 W', '1 7 E'],
    tormenta: [6, 7],
    mapa: [
      '*....O....*',
      '..O....#...',
      '.....*..O..',
      '.#..O....h.',
      '...h....#..',
      'O....#.....',
      '..*..O..O.*',
      '...#...B...'
    ]
  },
  {
    nombre: 'Olympus Mons',
    consejo: ['El cazador azul te persigue.', 'Un rastro es un buen refugio.'],
    robots: ['0 4 E', '12 4 W', '3 7 E'],
    mapa: [
      '*.....O.....*',
      '..#..v...#...',
      '.O.....O...h.',
      '....*.#.*....',
      '.#....c....#.',
      '...O...v.O...',
      '..h.......#..',
      '*....OBO....*'
    ]
  }
]);
