// Funciones comunes de los paneles de módulos. Ojo: api(ruta, método, datos) — al revés que api() de panel.js
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
async function api(path, method = 'GET', body) {
  const r = await fetch(path, { method, headers: body ? { 'Content-Type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined });
  const j = await r.json().catch(() => ({}));
  if (r.status === 401) location.href = '/login';
  if (!r.ok || j.error) throw new Error(j.error || ('Error ' + r.status));
  return j;
}
function nota(id, texto, tipo = '') { const n = $(id); if (!n) return; n.textContent = texto; n.className = 'nota ' + tipo; }
function interruptor(el, on, txtOn = 'Prendido', txtOff = 'Apagado') {
  el.classList.toggle('on', !!on);
  const t = el.querySelector('span:last-child'); if (t) t.textContent = on ? txtOn : txtOff;
}
// Copiar la URL de un overlay
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-copiar]'); if (!b) return;
  navigator.clipboard?.writeText(location.origin + b.dataset.copiar).then(() => { const t = b.textContent; b.textContent = '✔ Copiada'; setTimeout(() => (b.textContent = t), 1200); });
});
// Avisos en vivo del programa (mismo canal que los overlays)
function escucharVivo(alAviso) {
  const es = new (window.EventoVivo || EventSource)('/events?overlay=1');
  es.onmessage = (m) => { try { const { type, payload } = JSON.parse(m.data); alAviso(type, payload); } catch {} };
  return es;
}
