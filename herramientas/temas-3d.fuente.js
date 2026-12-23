// Modelos 3D de los temas de temporada para el tren del hype (three.js): el trineo de Navidad y la botella de Año Nuevo.
// El overlay usa public/temas-3d.js, que se arma (en una carpeta aparte, sin tocar el reloj) con:
//   npm i --no-save three@0.187.0 esbuild@0.28
//   npx esbuild herramientas/temas-3d.fuente.js --bundle --minify --format=iife --legal-comments=inline --outfile=public/temas-3d.js
// (three.js va adentro del archivo armado: el reloj sigue sin depender de internet ni de npm).
// Cada lienzo se crea una sola vez y se reutiliza (hype-temas.js): los navegadores aguantan pocos contextos WebGL.
import './trineo-3d.fuente.js';  // window.Trineo3D
import './botella-3d.fuente.js'; // window.Botella3D
