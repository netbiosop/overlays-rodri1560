// Una fila de tareas: corren de a una y en orden, aunque alguna falle.
//   const enFila = crearFila();  await enFila(async () => { … });
function crearFila() {
  let ultima = Promise.resolve();
  return (tarea) => { const r = ultima.then(tarea); ultima = r.catch(() => {}); return r; };
}
module.exports = { crearFila };
