// Data access layer — all Supabase queries go here
const { createClient } = supabase
const supa = createClient(SUPABASE_URL, SUPABASE_KEY)

// Checklist por defecto — usado como fallback si el catálogo aún no existe en
// BD (pre-migración) o si la consulta falla. Las claves = columnas chk_* legado.
const CHECKLIST_DEFAULT = [
  { id: -1, clave: 'chk_cuenta_pa',   fase: 1, texto: 'Cuenta PA activa — verificada visualmente en la plataforma', orden: 1, activo: true },
  { id: -2, clave: 'chk_noticias',    fase: 1, texto: 'Calendario económico verificado (sin noticia roja)',         orden: 2, activo: true },
  { id: -3, clave: 'chk_zonas',       fase: 1, texto: 'Zonas vigentes verificadas',                                 orden: 3, activo: true },
  { id: -4, clave: 'chk_5velas',      fase: 2, texto: 'Máx 5 velas en el impulso de la corrida',                    orden: 1, activo: true },
  { id: -5, clave: 'chk_consecucion', fase: 2, texto: 'Zona marcada con rompimiento + consecución + retroceso',     orden: 2, activo: true },
  { id: -6, clave: 'chk_estructura',  fase: 2, texto: 'Estructura de Impulso + Retroceso + Impulso, fluida',        orden: 3, activo: true },
  { id: -7, clave: 'chk_orden',       fase: 3, texto: 'Orden precolocada a tiempo',                                 orden: 1, activo: true },
]
let _checklistCache = null  // catálogo cacheado tras la primera carga
let _etapasCache = null     // disciplina_etapas, tras la primera carga (fase 5)
let _planDocsCache = null   // plan_documentos para el Coach (fase 6)
let _cuentaPrincipalCache = 'PA-APEX-232411-03'  // fallback histórico hasta leer objetivos

// ── Setups paramétricos (catalogo_setups + catalogo_setup_variantes) ────────
// La FAMILIA del setup ('continuacion'|'reingreso'|…) es la que agrupa las
// reglas de Fase 2. Antes se deducía con startsWith repetido en 5 archivos; ahora
// sale del catálogo, así un setup nuevo solo requiere insertar filas en BD.
let _setupsCache = null     // [{ codigo, nombre, descripcion, orden, activo }]
let _variantesCache = null  // [{ codigo, setup_codigo, nombre, subtipo, direccion }]

// Contadores de la pantalla Otros. { t: instante, datos: {...} }, TTL 5 min.
let _resumenOtros = null
const RESUMEN_OTROS_TTL = 5 * 60 * 1000

// Fallback por prefijo: solo se usa si el catálogo aún no cargó (arranque en
// frío o sin conexión). Mantiene el comportamiento histórico.
function _setupFamilyFallback(texto) {
  const v = (texto || '').toLowerCase()
  if (v.startsWith('continuacion') || v.startsWith('continuación')) return 'continuacion'
  // Los setups IRI pasaron a Continuación el 18 sep 2026 (D-018) y no queda
  // ninguno en la BD, pero un texto viejo en caché o en un export sigue cayendo
  // donde debe en vez de quedarse sin familia.
  if (v.startsWith('iri')) return 'continuacion'
  if (v.startsWith('reingreso')) return 'reingreso'
  return null
}

// Familia del setup de una sesión. Prioriza el FK `setup_codigo`; si no está
// (sesión vieja o escritura de un cliente que aún no lo manda), resuelve por el
// nombre del catálogo, y como último recurso usa el prefijo.
function setupFamilyOf(sesion) {
  if (!sesion) return null
  const vs = _variantesCache
  if (vs && vs.length) {
    if (sesion.setup_codigo) {
      const v = vs.find(x => x.codigo === sesion.setup_codigo)
      if (v) return v.setup_codigo
    }
    const txt = (sesion.setup || '').trim().toLowerCase()
    if (txt) {
      const v = vs.find(x => (x.nombre || '').trim().toLowerCase() === txt)
      if (v) return v.setup_codigo
    }
  }
  return _setupFamilyFallback(sesion.setup)
}

// Hidrata una sesión: reconstruye s.checklist = { codigo: bool } desde las filas
// de sesion_checklist (modelo relacional) y expone s[codigo] para que el código
// que lee s.chk_zonas (calendario, charts, métricas) siga funcionando sin cambios.
// Fallback: si aún viniera el JSONB viejo (columna sin dropear), también se usa.
function hydrateChecklist(s) {
  if (!s) return s
  if (Array.isArray(s.sesion_checklist)) {
    const chk = {}
    for (const row of s.sesion_checklist) chk[row.regla_codigo] = row.cumplido
    s.checklist = chk
    delete s.sesion_checklist
  }
  if (s.checklist && typeof s.checklist === 'object') Object.assign(s, s.checklist)
  return s
}

// Clasificación del resultado efectivo de un trade (para tasa de acierto y conteos):
//  - break-even (|profit| ≤ 6) → null (no cuenta como acierto ni stop)
//  - resultado 'target'/'stop' explícito manda
//  - cualquier otro (p. ej. 'close'/sin clasificar) se infiere por el signo del P&L:
//    positivo → 'win', negativo → 'loss'
// Mantiene la tasa de acierto coherente con el color del día en el calendario.
function tradeOutcome(t) {
  const p = parseFloat(t.profit) || 0
  if (Math.abs(p) <= 6) return null
  if (t.resultado === 'target') return 'win'
  if (t.resultado === 'stop') return 'loss'
  return p > 0 ? 'win' : 'loss'
}
const isWinTrade = t => tradeOutcome(t) === 'win'
const isLossTrade = t => tradeOutcome(t) === 'loss'

// Puntos de un trade por el movimiento del PRECIO, no por el P&L: es la medida de
// riesgo del proyecto (D-005) y no depende de cuántos contratos se usaron. Por eso
// un mes puede ir en negativo en puntos y en positivo en dinero. null sin precios.
function puntosDeTrade(t) {
  const e = parseFloat(t.entry_price), s = parseFloat(t.exit_price)
  if (isNaN(e) || isNaN(s)) return null
  return t.market_pos === 'Short' ? e - s : s - e
}

// ── Ventana de bloqueo por noticia roja (±5 min) ──────────────────────────
// Minutos del día de una hora 'HH:MM' o 'HH:MM:SS' (ET). null si inválida.
function _minsOfTime(s) {
  const m = /^(\d{1,2}):(\d{2})/.exec(s || '')
  return m ? (+m[1]) * 60 + (+m[2]) : null
}
// ¿La hora de entrada de un trade cae en la ventana ±margen de la noticia?
// entry y hora en el mismo reloj (ET). Soporta varias horas separadas por coma.
function enVentanaNoticia(entryTime, horaNoticia, margen = 5) {
  const e = _minsOfTime(entryTime)
  if (e == null || !horaNoticia) return false
  return String(horaNoticia).split(',').some(h => {
    const n = _minsOfTime(h.trim())
    return n != null && Math.abs(e - n) <= margen
  })
}
// Trades de un día que cayeron dentro de la ventana de la noticia roja de la sesión.
function tradesEnVentanaNoticia(trades, sesion, margen = 5) {
  if (!sesion || !sesion.hora_noticia_roja || !trades) return []
  return trades.filter(t => enVentanaNoticia(t.entry_time, sesion.hora_noticia_roja, margen))
}

// ── Formato de importes ──────────────────────────────────────────────────────
// Los importes se muestran SIN decimales y con separador de miles: 2212 → "2.212".
// Devuelve el valor absoluto redondeado: el signo lo pone quien llama, que suele
// necesitar '+'/'−' propio y una clase de color distinta.
//
// Se agrupa a mano y NO con toLocaleString('es-ES'): en español el estándar CLDR no
// agrupa los números de 4 dígitos (devuelve "2212" y solo agrupa desde "10.000"),
// y aquí se quiere el punto siempre.
function fmtMiles(n) {
  const v = Math.abs(Math.round(parseFloat(n) || 0))
  return String(v).replace(/\B(?=(\d{3})+(?!\d))/g, '.')
}
// Importe con su signo ya puesto: 2212 → "+$2.212" · -1257.66 → "−$1.258"
function fmtDinero(n, { masEnPositivo = true } = {}) {
  const v = parseFloat(n) || 0
  const signo = v < 0 ? '−' : (masEnPositivo ? '+' : '')
  return `${signo}$${fmtMiles(v)}`
}
// Puntos SIN signo, REDONDEADOS al entero y con miles: 40.5 → "41" · 1234.25 →
// "1.234". Kris los pidió sin decimales en los calendarios (30 sep): los cuartos
// (0,25) no le dicen nada al mirar un mes. El dato exacto sigue en la vista del
// día y en Trades. El signo lo pone quien llama.
function fmtPuntos(n) {
  // Redondeo simétrico: −14,5 es 15 en valor absoluto, igual que +14,5.
  return fmtMiles(Math.round(Math.abs(parseFloat(n) || 0)))
}

