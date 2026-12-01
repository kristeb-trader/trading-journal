// La foto del día con sus placas (25/11/2026). La llama FotoChaumer (NinjaTrader) cuando el día está registrado.
//
//   node scripts/foto/componer.mjs --fecha 2026-11-25 --grafico <png del gráfico> --salida <png final>
//   node scripts/foto/componer.mjs --fecha 2026-11-25 --firma      (solo los datos: ¿registrado? y su huella)
//   … --estilo "fuente=Manrope;fecha=36;entry=42;cifras=40;etiquetas=17;esquinas=0"   (las propiedades de FotoChaumer)
//
// Arriba, la placa con el día («MIÉRCOLES, 25 DE NOVIEMBRE, 2026») y la entrada en su recuadro; en el medio, el gráfico
// de 1 minuto TAL CUAL, píxel a píxel; abajo, la placa con Resultado · Puntos · Contratos · P&L · Setup
// (o Resultado · Motivo, sin operación). El color del resultado: target verde, stop rojo, lo demás gris. Diseño
// aprobado por Kris el 25/11/2026; el 30/11, la versión 2: placas redondeadas y separadas del gráfico por una franja
// negra, con el borde 3D del banner del visor del Journal (el de antes del 25/11), y la de arriba de un solo tono
// (los bocetos, en el chat; sin documento de diseño). El 01/12 se probó una sola placa abajo, con la fecha dentro
// (versión 4), y se volvió a esta (versión 5) el mismo día: la fecha va arriba, como se aprobó, con el fondo negro; la
// foto gana anchura con la ventana de NinjaTrader más ancha (2503 × 1392), no quitando la placa. Los datos salen del Journal y se
// calculan como el banner del visor (`Modal.bannerDia` de js/app.js): si allí cambian, aquí también.
//
// Imprime una línea JSON: { ok, registrada, firma, salida? , error? }. La clave de Supabase, la del PC de NinjaTrader.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const SUPABASE = 'https://jothoslozctflfrnysrx.supabase.co/rest/v1/';
// Las placas van de borde a borde, redondeadas y separadas del gráfico por una franja negra (30/11/2026); debajo, el
// sitio del resplandor de la de abajo.
const PLACA_ARRIBA = 112, PLACA_ABAJO = 100, HUECO = 14, PIE = 22;

// El estilo, desde las propiedades de FotoChaumer (30/11/2026): «--estilo "fuente=Manrope;fecha=36;…"». Lo que no venga,
// por defecto. La letra puede ser de Google Fonts o una instalada en Windows.
// Las cifras y las etiquetas, las del banner del visor del Journal a la escala de la foto (30/11/2026, medidas en el
// Journal a 1440 px: etiqueta 8,96 px, cifra 18,2, setup 14, píldora 11,48, sobre un banner de 1413 × 60; la foto, ×1,63).
const ESTILO_DEF = { fuente: 'Manrope', fecha: 36, entry: 42, cifras: 30, etiquetas: 15, esquinas: 0 };
// Los valores por defecto de antes que NinjaTrader guardó en las propiedades (40 y 17) valen «los del diseño».
const VIEJOS = { cifras: 40, etiquetas: 17 };
const estiloDe = txt => {
  const e = { ...ESTILO_DEF };
  for (const par of String(txt || '').split(';')) {
    const [k, v] = par.split('=').map(x => (x || '').trim());
    if (!(k in e) || !v) continue;
    e[k] = k === 'fuente' ? v.replace(/[^\p{L}\p{N} \-]/gu, '') : Math.max(0, Math.min(200, Number(v) || e[k]));
  }
  for (const k in VIEJOS) if (e[k] === VIEJOS[k]) e[k] = ESTILO_DEF[k];
  return e;
};

const arg = n => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : null; };
const salir = (o, code = 0) => { console.log(JSON.stringify(o)); process.exit(code); };

const fecha = arg('fecha');
if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha || '')) salir({ ok: false, error: 'falta --fecha AAAA-MM-DD' }, 1);

// ── Los datos del día ──────────────────────────────────────────────────────────
const clave = (() => {
  try { return fs.readFileSync(path.join(os.homedir(), 'Documents', 'NinjaTrader 8', 'supabase-service-key.txt'), 'utf8').replace(/^﻿/, '').trim(); }
  catch { return null; }
})();
if (!clave) salir({ ok: false, error: 'sin supabase-service-key.txt' }, 1);
const leer = async ruta => {
  const r = await fetch(SUPABASE + ruta, { headers: { apikey: clave, Authorization: `Bearer ${clave}` } });
  if (!r.ok) throw new Error(`Supabase ${r.status}`);
  return r.json();
};

