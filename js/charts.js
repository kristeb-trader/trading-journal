// Análisis unificado — filtros Mes / Trimestre / Anual, gráficas adaptativas
const Charts = (() => {
  let allTrades   = []
  let allSesiones = []
  let allCas      = []
  let allFechasEsp = []   // para el contexto de disciplina (regla FOMC)
  let allMotor            // la medida del plan (desde el 01/10); undefined = no cargó
  let allDiscusiones = [] // «no estoy de acuerdo» (D-052): esos días no cuentan
  const instances = {}

  let period   = 'year'                        // month | quarter | year — Análisis abre en Anual
  let curYear  = new Date().getFullYear()
  let curMonth = new Date().getMonth() + 1     // 1-12 (para period=month)
  let curQ     = Math.floor(new Date().getMonth() / 3) + 1  // 1-4 (para period=quarter)
  let capital  = 0   // objetivos.capital_inicial (Otros → Datos); 0 = sin configurar → «—»
  // Etiquetas que filtran toda la pantalla (rediseño «Cristal»). El setup lo declara la sesión, no el trade.
  let chip = 0
  // En el Bot y Chaumer el setup va en la operación (`t.setup`).
  const setupDeT = (t, setup) => (esMio() ? setup[t.trade_date] : t.setup) || ''
  const CHIPS = [
    ['Todas', () => true],
    ['Continuación', (t, setup) => /^continuaci/i.test(setupDeT(t, setup))],
    ['Reingreso', (t, setup) => /^reingreso/i.test(setupDeT(t, setup))],
    ['Largos', t => t.market_pos === 'Long'],
    ['Cortos', t => t.market_pos === 'Short'],
  ]
  const CHIPS_BOT = [...CHIPS, ['Simulado', t => t.simulado], ['En vivo', t => !t.simulado]]
  const chips = () => (fuente === 'bot' ? CHIPS_BOT : CHIPS)

  // De quién es el análisis (26 dic, Kris): el mío, el del Bot o el de Chaumer. Los otros dos salen del Comparador
  // (Calendarios.opsAnalisis) en forma de trade. Ahí no hay disciplina —solo se mide en Kris— y su sitio lo ocupan los
  // Puntos; la rentabilidad va sobre el mismo capital, para compararlos. Siempre se abre en «Mío».
  const FUENTES = [
    { k: 'mio',     label: 'Mío',     icono: 'ti-user' },
    { k: 'bot',     label: 'Bot',     icono: 'ti-cpu' },
    { k: 'chaumer', label: 'Chaumer', icono: 'ti-arrows-diff' },
  ]
  let fuente = 'mio'
  let ajena = null        // lo que devuelve opsAnalisis de la fuente elegida
  let pedido = 0          // descarta la respuesta de una fuente que ya no se mira
  const esMio = () => fuente === 'mio'
  const tradesFuente = () => (esMio() ? allTrades : ajena?.ops || [])

  const MONTHS  = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre']
  const MONTH_S = ['Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Sep','Oct','Nov','Dic']

  const HELP_TEXTS = {
    kpiPnl:     { title: 'P&L Neto', text: 'Suma de ganancias y pérdidas del período (incluye Break Even ±$6).' },
    kpiWin:     { title: 'Efectividad', text: 'Trades en target sobre los que acabaron en target o en stop: la misma cifra que la columna Efectividad del Resumen.' },
    kpiTrades:  { title: 'Total Trades', text: 'Trades reales del período (sin break-even). Mismo criterio que el calendario. Debajo, cuántos acabaron en positivo y cuántos en negativo.' },
    kpiRent:    { title: 'Rentabilidad', text: 'P&L del período sobre el capital inicial configurado.' },
    kpiPnlCalc: { title: 'P&L calculado', text: 'De Chaumer se registran los puntos, no el dinero: este P&L se calcula con el valor del punto, los contratos y la comisión de los datos de inicio del backtesting.' },
    kpiPuntos:  { title: 'Puntos', text: 'Suma de los puntos ganados y perdidos en el período. No depende del número de contratos, así que es la forma más justa de comparar. La disciplina solo se mide en tus trades.' },
    kpiEfec:    { title: 'Efectividad', text: 'Tasa de acierto pura: Targets ÷ (Targets + Stops).' },
    kpiDisc:    { title: 'Disciplina Total', text: 'Desde el 01/10: tus trades que cumplían las reglas según el motor, y tus días sin operar en que el plan no daba ninguna operación (si la daba, es un setup válido no tomado). Los días sin conexión y los que están en discusión no cuentan. Antes: % de ítems del checklist cumplidos. Mismo cálculo que el calendario y Disciplina.' },
    kpiCons:    { title: 'Consistencia', text: 'Sub-períodos positivos: en Mes cuenta semanas, en Trimestre/Año cuenta meses. Al lado, cuántos acabaron en positivo y cuántos en negativo. Los que no tienen trades no cuentan.' },
    equity:     { title: 'Curva de Equity', text: 'P&L acumulado a lo largo del período (por día en Mes/Trimestre, por mes en Anual). El relleno se tiñe de verde sobre cero y de rojo bajo cero. «Máx» y «Mín» marcan el punto más alto y el más bajo del acumulado, con su día.' },
    pnlBars:    { title: 'P&L por sub-período', text: 'P&L de cada semana (Mes) o mes (Trimestre/Anual). La barra de arriba reparte los que acabaron en positivo y en negativo.' },
    results:    { title: 'Distribución de resultados', text: 'Proporción de Target / Stop / Break Even / Otro.' },
  }

  const COLORS = { accent:'#1D9E75', red:'#E24B4A', text:'#9B9B8E', grid:'rgba(255,255,255,0.06)' }
  const baseOptions = {
    responsive: true, maintainAspectRatio: false,
    plugins: {
      legend: { labels: { color: COLORS.text, font: { size: 12 } } },
      tooltip: { backgroundColor:'#2a2a28', titleColor:'#F4F3EF', bodyColor:'#9B9B8E', borderColor:COLORS.grid, borderWidth:1 },
    },
    scales: {
      x: { ticks: { color: COLORS.text, maxRotation: 45 }, grid: { color: COLORS.grid } },
      y: { ticks: { color: COLORS.text }, grid: { color: COLORS.grid } },
    },
  }

  // Plugin: etiqueta de valor ($) encima/debajo de cada barra
  // Etiquetas SELECTIVAS: solo el mejor y el peor sub-período. Un número sobre
  // cada barra convierte el gráfico en un muro de cifras que nadie lee y que se
  // pisan entre sí con 12 meses — era lo que hacía que se viera desordenado.
  // El resto de valores los cargan el eje y el tooltip.
  // El texto va en tinta, nunca en el color de la serie: el color ya lo lleva la
  // barra que hay debajo.
  const barValueLabels = {
    id: 'barValueLabels',
    afterDatasetsDraw(chart) {
      const { ctx } = chart
      const meta = chart.getDatasetMeta(0)
      const data = chart.data.datasets[0].data
      const reales = data.map((v, i) => ({ v, i })).filter(x => typeof x.v === 'number' && x.v !== 0)
      if (!reales.length) return
      const destacar = new Set()
      destacar.add(reales.reduce((a, b) => (b.v > a.v ? b : a)).i)
      destacar.add(reales.reduce((a, b) => (b.v < a.v ? b : a)).i)
      ctx.save()
      ctx.font = '700 11px system-ui, sans-serif'
      ctx.textAlign = 'center'
      ctx.fillStyle = '#F4F3EF'   // --text; el canvas no resuelve variables CSS
      const { top, bottom } = chart.chartArea
      meta.data.forEach((bar, i) => {
        const v = data[i]
        if (v == null || !destacar.has(i)) return
        // La etiqueta se sujeta DENTRO del área de dibujo. La barra más negativa
        // llega al fondo de la escala, así que su etiqueta caía sobre las
        // etiquetas del eje X ("-$1.454" encima de "Sem 3"). El `grace` de la
        // escala reserva el aire; esto es el cinturón por si aun así no cabe.
        ctx.textBaseline = v >= 0 ? 'bottom' : 'top'
        const y = v >= 0
          ? Math.max(top + 11, bar.y - 7)
          : Math.min(bottom - 13, bar.y + 7)
        ctx.fillText(fmtDinero(v), bar.x, y)
      })
      ctx.restore()
    },
  }

  // El Bot y Chaumer traen su resultado (`res`): manda sobre el importe, igual que en el Comparador.
  const BE    = t => (t.res ? t.res !== 'target' && t.res !== 'stop' : Math.abs(parseFloat(t.profit) || 0) <= 6)
  const gana   = t => (t.res ? t.res === 'target' : isWinTrade(t))
  const pierde = t => (t.res ? t.res === 'stop' : isLossTrade(t))
  const sumaPts = trades => trades.reduce((s, t) => s + (Number(t.puntos) || 0), 0)
  // −425,63 · +1.418,75: fmtMiles agrupa los miles (toLocaleString no, con 4 cifras)
  const fmtPts = v => {
    const c = Math.round(Math.abs(v) * 100), dec = c % 100
    return `${c === 0 ? '' : v < 0 ? '−' : '+'}${fmtMiles(Math.floor(c / 100))}${dec ? `,${String(dec).padStart(2, '0').replace(/0$/, '')}` : ''}`
  }
  const p2 = n => String(n).padStart(2, '0')
  function destroy(id) { if (instances[id]) { instances[id].destroy(); delete instances[id] } }

  function getWeekKey(dateStr) {
    const d = new Date(dateStr + 'T12:00:00')
    const day = d.getDay() || 7
    d.setDate(d.getDate() - day + 1)
    return d.toISOString().slice(0, 10)
  }

  // ── Rango de fechas y etiqueta del período actual ─────────────────────────
  function periodRange() {
    if (period === 'month') {
      const last = new Date(curYear, curMonth, 0).getDate()
      return { from: `${curYear}-${p2(curMonth)}-01`, to: `${curYear}-${p2(curMonth)}-${p2(last)}` }
    }
    if (period === 'quarter') {
      const m1 = (curQ - 1) * 3 + 1, m3 = m1 + 2
      const last = new Date(curYear, m3, 0).getDate()
      return { from: `${curYear}-${p2(m1)}-01`, to: `${curYear}-${p2(m3)}-${p2(last)}` }
    }
    return { from: `${curYear}-01-01`, to: `${curYear}-12-31` }
  }

  // `corto` abrevia el mes (Ago en vez de Agosto) para la barra superior en móvil.
  // Trimestre y año ya son cortos de por sí.
  function periodLabel(corto = false) {
    if (period === 'month')   return `${(corto ? MONTH_S : MONTHS)[curMonth - 1]} ${curYear}`
    if (period === 'quarter') return `Q${curQ} ${curYear}`
    return `${curYear}`
  }

  // Años disponibles para el selector (los de los trades + el actual)
  function yearsRange() {
    const ys = new Set([new Date().getFullYear(), curYear])
    tradesFuente().forEach(t => { if (t.trade_date) ys.add(parseInt(t.trade_date.slice(0, 4))) })
    return [...ys].sort((a, b) => a - b)
  }

  // Selectores directos de mes / trimestre / año según el período
  // ── Controles en la barra superior (ago 2026) ────────────────────────────
  // Antes Análisis tenía una fila propia dentro de la sección con las píldoras de
  // período, las flechas y el picker. Todo eso vive ahora en la barra, como en
  // Calendario y Disciplina: el período va a #sectionContext junto al título y el
  // selector es un desplegable .per-filter.
  const TIPOS = [
    { k: 'month',   label: 'Mes' },
    { k: 'quarter', label: 'Trimestre' },
    { k: 'year',    label: 'Anual' },
  ]
  const tipoInfo = () => TIPOS.find(t => t.k === period) || TIPOS[0]

  // El panel lleva los 3 tipos y, bajo un separador, el salto directo a un
  // mes/trimestre/año concreto (si no, ir de agosto a marzo serían 5 clics).
  function renderPeriodPicker() {
    const el = document.getElementById('analysisPeriod')
    if (!el) return
    const abierto = !!el.querySelector('.per-filter-panel:not(.hidden)')
    const opts = TIPOS.map(t => `
      <button type="button" class="per-filter-opt ${period === t.k ? 'on' : ''}" data-ptype="${t.k}">
        <i class="ti ${period === t.k ? 'ti-check' : ''}"></i>${t.label}
      </button>`).join('')

    const yearOpts = yearsRange().map(y => `<option value="${y}" ${y === curYear ? 'selected' : ''}>${y}</option>`).join('')
    let salto = ''
    if (period === 'month') {
      const mOpts = MONTHS.map((m, i) => `<option value="${i + 1}" ${i + 1 === curMonth ? 'selected' : ''}>${m}</option>`).join('')
      salto = `<select id="pickMonth" class="period-pick">${mOpts}</select><select id="pickYear" class="period-pick">${yearOpts}</select>`
    } else if (period === 'quarter') {
      const qOpts = [1,2,3,4].map(q => `<option value="${q}" ${q === curQ ? 'selected' : ''}>Q${q} (${MONTH_S[(q-1)*3]}–${MONTH_S[(q-1)*3+2]})</option>`).join('')
      salto = `<select id="pickQ" class="period-pick">${qOpts}</select><select id="pickYear" class="period-pick">${yearOpts}</select>`
    } else {
      salto = `<select id="pickYear" class="period-pick">${yearOpts}</select>`
    }

    el.innerHTML = `
      <button type="button" class="per-filter-btn" id="analysisPeriodBtn" title="Período del análisis: ${tipoInfo().label}">
        <i class="ti ti-calendar-month"></i>
        <span class="per-filter-text">${tipoInfo().label}</span>
        <i class="ti ti-chevron-down"></i>
      </button>
      <div class="per-filter-panel ${abierto ? '' : 'hidden'}">
        ${opts}
        <div class="per-filter-sep"></div>
        <div class="per-filter-jump">${salto}</div>
      </div>`
  }

  function togglePeriodPanel(abrir) {
    const p = document.querySelector('#analysisPeriod .per-filter-panel')
    if (p) p.classList.toggle('hidden', abrir === undefined ? !p.classList.contains('hidden') : !abrir)
  }

  // ── De quién: Mío · Bot · Chaumer, en la barra (26 dic, Kris) ──────────────
  function renderFuente() {
    const el = document.getElementById('analysisFuente')
    if (!el) return
    const f = FUENTES.find(x => x.k === fuente)
    el.innerHTML = `
      <button type="button" class="per-filter-btn" title="Análisis de: ${f.label}" aria-label="Análisis de: ${f.label}">
        <i class="ti ${f.icono}"></i>
        <span class="per-filter-text">${f.label}</span>
        <i class="ti ti-chevron-down"></i>
      </button>
      <div class="per-filter-panel hidden">${FUENTES.map(x => `
        <button type="button" class="per-filter-opt ${x.k === fuente ? 'on' : ''}" data-fuente="${x.k}">
          <i class="ti ${x.icono}"></i>${x.label}
        </button>`).join('')}</div>`
    // El CSS esconde el filtro de cuentas (solo sirve para las mías) y resalta el botón.
    document.querySelector('.top-bar')?.toggleAttribute('data-ajena', !esMio())
  }

  async function elegirFuente(k) {
    const n = ++pedido
    let datos = null
    if (k !== 'mio') {
      try { datos = await Calendarios.opsAnalisis(k) }
      catch (e) {
        console.warn('[análisis]', e)
        if (n === pedido) Toast.show(e.message || 'No se pudieron cargar los datos', 'error')
        return
      }
      if (n !== pedido) return
    }
    fuente = k; ajena = datos
    if (chip >= chips().length) chip = 0
    renderFuente(); renderPeriodPicker(); render()
  }

  const fechaLarga = f => `${+f.slice(8)} de ${MONTHS[+f.slice(5, 7) - 1].toLowerCase()} de ${f.slice(0, 4)}`
  function renderFuenteNota() {
    const el = document.getElementById('anFuenteNota')
    if (!el) return
    el.innerHTML = esMio() || !ajena?.desde ? '' : `<i class="ti ti-info-circle"></i> ${fuente === 'bot'
      ? `<span><b>Bot</b> · ${ajena.vivoDesde ? `simulado antes del ${fechaLarga(ajena.vivoDesde)}; desde ese día, lo que operó en su cuenta de simulación` : 'todo simulado'}</span>`
      : `<span><b>Chaumer</b> · hay datos desde el ${fechaLarga(ajena.desde)}; P&L calculado con ${ajena.contratos} MNQ</span>`}`
  }

  // Las flechas de la barra son compartidas: aquí solo se ajusta el rótulo.
  function updateMonthNav() {
    const txt = period === 'year' ? 'Año' : period === 'quarter' ? 'Trimestre' : 'Mes'
    ;['prevMonth', 'nextMonth'].forEach((id, i) => {
      const b = document.getElementById(id)
      if (b) b.title = `${txt} ${i ? 'siguiente' : 'anterior'}`
    })
  }

  // El período va al contexto de la barra superior (título único por pantalla).
  // En móvil la barra lleva título + período + selector + cuenta, y en 375 px no
  // caben con el mes entero: se abrevia, igual que el Calendario en metrics.js.
  // Abreviado sigue siendo exacto; recortado con puntos suspensivos, no.
  function refreshTitle() {
    if (typeof Nav === 'undefined') return
    const estrecho = window.matchMedia('(max-width: 1000px)').matches   // hasta 1000: con los tres controles no cabe el mes entero
    Nav.setContexto('analysis', periodLabel(estrecho))
  }

  // ── Sub-períodos para barras y tabla (Mes→semanas, Trim/Año→meses) ────────
  function subPeriods() {
    const { from, to } = periodRange()
    if (period === 'month') {
      // Semanas (lunes) que tocan el mes
      const keys = new Set()
      for (let d = new Date(from + 'T12:00:00'); d <= new Date(to + 'T12:00:00'); d.setDate(d.getDate() + 1)) {
        keys.add(getWeekKey(d.toISOString().slice(0, 10)))
      }
      return [...keys].sort().map((wk, i) => {
        const mon = new Date(wk + 'T12:00:00'); const sun = new Date(mon); sun.setDate(mon.getDate() + 6)
        return { label: `Sem ${i + 1}`, from: wk, to: sun.toISOString().slice(0, 10) }
      })
    }
    // meses del trimestre o del año
    const months = period === 'quarter'
      ? [(curQ - 1) * 3 + 1, (curQ - 1) * 3 + 2, (curQ - 1) * 3 + 3]
      : [1,2,3,4,5,6,7,8,9,10,11,12]
    return months.map(m => {
      const last = new Date(curYear, m, 0).getDate()
      // label corto para el eje de barras; nombre completo + año para la tabla
      return { label: MONTH_S[m - 1], nombre: `${MONTHS[m - 1]} ${curYear}`, from: `${curYear}-${p2(m)}-01`, to: `${curYear}-${p2(m)}-${p2(last)}` }
    })
  }

  // ── Cálculos ──────────────────────────────────────────────────────────────
  // Disciplina canónica (misma que calendario y dashboard): adherencia al checklist,
  // consciente de fase y sin penalizar ítems no registrados. casByDate ya no se usa.
  // Usa SIEMPRE los datos del módulo sin filtrar (ni por cuenta ni por período): la
  // disciplina es del proceso del trader, no de una cuenta, y el contexto del día
  // (trades, errores, FOMC) es "qué pasó", no una métrica del período.
  function calcDiscipline(sesiones) {
    if (!sesiones || !sesiones.length) return null
    return calcDisciplinaStats(sesiones, null, discContexto({
      trades: allTrades, errores: allCas, fechasEsp: allFechasEsp, motor: allMotor, discusiones: allDiscusiones,
    })).pct
  }

  function statsOf(trades) {
    const nonBE   = trades.filter(t => !BE(t))
    const beCount = trades.length - nonBE.length
    const targets = nonBE.filter(gana).length
    const stops   = nonBE.filter(pierde).length
    const pnl     = trades.reduce((s, t) => s + (parseFloat(t.profit) || 0), 0)
    const grossWin  = nonBE.filter(t => parseFloat(t.profit) > 0).reduce((s, t) => s + parseFloat(t.profit), 0)
    const grossLoss = Math.abs(nonBE.filter(t => parseFloat(t.profit) < 0).reduce((s, t) => s + parseFloat(t.profit), 0))
    return {
      pnl, total: trades.length, nonBE: nonBE.length, beCount, targets, stops,
      winRate:  nonBE.length ? targets / nonBE.length * 100 : null,
      efec:     (targets + stops) ? targets / (targets + stops) * 100 : null,
      pf:       grossLoss > 0 ? grossWin / grossLoss : (grossWin > 0 ? Infinity : null),
    }
  }


  // Sub-períodos con trades (meses; semanas en Mensual) que acabaron en positivo y en negativo. La usan la tarjeta
  // Consistencia y la barra de «P&L por mes»: una sola cuenta, para que no puedan decir cosas distintas (22 dic).
  function cuentaSubs(trades, subs) {
    let pos = 0, neg = 0, activos = 0
    subs.forEach(sp => {
      const tt = trades.filter(t => (t.trade_date || '') >= sp.from && (t.trade_date || '') <= sp.to)
      if (!tt.length) return
      const pnl = tt.reduce((a, t) => a + (parseFloat(t.profit) || 0), 0)
      activos++
      if (pnl > 0) pos++; else if (pnl < 0) neg++
    })
    const texto = (n, tipo) => `${n} ${period === 'month' ? 'semana' : 'mes'}${n === 1 ? '' : period === 'month' ? 's' : 'es'} ${tipo}${n === 1 ? '' : 's'}`
    return { pos, neg, activos, textoPos: texto(pos, period === 'month' ? 'positiva' : 'positivo'), textoNeg: texto(neg, period === 'month' ? 'negativa' : 'negativo') }
  }

  // ── KPIs ──────────────────────────────────────────────────────────────────
  function renderKpis(trades, sesiones, casByDate, subs) {
    const s = statsOf(trades)
    // `allTrades` sin filtro de cuenta: la disciplina es del proceso, no de la cuenta.
    const disc = esMio() ? calcDiscipline(sesiones) : null
    const pts = esMio() ? 0 : sumaPts(trades)

    // Consistencia: sub-períodos positivos
    const cs = cuentaSubs(trades, subs)
    const consPct = cs.activos ? Math.round(cs.pos / cs.activos * 100) : 0
    const rent = capital > 0 ? `${(s.pnl / capital * 100).toFixed(2)}%` : '—'

    // «Efectividad» (20 dic, Kris; antes «Win Rate»): la misma cuenta que la columna del Resumen.
    const efecV = s.efec != null ? `${s.efec.toFixed(1)}%` : '—'

    // Sin línea de contexto bajo el número (Kris, 19 ago): la etiqueta y el valor
    // ya lo dicen todo, y siete pies de texto convertían la fila en un párrafo.
    // El "por qué" de cada métrica sigue disponible en el `?` de su etiqueta.
    // `sub`: junto al número, en su misma fila; solo donde Kris lo pidió (Total Trades, 20 dic).
    const kpi = (label, val, tono, key, sub = '') => `
      <div class="an-kpi an-kpi-${tono}">
        <span class="an-kpi-label">${label}${key ? `<button class="help-btn-sm" data-help="${key}" title="¿Qué es esto?"><i class="ti ti-help-circle"></i></button>` : ''}</span>
        <span class="an-kpi-value${sub ? ' an-kpi-value-sub' : ''}">${sub ? `<b>${val}</b><span class="an-kpi-sub">${sub}</span>` : val}</span>
      </div>`

    const tono = (v, bueno, malo) => v == null ? 'flat' : v >= bueno ? 'up' : v < malo ? 'down' : 'flat'

    document.getElementById('analysisKpiStrip').className = 'an-kpis'
    document.getElementById('analysisKpiStrip').innerHTML = [
      kpi(fuente === 'chaumer' ? 'P&L calculado' : 'P&L Neto', fmtDinero(s.pnl), s.pnl > 0 ? 'up' : s.pnl < 0 ? 'down' : 'flat', fuente === 'chaumer' ? 'kpiPnlCalc' : 'kpiPnl'),
      kpi('Efectividad', efecV, tono(s.efec, 50, 50), 'kpiWin'),
      kpi('Rentabilidad', rent, capital > 0 ? (s.pnl >= 0 ? 'up' : 'down') : 'flat', 'kpiRent'),
      esMio() ? kpi('Disciplina', disc != null ? `${disc}%` : '—', tono(disc, 80, 55), 'kpiDisc')
        : kpi('Puntos', trades.length ? fmtPts(pts) : '—', pts > 0 ? 'up' : pts < 0 ? 'down' : 'flat', 'kpiPuntos'),
      kpi('Consistencia', cs.activos ? `${consPct}%` : '—', tono(consPct, 60, 40), 'kpiCons',
        // Los meses que hay detrás del % (22 dic, Kris), con el formato de Total Trades.
        cs.activos ? `<span title="${cs.textoPos} · ${cs.textoNeg} · ${cs.activos} con trades"><span class="an-kpi-pos">${cs.pos} +</span><span class="an-kpi-neg">${cs.neg} −</span></span>` : ''),
      kpi('Total Trades', `${s.nonBE}`, 'flat', 'kpiTrades',
        // Abreviado (20 dic, Kris): «67 +» y «86 −»; «67 positivos · 86 negativos» no cabía y recortaba el total. El texto entero, al pasar el ratón.
        `<span title="${s.targets} positivos · ${s.stops} negativos"><span class="an-kpi-pos">${s.targets} +</span><span class="an-kpi-neg">${s.stops} −</span></span>`),
    ].join('')
  }

  // ── Equity a ancho completo ─────────────────────────────────────────────
  // La misma curva que el "P&L acumulado" del Resumen de backtesting
  // (Metrics.pintarEquity): día a día, verde sobre el cero y rojo debajo, y la
  // etiqueta con el acumulado a la derecha. Una mejora allí llega aquí.
  function renderEquity(trades) {
    const porDia = {}
    trades.forEach(t => { if (t.trade_date) porDia[t.trade_date] = (porDia[t.trade_date] || 0) + (parseFloat(t.profit) || 0) })
    const n = Object.keys(porDia).length

    const nota = document.getElementById('equityNota')
    if (nota) {
      nota.className = 'an-note'
      nota.innerHTML = n === 0
        ? '<i class="ti ti-info-circle"></i> Sin operaciones en el período.'
        : n < 3
          ? `<i class="ti ti-alert-triangle"></i> Solo ${n} ${n === 1 ? 'día' : 'días'} con operaciones: la curva no describe una tendencia todavía.`
          : ''
      if (n < 3 && n > 0) nota.classList.add('an-note-warn')
    }
    // En Trimestre y Anual el eje de fechas va por meses (20 dic, Kris); en Mes, por días.
    Metrics.pintarEquity('equityChart', { porDia, unidad: '$', ejeMeses: period !== 'month', extremos: true })
  }

  // Línea del cero: sin ella no se ve de un vistazo si la curva está en positivo.
  const lineaCero = {
    id: 'lineaCero',
    beforeDatasetsDraw(chart) {
      const y = chart.scales.y
      if (!y || y.min > 0 || y.max < 0) return
      const { ctx, chartArea } = chart
      const py = y.getPixelForValue(0)
      // Sólida y de un pelo, no punteada: el punteado añade ruido visual y se
      // lee como "dato provisional" cuando solo es una referencia.
      ctx.save()
      ctx.beginPath(); ctx.lineWidth = 1
      ctx.strokeStyle = 'rgba(255,255,255,0.16)'
      ctx.moveTo(chartArea.left, py); ctx.lineTo(chartArea.right, py); ctx.stroke()
      ctx.restore()
    },
  }

  // ── Barras P&L por sub-período ──────────────────────────────────────────
  function renderPnlBars(trades, subs) {
    destroy('pnlBars')
    document.getElementById('pnlBarsTitle').textContent =
      period === 'month'   ? 'P&L por semana del mes'
      : period === 'quarter' ? 'P&L por mes del trimestre'
      : 'P&L por mes del año'
    // La barra de positivos y negativos (22 dic, Kris), con las piezas de la de Distribución. Sin trades, hueco vacío.
    const cs = cuentaSubs(trades, subs)
    document.getElementById('pnlBarsReparto').innerHTML = cs.activos ? `
      <div class="an-dist-bar">
        ${cs.pos ? `<span class="an-dist-seg an-dist-seg-pos" style="flex:${cs.pos}"></span>` : ''}${cs.neg ? `<span class="an-dist-seg an-dist-seg-neg" style="flex:${cs.neg}"></span>` : ''}
      </div>
      <div class="an-reparto-txt"><span class="an-kpi-pos">${cs.textoPos}</span><span class="an-kpi-neg">${cs.textoNeg}</span></div>` : ''
    const data = subs.map(sp => parseFloat(trades
      .filter(t => (t.trade_date || '') >= sp.from && (t.trade_date || '') <= sp.to)
      .reduce((a, t) => a + (parseFloat(t.profit) || 0), 0).toFixed(2)))

    instances.pnlBars = new Chart(document.getElementById('pnlBarsChart'), {
      type: 'bar',
      // Marcas finas y sin borde: el borde añade tinta que no es dato, y los
      // bloques gruesos saturados son lo que hacía que el gráfico se leyera
      // tosco. La separación entre barras la hace el aire de la banda, no un
      // trazo. Extremo redondeado 4px, escuadrado contra la línea base.
      data: { labels: subs.map(s => s.label), datasets: [{
        label: 'P&L', data,
        backgroundColor: data.map(v => v >= 0 ? COLORS.accent : COLORS.red),
        hoverBackgroundColor: data.map(v => v >= 0 ? '#25C08F' : '#EE6463'),
        borderWidth: 0,
        borderRadius: 4, borderSkipped: 'middle',
        maxBarThickness: 22, categoryPercentage: 0.72, barPercentage: 0.82,
      }] },
      options: {
        ...baseOptions, layout: { padding: { top: 22, right: 8, left: 2 } },
        plugins: { ...baseOptions.plugins, legend: { display: false },
          tooltip: { ...baseOptions.plugins.tooltip, displayColors: false,
            callbacks: { label: c => ` ${fmtDinero(c.parsed.y)}` } } },
        scales: {
          x: { ...baseOptions.scales.x, grid: { display: false },
               ticks: { color: COLORS.text, maxRotation: 0, autoSkip: false, font: { size: 11 } } },
          y: { ...baseOptions.scales.y, border: { display: false }, grace: '18%',
               grid: { color: 'rgba(255,255,255,0.04)' },
               ticks: { color: COLORS.text, font: { size: 11 }, maxTicksLimit: 5, callback: v => fmtDinero(v, { masEnPositivo: false }) } },
        },
      },
      plugins: [barValueLabels, lineaCero],
    })
  }

  // ── Distribución de resultados ──────────────────────────────────────────
  // NO es una dona. El catálogo de anti-patrones de visualización es explícito:
  // "un pastel de 2 porciones → usa una tarjeta de dato: el número ES el gráfico",
  // y "una dona para comparar valores cercanos → una barra, o los números".
  // Además obligaba a escribir el % DENTRO del color, que es ilegible (y el texto
  // nunca debe vestir el color de la serie: la identidad la da la marca de al lado).
  //
  // Forma elegida: cifra protagonista (acierto) + medidor part-to-whole + el
  // recuento explícito de ganadores y perdedores, que es lo que pidió Kris.
  function renderResults(trades) {
    destroy('results')
    const panel = document.getElementById('resultsPanel')
    if (!panel) return

    const targets = trades.filter(gana).length
    const stops   = trades.filter(pierde).length
    const be      = trades.filter(t => BE(t)).length
    const tot     = targets + stops + be

    if (!tot) {
      panel.innerHTML = '<div class="an-dist-vacio">Sin operaciones en el período.</div>'
      return
    }

    const decisivos = targets + stops          // el acierto se mide sin break-even
    const acierto   = decisivos ? Math.round(targets / decisivos * 100) : null
    const pct = n => tot ? Math.round(n / tot * 100) : 0

    const fila = (cls, label, n) => n ? `
      <div class="an-dist-row">
        <span class="an-dist-dot an-dist-seg-${cls}"></span>
        <span class="an-dist-lbl">${label}</span>
        <span class="an-dist-n an-dist-n-${cls}">${n}</span>
        <span class="an-dist-pct">${pct(n)}%</span>
      </div>` : ''

    // El medidor reparte sobre el TOTAL (incluye break-even si lo hubo), así que
    // los tramos suman el 100% de lo que se ve en las filas de abajo.
    const seg = (cls, n) => n ? `<span class="an-dist-seg an-dist-seg-${cls}" style="flex:${n}"></span>` : ''

    panel.innerHTML = `
      <div class="an-dist">
        <div class="an-dist-hero">
          <span class="an-dist-big">${acierto != null ? acierto + '%' : '—'}</span>
          <span class="an-dist-sub">de acierto${decisivos ? ` · ${decisivos} decisivos` : ''}</span>
        </div>
        <div class="an-dist-bar">
          ${seg('pos', targets)}${seg('neg', stops)}${seg('be', be)}
        </div>
        <div class="an-dist-rows">
          ${fila('pos', 'Ganadores', targets)}
          ${fila('neg', 'Perdedores', stops)}
          ${fila('be',  'Break-even', be)}
        </div>
      </div>`
  }

  // ── Tabla resumen ───────────────────────────────────────────────────────
  function renderTabla(trades, sesiones, casByDate, subs) {
    document.getElementById('analysisTablaTitle').textContent =
      period === 'month'   ? 'Resumen por semana del mes'
      : period === 'quarter' ? 'Resumen por mes del trimestre'
      : 'Resumen por mes del año'
    document.getElementById('analysisTablaCol1').textContent = period === 'month' ? 'Semana' : 'Mes'
    document.getElementById('analysisTablaColDisc').textContent = esMio() ? 'Disciplina' : 'Puntos'
    const celdaPts = tt => { const p = sumaPts(tt); return `<td class="num ${p > 0 ? 'an-t-pos' : p < 0 ? 'an-t-neg' : 'an-t-neutral'}">${tt.length ? fmtPts(p) : '—'}</td>` }

    // Trades positivos y negativos, antes de Trades (22 dic, Kris; en el sitio de Acumulado, que ya lo da la curva).
    // La misma cuenta que Efectividad y la tarjeta Total Trades. Trades = Pos. + Neg.: sin los break-even (Kris).
    const celdaN = (n, cls, st) => `<td class="num ${n ? cls : 'an-t-neutral'}">${st.nonBE ? n : '—'}</td>`
    const celdasPosNeg = st => celdaN(st.targets, 'an-t-pos', st) + celdaN(st.stops, 'an-t-neg', st)
    const conBE = st => (st.beCount ? ` title="Sin contar ${st.beCount} break-even"` : '')

    const rows = subs.map(sp => {
      const tt = trades.filter(t => (t.trade_date || '') >= sp.from && (t.trade_date || '') <= sp.to)
      const ss = sesiones.filter(s => s.sesion_date >= sp.from && s.sesion_date <= sp.to)
      const st = statsOf(tt)
      const disc = esMio() ? calcDiscipline(ss) : null
      const hasData = tt.length > 0 || ss.filter(s => !s.no_opero).length > 0
      if (!hasData) {
        // Una fila por sub-período sin actividad. Se probó agruparlas en una sola
        // para ganar alto (19 ago) y quedaba demasiado apretado: el calendario del
        // año se lee mejor con sus doce meses a la vista, aunque estén vacíos.
        // Sin actividad y con vacaciones registradas dentro (Fechas Especiales): lo dice.
        const vac = esMio() && allFechasEsp.find(f => f.tipo === 'vacaciones' && f.activa !== false && f.fecha >= sp.from && f.fecha <= sp.to)
        const texto = vac ? `${vac.emoji || '🏖️'} En vacaciones` : !esMio() && (!ajena?.desde || sp.to < ajena.desde) ? '— sin datos —' : '— sin actividad —'
        return `<tr class="an-t-vacia${vac ? ' an-t-vac' : ''}"><td class="an-t-name">${sp.nombre || sp.label}</td><td colspan="8">${texto}</td></tr>`
      }
      const rent = capital > 0 ? `${(st.pnl / capital * 100).toFixed(2)}%` : '—'
      const efec = st.efec != null ? `${st.efec.toFixed(1)}%` : '—'
      // Semáforo de 3 tramos: bien / regular / mal. El tramo del medio va en
      // ámbar y no en gris, que se confundía con "sin dato".
      const efecCls = st.efec == null ? 'an-t-neutral' : st.efec >= 50 ? 'an-t-pos' : st.efec >= 40 ? 'an-t-warn' : 'an-t-neg'
      const discStr = disc != null ? `${disc}%` : '—'
      const discCls = disc == null ? 'an-t-neutral' : disc >= 80 ? 'an-t-pos' : disc >= 55 ? 'an-t-warn' : 'an-t-neg'
      const estado = st.pnl > 0 ? '<span class="an-pill an-pill-pos"><i class="ti ti-trending-up"></i>Positivo</span>'
        : st.pnl < 0 ? '<span class="an-pill an-pill-neg"><i class="ti ti-trending-down"></i>Negativo</span>'
        : '<span class="an-pill an-pill-be"><i class="ti ti-minus"></i>Neutro</span>'
      return `
        <tr>
          <td class="an-t-name">${sp.nombre || sp.label}</td>
          <td class="num an-t-pnl ${st.pnl > 0 ? 'an-t-pos' : st.pnl < 0 ? 'an-t-neg' : ''}">${fmtDinero(st.pnl)}</td>
          <td class="num">${rent}</td>
          ${esMio() ? `<td class="num ${discCls}">${discStr}</td>` : celdaPts(tt)}
          <td class="num ${efecCls}">${efec}</td>
          ${celdasPosNeg(st)}
          <td class="num"${conBE(st)}>${st.nonBE || '—'}</td>
          <td>${estado}</td>
        </tr>`
    }).join('')

    const tot = statsOf(trades)
    const totDisc = esMio() ? calcDiscipline(sesiones) : null
    const totRent = capital > 0 ? `${(tot.pnl / capital * 100).toFixed(2)}%` : '—'
    const totEfec = tot.efec != null ? `${tot.efec.toFixed(1)}%` : '—'
    const totEstado = tot.pnl > 0 ? '<span class="an-pill an-pill-pos"><i class="ti ti-trending-up"></i>Positivo</span>'
      : tot.pnl < 0 ? '<span class="an-pill an-pill-neg"><i class="ti ti-trending-down"></i>Negativo</span>'
      : '<span class="an-pill an-pill-be"><i class="ti ti-minus"></i>Neutro</span>'

    const nEl = document.getElementById('analysisTablaN')
    if (nEl) nEl.textContent = `${tot.total} trade${tot.total === 1 ? '' : 's'}`

    // La fila de totales lleva los MISMOS colores que las filas: es lo primero que
    // busca quien audita sus números, y en gris no se distingue de una fila más.
    const totEfecCls = tot.efec == null ? 'an-t-neutral' : tot.efec >= 50 ? 'an-t-pos' : tot.efec >= 40 ? 'an-t-warn' : 'an-t-neg'
    const totDiscCls = totDisc == null ? 'an-t-neutral' : totDisc >= 80 ? 'an-t-pos' : totDisc >= 55 ? 'an-t-warn' : 'an-t-neg'

    document.getElementById('analysisTablaBody').innerHTML = rows
    document.getElementById('analysisTablaFoot').innerHTML = `
      <tr>
        <td class="an-t-name">Total ${periodLabel()}</td>
        <td class="num an-t-pnl ${tot.pnl >= 0 ? 'an-t-pos' : 'an-t-neg'}">${fmtDinero(tot.pnl)}</td>
        <td class="num">${totRent}</td>
        ${esMio() ? `<td class="num ${totDiscCls}">${totDisc != null ? totDisc + '%' : '—'}</td>` : celdaPts(trades)}
        <td class="num ${totEfecCls}">${totEfec}</td>
        ${celdasPosNeg(tot)}
        <td class="num"${conBE(tot)}>${tot.nonBE}</td>
        <td>${totEstado}</td>
      </tr>`
  }

  // ── Render principal ────────────────────────────────────────────────────
  function render() {
    refreshTitle(); renderFuenteNota()

    const filtered = esMio() ? AccountFilter.filter('analysis', allTrades) : tradesFuente()
    const { from, to } = periodRange()
    // Sábados y domingos quedan fuera de toda estadística (no se opera en fin de semana)
    const delPeriodo = filtered.filter(t => (t.trade_date || '') >= from && (t.trade_date || '') <= to && esDiaHabil(t.trade_date))
    const setupDe = Object.fromEntries(allSesiones.filter(s => s.setup).map(s => [s.sesion_date, s.setup]))
    const trades   = delPeriodo.filter(t => chips()[chip][1](t, setupDe))
    const conTrades = new Set(trades.map(t => t.trade_date))
    const sesiones = !esMio() ? [] : allSesiones.filter(s => s.sesion_date >= from && s.sesion_date <= to && esDiaHabil(s.sesion_date) && (!chip || conTrades.has(s.sesion_date)))
    renderChips(delPeriodo, setupDe)
    const cas      = allCas.filter(c => c.sesion_date >= from && c.sesion_date <= to && esDiaHabil(c.sesion_date))
    const casByDate = {}; cas.forEach(c => { casByDate[c.sesion_date] = true })
    const subs = subPeriods()

    renderKpis(trades, sesiones, casByDate, subs)
    renderEquity(trades)
    renderPnlBars(trades, subs)
    renderResults(trades)
    renderTabla(trades, sesiones, casByDate, subs)
  }

  // ── Etiquetas de filtro, con su número de trades ──
  // El número va sin los break-even, como Total Trades y el Resumen (22 dic, Kris); el filtro sí los deja pasar: su P&L cuenta.
  function renderChips(delPeriodo, setupDe) {
    const el = document.getElementById('anChips'); if (!el) return
    el.innerHTML = chips().map(([n, f], i) => `<button type="button" class="an-chip${i === chip ? ' on' : ''}" data-chip="${i}">${n}<em>${delPeriodo.filter(t => !BE(t) && f(t, setupDe)).length}</em></button>`).join('')
    if (!el.dataset.listo) {
      el.dataset.listo = '1'
      el.addEventListener('click', e => { const b = e.target.closest('[data-chip]'); if (b) { chip = +b.dataset.chip; render() } })
    }
  }

  async function init() {
    ;[allTrades, allSesiones, allCas, allFechasEsp, capital, allMotor, allDiscusiones] = await Promise.all([DB.getTrades(), DB.getSesiones(), DB.getAllCasuisticas(), DB.getFechasEspeciales().catch(() => []), DB.getCapitalInicial().catch(() => 0), DB.getMotorDisciplina().catch(() => undefined), DB.getDiscusiones().catch(() => [])])

    AccountFilter.create('analysis', {
      mountId: 'accountFilterAnalysis',
      storageKey: 'analysisAccounts',
      legacyKey: 'annualAccount',
      onChange: () => render(),
    })
    await AccountFilter.setAccounts('analysis', allTrades.map(t => t.account))
    renderFuente(); renderPeriodPicker(); updateMonthNav(); render()

    // De quién es el análisis. Abrir uno cierra el otro.
    document.getElementById('analysisFuente')?.addEventListener('click', e => {
      const b = e.target.closest('[data-fuente]')
      const panel = document.querySelector('#analysisFuente .per-filter-panel')
      if (b) { panel.classList.add('hidden'); if (b.dataset.fuente !== fuente) elegirFuente(b.dataset.fuente); else pedido++; return }
      if (e.target.closest('.per-filter-btn')) panel.classList.toggle('hidden')
    })
    document.addEventListener('click', e => {
      if (!e.target.closest('#analysisFuente')) document.querySelector('#analysisFuente .per-filter-panel')?.classList.add('hidden')
    })

    // Desplegable de período: tipo (Mes/Trimestre/Anual) + salto directo.
    // La marca `_enPeriodo` la lee el manejador de "clic fuera": al elegir un tipo
    // se re-pinta el panel, y para cuando el evento llega a `document` el nodo
    // pulsado ya está desconectado del DOM → su `closest()` daría null y el panel
    // se cerraría solo, justo cuando toca elegir el mes concreto debajo.
    document.getElementById('analysisPeriod')?.addEventListener('click', e => {
      e._enPeriodo = true
      if (e.target.closest('.per-filter-btn')) { togglePeriodPanel(); return }
      const b = e.target.closest('[data-ptype]'); if (!b) return
      period = b.dataset.ptype
      renderPeriodPicker(); updateMonthNav(); render()
    })
    // Los `select` del salto directo emiten `change`, no `click`. No se re-pinta el
    // panel: hacerlo lo cerraría en mitad de la interacción.
    document.getElementById('analysisPeriod')?.addEventListener('change', e => {
      const t = e.target
      if (t.id === 'pickYear')  curYear  = parseInt(t.value)
      else if (t.id === 'pickMonth') curMonth = parseInt(t.value)
      else if (t.id === 'pickQ')     curQ     = parseInt(t.value)
      else return
      render()
    })
    // Clic fuera → se cierra.
    document.addEventListener('click', e => {
      if (e._enPeriodo || e.target.closest('#analysisPeriod')) return
      togglePeriodPanel(false)
    })

    // Flechas de la barra superior, compartidas con Calendario y Disciplina.
    const aqui = () => typeof Nav === 'undefined' || Nav.actual() === 'analysis'
    document.getElementById('prevMonth')?.addEventListener('click', () => { if (aqui()) { shift(-1); renderPeriodPicker(); render() } })
    document.getElementById('nextMonth')?.addEventListener('click', () => { if (aqui()) { shift(1);  renderPeriodPicker(); render() } })

    document.getElementById('analysisExportPdf')?.addEventListener('click', () => exportAnalysis('pdf'))
    document.getElementById('analysisExportImg')?.addEventListener('click', () => exportAnalysis('img'))

    document.addEventListener('click', e => {
      const btn = e.target.closest('[data-help]')
      if (!btn || !document.getElementById('section-analysis').classList.contains('active')) return
      const info = HELP_TEXTS[btn.dataset.help]
      if (!info) return
      document.getElementById('analysisHelpTitle').innerHTML = `<i class="ti ti-help-circle" style="color:var(--accent-txt)"></i> ${info.title}`
      document.getElementById('analysisHelpText').textContent = info.text
      document.getElementById('analysisHelpModal').classList.remove('hidden')
    })
    document.getElementById('closeAnalysisHelp').addEventListener('click', () =>
      document.getElementById('analysisHelpModal').classList.add('hidden'))
    document.getElementById('analysisHelpModal').addEventListener('click', e => {
      if (e.target === e.currentTarget) e.currentTarget.classList.add('hidden')
    })
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') document.getElementById('analysisHelpModal')?.classList.add('hidden')
    })
  }

  function shift(dir) {
    if (period === 'month') {
      curMonth += dir
      if (curMonth < 1)  { curMonth = 12; curYear-- }
      if (curMonth > 12) { curMonth = 1;  curYear++ }
    } else if (period === 'quarter') {
      curQ += dir
      if (curQ < 1) { curQ = 4; curYear-- }
      if (curQ > 4) { curQ = 1; curYear++ }
    } else {
      curYear += dir
    }
  }

  // Exporta el análisis a PDF o imagen (captura el área #analysisExportArea)
  // De una en una (22 dic): dos a la vez (doble clic) guardaban el ancho de captura como si fuera el normal y la
  // pantalla se quedaba a 1200 px.
  let exportando = false
  async function exportAnalysis(fmt) {
    if (exportando) return
    exportando = true
    try { await hacerExportacion(fmt) } finally { exportando = false }
  }
  async function hacerExportacion(fmt) {
    const area = document.getElementById('analysisExportArea')
    if (!area || typeof html2canvas === 'undefined') { Toast.show('No se pudo cargar la herramienta de exportación', 'error'); return }
    const acct = esMio() ? AccountFilter.slug('analysis') : fuente
    const name = `analisis_${periodLabel().replace(/\s+/g, '-')}_${acct}`
    try {
      Toast.show('Generando exportación…', 'info')
      // La captura se hace sobre una COPIA preparada (onclone), no sobre la pantalla tal cual (20 dic, Kris: «se pierde
      // la calidad, se ve raro, no sale la última tarjeta»). html2canvas no entiende el cristal: la sombra interior
      // salía como un rectángulo oscuro dentro de cada tarjeta, la inclinación 3D de los KPIs los deformaba y lo que
      // aún no había entrado en pantalla seguía invisible por su animación. `.exportando` (cristal.css) lo deja plano y
      // sólido, y arriba va el encabezado del informe.
      const fondo = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim() || '#06130d'
      // Un ancho fijo mientras se captura: con la ventana estrecha la tabla tenía scroll y se cortaba (Estado). Se
      // cambia en la pantalla de verdad, no en la copia, para que Chart.js redibuje las gráficas a ese ancho: la copia
      // solo copia el mapa de bits de cada gráfica, y estirado se vería borroso.
      const ancho = area.style.width
      // Chart.js redimensiona solo, pero tarde (lo vigila un ResizeObserver): se le fuerza, antes y después.
      const graficas = () => [...area.querySelectorAll('canvas')].map(c => Chart.getChart(c)).filter(Boolean)
      area.style.width = '1200px'
      graficas().forEach(g => g.resize())
      await new Promise(r => requestAnimationFrame(() => setTimeout(r, 120)))
      const canvas = await html2canvas(area, {
        backgroundColor: fondo, scale: Math.max(2, window.devicePixelRatio || 1), useCORS: true,
        onclone: doc => {
          doc.documentElement.classList.add('exportando')
          doc.documentElement.classList.remove('mv')
          const copia = doc.getElementById('analysisExportArea')
          // Las cifras que aún estaban contando (movimiento.js) salían a medias («−$1 27»): en la copia, su valor final.
          copia.querySelectorAll('[data-mv-contado]').forEach(el => { el.textContent = el.dataset.mvContado })
          const cab = doc.createElement('div')
          cab.className = 'an-export-cab'
          // Debajo, solo el mes o el trimestre (20 dic, Kris): el año ya va en el título y la cuenta no se pone.
          const deQuien = esMio() ? '' : FUENTES.find(f => f.k === fuente).label
          const sub = [deQuien, period === 'month' ? MONTHS[curMonth - 1] : period === 'quarter' ? `Q${curQ}` : ''].filter(Boolean).join(' · ')
          cab.innerHTML = `<span class="t">ANÁLISIS ESTADÍSTICAS TRADING ${curYear}</span>${sub ? `
            <span class="s">${sub}</span>` : ''}`
          copia.prepend(cab)
        },
      }).finally(() => { area.style.width = ancho; graficas().forEach(g => g.resize()) })
      if (fmt === 'img') {
        const a = document.createElement('a')
        a.href = canvas.toDataURL('image/png'); a.download = `${name}.png`; a.click()
      } else {
        const { jsPDF } = window.jspdf
        const imgW = 280, imgH = canvas.height * imgW / canvas.width
        const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' })
        pdf.setFillColor(6, 19, 13); pdf.rect(0, 0, 297, 210, 'F')   // el --bg de Cristal, como el fondo de la captura
        let y = 8
        // Si es muy alto, escalar para caber en la página
        const maxH = 194
        const w = imgH > maxH ? imgW * maxH / imgH : imgW
        const h = imgH > maxH ? maxH : imgH
        pdf.addImage(canvas.toDataURL('image/png'), 'PNG', (297 - w) / 2, y, w, h)
        pdf.save(`${name}.pdf`)
      }
      Toast.show('Exportación lista', 'success')
    } catch (e) {
      Toast.show('Error al exportar: ' + e.message, 'error')
    }
  }

  // Re-lee el capital (configurado en Datos) y re-renderiza. Las flechas de la
  // barra son compartidas, así que al volver hay que reclamar su rótulo: puede
  // haberlo dejado escrito Calendario o Disciplina.
  async function refresh() {
    if (!allTrades.length) return
    capital = await DB.getCapitalInicial().catch(() => capital)
    updateMonthNav()
    render()
    if (!esMio()) elegirFuente(fuente)   // el bot escribe cada día: al volver, lo último
  }

  // Abrir o cerrar una discusión cambia la disciplina: Análisis la vuelve a pedir.
  document.addEventListener('discusiones:cambio', async () => {
    if (!allTrades.length) return
    allDiscusiones = await DB.getDiscusiones().catch(() => allDiscusiones)
    render()
  })

  return { init, refresh }
})()
