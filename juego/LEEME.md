# Martian Robots, versión arcade

Abre `index.html` con doble clic. No necesita instalación, servidor ni internet.

## Controles

| Tecla | Acción |
|---|---|
| ← / → | Girar a la izquierda (`L`) o a la derecha (`R`) |
| ↑ | Avanzar una celda (`F`) |
| ↓ | Borrar las órdenes en espera |
| Enter | Empezar, seguir |
| P o Esc | Pausa |
| M | Silenciar o activar el sonido |

También sirven A, D, W, S y las letras L, R, F. En pantallas táctiles aparecen botones.

## Reglas que vienen del desafío original

- El robot tiene posición y orientación (`3 2 N`) y ejecuta `L`, `R` y `F`.
- Si sale del mapa queda `LOST` y deja un rastro en su última celda. Desde ahí ya no se cae ningún otro robot.
- Cada robot acepta 100 instrucciones como máximo: es su batería.

## Reglas agregadas para el juego

- Hay que juntar todas las muestras y entrar en la cápsula.
- Los cráteres funcionan como el borde. Las rocas solo frenan.
- Los marcianos atrapan robots, pero no pisan celdas con rastro.
- En el nivel 4 una tormenta tapa el terreno por momentos.

## Puntaje

| Logro | Puntos |
|---|---|
| Muestra | 100 × número de nivel |
| Bonus de tiempo | Empieza en 3000 y baja 50 por segundo |
| Batería sobrante | 10 por instrucción |
| Nivel sin perder robots | 1000 |

Se empieza con 3 robots y cada nivel completo suma uno. Los 10 mejores puntajes se guardan en el navegador.

## Archivos

- `motor.js`: reglas, sin pantalla. Traducción de `HT.Martian.Robots.Core` (rama `dev`).
- `niveles.js`: los cinco mapas, en texto. Se editan ahí mismo.
- `graficos.js`: paleta, letra y sprites.
- `juego.js`: pantallas, controles, sonido y puntajes.
- `pruebas.js`: `node pruebas.js` verifica las reglas y que cada nivel se pueda ganar.