// ── Fecha local en 'YYYY-MM-DD' ──────────────────────────────────────────────
// NUNCA usar `new Date().toISOString().slice(0,10)` para obtener "hoy":
// `toISOString` convierte a UTC y Colombia va 5 h por detrás, así que a partir
// de las 19:00 locales devuelve YA el día siguiente. El journal se escribe por
// la tarde-noche, justo en esa franja.
//
// Ojo: `new Date('2026-08-18T12:00:00').toISOString()` SÍ es correcto — el ancla
// del mediodía absorbe el desfase (12:00 + 5 h = 17:00 UTC, mismo día) y por eso
// se usa en getWeekKey/mondayOf. Lo que rompe es partir del instante actual.
function isoLocal(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
function hoyISO() { return isoLocal(new Date()) }

// ── Hora Colombia → hora de Nueva York (ET) ─────────────────────────────────
// Los `entry_time` / `exit_time` de `trades` vienen de NinjaTrader en hora de
// COLOMBIA. Todo razonamiento sobre sesión (RTH 09:30–16:00 ET, premercado) y
// toda comparación con una hora ajena tiene que convertirse antes: Colombia no
// tiene horario de verano y Nueva York sí, así que el desfase es de 1 h entre
// marzo y noviembre y de 0 el resto del año. Restar a pelo da 60 min de error.
//
// Vivía en coach.js; se subió aquí el 19 ago, cuando el comparador de Chaumer
// necesitó la misma conversión. Una sola implementación de una regla que ya
// causó 2 bugs (ver `.claude/rules/ninjatrader.md`).
//
// Devuelve 'HH:MM' en ET, o la hora original si no se puede convertir.
function horaEt(hhmmss, fechaISO) {
  if (!hhmmss) return null
  const hhmm = String(hhmmss).slice(0, 5)
  if (!fechaISO) return hhmm
  const d = new Date(`${fechaISO}T${String(hhmmss).slice(0, 8)}-05:00`)  // Colombia = UTC-5 fijo
  if (isNaN(d)) return hhmm
  try {
    return d.toLocaleTimeString('en-GB', {
      timeZone: 'America/New_York', hour: '2-digit', minute: '2-digit', hour12: false,
    })
  } catch (_) { return hhmm }
}

// Diferencia en MINUTOS entre dos 'HH:MM' del mismo día. Positivo = `b` es más
// tarde que `a`. Se usa para el Δ de hora de entrada del comparador, siempre
// sobre horas YA convertidas a ET por las dos partes.
function difMinutos(a, b) {
  if (!a || !b) return null
  const min = h => { const [hh, mm] = String(h).slice(0, 5).split(':').map(Number); return hh * 60 + mm }
  const ma = min(a), mb = min(b)
  return (Number.isFinite(ma) && Number.isFinite(mb)) ? mb - ma : null
}

// ── Rango de un período de dashboard ────────────────────────────────────────
// Mes / Trimestre / Año / Todo, a partir del mes y año que se esté navegando.
// Lo usan Disciplina y el comparador de Chaumer: la aritmética vive aquí para
// que "trimestre" signifique lo mismo en las dos pantallas y un arreglo valga
// para ambas. Cada pantalla mantiene su propio desplegable y su propio estado.
//
// Devuelve { from, to, label } con las fechas en 'YYYY-MM-DD' inclusive.
const MESES_ES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
                  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre']

function rangoPeriodo(period, y, m) {
  if (period === 'all') return { from: '0000-00-00', to: '9999-99-99', label: 'Todo el histórico' }
  if (period === 'year') return { from: `${y}-01-01`, to: `${y}-12-31`, label: `Año ${y}` }
  if (period === 'quarter') {
    const qStart = Math.floor((m - 1) / 3) * 3 + 1
    const endM = qStart + 2
    const from = `${y}-${String(qStart).padStart(2, '0')}-01`
    const to = `${y}-${String(endM).padStart(2, '0')}-${String(new Date(y, endM, 0).getDate()).padStart(2, '0')}`
    return { from, to, label: `Trimestre · ${MESES_ES[qStart - 1]}–${MESES_ES[endM - 1]} ${y}` }
  }
  const from = `${y}-${String(m).padStart(2, '0')}-01`
  const to = `${y}-${String(m).padStart(2, '0')}-${String(new Date(y, m, 0).getDate()).padStart(2, '0')}`
  return { from, to, label: `${MESES_ES[m - 1]} ${y}` }
}

// ── Puntos de un trade ──────────────────────────────────────────────────────
// El resultado en PUNTOS, con signo. Es la unidad con la que se compara contra
// Chaumer: el dinero depende del número de contratos y del multiplicador de la
// cuenta, así que dos operativas idénticas dan importes distintos.
//
// Comprobado contra el trade 107 (18 ago): Short 29546,5 → 29526,5 = 20 puntos;
// 20 pts × 2 contratos MNQ × $2 = $80 bruto − $2,04 de comisión = $77,96, que es
// exactamente el `profit` neto guardado.
function puntosTrade(t) {
  if (!t || t.entry_price == null || t.exit_price == null) return null
  const d = String(t.market_pos).toLowerCase() === 'short'
    ? t.entry_price - t.exit_price
    : t.exit_price - t.entry_price
  return Math.round(d * 100) / 100
}

// ── Imágenes de Cloudinary, optimizadas ─────────────────────────────────────
// La original pesa 150–500 KB (3440×1392 px el gráfico del 03/11/2026). Cloudinary la entrega en WebP/AVIF y al
// ancho con el que se va a ver: 464 KB → 56 KB, unas 8 veces menos. El ancho va por escalones para que la caché
// de Cloudinary y la del navegador sirvan a todas las pantallas. Una URL que no es de Cloudinary, o que ya lleva
// su transformación (la miniatura de la Galería), se devuelve tal cual. `ancho` en píxeles reales; sin él, el de
// la pantalla.
// 240: las miniaturas de la tira de días del visor. Solo se pide a propósito (imgOpt(url, 240)).
const IMG_ESCALONES = [240, 800, 1200, 1600, 2000, 2560]
function imgOpt(url, ancho = null) {
  if (!url || !/res\.cloudinary\.com\/[^/]+\/image\/upload\//.test(url)) return url
  if (/\/upload\/(?!v\d+\/)[a-z]{1,3}_[^/]*\//.test(url)) return url
  const px = ancho || (window.innerWidth || 1600) * (window.devicePixelRatio || 1)
  const w = IMG_ESCALONES.find(e => e >= px) || IMG_ESCALONES.at(-1)
  // q_auto:best (25/11/2026): los gráficos son texto fino (precios, horas, las placas); con q_auto se emborronaba.
  return url.replace('/image/upload/', `/image/upload/f_auto,q_auto:best,w_${w},c_limit/`)
}

// ── Subida a Cloudinary ─────────────────────────────────────────────────────
// Solo la parte de red: quien llama se ocupa de su propio DOM y sus avisos.
// Vive aquí para que el Diario, el comparador de Chaumer y el Backtesting suban
// igual. `carpeta` es opcional: el Backtesting guarda en `backtesting/`.
async function subirACloudinary(file, { carpeta = null } = {}) {
  if (!CLOUDINARY_CLOUD_NAME || !CLOUDINARY_UPLOAD_PRESET) throw new Error('Cloudinary no configurado')
  const fd = new FormData()
  fd.append('file', file)
  fd.append('upload_preset', CLOUDINARY_UPLOAD_PRESET)
  if (carpeta) fd.append('folder', carpeta)
  const res = await fetch(`https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/image/upload`, {
    method: 'POST', body: fd,
  })
  const json = await res.json()
  if (!res.ok || !json.secure_url) throw new Error(json?.error?.message || 'Cloudinary no devolvió una URL')
  return json.secure_url
}

// ── Día hábil: sábados y domingos NUNCA cuentan para estadísticas ────────────
// El mercado no se opera en fin de semana. El calendario solo pinta Lun–Vie, pero
// pueden existir filas de `sesiones` de sábado/domingo: el AddOn de NT8 crea la fila
// al abrir la plataforma (la necesita por la FK de `sesion_checklist`). Sin este
// filtro, esas sesiones fantasma entraban en disciplina y en "días con actividad".
function esDiaHabil(fecha) {
  if (!fecha) return false
  const dow = new Date(`${String(fecha).slice(0, 10)}T12:00:00`).getDay()
  return dow >= 1 && dow <= 5
}
// Set de fechas que tuvieron al menos un trade — señal de operativa real.
function fechasConTrades(trades) {
  return new Set((trades || []).map(t => t.trade_date || t.entry_time?.slice(0, 10)).filter(Boolean))
}

// ── Disciplina: cálculo canónico (compartido por calendario, análisis y dashboard) ──
// Definición única: % de adherencia al checklist, consciente de fase, sin penalizar
// los ítems no registrados (p. ej. reglas nuevas en sesiones previas).
function _discSeConecto(s) { return !s.no_opero || s.se_conecto !== false }
const _discSetupFamily = setupFamilyOf  // fuente única: catálogo de setups
// ¿Ese día hubo operativa real (llegó a la lectura del setup y la ejecución)?
// `no_opero = false` NO basta: es el default de la columna, así que una sesión creada
// por el AddOn al abrir NT8 nace "operada" aunque no se haya dado GO. Se exige señal
// real: trades ese día, o un setup declarado.
// Sin el Set de fechas con trades no se puede afirmar lo contrario, así que se
// mantiene el criterio histórico (`!no_opero`) en vez de alterar el pasado en silencio.
function sesionOpero(s, conTrades) {
  if (!s || s.no_opero) return false
  if (!conTrades) return true
  return conTrades.has(s.sesion_date) || !!(s.setup_codigo || s.setup)
}
// ¿Ese día había noticia roja registrada? La columna la mantiene sincronizada un
// trigger desde `sesion_noticias`, así que sirve como fuente para el contexto.
function _hayNoticia(s) { return !!(s && s.hora_noticia_roja && String(s.hora_noticia_roja).trim()) }

// ── Contexto del día: TERCER eje de aplicabilidad ────────────────────────────
// Una regla se filtra por FASE (cuándo), por FAMILIA DE SETUP (para qué setup) y
// —desde el rediseño de ago 2026— por CONTEXTO del día. Sin esto, una regla como
// "en día FOMC solo reingresos" contaría como cumplida los ~250 días que no son
// FOMC y su porcentaje no diría nada.
function discAplicaContexto(f, s, opts) {
  const cond = f.aplica_si || 'siempre'
  if (cond === 'siempre') return true
  if (cond === 'dia_fomc') return !!(opts && opts.fomcDates && opts.fomcDates.has(s.sesion_date))
  if (cond === 'hay_noticia') return _hayNoticia(s)
  return true
}

// ¿El factor (ítem del checklist) aplica y debe contarse para esta sesión?
//  Solo días hábiles conectados. Fase 1 en todo día conectado; Fases 2/3 solo si
//  hubo operativa real; reglas por setup solo si coincide la familia; y las
//  condicionales solo si su contexto se da ese día.
function discFactorAplica(f, s, opts) {
  // Retro-compatible: si llega un Set suelto, es el `conTrades` de la firma vieja.
  const o = (opts instanceof Set) ? { conTrades: opts } : (opts || {})
  if (!esDiaHabil(s.sesion_date)) return false
  if (!_discSeConecto(s)) return false
  const base = (f.fase || 1) === 1 ? true : sesionOpero(s, o.conTrades)
  if (!base) return false
  if (f.setup && _discSetupFamily(s) !== f.setup) return false
  return discAplicaContexto(f, s, o)
}

// ── Verificación automática (reglas con `evidencia = 'auto'`) ────────────────
// El checklist es auto-reportado; cuando el dato puede responder, responde el dato.
// Devuelven true (cumplida) · false (incumplida) · null (NO evaluable → no cuenta
// ni a favor ni en contra, igual que un ítem sin registrar).

// $ por punto según el contrato: MNQ = $2, NQ = $20. Normalizar mal esto infla el
// MAE ×10 en los trades de NQ (ya llevó a una conclusión falsa una vez).
function _usdPorPunto(t) { return /^\s*MNQ/i.test(t.instrument || '') ? 2 : 20 }

// MAE del trade convertido a PUNTOS. El riesgo se mide en puntos, no en dólares:
// con varios contratos el importe escala pero la regla sigue siendo la misma.
function maeEnPuntos(t) {
  const qty = parseFloat(t.qty) || 0
  if (!qty || t.mae == null) return null
  return Math.abs(parseFloat(t.mae) || 0) / (_usdPorPunto(t) * qty)
}

// Las automáticas de la etapa del plan (fase 5b) que miden LO MISMO que una de la
// etapa anterior reutilizan su cálculo tal cual: mismo código, misma respuesta.
const AUTO_ALIAS = {
  p2_stop_max: 'stop_max_puntos',
  p2_fomc_continuacion: 'fomc_solo_reingreso',
  p2_noticia: 'chk_noticias',
}
// Ventana operativa del plan (R-02): 09:30–11:30 ET, los 120 minutos tras la apertura.
const VENTANA_ET = { desde: '09:30', hasta: '11:30' }
// Riesgo máximo por operación (R-04, plan 3.44): en dólares, con los contratos que quepan. El número NO vive aquí:
// es de cada perfil, en Supabase (D-055) → limiteDe('RIESGO_MAX', …).
// Se aplica desde el 28/09: Kris lo pidió así el 05/10, al cambiar la regla.
const RIESGO_MAX_DESDE = '2026-09-28'

// ── Parámetros por perfil (D-055, 17/11/2026) ────────────────────────────────
// Los números viven en Supabase (`parametros_*`), con su historial: un cambio es una fila
// nueva con su `desde`. Riesgo y gestión, por perfil (`operativa` = Kris, `bot`); la lectura
// del mercado, común (perfil null). Lo mismo que la función SQL `parametros_vigentes`.
const USD_PUNTO_MNQ = 2
// La fila vigente de una clave en una fecha para un perfil (la común si la clave es común).
function paramVigente(valores, clave, perfil, fecha = hoyISO()) {
  let mejor = null
  for (const v of valores || []) {
    if (v.clave !== clave || v.desde > fecha) continue
    if (v.perfil && v.perfil !== perfil) continue
    if (!mejor || v.desde > mejor.desde) mejor = v
  }
  return mejor
}
// Las causas corregidas por Kris (`disciplina_correcciones`, 18/11): fecha → { regla, etiqueta, texto }. Las carga
// DB.cargarCorrecciones (el arranque y getDiscusiones); sin ellas, el juicio del motor tal cual.
let _CORRECCIONES = new Map()
// Los límites de cada cuenta, de la caché de `parametros_*` (DB.cargarParametros la llena: getObjetivos, el arranque).
// `perfil` explícito (`bot`) o el de `cuenta` (por defecto, la principal); una cuenta sin fila usa el predeterminado.
// null = sin dato (caché sin cargar o clave sin valor en esa fecha): quien llama NO inventa un número, devuelve «sin
// evidencia» o no pinta el límite. Nada de `|| 80`.
let _PARAMS = null
function perfilDeCuenta(cuenta) {
  if (!_PARAMS) return null
  const c = _PARAMS.cuentas.find(x => x.cuenta === cuenta)
  return c ? c.perfil : ((_PARAMS.perfiles.find(p => p.predeterminado) || {}).codigo || null)
}
function limiteDe(clave, { fecha = hoyISO(), perfil, cuenta = _cuentaPrincipalCache } = {}) {
  if (!_PARAMS) return null
  const v = paramVigente(_PARAMS.valores, clave, perfil || perfilDeCuenta(cuenta), String(fecha).slice(0, 10))
  return v && v.numero != null ? +v.numero : null
}
// El texto de un valor numérico, con la forma de `reglas.json` («80 puntos», «$160 por
// operación»): el plan y los motores leen el texto, la web y los cálculos, el número.
function textoParametro(clave, n) {
  const x = String(n).replace('.', ',')
  switch (clave) {
    case 'STOP_MAX':          return `${x} puntos`
    case 'RIESGO_MAX':        return `$${fmtMiles(n)} por operación`
    case 'OPS_POR_SESION':    return n == 1 ? '1 llenada' : `${x} llenadas`
    case 'RATIO_TARGET':      return `1:${x}`
    case 'UMBRAL_VOL':        return `> ${fmtMiles(n)} contratos en MNQ`
    case 'VENTANA_NOTICIA':   return `±${x} minutos`
    case 'PLAZO_CONSECUCION': return `${x} velas`
    case 'UMBRAL_50':         return `${x} %`
    case 'TICK':              return `${x} puntos`
    default:                  return x
  }
}
// Cuántos contratos de MNQ caben con un stop, sin pasar el riesgo máximo (R-04).
function contratosQueCaben(stopPts, riesgoUsd, usdPunto = USD_PUNTO_MNQ) {
  if (!(stopPts > 0) || !(riesgoUsd > 0)) return 0
  return Math.floor(riesgoUsd / (stopPts * usdPunto) + 1e-9)
}

// ── La medida del plan (desde el 01/10/2026) ─────────────────────────────────
// En la etapa 2 las reglas automáticas son el perímetro (MNQ, ventana, una operación…)
// y se cumplían aunque Kris operara fuera del plan. Desde el 01/10 responde el motor: su
// ficha (`motor_fichas`) y `ficha.tu_operacion`, que escribe scripts/cadena/medir.py.
// D-047 preguntaba «¿era ese el trade del plan?»; desde el 10/11 (D-052), «¿tu trade
// cumplía las reglas?» (juicioDia, más abajo). No es una etapa 3: es una fecha dentro de
// la 2, como RIESGO_MAX_DESDE. Diseño: docs/disenos/2026-11-10-disciplina-reglas.md.
//
// Sin `motor` en el contexto (quien llama no lo cargó) todo sigue con la medida de las
// reglas, igual que sin etapas cargadas: un fallo de lectura no cambia ninguna cifra.
const PLAN_MOTOR_DESDE = '2026-10-01'
function medidaDeFecha(fecha) {
  const f = String(fecha || '').slice(0, 10)
  return (etapaDeFecha(f) === 2 && f >= PLAN_MOTOR_DESDE) ? 'plan' : 'reglas'
}
const _usaPlan = (s, o) => !!(o && o.motor) && medidaDeFecha(s && s.sesion_date) === 'plan'
const _fichaDia = (s, o) => (o && o.motor && o.motor.get(s.sesion_date)) || null
const _opsDia = m => (m && m.tu && m.tu.operaciones) || []
// El trade de `trades` que midió cada operación de `tu_operacion` (misma hora de entrada).
function _tradeDeOp(trades, op, i) {
  return trades.find(t => String(t.entry_time || '').slice(0, 5) === op.hora) || trades[i] || null
}
// Contratos que caben en el riesgo máximo con un stop de `riesgoPts` (R-04: hacia abajo).
// El riesgo máximo es el del perfil de la cuenta en esa fecha (o el `perfil` que se pida: el bot, en su calendario).
function _cabenContratos(riesgoPts, t, opts) {
  const r = parseFloat(riesgoPts)
  const max = limiteDe('RIESGO_MAX', opts)
  if (!(r > 0) || !(max > 0)) return null
  return Math.floor(max / (r * _usdPorPunto(t || { instrument: 'MNQ' })) + 1e-9)
}

// «Continuación ↑ 9:25»: una operación del motor o de `tu_operacion`, en corto.
function fmtOpPlan(op) {
  if (!op) return ''
  const flecha = op.sentido === 'alcista' ? '↑' : op.sentido === 'bajista' ? '↓' : ''
  return [op.setup, flecha, op.hora].filter(Boolean).join(' ')
}
// ── El juicio: ¿tu trade cumplía las reglas? (10/11/2026, D-052) ─────────────
// Sustituye la medida de D-047 («¿hiciste lo mismo que el bot?»): el bot opera UN trade, y otro
// puede cumplir las mismas reglas (06/10). El juicio de cada trade lo da medir.py con el motor
// (`ficha.tu_operacion.operaciones[i].juicio = { cumple, regla, texto }`); aquí solo se suma.
// Cuentan los TRADES, y cada día SIN trade (18/11): ✓ si el plan no daba ninguna operación, ✗ si la daba (setup
// válido no tomado). Un día sin conexión no cuenta. Un día en discusión (abierta, o cerrada
// dándole la razón a Kris: `plan`) no cuenta. Diseño: docs/disenos/2026-11-10-disciplina-reglas.md.
const REGLA_TXT = {
  // Sin números: el máximo es el del perfil de la cuenta en esa fecha (D-055), y el de cada trade va en su juicio.
  stop_max:         { titulo: 'Stop de más de tu máximo',            corto: 'stop > máx.',     plan: 'Si el stop pasa de tu máximo (Datos → Parámetros), no se opera, por bueno que sea el setup.' },
  contratos:        { titulo: 'Más contratos de los que caben',      corto: 'contratos',       plan: 'Los contratos los decide el stop: los que quepan en tu riesgo máximo, redondeando hacia abajo.' },
  punto_referencia: { titulo: 'Objetivo más allá del punto de referencia', corto: 'Punto de ref. en contra', plan: 'El objetivo no puede pasar del punto de referencia vivo más cercano: si lo pasa, no se opera.' },
  objetivo_zona:    { titulo: 'Objetivo contra una zona',            corto: 'zona en contra',  plan: 'Entre la entrada y el objetivo no puede haber una zona viva.' },
  primer_iri:       { titulo: 'Entrar en el primer IRI',             corto: 'IRI no fluido',      plan: 'Tras un movimiento contrario, el primer IRI no se opera: se espera el segundo.' },
  consecucion:      { titulo: 'Entrar sin consecución',              corto: 'Sin consecución', plan: 'Sin consecución no hay setup.' },
  fluidez:          { titulo: 'Continuación sin corrida fluida',     corto: 'IRI no fluido',       plan: 'La continuación solo se opera con la corrida fluida.' },
  fed:              { titulo: 'Continuación en día de Fed',          corto: 'día de Fed',      plan: 'En día de Fed no se opera la continuación.' },
  premercado:       { titulo: 'Continuación en una zona de premercado', corto: 'premercado',   plan: 'El rompimiento de una zona de premercado no da continuación: queda para el reingreso.' },
  zona_mal_creada:  { titulo: 'Zona mal creada',                     corto: 'Zona mal creada', plan: 'Solo se opera el rompimiento de una zona: una línea provisional (retroceso sin confirmar) o una zona que la regla del 50 % anula no es zona.' },
  entrada_incorrecta: { titulo: 'Entrada incorrecta',                corto: 'Entrada incorrecta', plan: 'La orden tiene que ser la del setup: el sentido, el precio de entrada y los contratos.' },
  anticipada:       { titulo: 'Entrada anticipada',                  corto: 'Anticipada',      plan: 'Se entra con la consecución: la orden del plan se pone al cerrar la vela de la ruptura, nunca antes.' },
  precio:           { titulo: 'Entrada lejos de la orden del plan',  corto: 'Precio',          plan: 'Tu entrada, a 4 ticks o menos del precio de la orden del plan.' },
  orden_cancelada:  { titulo: 'La orden del plan ya no existía',     corto: 'Orden cancelada', plan: 'La orden caduca a las 5 velas sin consecución y se cancela si el precio vuelve al punto del stop.' },
  no_tomado:        { titulo: 'Setup válido no tomado',              corto: 'no tomado',       plan: 'Si el plan, con tus límites, daba una operación, se toma: no entrar también es salirse del plan.' },
  sin_setup:        { titulo: 'Trades sin setup del plan',           corto: 'sin setup',       plan: 'Solo se operan los setups del plan.' },
  una_operacion:    { titulo: 'Más de una operación',                corto: '2.º trade',       plan: 'Una operación por día.' },
  ventana:          { titulo: 'Fuera de la ventana',                 corto: 'fuera de hora',   plan: 'Solo se opera en los 120 minutos tras la apertura (09:30–11:30 ET).' },
  noticia:          { titulo: 'En la ventana de una noticia',        corto: 'noticia',         plan: 'No se entra en la ventana de una noticia roja (±5 min).' },
  otra:             { titulo: 'Otras reglas',                        corto: 'otra',            plan: '' },
}
const reglaTxt = r => REGLA_TXT[r] || REGLA_TXT.otra

// El juicio de un día → null (no entra: finde o sin conexión) o
// { estado: 'sin_trade' | 'pendiente' | 'discusion' | 'anulado' | 'cuenta', ops: [{ hora, sentido, juicio }],
// `anulado`: la discusión se cerró dándole la razón a Kris (`plan`): no se enseña nada del motor, y desde el 01/12/2026
// (D-059) CUENTA COMO ✓ —«Ok» con trade, «Nada válido» sin él—: si tenía razón, es disciplina, no un día que se borra.
//   plan: la operación del motor o null, discusion: { estado, nota } o null }.
// `pendiente`: hay trade pero aún no hay juicio (sin ficha, o el candado: día sin registrar).
function juicioDia(s, opts) {
  const o = opts || {}
  if (!s || !esDiaHabil(s.sesion_date) || !_discSeConecto(s)) return null
  const m = _fichaDia(s, o)
  const trades = (o.tradesPorDia && o.tradesPorDia.get(s.sesion_date)) || []
  const discusion = (o.discusiones && o.discusiones.get(s.sesion_date)) || null
  const plan = (m && m.operacion) || null
  let ops
  if (!trades.length) {
    // Sin trade también se juzga (18/11/2026, Kris): si el plan, con tus límites, no daba ninguna operación, no operar
    // era lo correcto (✓); si la daba, es un setup válido no tomado (✗: puede que no se entrara por miedo). Lo mide
    // la cadena (`tu_operacion.sin_trade`: la operación que el plan habría llenado). Un día sin conexión ya salió arriba;
    // uno sin jornada para el motor (festivo, datos incompletos) no tiene nada que juzgar.
    if (m && m.estado !== 'ok') return { estado: 'sin_trade', ops: [], plan, discusion }
    const st = m && m.tu && m.tu.sin_trade
    if (!st) return { estado: 'pendiente', ops: [], plan, discusion }
    const p = st.operacion
    ops = [p
      ? { hora: p.hora, sentido: p.sentido, sinTrade: true,
          juicio: { cumple: false, regla: 'no_tomado', texto: `setup válido no tomado: ${p.setup} ${p.sentido} a las ${p.hora}` } }
      : { hora: null, sinTrade: true,
          juicio: { cumple: true, regla: null, texto: 'no había setup válido: no operar era lo correcto' } }]
  } else {
    ops = _opsDia(m).filter(op => op.juicio)
    if (!m || m.estado !== 'ok' || ops.length < trades.length) return { estado: 'pendiente', ops, plan, discusion }
  }
  if (discusion && discusion.estado === 'plan') {
    // A su favor (D-059): cada juicio pasa a ✓ con su nota; el del motor queda en `juicio.motor` (no se enseña).
    const nota = (discusion.nota || '').trim()
    const okOps = ops.map(op => ({ ...op, juicio: { cumple: true, regla: null, aFavor: true, motor: op.juicio,
      texto: `tenías razón${nota ? `: «${nota}»` : ''}` } }))
    return { estado: 'anulado', ops: okOps, plan: null, discusion }
  }
  // La causa corregida por Kris (18/11, `disciplina_correcciones`): el motor acertó la regla rota pero no la causa. Solo
  // cambia la causa del primer ✗; el día cuenta igual.
  const corr = _CORRECCIONES.get(s.sesion_date)
  const i = corr ? ops.findIndex(op => !op.juicio.cumple) : -1
  if (i >= 0) {
    ops = ops.slice()
    ops[i] = { ...ops[i], juicio: { cumple: false, regla: corr.regla, texto: corr.texto || reglaTxt(corr.regla).titulo,
                                    etiqueta: corr.etiqueta || null, corregido: true, motor: ops[i].juicio } }
  }
  return { estado: discusion && discusion.estado === 'abierta' ? 'discusion' : 'cuenta', ops, plan, discusion, correccion: corr || null }
}

// Todo lo de un período con la medida del plan: los días, el %, la racha y la fuga.
// `sesiones`: las del período (cualquier medida: aquí se quedan las del plan).
function resumenDisciplina(sesiones, opts) {
  const o = opts || {}
  const dias = (sesiones || []).filter(s => medidaDeFecha(s.sesion_date) === 'plan')
    .map(s => ({ fecha: s.sesion_date, s, j: juicioDia(s, o) })).filter(d => d.j)
    .sort((a, b) => a.fecha.localeCompare(b.fecha))
  const juzgados = dias.filter(d => d.j.estado === 'cuenta' || d.j.estado === 'anulado')   // anulado = a tu favor: ✓ (D-059)
    .flatMap(d => d.j.ops.map(op => ({ fecha: d.fecha, s: d.s, op })))
  const ok = juzgados.filter(x => x.op.juicio.cumple).length
  let racha = 0
  for (let i = juzgados.length - 1; i >= 0 && juzgados[i].op.juicio.cumple; i--) racha++
  // La fuga: la regla más rota del período; empate → la que se rompió más recientemente.
  const porRegla = new Map()
  juzgados.filter(x => !x.op.juicio.cumple).forEach(x => {
    const r = x.op.juicio.regla || 'otra'
    if (!porRegla.has(r)) porRegla.set(r, [])
    porRegla.get(r).push(x)
  })
  let fuga = null
  porRegla.forEach((xs, regla) => {
    const ultima = xs[xs.length - 1].fecha
    if (!fuga || xs.length > fuga.n || (xs.length === fuga.n && ultima > fuga.ultima)) {
      fuga = { regla, n: xs.length, ultima, fechas: [...new Set(xs.map(x => x.fecha))],
               notas: [...new Set(xs.map(x => (x.s.analisis_trader || '').trim()).filter(Boolean))] }
    }
  })
  return { dias, total: juzgados.length, ok, pct: juzgados.length ? Math.round(ok / juzgados.length * 100) : null,
           racha, fuga, enDiscusion: dias.filter(d => d.j.estado === 'discusion') }
}

function reglaAutoResultado(codigo, s, opts) {
  const o = opts || {}
  const trades = (o.tradesPorDia && o.tradesPorDia.get(s.sesion_date)) || []
  codigo = AUTO_ALIAS[codigo] || codigo

  // ── Etapa del plan de Chaumer: cuatro que solo existen en ella ──
  // Sin trade no hay nada que comprobar: null (no cuenta), como las demás.
  if (codigo === 'p2_una_operacion') {           // R-28 · como máximo una operación
    if (!trades.length) return null
    return trades.length <= 1
  }
  if (codigo === 'p2_instrumento') {             // R-01 · todo sobre MNQ
    if (!trades.length) return null
    return trades.every(t => /^MNQ\b/i.test(String(t.instrument || '')))
  }
  if (codigo === 'p2_un_contrato') {             // R-04 · el riesgo no pasa de RIESGO_MAX
    // `qty` es real desde que la principal es Sim101; lo anterior está regularizado
    // (D-020) y no se evalúa: esta regla solo vive en la etapa nueva.
    if (!trades.length) return null
    // Antes del 28/09 se juzga con la regla vieja, «siempre 1 contrato» (plan 3.43). Del
    // 28/09 al 04/10 ya con la nueva: Kris decidió aplicarla desde ahí (05/10/2026).
    if (s.sesion_date < RIESGO_MAX_DESDE) return trades.every(t => Number(t.qty) === 1)
    // Desde el 01/10, con la medida del plan: los contratos que caben con el stop que
    // dedujo medir.py, y solo en los trades que NO son del plan (los del plan los mira
    // juicio de medir.py, con el stop del plan). El MAE no es el riesgo: el 08/10 con 4
    // contratos donde cabían 2 lo daba por bueno.
    const ops = _usaPlan(s, o) ? _opsDia(_fichaDia(s, o)) : []
    if (ops.length) {
      const res = ops.map((op, i) => ({ op, t: _tradeDeOp(trades, op, i) }))
        .filter(x => !x.op.coincide && x.t)
        .map(({ op, t }) => { const c = _cabenContratos(op.riesgo, t, { fecha: s.sesion_date }); return c == null ? null : Number(t.qty) <= c })
        .filter(r => r !== null)
      return res.length ? res.every(Boolean) : null
    }
    // Desde el 28/09 (plan 3.44): los contratos que quepan sin pasar de $160. Sin el
    // stop en `trades`, el riesgo se mide con el MAE en dólares de toda la posición,
    // igual que el stop máximo se mide con el MAE en puntos.
    const usd = trades.filter(t => t.mae != null).map(t => Math.abs(parseFloat(t.mae) || 0))
    const rmax = limiteDe('RIESGO_MAX', { fecha: s.sesion_date })
    if (!usd.length || rmax == null) return null
    return usd.every(v => v <= rmax)
  }
  if (codigo === 'p2_ventana_horaria') {         // R-02 · entrada entre 09:30 y 11:30 ET
    // entry_time está en hora de COLOMBIA: se convierte a ET antes de comparar.
    const et = trades.map(t => horaEt(t.entry_time, s.sesion_date)).filter(Boolean)
    if (!et.length) return null
    return et.every(h => h >= VENTANA_ET.desde && h < VENTANA_ET.hasta)
  }

  if (codigo === 'stop_max_puntos') {
    // El stop máximo del perfil de la cuenta en la fecha de ese día (D-055). Sin él, sin evidencia.
    const lim = limiteDe('STOP_MAX', { fecha: s.sesion_date })
    if (lim == null) return null
    // Con la medida del plan, el stop que dedujo medir.py (riesgo en puntos); sin él, el MAE.
    const rs = _usaPlan(s, o) ? _opsDia(_fichaDia(s, o)).map(op => op.riesgo).filter(r => r != null) : []
    if (rs.length) return rs.every(r => r <= lim)
    const pts = trades.map(maeEnPuntos).filter(p => p != null)
    if (!pts.length) return null                 // sin MAE no se puede afirmar nada
    return pts.every(p => p <= lim)
  }

  if (codigo === 'chk_noticias') {
    // Solo sobre la ENTRADA: estar ya dentro cuando sale la noticia es válido.
    if (!trades.length || !_hayNoticia(s)) return null
    return tradesEnVentanaNoticia(trades, s).length === 0
  }

  if (codigo === 'fomc_solo_reingreso') {
    // La regla SOLO existe en días FOMC. Se comprueba aquí y no solo en
    // `discFactorAplica` porque hay llamadores que piden el resultado directamente
    // (el Coach): sin esta guarda, un día normal con IRI salía como violación.
    if (!(o.fomcDates && o.fomcDates.has(s.sesion_date))) return null
    if (!trades.length) return null
    const fam = _discSetupFamily(s)
    if (!fam) return null                        // sin setup declarado no se puede juzgar
    return fam === 'reingreso'
  }

  return null
}
// Reglas que un error contradice, indexadas por día: Map fecha → Set(regla_codigo).
// Se construye desde `diagnostico_errores.regla_codigo`.
function reglasRotasPorDia(errores) {
  const m = new Map()
  ;(errores || []).forEach(e => {
    if (!e.regla_codigo || !e.sesion_date) return
    if (!m.has(e.sesion_date)) m.set(e.sesion_date, new Set())
    m.get(e.sesion_date).add(e.regla_codigo)
  })
  return m
}
// ¿La regla se cumplió REALMENTE ese día? La casilla del checklist es auto-reportada
// por el trader antes/durante la sesión; si el diagnóstico posterior registró un error
// que rompe esa misma regla, manda el error. (Ej. 8-jul-2026: "No operar con noticia
// roja" marcada en true y un error "FOMC" por operar ese día → cuenta como incumplida.)
function reglaCumplida(s, key, rotas) {
  if (!s[key]) return false
  return !(rotas && rotas.get(s.sesion_date)?.has(key))
}
// ── Contexto de disciplina ───────────────────────────────────────────────────
// Construye de una vez todo lo que necesita el cálculo. Úsalo SIEMPRE con los
// trades y errores COMPLETOS (sin filtro de cuenta ni de período): son índices de
// "qué pasó ese día", no métricas del período. La disciplina es del proceso del
// trader, no de una cuenta — pasarlos filtrados ya causó una regresión.
// ── Etapas de la disciplina (fase 5, 24 sep) ─────────────────────────────────
// Cada regla del checklist pertenece a una ETAPA (`catalogo_reglas.etapa`) y cada
// día, a la etapa que contiene su fecha (`disciplina_etapas`). La disciplina de un
// día cuenta las reglas DE SU ETAPA, estén activas o no: `activa` solo decide qué
// se ve para marcar. Antes contaba las activas de hoy sobre toda la historia, y
// desactivar una regla la borraba del pasado (le pasó a rr_1a1).
// Diseño: docs/disenos/2026-09-24-etapa-plan-chaumer.md.
//
// `undefined` = no hay etapas cargadas: se vuelve al criterio viejo (solo activas),
// para que un fallo al leer `disciplina_etapas` no cambie ninguna cifra.
function etapaDeFecha(fecha) {
  if (!_etapasCache || !_etapasCache.length || !fecha) return undefined
  const f = String(fecha).slice(0, 10)
  const e = _etapasCache.find(x => (!x.desde || f >= x.desde) && (!x.hasta || f <= x.hasta))
  return e ? e.id : null
}
// ¿Cuenta esta regla en un día de la etapa `etapa`?
function reglaEnEtapa(item, etapa) {
  if (etapa === undefined) return item.activo !== false   // sin etapas: criterio viejo
  if (item.etapa === undefined) return true                // CHECKLIST_DEFAULT: sin etapa
  return item.etapa === etapa
}
// La etapa con la que se mide un período: la pedida (número) o, si es 'auto' o no
// viene, la del día hábil más reciente del período. Un período que cruza el cambio
// de etapa solo cuenta los días de esa etapa: las dos listas no se mezclan.
function etapaDelPeriodo(sesiones, pedida) {
  if (typeof pedida === 'number') return pedida
  let ultima = null
  ;(sesiones || []).forEach(s => {
    const d = s && s.sesion_date
    if (d && esDiaHabil(d) && (!ultima || d > ultima)) ultima = d
  })
  return ultima ? etapaDeFecha(ultima) : undefined
}

// `motor`: lo de DB.getMotorDisciplina() (Map fecha → { estado, operacion, tu }) o sus
// filas. Sin él, la medida del plan no se usa (ver PLAN_MOTOR_DESDE).
// `discusiones`: las filas de `disciplina_discusiones` (D-052); sin ellas, ninguna.
function discContexto({ trades, fechasEsp, errores, etapa, motor, discusiones } = {}) {
  const tradesPorDia = new Map()
  ;(trades || []).forEach(t => {
    const d = t.trade_date || t.entry_time?.slice(0, 10)
    if (!d) return
    if (!tradesPorDia.has(d)) tradesPorDia.set(d, [])
    tradesPorDia.get(d).push(t)
  })
  return {
    conTrades: new Set(tradesPorDia.keys()),
    tradesPorDia,
    fomcDates: new Set((fechasEsp || []).filter(f => f.tipo === 'fomc').map(f => f.fecha)),
    rotas: reglasRotasPorDia(errores),
    etapa,      // número, 'auto' o undefined (= 'auto'). Ver etapaDelPeriodo()
    motor: motor instanceof Map ? motor
      : Array.isArray(motor) ? new Map(motor.map(f => [f.fecha, f])) : undefined,
    discusiones: discusiones instanceof Map ? discusiones
      : new Map((discusiones || []).map(d => [d.fecha, d])),
  }
}

// Con qué se mide un período: la medida de su día hábil más reciente de la etapa elegida,
// como las etapas. Octubre → 'plan'; septiembre → 'reglas'. Los días de la otra medida no
// entran: un período no suma ítems con días.
function medidaDelPeriodo(sesiones, etapa, opts) {
  if (!(opts && opts.motor) || etapa !== 2) return 'reglas'
  let ultima = null
  ;(sesiones || []).forEach(s => {
    const d = s && s.sesion_date
    if (d && esDiaHabil(d) && etapaDeFecha(d) === 2 && (!ultima || d > ultima)) ultima = d
  })
  return ultima ? medidaDeFecha(ultima) : 'reglas'
}

// % de disciplina sobre un conjunto de sesiones. Devuelve { total, ok, pct }.
// Solo cuenta ítems APLICABLES y EVALUABLES:
//   · regla `auto`      → la resuelve el dato; si no hay dato, no cuenta
//   · regla `declarada` → la casilla del trader, salvo que un error la contradiga
// opts: usa `discContexto()` para construirlo.
function calcDisciplinaStats(sesiones, items, opts) {
  const o = opts || {}
  const rotas = o.rotas || null
  // TODAS las reglas del checklist, activas o no: cada día se queda con las de su etapa.
  const factores = (items || DB.checklistTodos())
    .map(i => ({
      key: i.clave, fase: i.fase || 1, setup: i.setup || null,
      aplica_si: i.aplica_si || 'siempre', evidencia: i.evidencia || 'declarada',
      etapa: i.etapa, activo: i.activo,
    }))
  const etapa = etapaDelPeriodo(sesiones, o.etapa)
  const medida = medidaDelPeriodo(sesiones, etapa, o)

  // Medida del plan: se cuentan TRADES dentro de las reglas, no ítems (D-052).
  if (medida === 'plan') {
    const r = resumenDisciplina(sesiones, o)
    return { total: r.total, ok: r.ok, pct: r.pct, medida, resumen: r }
  }

  let total = 0, ok = 0
  ;(sesiones || []).forEach(s => {
    const es = etapaDeFecha(s.sesion_date)
    if (etapa !== undefined && es !== etapa) return   // día de otra etapa: no se mezcla
    if (o.motor && medidaDeFecha(s.sesion_date) === 'plan') return   // otra medida: tampoco
    factores.forEach(f => {
      if (!reglaEnEtapa(f, es)) return
      if (!discFactorAplica(f, s, o)) return
      if (f.evidencia === 'auto') {
        const r = reglaAutoResultado(f.key, s, o)
        if (r === null) return            // sin evidencia suficiente: no cuenta
        total++; if (r) ok++
        return
      }
      if (s[f.key] === undefined) return  // ítem sin registrar = N/A
      total++; if (reglaCumplida(s, f.key, rotas)) ok++
    })
  })
  return { total, ok, pct: total > 0 ? Math.round(ok / total * 100) : null, medida }
}

const DB = {
  // ── Trades ──────────────────────────────────────────────────────────────

  getTrades(filters = {}) {
    // Sin filtros es la lectura que piden a la vez calendar.js y metrics.js.
    return Object.keys(filters).length
      ? this._getTrades(filters)
      : this._compartido('trades', () => this._getTrades())
  },

  async _getTrades(filters = {}) {
    let q = supa.from('trades').select('*')
      .order('trade_date', { ascending: false })
      .order('entry_time', { ascending: false })
    if (filters.resultado) q = q.eq('resultado', filters.resultado)
    if (filters.from) q = q.gte('trade_date', filters.from)
    if (filters.to) q = q.lte('trade_date', filters.to)
    const { data, error } = await q
    if (error) throw error
    return data
  },

  async getTradesByMonth(year, month) {
    const from = `${year}-${String(month).padStart(2, '0')}-01`
    const lastDay = new Date(year, month, 0).getDate()
    const to = `${year}-${String(month).padStart(2, '0')}-${lastDay}`
    const { data, error } = await supa
      .from('trades')
      .select('*')
      .gte('trade_date', from)
      .lte('trade_date', to)
      .order('trade_date', { ascending: true })
      .order('entry_time', { ascending: true })
    if (error) throw error
    return data
  },

  async getTradesByDate(date) {
    const { data, error } = await supa
      .from('trades')
      .select('*')
      .eq('trade_date', date)
      .order('entry_time', { ascending: true })
    if (error) throw error
    return data
  },

  async getSessionsWithImages() {
    const { data, error } = await supa
      .from('sesiones')
      .select('sesion_date, imagen_url')
      .not('imagen_url', 'is', null)
      .order('sesion_date', { ascending: true })
    if (error) throw error
    return data
  },

  // ── Sesiones ─────────────────────────────────────────────────────────────

  // Llamadas simultáneas a la misma lectura comparten UNA petición. Al entrar al
  // Calendario, calendar.js, metrics.js y calendarios.js piden a la vez las
  // sesiones (≈170 filas + 2.500 de checklist) y los trades: eran tres descargas
  // iguales. Solo se comparte la que está EN CURSO; al terminar se olvida, así que
  // nunca sirve un dato viejo después de guardar.
  _enCurso: {},
  _compartido(clave, fn) {
    if (!this._enCurso[clave]) {
      this._enCurso[clave] = fn().finally(() => { delete this._enCurso[clave] })
    }
    return this._enCurso[clave]
  },

  getSesiones() { return this._compartido('sesiones', () => this._getSesiones()) },

  async _getSesiones() {
    const { data, error } = await supa
      .from('sesiones')
      .select('*, sesion_checklist(regla_codigo, cumplido)')
      .order('sesion_date', { ascending: false })
    if (error) throw error
    return (data || []).map(hydrateChecklist)
  },

  async getSesionByDate(date) {
    const { data, error } = await supa
      .from('sesiones')
      .select('*, sesion_checklist(regla_codigo, cumplido)')
      .eq('sesion_date', date)
      .maybeSingle()
    if (error) throw error
    return hydrateChecklist(data)
  },

  async upsertSesion(payload) {
    // El checklist y las noticias viven en tablas relacionales propias
    // (sesion_checklist, sesion_noticias). Hay que SACARLOS del payload: el resto va
    // al Worker /api/session (no versionado), que lo escribe tal cual como columnas de
    // `sesiones` — cualquier clave que no sea una columna real revienta el guardado.
    const { checklist, noticiasRojas, ...rest } = payload
    const res = await fetch('https://broad-hall-c53f.kristerock.workers.dev/api/session', {
      method: 'POST',
      headers: await DB.cabecerasWorker(),
      body: JSON.stringify(rest),
    })
    if (!res.ok) {
      const text = await res.text()
      throw new Error(`Error ${res.status}: ${text}`)
    }
    // Checklist → filas en sesion_checklist (tras crear/actualizar la fila por el
    // Worker). Ya NO hay trigger que las materialice en true: la sesión nace limpia
    // y aquí se escribe lo que el trader marcó. Upsert por (sesion_date, regla_codigo).
    if (checklist && rest.sesion_date) {
      const now = new Date().toISOString()
      const rows = Object.entries(checklist).map(([regla_codigo, cumplido]) => ({
        sesion_date: rest.sesion_date, regla_codigo, cumplido: !!cumplido, updated_at: now,
      }))
      if (rows.length) {
        const { error } = await supa.from('sesion_checklist')
          .upsert(rows, { onConflict: 'sesion_date,regla_codigo' })
        if (error) console.warn('No se pudo guardar el checklist:', error.message)
      }
    }
    // Noticias rojas → sesion_noticias (después del Worker: hay FK a sesiones).
    if (noticiasRojas !== undefined && rest.sesion_date) {
      await DB.saveNoticias(rest.sesion_date, noticiasRojas)
    }
  },

  // ── Noticias rojas del día (sesion_noticias) ──────────────────────────────
  // Varias por día, cada una con su ventana de ±5 min sobre la ENTRADA del trade.
  // Un trigger mantiene sincronizado `sesiones.hora_noticia_roja` (texto). Desde el
  // 19/10/2026 se escriben SOLO desde el Diario (el AddOn ChecklistChaumer está archivado).
  async getNoticiasByDate(date) {
    if (!date) return []
    const { data, error } = await supa
      .from('sesion_noticias')
      .select('id, hora, nombre')
      .eq('sesion_date', date)
      .order('hora', { ascending: true })
    if (error) throw error
    return (data || []).map(n => ({ ...n, hora: String(n.hora).slice(0, 5) }))
  },

  // Deja el día con la lista tal como se ve: upsert por (fecha, hora) y DESPUÉS borra solo
  // las que ya no están. Nunca hay un instante con la tabla vacía: el bot de NT8 las lee al
  // armarse y vería cero noticias. Dos a la misma hora se funden en una fila (UNIQUE fecha +
  // hora: un evento, una ventana) con los nombres unidos por « / », como hacía el AddOn.
  async saveNoticias(sesionDate, noticias) {
    if (!sesionDate) return
    const porHora = new Map()
    ;(noticias || []).forEach(n => {
      const m = /^(\d{1,2}):(\d{2})/.exec(String(n?.hora || ''))
      if (!m) return
      const hora = m[1].padStart(2, '0') + ':' + m[2]
      const nombres = porHora.get(hora) || []
      const nombre = (n.nombre || '').trim()
      if (nombre && !nombres.includes(nombre)) nombres.push(nombre)
      porHora.set(hora, nombres)
    })
    const rows = [...porHora].map(([hora, ns]) => ({ sesion_date: sesionDate, hora, nombre: ns.join(' / ') || null }))
    if (rows.length) {
      const { error } = await supa.from('sesion_noticias').upsert(rows, { onConflict: 'sesion_date,hora' })
      if (error) throw new Error('No se pudieron guardar las noticias: ' + error.message)
    }
    let borrar = supa.from('sesion_noticias').delete().eq('sesion_date', sesionDate)
    if (rows.length) borrar = borrar.not('hora', 'in', `(${rows.map(r => `"${r.hora}:00"`).join(',')})`)
    const { error: delErr } = await borrar
    if (delErr) throw new Error('No se pudieron quitar las noticias borradas: ' + delErr.message)
  },

  // La fila del día en `sesiones`, sin tocar nada si ya existe (la exige la FK de
  // sesion_noticias). Directa, NO por el Worker y SIN `registrada_at`: guardar las noticias
  // antes de la apertura no cuenta como registrar el día ni abre el candado del motor.
  async asegurarSesion(sesionDate) {
    const { error } = await supa.from('sesiones')
      .upsert({ sesion_date: sesionDate }, { onConflict: 'sesion_date', ignoreDuplicates: true })
    if (error) throw new Error('No se pudo crear la sesión del día: ' + error.message)
  },

  // ── Checklist de disciplina (catálogo dinámico) ───────────────────────────
  // El checklist es la capa 'proceso' del rulebook canónico `reglas` (es_checklist=true).
  // Se devuelven con alias (codigo→clave, titulo→texto, activa→activo) para conservar
  // la forma que esperan el formulario, métricas y caché.
  async getChecklistItems({ force = false, soloActivos = false } = {}) {
    if (_checklistCache && !force) {
      return soloActivos ? _checklistCache.filter(i => i.activo !== false) : _checklistCache
    }
    const { data, error } = await supa
      .from('catalogo_reglas')
      // `bloquea_go` = hay que marcarla para dar GO; `aplica_si` = condición de
      // contexto del día (siempre|dia_fomc|hay_noticia); `evidencia` = auto|declarada.
      .select('id, clave:codigo, fase, setup, texto:titulo, enunciado, orden, activo:activa, peso, bloquea_go, aplica_si, evidencia, campo, etapa')
      .eq('es_checklist', true)
      .order('fase', { ascending: true })
      .order('orden', { ascending: true })
    if (error || !data || !data.length) {
      _checklistCache = CHECKLIST_DEFAULT
    } else {
      _checklistCache = data
    }
    return soloActivos ? _checklistCache.filter(i => i.activo !== false) : _checklistCache
  },

  // ── Setups paramétricos ──────────────────────────────────────────────────
  // Familias (continuacion, reingreso, …). Cachea; `force` recarga tras editar el catálogo.
  async getSetups({ force = false, soloActivos = true } = {}) {
    if (!_setupsCache || force) {
      const { data, error } = await supa
        .from('catalogo_setups')
        .select('codigo, nombre, descripcion, orden, activo')
        .order('orden', { ascending: true })
      _setupsCache = (error || !data) ? [] : data
    }
    return soloActivos ? _setupsCache.filter(s => s.activo !== false) : _setupsCache
  },

  // Variantes operativas (Continuación Alcista, …). `setup` filtra por familia.
  async getSetupVariantes({ force = false, soloActivos = true, setup = null } = {}) {
    if (!_variantesCache || force) {
      const { data, error } = await supa
        .from('catalogo_setup_variantes')
        .select('codigo, setup_codigo, nombre, subtipo, direccion, orden, activo')
        .order('orden', { ascending: true })
      _variantesCache = (error || !data) ? [] : data
    }
    let out = soloActivos ? _variantesCache.filter(v => v.activo !== false) : _variantesCache
    if (setup) out = out.filter(v => v.setup_codigo === setup)
    return out
  },

  // Versiones sincrónicas (tras una carga previa; [] si aún no cargó).
  setupsSync() { return (_setupsCache || []).filter(s => s.activo !== false) },
  setupVariantesSync() { return (_variantesCache || []).filter(v => v.activo !== false) },

  // Familia ('continuacion'|'reingreso'|null) del setup de una sesión. Fuente única.
  setupFamily(sesion) { return setupFamilyOf(sesion) },

  // Etiqueta visible de una familia ('continuacion' → 'Continuación'). Cae al código.
  setupLabel(codigo) {
    const s = (_setupsCache || []).find(x => x.codigo === codigo)
    return s ? s.nombre : (codigo || '')
  },

  // ── Alta/edición de setups (pantalla Datos → Setups) ─────────────────────
  // El `codigo` es la clave estable (lo referencian catalogo_reglas.setup y
  // sesiones.setup_codigo), así que se deriva del nombre UNA vez y no se toca
  // al renombrar: cambiar el nombre no debe romper el histórico.
  _slug(txt) {
    return (txt || '').toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '')
      .replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 40) || 'setup'
  },

  async addSetup({ nombre, descripcion = null }) {
    const base = this._slug(nombre)
    const existentes = (await this.getSetups({ force: true, soloActivos: false })).map(s => s.codigo)
    let codigo = base, i = 2
    while (existentes.includes(codigo)) codigo = `${base}_${i++}`
    const orden = existentes.length + 1
    const { data, error } = await supa.from('catalogo_setups')
      .insert({ codigo, nombre, descripcion, orden, activo: true }).select('*').single()
    if (error) throw error
    _setupsCache = null
    return data
  },

  async updateSetup(codigo, patch) {
    const { error } = await supa.from('catalogo_setups').update(patch).eq('codigo', codigo)
    if (error) throw error
    _setupsCache = null
  },

  async addSetupVariante({ setup_codigo, nombre, direccion = 'ambas', subtipo = null }) {
    const base = this._slug(nombre)
    const todas = await this.getSetupVariantes({ force: true, soloActivos: false })
    const existentes = todas.map(v => v.codigo)
    let codigo = base, i = 2
    while (existentes.includes(codigo)) codigo = `${base}_${i++}`
    const orden = todas.length + 1
    const { data, error } = await supa.from('catalogo_setup_variantes')
      .insert({ codigo, setup_codigo, nombre, direccion, subtipo, orden, activo: true })
      .select('*').single()
    if (error) throw error
    _variantesCache = null
    return data
  },

  async updateSetupVariante(codigo, patch) {
    const { error } = await supa.from('catalogo_setup_variantes').update(patch).eq('codigo', codigo)
    if (error) throw error
    _variantesCache = null
  },

  // Precarga de catálogos que otros módulos consultan de forma sincrónica.
  async preloadCatalogos() {
    await Promise.all([
      this.getSetups().catch(() => {}),
      this.getSetupVariantes().catch(() => {}),
      this.getChecklistItems().catch(() => {}),
      this.getEtapas().catch(() => {}),
      // Sin esto, `cuentaPrincipal()` devuelve el fallback histórico hasta que
      // alguien la pida, y el Coach analizaría la cuenta equivocada.
      this.fetchCuentaPrincipal().catch(() => {}),
    ])
  },

  // ── Etapas de la disciplina ────────────────────────────────────────────
  async getEtapas({ force = false } = {}) {
    if (_etapasCache && !force) return _etapasCache
    const { data, error } = await supa
      .from('disciplina_etapas').select('id, nombre, desde, hasta, descripcion').order('id')
    // Si falla, se queda en null: la disciplina vuelve al criterio viejo (activas).
    if (!error && data) _etapasCache = data
    return _etapasCache || []
  },
  etapasSync() { return _etapasCache || [] },

  // TODAS las reglas del checklist, activas o no (sincrónico). Es lo que usa la
  // disciplina: cada día se queda con las de su etapa.
  checklistTodos() {
    return _checklistCache || CHECKLIST_DEFAULT
  },
  // Las reglas de una etapa, activas o no. Sin etapas cargadas: las activas.
  checklistDeEtapa(etapa) {
    return this.checklistTodos().filter(i => reglaEnEtapa(i, etapa))
  },

  // La etapa elegida en el selector del Dashboard de Disciplina: 'auto' (la del
  // período) o un id. Por visitante y en este navegador: es una preferencia de vista.
  etapaVista() {
    try {
      const v = localStorage.getItem('disc.etapa')
      if (!v || v === 'auto') return 'auto'
      const n = Number(v)
      return this.etapasSync().some(e => e.id === n) ? n : 'auto'
    } catch { return 'auto' }
  },
  elegirEtapaVista(v) {
    try { localStorage.setItem('disc.etapa', String(v)) } catch { /* sin almacenamiento */ }
  },

  // Claves activas (sincrónico, tras una carga previa). Fallback al default.
  checklistClaves() {
    return (_checklistCache || CHECKLIST_DEFAULT).filter(i => i.activo !== false).map(i => i.clave)
  },

  // Ítems activos cacheados (sincrónico). Fallback al default.
  checklistItemsSync() {
    return (_checklistCache || CHECKLIST_DEFAULT).filter(i => i.activo !== false)
  },

  async addChecklistItem({ fase, texto, orden = 0 }) {
    const codigo = 'chk_' + Date.now().toString(36)
    const { data, error } = await supa
      .from('catalogo_reglas')
      .insert({ codigo, titulo: texto, enunciado: texto, capa: 'proceso', tipo: 'blanda', fase, es_checklist: true, orden, activa: true })
      .select('id, clave:codigo, fase, texto:titulo, orden, activo:activa')
      .single()
    if (error) throw error
    _checklistCache = null
    return data
  },

  // patch del editor: { activo } | { fase } | { texto }. Se traduce a columnas de `reglas`.
  async updateChecklistItem(id, patch) {
    const map = { updated_at: new Date().toISOString() }
    if ('texto' in patch) map.titulo = patch.texto
    if ('activo' in patch) map.activa = patch.activo
    if ('fase' in patch) map.fase = patch.fase
    if ('orden' in patch) map.orden = patch.orden
    const { error } = await supa.from('catalogo_reglas').update(map).eq('id', id)
    if (error) throw error
    _checklistCache = null
  },

  async deleteChecklistItem(id) {
    // Soft-delete: la regla tiene historial en sesion_checklist (FK). Se desactiva
    // en vez de borrar; el cliente la filtra por activa y la disciplina se preserva.
    const { error } = await supa.from('catalogo_reglas').update({ activa: false }).eq('id', id)
    if (error) throw error
    _checklistCache = null
  },

  // ── Casuísticas ──────────────────────────────────────────────────────────

  // Nota: estas funciones ahora leen/escriben en `diagnostico_errores` (ocurrencias).
  // Se conserva el alias `casuistica:error` para no romper a los consumidores
  // existentes; las columnas nuevas (tipo, origen, descripcion, catalogo_id) van incluidas.
  async getCasuisticasByDate(date) {
    const { data, error } = await supa
      .from('diagnostico_errores')
      .select('id, sesion_date, casuistica:error, tipo, resultado, origen, descripcion, catalogo_id, fase, regla_vista, regla_codigo, recomendacion_ia, recomendacion_manual, recomendacion:recomendacion_id(nombre), created_at')
      .eq('sesion_date', date)
      .order('created_at', { ascending: true })
    if (error) throw error
    return data
  },

  async saveCasuistica(sesionDate, casuistica, resultado, tipo = null, fase = null) {
    const { data, error } = await supa
      .from('diagnostico_errores')
      .insert({ sesion_date: sesionDate, error: casuistica, resultado, tipo, origen: 'manual', fase })
      .select('id, sesion_date, casuistica:error, tipo, resultado, origen, descripcion, catalogo_id, fase, created_at')
      .single()
    if (error) throw error
    return data
  },

  async deleteCasuistica(id) {
    const { error } = await supa
      .from('diagnostico_errores')
      .delete()
      .eq('id', id)
    if (error) throw error
  },

  async getAllCasuisticas() {
    const { data, error } = await supa
      .from('diagnostico_errores')
      .select('id, sesion_date, casuistica:error, tipo, resultado, origen, descripcion, catalogo_id, fase, regla_vista, regla_codigo, created_at')
      .order('sesion_date', { ascending: false })
    if (error) throw error
    return data
  },

  async getCasuisticasByMonth(year, month) {
    const from = `${year}-${String(month).padStart(2, '0')}-01`
    const lastDay = new Date(year, month, 0).getDate()
    const to = `${year}-${String(month).padStart(2, '0')}-${lastDay}`
    // El nombre del error va para el tooltip del día del calendario. Solo el
    // nombre: la descripción es el resumen largo y ahí no se quiere.
    const { data, error } = await supa
      .from('diagnostico_errores')
      .select('sesion_date, casuistica:error')
      .gte('sesion_date', from)
      .lte('sesion_date', to)
    if (error) throw error
    return data
  },

  // ── Fechas especiales (catalogo_fechas: fomc | festivo | vacaciones | otro) ─

  // Todas las fechas activas de un año (para el calendario y la sección Fechas).
  async getFechasEspeciales(year = null) {
    let q = supa.from('catalogo_fechas').select('*').eq('activa', true)
    if (year) q = q.gte('fecha', `${year}-01-01`).lte('fecha', `${year}-12-31`)
    const { data, error } = await q.order('fecha', { ascending: true })
    if (error) throw error
    return data || []
  },

  async addFechaEspecial(payload) {
    const { data, error } = await supa.from('catalogo_fechas').insert(payload).select().single()
    if (error) throw error
    return data
  },

  async updateFechaEspecial(id, patch) {
    const { error } = await supa.from('catalogo_fechas').update(patch).eq('id', id)
    if (error) throw error
  },

  async deleteFechaEspecial(id) {
    const { error } = await supa.from('catalogo_fechas').delete().eq('id', id)
    if (error) throw error
  },

  // ── Catálogo Casuísticas ─────────────────────────────────────────────────

  async getCatalogoCasuisticas() {
    const { data, error } = await supa
      .from('catalogo_errores')
      .select('*')
      .order('orden', { ascending: true })
    if (error) throw error
    return data
  },

  async addCatalogoCasuistica(nombre, tipo = null, fase = null) {
    const { data: all } = await supa.from('catalogo_errores').select('orden').order('orden', { ascending: false }).limit(1)
    const orden = (all?.[0]?.orden || 0) + 1
    let { data, error } = await supa.from('catalogo_errores').insert({ nombre, tipo, fase, orden }).select().single()
    // Reintento sin `fase` por si la columna aún no existe (pre-migración)
    if (error && /fase/i.test(error.message || '')) {
      ;({ data, error } = await supa.from('catalogo_errores').insert({ nombre, tipo, orden }).select().single())
    }
    if (error) throw error
    return data
  },

  async toggleCatalogoCasuistica(id, activa) {
    const { error } = await supa.from('catalogo_errores').update({ activa }).eq('id', id)
    if (error) throw error
  },

  async renameCatalogoCasuistica(id, nombre) {
    const { error } = await supa.from('catalogo_errores').update({ nombre }).eq('id', id)
    if (error) throw error
  },

  async updateCasuisticaTipo(id, tipo) {
    const { error } = await supa.from('catalogo_errores').update({ tipo: tipo || null }).eq('id', id)
    if (error) throw error
  },

  async updateCasuisticaFase(id, fase) {
    const { error } = await supa.from('catalogo_errores').update({ fase: fase || null }).eq('id', id)
    if (error) throw error
  },

  async deleteCatalogoCasuistica(id) {
    const { error } = await supa.from('catalogo_errores').delete().eq('id', id)
    if (error) throw error
  },

  async updateCasuisticaOrden(id, orden) {
    const { error } = await supa.from('catalogo_errores').update({ orden }).eq('id', id)
    if (error) throw error
  },

  // ── Catálogo Emociones ───────────────────────────────────────────────────

  async getCatalogoEmociones() {
    const { data, error } = await supa
      .from('catalogo_emociones')
      .select('*')
      .eq('activa', true)
      .order('orden', { ascending: true })
    if (error) throw error
    return data
  },

  async addCatalogoEmocion(nombre, emoji) {
    const { data: all } = await supa.from('catalogo_emociones').select('orden').order('orden', { ascending: false }).limit(1)
    const orden = (all?.[0]?.orden || 0) + 1
    const { data, error } = await supa.from('catalogo_emociones').insert({ nombre, emoji: emoji || '😐', orden }).select().single()
    if (error) throw error
    return data
  },

  async toggleCatalogoEmocion(id, activa) {
    const { error } = await supa.from('catalogo_emociones').update({ activa }).eq('id', id)
    if (error) throw error
  },

  async renameCatalogoEmocion(id, nombre, emoji) {
    const { error } = await supa.from('catalogo_emociones').update({ nombre, emoji }).eq('id', id)
    if (error) throw error
  },

  async deleteCatalogoEmocion(id) {
    const { error } = await supa.from('catalogo_emociones').delete().eq('id', id)
    if (error) throw error
  },

  async updateEmocionOrden(id, orden) {
    const { error } = await supa.from('catalogo_emociones').update({ orden }).eq('id', id)
    if (error) throw error
  },

  // ── Rulebook canónico (reglas) ───────────────────────────────────────────
  // (Reemplaza a estrategia_chaumer y setup_reglas, retiradas en Fase 4.)
  // ── El plan de Chaumer para el Coach (fase 6) ────────────────────────────
  // Los cinco documentos que el Coach lee enteros. Los escribe SOLO
  // scripts/plan/sincronizar.mjs; aquí solo se leen. Se guardan en memoria: la caché
  // de prompts de Claude necesita el MISMO texto, byte a byte, en cada turno.
  async getPlanDocumentos() {
    if (_planDocsCache) return _planDocsCache
    const { data, error } = await supa.from('plan_documentos').select('nombre, contenido, huella')
    if (error) throw error
    _planDocsCache = data || []
    return _planDocsCache
  },

  // Una fila por llamada del Coach a Claude: tokens y coste. Sin texto de la conversación.
  async registrarUsoCoach(fila) {
    const { error } = await supa.from('coach_uso').insert(fila)
    if (error) throw error
  },

  // ── La ficha del motor (fase 7, la cadena diaria) ─────────────────────────
  // `motor_fichas` la sube scripts/cadena/subir_dia.py. EL CANDADO VIVE EN LA BD
  // (D-026): la política solo deja leer la ficha de un día registrado
  // (`sesiones.registrada_at`), así que getFichaMotor devuelve null si no lo está.
  // motor_estado dice si hay ficha sin enseñarla: sin_ficha · bloqueada · ok ·
  // sin_jornada · error.
  async motorEstado(fecha) {
    const { data, error } = await supa.rpc('motor_estado', { p_fecha: fecha })
    if (error) throw error
    return data || 'sin_ficha'
  },

  // El mismo estado para un rango, en una llamada (calendario de Claude). Solo dice
  // qué días tienen ficha y si están cerrados; los datos siguen tras el candado.
  async motorEstados(desde, hasta) {
    const { data, error } = await supa.rpc('motor_estados', { p_desde: desde, p_hasta: hasta })
    if (error) throw error
    return data || []
  },

  // Las operaciones del motor de un rango. La política `candado` devuelve solo los
  // días registrados: los cerrados no llegan, y motorEstados dice cuáles son.
  async getMotorRango(desde, hasta) {
    const { data, error } = await supa.from('motor_fichas')
      .select('fecha, estado, dia_fed, grafico_url, operacion:ficha->operacion, tu:ficha->tu_operacion')
      .gte('fecha', desde).lte('fecha', hasta)
      .order('fecha')
    if (error) throw error
    return data || []
  },

  // Lo que necesita la medida del plan de la disciplina (PLAN_MOTOR_DESDE): la operación
  // del motor y la de Kris medida por medir.py, día a día. Map fecha → fila. Las pantallas
  // que entran a la vez comparten una sola petición.
  async getMotorDisciplina() {
    const filas = await this._compartido('motorDisciplina', () => this.getMotorRango(PLAN_MOTOR_DESDE, hoyISO()))
    return new Map(filas.map(f => [f.fecha, f]))
  },

  // «No estoy de acuerdo» con el juicio del motor (D-052): un día por fila. `abierta` no cuenta;
  // se cierra con `motor` (vuelve a contar) o `plan` (Kris tenía razón: no cuenta).
  async cargarCorrecciones() {
    const { data, error } = await supa.from('disciplina_correcciones').select('fecha, regla, etiqueta, texto')
    if (error) throw error
    _CORRECCIONES = new Map((data || []).map(c => [c.fecha, c]))
    return _CORRECCIONES
  },
  async corregirCausa(fecha, regla, etiqueta, texto) {
    const { error } = await supa.from('disciplina_correcciones')
      .upsert({ fecha, regla, etiqueta: (etiqueta || '').trim() || null, texto: (texto || '').trim() || null }, { onConflict: 'fecha' })
    if (error) throw error
    await this.cargarCorrecciones()
  },
  async quitarCorreccion(fecha) {
    const { error } = await supa.from('disciplina_correcciones').delete().eq('fecha', fecha)
    if (error) throw error
    await this.cargarCorrecciones()
  },
  async getDiscusiones() {
    this.cargarCorrecciones().catch(() => {})     // viajan juntas: quien juzga el plan pide las discusiones
    const { data, error } = await supa.from('disciplina_discusiones')
      .select('fecha, nota, estado, creada_at, cerrada_at').order('fecha')
    if (error) throw error
    return data || []
  },
  async abrirDiscusion(fecha, nota) {
    const { error } = await supa.from('disciplina_discusiones')
      .upsert({ fecha, nota: (nota || '').trim() || null, estado: 'abierta', cerrada_at: null }, { onConflict: 'fecha' })
    if (error) throw error
  },
  async cerrarDiscusion(fecha, estado) {
    const { error } = await supa.from('disciplina_discusiones')
      .update({ estado, cerrada_at: new Date().toISOString() }).eq('fecha', fecha)
    if (error) throw error
  },

  // Sin `velas` (~48 KB/día): son para el agente de backtesting, el Journal no las lee.
  async getFichaMotor(fecha) {
    const { data, error } = await supa.from('motor_fichas')
      .select('fecha, estado, dia_fed, umbral_vol, ficha, grafico_url, generada_en, vista_en')
      .eq('fecha', fecha).maybeSingle()
    if (error) throw error
    return data
  },

  // Las velas de 1 minuto que el motor leyó ese día (texto `AAAAMMDD HHMMSS;o;h;l;c;v`,
  // UTC, hora de CIERRE). Aparte de la ficha porque son ~50 KB y solo las quiere el
  // Coach. Mismo candado: sin día registrado, la BD devuelve null.
  async getVelasMotor(fecha) {
    const { data, error } = await supa.from('motor_fichas')
      .select('velas').eq('fecha', fecha).maybeSingle()
    if (error) throw error
    return data?.velas || null
  },

  // La primera vez que Kris ve la ficha (solo si el día está registrado; la BD lo
  // comprueba). Con `diario_editado_at` dice si editó su lectura después de verla.
  async marcarFichaVista(fecha) {
    const { error } = await supa.rpc('motor_marcar_vista', { p_fecha: fecha })
    if (error) throw error
  },

  async getReglas({ capa = null, soloActivas = false } = {}) {
    let q = supa.from('catalogo_reglas').select('*')
    if (capa) q = q.eq('capa', capa)
    if (soloActivas) q = q.eq('activa', true)
    const { data, error } = await q
      .order('capa', { ascending: true })
      .order('orden', { ascending: true })
    if (error) throw error
    return data
  },

  async addRegla(payload) {
    const { data, error } = await supa.from('catalogo_reglas').insert(payload).select('*').single()
    if (error) throw error
    _checklistCache = null
    return data
  },

  async updateRegla(id, patch) {
    const { error } = await supa.from('catalogo_reglas')
      .update({ ...patch, updated_at: new Date().toISOString() }).eq('id', id)
    if (error) throw error
    _checklistCache = null
  },

  async deleteRegla(id) {
    // Soft-delete: si es regla de checklist tiene historial en sesion_checklist (FK).
    // Se desactiva en vez de borrar para no romper la integridad ni la disciplina.
    const { error } = await supa.from('catalogo_reglas').update({ activa: false }).eq('id', id)
    if (error) throw error
    _checklistCache = null
  },

  // ── Diagnósticos Diarios ─────────────────────────────────────────────────

  async getDiagnosticoByDate(date) {
    const { data, error } = await supa
      .from('diagnosticos_diarios')
      .select('*')
      .eq('sesion_date', date)
      .maybeSingle()
    if (error) throw error
    return data
  },

  async saveDiagnostico(payload) {
    const { error } = await supa
      .from('diagnosticos_diarios')
      .upsert(payload, { onConflict: 'sesion_date' })
    if (error) throw error
  },

  // `antesDe` (YYYY-MM-DD, EXCLUSIVA): solo diagnósticos de días anteriores. El Coach
  // la pasa con la fecha analizada para no meterle en el prompt lo que pasó DESPUÉS
  // de ese día (al re-analizar el 8-jul se le colaban los resúmenes de agosto).
  // Sin ella devuelve todo el historial (la sección Historial lo lista completo).
  async getHistorialCompacto(limit = 60, antesDe = null) {
    let q = supa
      .from('diagnosticos_diarios')
      .select('sesion_date, sec_resumen_compacto, setups_json, estado_emocional_fin_id, patron_detectado, patron_descripcion')
      .not('sec_resumen_compacto', 'is', null)
    if (antesDe) q = q.lt('sesion_date', antesDe)
    const { data, error } = await q
      .order('sesion_date', { ascending: false })
      .limit(limit)
    if (error) throw error
    return data
  },

  // ── Errores de la IA (ocurrencias: diagnostico_errores) ──────────────────

  // Guarda los errores confirmados de la IA. Cada error trae { nombre, tipo, detalle }.
  // - Crea la entrada en catalogo_errores si el nombre es nuevo.
  // - Dedup por nombre: si coincide con uno manual del día → lo marca 'ambos'.
  async saveErroresIA(sesionDate, errores) {
    // Reset: borrar IA previos y revertir 'ambos' → 'manual'
    await supa.from('diagnostico_errores').delete().eq('sesion_date', sesionDate).eq('origen', 'ia')
    await supa.from('diagnostico_errores').update({ origen: 'manual' })
      .eq('sesion_date', sesionDate).eq('origen', 'ambos')

    if (!errores?.length) return

    // Ocurrencias existentes del día
    const { data: existentes } = await supa.from('diagnostico_errores')
      .select('id, error, origen').eq('sesion_date', sesionDate)
    const existMap = {}
    ;(existentes || []).forEach(e => { existMap[(e.error || '').toLowerCase().trim()] = e })

    // Catálogo de errores (para enlazar o crear)
    const { data: cat } = await supa.from('catalogo_errores').select('id, nombre, orden')
    const catMap = {}
    let maxOrden = 0
    ;(cat || []).forEach(c => {
      catMap[(c.nombre || '').toLowerCase().trim()] = c.id
      if ((c.orden || 0) > maxOrden) maxOrden = c.orden
    })

    // Catálogo de recomendaciones (para enlazar o crear)
    const { data: catRec } = await supa.from('catalogo_recomendaciones').select('id, nombre')
    const recCatMap = {}
    ;(catRec || []).forEach(r => { recCatMap[(r.nombre || '').toLowerCase().trim()] = r.id })

    for (const e of errores) {
      const nombre = (e.nombre || '').trim()
      if (!nombre) continue
      const key = nombre.toLowerCase()

      const match = existMap[key]
      if (match) {
        // ya existe ese día (manual) → confirmado por ambos
        if (match.origen === 'manual') {
          const upd = { origen: 'ambos', descripcion: e.detalle || null }
          if (e.fase) upd.fase = e.fase
          if (e.reglaVista != null) upd.regla_vista = e.reglaVista
          if (e.reglaCodigo) upd.regla_codigo = e.reglaCodigo
          await supa.from('diagnostico_errores').update(upd).eq('id', match.id)
        }
        continue
      }

      // Enlazar o crear en el catálogo
      let catId = catMap[key]
      if (!catId) {
        const { data: creado } = await supa.from('catalogo_errores')
          .insert({ nombre, tipo: e.tipo || null, orden: ++maxOrden, activa: true })
          .select('id').single()
        catId = creado?.id || null
        catMap[key] = catId
      }

      // Enlazar o crear recomendación en el catálogo
      let recId = null
      const recNombre = (e.recNombre || '').trim()
      if (recNombre && recNombre.toLowerCase() !== 'ninguna') {
        const recKey = recNombre.toLowerCase()
        if (!recCatMap[recKey]) {
          const { data: allRec } = await supa.from('catalogo_recomendaciones').select('orden').order('orden', { ascending: false }).limit(1)
          const recOrden = (allRec?.[0]?.orden || 0) + 1
          const { data: recCreado } = await supa.from('catalogo_recomendaciones')
            .insert({ nombre: recNombre, tipo: e.tipo || null, orden: recOrden, activa: true })
            .select('id').single()
          recId = recCreado?.id || null
          recCatMap[recKey] = recId
        } else {
          recId = recCatMap[recKey]
        }
      }

      await supa.from('diagnostico_errores').insert({
        sesion_date: sesionDate,
        error: nombre,
        tipo: e.tipo || null,
        resultado: e.resultado || null,
        descripcion: e.detalle || null,
        catalogo_id: catId,
        origen: 'ia',
        fase: e.fase || null,
        regla_vista: e.reglaVista == null ? null : e.reglaVista,
        // Regla del checklist que este error contradice (NULL = ninguna). Hace que
        // la disciplina la cuente como incumplida aunque la casilla esté marcada.
        regla_codigo: e.reglaCodigo || null,
        recomendacion_id: recId,
        recomendacion_ia: (e.recTexto && e.recTexto.toLowerCase() !== 'ninguna') ? e.recTexto : null,
        recomendacion_manual: e.recManual || null,
      })
      existMap[key] = { origen: 'ia' }
    }
  },

  // Errores recientes (planos) para detección de patrones e historial.
  // Devuelve `descripcion` (alias de error) para compatibilidad con el Coach.
  // `antesDe` (YYYY-MM-DD, EXCLUSIVA): mismo criterio que `getHistorialCompacto`.
  // Los patrones repetidos que ve el Coach deben ser los que ya existían ESE día,
  // no los que se acumularon después.
  async getErroresHistoricos(limit = 600, antesDe = null) {
    let q = supa
      .from('diagnostico_errores')
      .select('sesion_date, tipo, descripcion:error, origen, resultado')
    if (antesDe) q = q.lt('sesion_date', antesDe)
    const { data, error } = await q
      .order('sesion_date', { ascending: false })
      .limit(limit)
    if (error) throw error
    return data
  },

  // ── Catálogo de Recomendaciones ──────────────────────────────────────────

  async getCatalogoRecomendaciones() {
    const { data, error } = await supa
      .from('catalogo_recomendaciones')
      .select('*')
      .order('orden', { ascending: true })
    if (error) throw error
    return data
  },

  async addCatalogoRecomendacion(nombre, tipo = null) {
    const { data: all } = await supa.from('catalogo_recomendaciones').select('orden').order('orden', { ascending: false }).limit(1)
    const orden = (all?.[0]?.orden || 0) + 1
    const { data, error } = await supa.from('catalogo_recomendaciones').insert({ nombre, tipo, orden }).select().single()
    if (error) throw error
    return data
  },

  async toggleCatalogoRecomendacion(id, activa) {
    const { error } = await supa.from('catalogo_recomendaciones').update({ activa }).eq('id', id)
    if (error) throw error
  },

  async updateRecomendacionManual(diagnosticoErrorId, texto) {
    const { error } = await supa.from('diagnostico_errores').update({ recomendacion_manual: texto || null }).eq('id', diagnosticoErrorId)
    if (error) throw error
  },

  // ── Experimentos ─────────────────────────────────────────────────────────

  async getCatalogoExperimentos() {
    const { data, error } = await supa
      .from('catalogo_experimentos')
      .select('*')
      .order('orden', { ascending: true })
    if (error) throw error
    return data
  },

  async addExperimento(nombre, descripcion = null) {
    const { data: all } = await supa.from('catalogo_experimentos').select('orden').order('orden', { ascending: false }).limit(1)
    const orden = (all?.[0]?.orden || 0) + 1
    const { data, error } = await supa.from('catalogo_experimentos').insert({ nombre, descripcion, orden }).select().single()
    if (error) throw error
    return data
  },

  async toggleExperimento(id, activo) {
    const { error } = await supa.from('catalogo_experimentos').update({ activo }).eq('id', id)
    if (error) throw error
  },

  async getExperimentosByDate(date) {
    const { data, error } = await supa
      .from('diagnostico_experimentos')
      .select('*, experimento:catalogo_experimentos(nombre)')
      .eq('sesion_date', date)
    if (error) throw error
    return data
  },

  async saveExperimentoRegistro(sesionDate, experimentoId, presente, resultado, nota, valor) {
    const { error } = await supa
      .from('diagnostico_experimentos')
      .upsert({
        sesion_date: sesionDate,
        experimento_id: experimentoId,
        presente: presente ?? false,
        resultado: resultado || null,
        nota: nota || null,
        valor: valor ?? null,
      }, { onConflict: 'sesion_date,experimento_id' })
    if (error) throw error
  },

  async getAllExperimentoRegistros() {
    const { data, error } = await supa
      .from('diagnostico_experimentos')
      .select('*, experimento:catalogo_experimentos(nombre)')
      .eq('presente', true)
      .order('sesion_date', { ascending: false })
    if (error) throw error
    return data
  },

  // ── Objetivos / reglas ───────────────────────────────────────────────────

  async getObjetivos() {
    // Los límites de riesgo ya no viven aquí sino en `parametros_*` (D-055): quien pedía los objetivos para juzgar
    // un día los necesita cargados, así que viajan juntos. Si fallan, `limiteDe` da null y no se inventa nada.
    const [{ data, error }] = await Promise.all([
      supa.from('objetivos').select('*').eq('id', 1).maybeSingle(),
      this.cargarParametros().catch(() => null),
    ])
    if (error) throw error
    if (data) _cuentaPrincipalCache = data.cuenta_principal || _cuentaPrincipalCache
    return data
  },

  // Cuenta principal del journal (P&L, análisis, Coach). Cacheada tras la 1ª
  // lectura de objetivos; fallback a la PA histórica si aún no se ha configurado.
  cuentaPrincipal() { return _cuentaPrincipalCache },

  // ── Contadores de la pantalla Otros ──────────────────────────────────────
  // Cada conteo va con `head: true`: Supabase devuelve el total en la cabecera
  // Content-Range y CERO filas, así que el payload no crece con la tabla. Todos
  // en paralelo y el resultado cacheado 5 min, para que entrar y salir de Otros
  // no repita nada.
  //
  // Ninguna consulta puede tumbar la pantalla: la que falle devuelve `null` y su
  // tarjeta pinta "—". Devuelve datos EN CRUDO — el texto lo compone `Otros`,
  // que es quien sabe cómo se escribe cada tarjeta.
  async getResumenOtros({ force = false } = {}) {
    if (!force && _resumenOtros && Date.now() - _resumenOtros.t < RESUMEN_OTROS_TTL) {
      return _resumenOtros.datos
    }

    const cuenta = (tabla, filtro) => {
      let q = supa.from(tabla).select('*', { count: 'exact', head: true })
      if (filtro) q = filtro(q)
      return q.then(({ count, error }) => (error ? null : count)).catch(() => null)
    }
    const primero = (tabla, col, filtro) => {
      let q = supa.from(tabla).select(col)
      if (filtro) q = filtro(q)
      return q.limit(1)
        .then(({ data, error }) => (error || !data || !data.length ? null : data[0][col]))
        .catch(() => null)
    }
    // El año, en LOCAL. `getFullYear` sí es seguro: lo que rompe es sacar el día
    // de `toISOString()` sobre el instante actual, no leer el año del Date local.
    const anio = new Date().getFullYear()

    const [
      trades, ultimo, imagenes, experimentos, reglas,
      errores, emociones, recomendaciones, setups, variantes,
      fechas, proxima, chaumerDias, btJornadas, btUltima,
      diasMes, apexActivas, apexQuemadas,
    ] = await Promise.all([
      cuenta('trades'),
      primero('trades', 'trade_date', q => q.order('trade_date', { ascending: false })),
      cuenta('sesiones', q => q.not('imagen_url', 'is', null)),
      cuenta('catalogo_experimentos', q => q.eq('activo', true)),
      cuenta('catalogo_reglas', q => q.eq('origen', 'plan_regla').eq('es_checklist', false).eq('activa', true)),
      cuenta('catalogo_errores', q => q.eq('activa', true)),
      cuenta('catalogo_emociones', q => q.eq('activa', true)),
      cuenta('catalogo_recomendaciones', q => q.eq('activa', true)),
      cuenta('catalogo_setups', q => q.eq('activo', true)),
      cuenta('catalogo_setup_variantes', q => q.eq('activo', true)),
      cuenta('catalogo_fechas', q => q.eq('activa', true).gte('fecha', `${anio}-01-01`).lte('fecha', `${anio}-12-31`)),
      primero('catalogo_fechas', 'fecha', q => q.eq('activa', true).gte('fecha', hoyISO()).order('fecha', { ascending: true })),
      cuenta('chaumer_operativas'),
      cuenta('bt_jornadas'),
      primero('bt_jornadas', 'fecha', q => q.order('fecha', { ascending: false })),
      cuenta('sesiones', q => q.gte('sesion_date', hoyISO().slice(0, 8) + '01').lte('sesion_date', hoyISO())),
      cuenta('apex_cuentas', q => q.eq('activa', true)),
      cuenta('apex_cuentas', q => q.eq('estado', 'quemada')),
    ])

    // La tarjeta de Datos cuenta los ítems de los cinco catálogos que se editan
    // ahí dentro. Si falta alguno la suma sale `null`: mejor "—" que un total
    // que parece completo y no lo es.
    const partes = [errores, emociones, experimentos, recomendaciones, setups, variantes]
    const catalogos = partes.some(p => p == null) ? null : partes.reduce((a, b) => a + b, 0)

    const datos = {
      trades:       { n: trades, ultimo },
      gallery:      { n: imagenes },
      experimentos: { n: experimentos },
      estrategia:   { n: reglas },
      data:         { n: catalogos, cuenta: _cuentaPrincipalCache },
      fechas:       { n: fechas, proxima },
      chaumer:      { n: chaumerDias },
      backtesting:  { n: btJornadas, ultimo: btUltima },
      disciplina:   { n: diasMes },
      apex:         { n: apexActivas, quemadas: apexQuemadas },
      comparar:     { n: 4 },   // Mío · Chaumer · Bot · manual
    }
    _resumenOtros = { t: Date.now(), datos }
    return datos
  },
  async fetchCuentaPrincipal() {
    try { const o = await this.getObjetivos(); return o?.cuenta_principal || _cuentaPrincipalCache }
    catch { return _cuentaPrincipalCache }
  },

  async saveObjetivos(payload) {
    const { error } = await supa
      .from('objetivos')
      .upsert({ id: 1, ...payload, updated_at: new Date().toISOString() }, { onConflict: 'id' })
    if (error) throw error
    if ('cuenta_principal' in payload && payload.cuenta_principal) _cuentaPrincipalCache = payload.cuenta_principal
  },

  // Capital inicial (base de la Rentabilidad % de Análisis) en objetivos.capital_inicial.
  // Antes vivía solo en el localStorage ('annual_capital_inicial'): si este navegador
  // aún lo tiene y Supabase no, se sube una vez y se borra de aquí. 0 = sin configurar.
  async getCapitalInicial() {
    const o = await this.getObjetivos().catch(() => null)
    const enBD = parseFloat(o?.capital_inicial) || 0
    if (enBD > 0) return enBD
    let viejo = 0
    try { viejo = parseFloat(localStorage.getItem('annual_capital_inicial') || '0') || 0 } catch (_) {}
    if (viejo > 0) {
      try {
        await this.saveObjetivos({ capital_inicial: viejo })
        try { localStorage.removeItem('annual_capital_inicial') } catch (_) {}
      } catch (_) {}
    }
    return viejo
  },

  // Nombres de cuenta conocidos (de trades + apex_cuentas) para selectores.
  async getCuentasConocidas() {
    const [t, a] = await Promise.all([
      supa.from('trades').select('account'),
      supa.from('apex_cuentas').select('numero_cuenta'),
    ])
    const set = new Set()
    ;(t.data || []).forEach(r => r.account && set.add(r.account))
    ;(a.data || []).forEach(r => r.numero_cuenta && set.add(r.numero_cuenta))
    return [...set].sort()
  },

  // ── Parámetros (D-055) ───────────────────────────────────────────────────
  // Llena la caché de `limiteDe` (5 min; `force` tras guardar). Las pantallas que juzgan un día pasan por aquí.
  async cargarParametros({ force = false } = {}) {
    if (!force && _PARAMS && Date.now() - _PARAMS.t < 300000) return _PARAMS
    const p = await this._compartido('parametros', () => this.getParametros())
    _PARAMS = { ...p, t: Date.now() }
    return _PARAMS
  },
  // Las cuatro tablas de una vez: la pestaña Parámetros de Datos las pinta todas.
  async getParametros() {
    const [c, p, k, v] = await Promise.all([
      supa.from('parametros_claves').select('*').order('orden'),
      supa.from('parametros_perfiles').select('*').order('creado_at'),
      supa.from('parametros_cuentas').select('*').order('cuenta'),
      supa.from('parametros_valores').select('*').order('desde'),
    ])
    for (const r of [c, p, k, v]) if (r.error) throw r.error
    return { claves: c.data || [], perfiles: p.data || [], cuentas: k.data || [], valores: v.data || [] }
  },
  // Un valor nunca se pisa: fila nueva con su `desde`. Si ya hay una de esa clave, perfil y
  // fecha, se corrige esa (el índice único es por clave, perfil y desde).
  async guardarParametro({ clave, perfil = null, numero = null, texto = null, desde, nota = null }) {
    let q = supa.from('parametros_valores').select('id').eq('clave', clave).eq('desde', desde)
    q = perfil ? q.eq('perfil', perfil) : q.is('perfil', null)
    const { data: ya, error: e1 } = await q.maybeSingle()
    if (e1) throw e1
    const fila = { clave, perfil, numero, texto, desde, nota }
    const { error } = ya
      ? await supa.from('parametros_valores').update(fila).eq('id', ya.id)
      : await supa.from('parametros_valores').insert(fila)
    if (error) throw error
    this._parametrosCambiaron()
  },
  // Un cambio de parámetros invalida la caché de límites: la siguiente pantalla juzga con lo nuevo.
  _parametrosCambiaron() { _PARAMS = null; this.cargarParametros({ force: true }).catch(() => {}) },
  // Solo los programados (desde > hoy): el pasado ya juzgó días.
  async borrarParametro(id) {
    const { error } = await supa.from('parametros_valores').delete().eq('id', id).gt('desde', hoyISO())
    if (error) throw error
    this._parametrosCambiaron()
  },
  async asignarPerfil(cuenta, perfil) {
    const { error } = await supa.from('parametros_cuentas')
      .upsert({ cuenta, perfil, actualizada_at: new Date().toISOString() }, { onConflict: 'cuenta' })
    if (error) throw error
    this._parametrosCambiaron()
  },
  async quitarCuentaPerfil(cuenta) {
    const { error } = await supa.from('parametros_cuentas').delete().eq('cuenta', cuenta)
    if (error) throw error
    this._parametrosCambiaron()
  },
  // Un perfil nuevo nace con los valores de hoy de otro (su riesgo y gestión), desde hoy.
  async crearPerfil(nombre, base) {
    const codigo = nombre.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
      .replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'perfil'
    const { error } = await supa.from('parametros_perfiles').insert({ codigo, nombre })
    if (error) throw error
    const { valores, claves } = await this.getParametros()
    const hoy = hoyISO()
    const filas = claves.filter(k => k.ambito === 'perfil' && !k.calculado)
      .map(k => paramVigente(valores, k.clave, base, hoy)).filter(Boolean)
      .map(v => ({ clave: v.clave, perfil: codigo, numero: v.numero, texto: v.texto, desde: hoy, nota: `copiado de ${base}` }))
    if (filas.length) {
      const { error: e2 } = await supa.from('parametros_valores').insert(filas)
      if (e2) throw e2
    }
    return codigo
  },

  // ── Apex Tracker ─────────────────────────────────────────────────────────

  async getApexCuentas() {
    const { data, error } = await supa
      .from('apex_cuentas')
      .select('*')
      .order('nombre', { ascending: true })
    if (error) throw error
    return data
  },

  async saveApexCuenta(payload) {
    const { data, error } = await supa
      .from('apex_cuentas')
      .upsert(payload)
      .select()
      .single()
    if (error) throw error
    return data
  },

  // Día manual: vive en apex_trades como tipo='dia' (account = número de cuenta).
  // Idempotente por (account, fecha): borra el día previo y reinserta.
  async saveApexRegistro({ account, fecha, pnl_dia, balance, threshold, contratos, nota }) {
    if (!account) throw new Error('La cuenta necesita número de cuenta para registrar días')
    await supa.from('apex_trades').delete().eq('account', account).eq('trade_date', fecha).eq('tipo', 'dia')
    const { error } = await supa.from('apex_trades').insert({
      account, trade_date: fecha, profit: pnl_dia, balance, threshold,
      contratos: contratos ?? null, nota: nota ?? null, tipo: 'dia',
    })
    if (error) throw error
  },

  async deleteApexRegistro(id) {
    const { error } = await supa.from('apex_trades').delete().eq('id', id)
    if (error) throw error
  },

  async saveApexPlan(cuentaId, perfil, ritmo) {
    const { error } = await supa
      .from('apex_cuentas')
      .update({ plan_perfil: perfil, plan_ritmo: ritmo })
      .eq('id', cuentaId)
    if (error) throw error
  },

  async getApexTrades() {
    const { data, error } = await supa
      .from('apex_trades')
      .select('*')
      .order('trade_date', { ascending: true })
      .order('entry_time', { ascending: true })
    if (error) throw error
    return data
  },

  // ── Autenticación (Supabase Auth) ──────────────────────────────────────────
  // ── Chaumer: sus operativas (comparador) ─────────────────────────────────
  // Solo SU lado. El de Kris se lee de `sesiones` + `trades`: duplicarlo aquí
  // daría dos copias que se desincronizan.
  //
  // `hora_entrada` va en ET, no en hora Colombia como `trades.entry_time`.
  // `puntos` va en PUNTOS con signo, nunca en dólares.

  // Whitelist de columnas. `upsertSesion` ya enseñó que una clave que no sea
  // columna revienta el guardado entero con PGRST204, así que el payload se
  // filtra en vez de mandarse tal cual.
  CHAUMER_COLS: ['fecha', 'opero', 'setup_codigo', 'hora_entrada', 'resultado',
                 'puntos', 'contexto', 'imagen_url', 'notas', 'motivo_no_opero'],

  async getChaumerOperativa(fecha) {
    const { data, error } = await supa
      .from('chaumer_operativas').select('*').eq('fecha', fecha).maybeSingle()
    if (error) throw error
    return data
  },

  // Lo que hizo el bot (D-038): una fila por día y cuenta, también los días sin operación. Para el
  // calendario «Bot» (calendarios.js). Sin `sello_motor` ni los campos de la cadena (fase 5).
  async getBotOperaciones() {
    const { data, error } = await supa.from('bot_operaciones')
      .select('id, fecha, cuenta, resultado, motivo, setup, direccion, hora_orden, entrada, stop, objetivo, riesgo, ' +
              'contratos, hora_llenado, precio_llenado, deslizamiento_ticks, hora_salida, precio_salida, puntos, pnl_neto, eventos')
      .order('fecha').order('id')
    if (error) throw error
    return data || []
  },

  async getChaumerOperativas({ from = null, to = null } = {}) {
    let q = supa.from('chaumer_operativas').select('*')
    if (from) q = q.gte('fecha', from)
    if (to) q = q.lte('fecha', to)
    const { data, error } = await q.order('fecha', { ascending: false })
    if (error) throw error
    return data || []
  },

  async upsertChaumerOperativa(payload) {
    const fila = { updated_at: new Date().toISOString() }
    this.CHAUMER_COLS.forEach(c => { if (c in payload) fila[c] = payload[c] })
    if (!fila.fecha) throw new Error('Falta la fecha de la operativa')

    // La BD tiene dos CHECK que impiden mezclar los dos casos. Se normaliza aquí
    // en vez de dejar que reviente: al pasar un día de "operó" a "no operó", los
    // datos de la edición anterior seguirían en el payload.
    if (fila.opero === false) {
      fila.setup_codigo = null; fila.hora_entrada = null
      fila.resultado = null;    fila.puntos = null
    } else if (fila.opero === true) {
      fila.motivo_no_opero = null
    }

    const { data, error } = await supa
      .from('chaumer_operativas').upsert(fila, { onConflict: 'fecha' }).select().single()
    if (error) throw error
    return data
  },

  async deleteChaumerOperativa(fecha) {
    const { error } = await supa.from('chaumer_operativas').delete().eq('fecha', fecha)
    if (error) throw error
  },

  // Declara "vi un setup válido y no entré" desde el comparador. Escribe en
  // `sesiones`, en los campos que ya existen y que rellena el Diario — no en una
  // tabla nueva —, así que el Coach y Disciplina se enteran solos.
  //
  // `setup_observado` guarda el NOMBRE de la variante, no su código: es lo que
  // hace el Diario (form.js pone `value="${v.nombre}"` en el <option>).
  //
  // Ojo: esto NO pasa por el Worker `/api/session` como `upsertSesion`. Es
  // deliberado — aquel manda el payload completo y escribe todas sus claves como
  // columnas; para tocar tres campos, un upsert dirigido de PostgREST solo altera
  // esos tres y no puede vaciar el resto de la fila por descuido.
  async marcarSetupNoTomado(fecha, setupNombre, motivo) {
    const { error } = await supa.from('sesiones').upsert({
      sesion_date: fecha,
      setup_valido_no_tomado: true,
      setup_observado: setupNombre || null,
      motivo_no_entrada: motivo || null,
    }, { onConflict: 'sesion_date' })
    if (error) throw error
  },

  // ── Backtesting: la bitácora (bt_cabecera · bt_jornadas · bt_operaciones) ──
  // Backtesting VISUAL de días pasados, hecho a mano. Nunca se mezcla con
  // `trades` ni `apex_trades`. El P&L se calcula al GUARDAR, en la función
  // `bt_guardar_jornada` de la BD (jornada + operaciones en una transacción), y se
  // guarda neto y congelado: aquí no se recalcula nada.
  // El portal lee estas mismas tablas por las vistas `portal_bt_*` (solo lectura).

  async getBacktesting() {
    const [cab, jor] = await Promise.all([
      supa.from('bt_cabecera').select('*').eq('id', 1).maybeSingle(),
      supa.from('bt_jornadas')
        .select('*, operaciones:bt_operaciones(*)')
        .order('fecha', { ascending: false }),
    ])
    if (cab.error) throw cab.error
    if (jor.error) throw jor.error
    // Las operaciones de cada jornada, en su orden (se ordena aquí y no en la
    // consulta: con el alias, el orden del recurso embebido es ambiguo).
    const jornadas = (jor.data || []).map(j => ({
      ...j, operaciones: (j.operaciones || []).slice().sort((a, b) => a.orden - b.orden),
    }))
    return { cabecera: cab.data, jornadas }
  },

  // `payload` = { id?, fecha, imagen, notas, operaciones: [{ hora, direccion, setup,
  // puntos, resultado, observaciones }] }. Devuelve el id de la jornada.
  async guardarBtJornada(payload) {
    const { data, error } = await supa.rpc('bt_guardar_jornada', { p: payload })
    if (error) {
      if (error.code === '23505') throw new Error('Esa fecha ya está registrada: corrígela desde su fila')
      throw error
    }
    return data
  },

  // Las operaciones se van con ella (ON DELETE CASCADE). El gráfico se queda en
  // Cloudinary: el preset sin firma no permite borrar.
  async borrarBtJornada(id) {
    const { error } = await supa.from('bt_jornadas').delete().eq('id', id)
    if (error) throw error
  },

  // Los datos de inicio. `valor_punto` no se toca desde aquí: sale del plan.
  async guardarBtCabecera({ valor_inicial, contratos, instrumento, comision }) {
    const { error } = await supa.from('bt_cabecera')
      .update({ valor_inicial, contratos, instrumento, comision, actualizada_en: new Date().toISOString() })
      .eq('id', 1)
    if (error) throw error
  },

  async getSession() {
    const { data } = await supa.auth.getSession()
    return data.session
  },

  // El Worker (`/api/session`, `/api/claude`) se autentica con el MISMO login del
  // Journal: va el `access_token` de la sesión de Supabase. Hasta el 12/10/2026 iba
  // una clave aparte (`dashboard_secret`) que Kris tecleaba en ⚙ Ajustes y que se
  // perdía al borrar los datos del sitio; ya no existe.
  // `getSession()` refresca el token solo si está por caducar, así que no hay que
  // cachear esto: se pide en cada llamada.
  async cabecerasWorker(extra = {}) {
    const ses = await DB.getSession()
    if (!ses?.access_token) throw new Error('Tu sesión caducó — vuelve a iniciar sesión')
    return { 'Content-Type': 'application/json', Authorization: `Bearer ${ses.access_token}`, ...extra }
  },
  async signIn(email, password) {
    const { error } = await supa.auth.signInWithPassword({ email, password })
    if (error) throw error
  },
  async signOut() {
    await supa.auth.signOut()
  },
  // No pide la contraseña actual: Supabase no la exige para una sesión ya
  // autenticada, y pedirla solo daría una falsa sensación de comprobación.
  async changePassword(nueva) {
    const { error } = await supa.auth.updateUser({ password: nueva })
    if (error) throw error
  },

}