const DIAS = ['DOMINGO', 'LUNES', 'MARTES', 'MIÉRCOLES', 'JUEVES', 'VIERNES', 'SÁBADO'];
const MESES = ['ENERO', 'FEBRERO', 'MARZO', 'ABRIL', 'MAYO', 'JUNIO', 'JULIO', 'AGOSTO', 'SEPTIEMBRE', 'OCTUBRE', 'NOVIEMBRE', 'DICIEMBRE'];
const titulo = f => { const d = new Date(`${f}T12:00:00`); return `${DIAS[d.getDay()]}, ${d.getDate()} DE ${MESES[d.getMonth()]}, ${d.getFullYear()}`; };
const miles = n => Math.round(Math.abs(n)).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const dinero = n => `${n < 0 ? '−' : '+'}$${miles(n)}`;                                   // fmtDinero de db.js
const puntos = n => `${n < 0 ? '−' : n > 0 ? '+' : ''}${Math.abs(n).toLocaleString('es-ES', { maximumFractionDigits: 2 })}`;

let ses, trades;
try {
  [ses, trades] = await Promise.all([
    leer(`sesiones?sesion_date=eq.${fecha}&select=registrada_at,no_opero,motivo_no_opero,setup,setup_valido_no_tomado`),
    leer(`trades?trade_date=eq.${fecha}&select=entry_time,entry_price,exit_price,market_pos,qty,profit&order=entry_time`),
  ]);
} catch (e) { salir({ ok: false, error: e.message }, 1); }
const s = ses[0] || {};

const D = { dia: titulo(fecha), entry: trades.length ? String(trades[0].entry_time).slice(0, 8) : null };
if (trades.length) {
  // Como `_dayState` y `_puntosDia` de js/app.js.
  const pnl = trades.reduce((n, t) => n + (parseFloat(t.profit) || 0), 0);
  const be = trades.every(t => Math.abs(parseFloat(t.profit) || 0) <= 6);
  D.tono = be ? 'nada' : pnl >= 0 ? 'target' : 'stop';
  D.res = be ? 'B.E.' : pnl >= 0 ? 'TARGET' : 'STOP';
  let pts = null;
  for (const t of trades) {
    const e = parseFloat(t.entry_price), x = parseFloat(t.exit_price);
    if (!isFinite(e) || !isFinite(x)) continue;
    pts = (pts || 0) + (/short|sell/i.test(t.market_pos || '') ? e - x : x - e);
  }
  D.pts = pts == null ? '—' : puntos(Math.round(pts * 100) / 100);
  D.ptsNeg = pts != null && pts < 0;
  D.ct = String(trades.reduce((n, t) => n + (Number(t.qty) || 0), 0) || '—');
  D.pnl = dinero(pnl);
  D.setup = (s.setup || '').trim() || '—';
} else {
  D.tono = 'nada';
  D.res = 'SIN OPERACIÓN';
  D.motivo = s.setup_valido_no_tomado ? 'Setup válido no tomado' : ((s.motivo_no_opero || '').trim() || '—');
}
const E = estiloDe(arg('estilo'));
const DISENO = 5;   // sube al cambiar el diseño: la foto de hoy se rehace sola (las de días ya hechos, no)
// La huella lleva también el estilo: cambiar la letra en NinjaTrader vuelve a armar la foto del día.
const firma = crypto.createHash('sha1').update(JSON.stringify({ D, E, v: DISENO })).digest('hex').slice(0, 16);
const registrada = !!s.registrada_at;
if (process.argv.includes('--firma')) salir({ ok: true, registrada, firma });

const grafico = arg('grafico'), salida = arg('salida');
if (!grafico || !fs.existsSync(grafico) || !salida) salir({ ok: false, error: 'faltan --grafico (que exista) y --salida' }, 1);

// ── La imagen ──────────────────────────────────────────────────────────────────
const require = createRequire(path.join(RAIZ, 'chaumer', '04_Web', 'package.json'));
const puppeteer = require('puppeteer');

const png = fs.readFileSync(grafico);
const W = png.readUInt32BE(16), H = png.readUInt32BE(20);   // el tamaño del PNG, de su cabecera
const ALTO = PLACA_ARRIBA + HUECO + H + HUECO + PLACA_ABAJO + PIE;
const R = E.esquinas > 0 ? E.esquinas : 24, RG = 17;   // «Esquinas» en 0 (lo que guarda NinjaTrader) = las del diseño

// Los colores del banner del visor del Journal (styles.css: --accent / --accent-txt, --red / --red-txt, .mh-box.tone-o).
const TONO = {
  target: { rgb: '29,158,117',  luz: '120,255,209', txt: '#5FE0AA', borde: .6,  luzA: .24 },
  stop:   { rgb: '226,75,74',   luz: '255,163,162', txt: '#FF907B', borde: .6,  luzA: .22 },
  nada:   { rgb: '255,255,255', luz: '255,255,255', txt: '#C9D3CE', borde: .16, luzA: .13 },
}[D.tono];
const esc = x => String(x ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const tonoPts = D.tono === 'nada' ? '' : 'tono';
const abajo = trades.length
  ? `<div class="c"><div class="lbl">Resultado</div><div class="pill">${esc(D.res)}</div></div>
     <div class="c"><div class="lbl">Puntos</div><div class="val ${tonoPts}">${esc(D.pts)}</div></div>
     <div class="c"><div class="lbl">Contratos</div><div class="val">${esc(D.ct)}</div></div>
     <div class="c"><div class="lbl">P&amp;L</div><div class="val ${tonoPts}">${esc(D.pnl)}</div></div>
     <div class="c setup"><div class="lbl">Setup</div><div class="val chica">${esc(D.setup)}</div></div>`
  : `<div class="c"><div class="lbl">Resultado</div><div class="pill">${esc(D.res)}</div></div>
     <div class="c ancho"><div class="lbl">Motivo</div><div class="val chica">${esc(D.motivo)}</div></div>`;

const html = `<!doctype html><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=${encodeURIComponent(E.fuente).replace(/%20/g, '+')}:wght@500;600;700;800&display=swap" rel="stylesheet">
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body { width: ${W}px; height: ${ALTO}px; overflow: hidden; }
  body { font-family: '${E.fuente}', Manrope, 'Segoe UI', sans-serif; color: #EEF6F2; -webkit-font-smoothing: antialiased;
         background: #000; position: relative; }
  /* El relieve del banner del visor (.vs-banner.tone-* de styles.css), ×1,7: filo de luz arriba, canto en sombra abajo
     y el resplandor del color del resultado por debajo. */
  .placa { position: absolute; left: 0; right: 0; display: flex; align-items: stretch; border-radius: ${R}px;
           border: 2.5px solid rgba(${TONO.rgb},${TONO.borde});
           box-shadow: inset 0 1.7px 0 rgba(${TONO.luz},${TONO.luzA}), inset 0 -3.4px 0 rgba(0,0,0,.4), 0 6.8px 0 -1.7px rgba(0,0,0,.85),
                       0 0 0 1.7px rgba(${TONO.rgb},.18), 0 27px 58px -31px rgba(${TONO.rgb},.55); }
  .arriba { top: 0; height: ${PLACA_ARRIBA}px; background: #0A0B0B; }          /* un solo tono, negro (01/12/2026) */
  .arriba h1 { flex: 1; display: flex; align-items: center; justify-content: center; padding-left: 300px;
               font-size: ${E.fecha}px; font-weight: 800; letter-spacing: .06em; white-space: nowrap; }
  .entry { width: 300px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px;
           border-left: 1.7px solid rgba(255,255,255,.07); }
  .lbl { font-size: ${E.etiquetas}px; font-weight: 700; letter-spacing: .09em; text-transform: uppercase; color: #8A9C95; }
  .entry .v { font-size: ${E.entry}px; font-weight: 700; font-variant-numeric: tabular-nums; text-shadow: 0 3.4px 0 rgba(0,0,0,.5); }
  .entry .v.no { font-size: ${Math.round(E.entry * .62)}px; color: #8A9C95; letter-spacing: .1em; text-shadow: none; }
  .graf { position: absolute; left: 0; top: ${PLACA_ARRIBA + HUECO}px; width: ${W}px; height: ${H}px; border-radius: ${RG}px; }
  /* abajo: el .mh-box del Journal, de lo claro a la sombra */
  .abajo { top: ${PLACA_ARRIBA + HUECO + H + HUECO}px; height: ${PLACA_ABAJO}px; padding: 19px 13px;
           background: linear-gradient(180deg, rgba(255,255,255,.07) 0%, rgba(0,0,0,.16) 100%), #0E1110; }
  .abajo .c { flex: 1 1 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6.5px; min-width: 0; line-height: 1.1; }
  .abajo .c + .c { border-left: 1.7px solid rgba(255,255,255,.07); }
  .abajo .c.setup { flex: 1.7 1 0; } .abajo .c.ancho { flex: 5.7 1 0; }
  .val { font-size: ${E.cifras}px; font-weight: 700; font-variant-numeric: tabular-nums; white-space: nowrap; text-shadow: 0 3.4px 0 rgba(0,0,0,.5); }
  .val.chica { font-size: ${Math.round(E.cifras * .77)}px; font-weight: 600; }
  .tono { color: ${TONO.txt}; }
  .pill { padding: 6.5px 19.5px; border-radius: 10px; font-size: ${Math.round(E.cifras * .63)}px; font-weight: 700; white-space: nowrap;
          background: rgba(${TONO.rgb},${D.tono === 'nada' ? .07 : .15}); color: ${TONO.txt}; }
</style>
<body>
  <div class="placa arriba"><h1>${esc(D.dia)}</h1>
    <div class="entry"><div class="lbl">Entry</div>${D.entry ? `<div class="v">${esc(D.entry)}</div>` : '<div class="v no">SIN ENTRADA</div>'}</div></div>
  <img class="graf" src="data:image/png;base64,${png.toString('base64')}">
  <div class="placa abajo">${abajo}</div>
</body>`;

let nav;
try {
  nav = await puppeteer.launch();
  const pag = await nav.newPage();
  await pag.setViewport({ width: W, height: ALTO, deviceScaleFactor: 1 });
  await pag.setContent(html, { waitUntil: 'networkidle0', timeout: 30000 }).catch(() => {});   // sin red: la letra de respaldo
  await pag.evaluate(() => document.fonts.ready);
  await pag.screenshot({ path: salida });
} catch (e) { salir({ ok: false, registrada, firma, error: e.message }, 1); }
finally { if (nav) await nav.close(); }
salir({ ok: true, registrada, firma, salida, ancho: W, alto: ALTO });
