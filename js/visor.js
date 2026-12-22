// ── El visor del día ───────────────────────────────────────────────────────
// Una sola pantalla para ver un día (Kris, 03/11/2026): sustituye a la vista del día con su gráfico fijo y a
// la lupa que se abría encima, que enseñaban la misma imagen dos veces. Arriba, la placa con la fecha; en
// medio, el gráfico maximizado; abajo, el banner con el resultado (con el relieve del color del resultado)
// y un enlace discreto al análisis del día, que se abre en una hoja por encima y solo se pide al abrirla.
//
// Recorre una LISTA de días: la del calendario desde el que se entró, o lo filtrado en Trades. Cada día es
// { fecha, fuente, url? }: la fuente (mio · chaumer · bot · manual) dice de dónde salen el banner y el
// análisis (Calendarios.diaVisor). ← / → , las flechas o deslizar pasan de día; A abre el análisis; Esc
// cierra la hoja y, otro Esc, el visor. El día de antes y el de después se piden por adelantado.
// En el escritorio, un clic en el gráfico (o Z) lo acerca al punto clicado y se queda quieto: se arrastra para
// recorrerlo, la rueda acerca o aleja, y otro clic lo devuelve (04/12/2026). En el celular, pellizcando. El botón
// «atrás» del celular cierra el visor en vez de salir de la app.
// La tira de días (12/11/2026, opción B): oculta tras el enlace «Días» (o D), una miniatura por día con el
// borde de su resultado; un clic salta a ese día. Recuerda si se dejó abierta.
const Visor = {
  _el: null,
  _items: [],       // [{ fecha, fuente, url? }], del más viejo al más nuevo
  _i: 0,
  _cargada: false,  // la lista completa ya llegó (si no, solo está el día abierto)
  _cache: null,     // `${fuente}|${fecha}` → Promise<día>
  _token: 0,
  _hoja: false,     // la hoja del análisis, abierta (se queda abierta al pasar de día)
  _zoom: false,     // el gráfico, acercado
  _url: null,       // la URL original del gráfico que se ve (para pedirlo en grande al acercar)
  _tira: false,     // la tira de días, abierta (se recuerda entre aperturas: localStorage)
  _tonos: null,     // `${fuente}|AAAA-MM` → Promise<{ fecha: tono }>, por apertura
  _urls: new Map(), // `${fuente}|${fecha}` → URL del gráfico, de los días ya pedidos (para deslizar)
  _tactil: false,   // pantalla táctil: sin zoom, y el gráfico sigue al dedo
  _anim: false,     // un deslizamiento en curso
  TIRA_KEY: 'visorTira',

  // items: la lista o una promesa de ella. actual: { fecha, fuente } con el que se abre, aunque la lista
  // aún no haya llegado. titulo: de dónde viene el recorrido («Mío», «Trades · Reingreso»).
  abrir({ items, actual, titulo = '' }) {
    if (!this._el) this._montar()
    this._cache = new Map()
    this._tonos = new Map()
    this._urls = new Map()
    this._items = [actual]
    this._i = 0
    this._cargada = false
    this._hoja = false
    this._el.querySelector('.vs-ctx').textContent = titulo
    // Una entrada en el historial: el «atrás» del celular (o del navegador) cierra el visor.
    if (!this.abierto() && history.state?.visor !== 1) history.pushState({ visor: 1 }, '')
    this._el.classList.remove('hidden')
    document.body.classList.add('modal-open')
    try { this._tira = localStorage.getItem(this.TIRA_KEY) === '1' } catch { this._tira = false }
    this._pintarHoja()
    this._pintarTira()
    this._pintar()
    Promise.resolve(items).then(lista => {
      if (this._el.classList.contains('hidden') || this._items[0] !== actual) return
      lista = (lista || []).slice()
      let i = lista.findIndex(x => x.fecha === actual.fecha && x.fuente === actual.fuente)
      if (i < 0) {
        lista.push(actual)
        lista.sort((a, b) => (a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : 0))
        i = lista.indexOf(actual)
      }
      this._items = lista
      this._i = i
      this._cargada = true
      this._cabecera()
      this._precargar()
      this._pintarTira()
    }).catch(err => console.warn('[visor] lista:', err))
  },

  cerrar() {
    if (!this.abierto()) return
    // Si el visor dejó su entrada en el historial, se gasta: al volver, popstate lo cierra (_quitar).
    if (history.state?.visor === 1) history.back()
    else this._quitar()
  },

  _quitar() {
    if (!this.abierto()) return
    this._quitarZoom()
    this._el.classList.add('hidden')
    this._token++
    if (document.getElementById('dayModal')?.classList.contains('hidden') !== false) document.body.classList.remove('modal-open')
  },

  abierto() { return !!this._el && !this._el.classList.contains('hidden') },

  // ── Piezas del banner, para quien lo arma (Calendarios.diaVisor, Modal.bannerDia) ──
  celda(lab, val, cls = '') { return `<div class="mh-stat ${cls}"><label>${lab}</label>${val}</div>` },
  // Puntos exactos con su signo y coma decimal: +34 · −47,5 · +34,25
  pts(v) { return `${v < 0 ? '−' : v > 0 ? '+' : ''}${Math.abs(v).toLocaleString('es-ES', { maximumFractionDigits: 2 })}` },

  _montar() {
    const el = document.createElement('div')
    el.className = 'ld vs hidden'
    el.setAttribute('role', 'dialog')
    el.setAttribute('aria-modal', 'true')
    el.setAttribute('aria-label', 'Gráfico del día')
    el.innerHTML = `
      <button class="ld-cerrar vs-x vs-x-flota" type="button" title="Cerrar (Esc)" aria-label="Cerrar"><i class="ti ti-x"></i></button>
      <header class="ld-placa ld-arriba">
        <div class="vs-izq"><span class="vs-ctx"></span></div>
        <div class="ld-titulo"><span class="ld-quien"></span><h2 class="ld-fecha"></h2></div>
      </header>
      <div class="ld-marco">
        <button class="ld-paso ld-ant" type="button" title="Día anterior (←)" aria-label="Día anterior"><i class="ti ti-chevron-left"></i></button>
        <img class="ld-img" alt="" decoding="async">
        <img class="ld-fantasma" alt="" aria-hidden="true" decoding="async" hidden>
        <div class="vs-sin-img hidden"><i class="ti ti-photo-off"></i><span>Sin gráfico de este día</span></div>
        <button class="ld-paso ld-sig" type="button" title="Día siguiente (→)" aria-label="Día siguiente"><i class="ti ti-chevron-right"></i></button>
      </div>
      <footer class="vs-abajo">
        <div class="mh-box vs-banner tone-o"></div>
        <div class="vs-tira hidden" role="list" aria-label="Días"></div>
        <div class="vs-enlaces">
          <button class="vs-mas" type="button" title="Análisis del día (A)"><i class="ti ti-chevron-up"></i> <span>Análisis del día</span></button>
          <button class="vs-mas vs-dias" type="button" title="Todos los días, en miniatura (D)" aria-pressed="false"><i class="ti ti-layout-columns"></i> <span>Días</span></button>
          <button class="vs-mas vs-tres" type="button" title="Las 3 gráficas del día: la mía, la del Bot y la de Chaumer"><i class="ti ti-layout-rows"></i> <span>3 gráficas</span></button>
        </div>
      </footer>
      <aside class="vs-hoja hidden" aria-label="Análisis del día">
        <div class="vs-hoja-cab">
          <span class="vs-hoja-tit">Análisis del día</span>
          <button class="ld-cerrar vs-hoja-x" type="button" title="Ocultar el análisis (Esc)" aria-label="Ocultar el análisis"><i class="ti ti-chevron-down"></i></button>
        </div>
        <div class="vs-hoja-cuerpo"><div class="dv-body"></div></div>
      </aside>`
    document.body.appendChild(el)

    el.addEventListener('click', e => {
      if (e.target === el || e.target.closest('.vs-x')) this.cerrar()
      else if (e.target.closest('.ld-ant')) this._mover(-1)
      else if (e.target.closest('.ld-sig')) this._mover(1)
      else if (e.target.closest('.vs-dias')) this._alternarTira()
      else if (e.target.closest('.vs-mini')) this._ir(+e.target.closest('.vs-mini').dataset.i)
      else if (e.target.closest('.vs-tres')) TresGraficas.open(this._items[this._i].fecha)
      else if (e.target.closest('.vs-mas') || e.target.closest('.vs-hoja-x')) this._alternarHoja()
    })
    // En el celular (17/11/2026, Kris): sin zoom, y el gráfico sigue al dedo. A la izquierda, el día siguiente:
    // al soltar pasado un cuarto del ancho (o con un golpe rápido) se va, y entra el del día de al lado, que ya
    // estaba pedido y decodificado (_precargar). Si no, vuelve a su sitio. En el escritorio, el zoom sigue.
    // Desde el 01/12/2026 (Kris) el celular también amplía: pellizcando con dos dedos o con dos toques seguidos;
    // ampliado, un dedo lo recorre y puede llenar la pantalla de borde a borde. Deslizar de día, solo a tamaño
    // normal. Es solo táctil (_tactil): el escritorio no cambia.
    this._tactil = matchMedia('(pointer: coarse)').matches
    const marco = el.querySelector('.ld-marco')
    // El zoom del escritorio (04/12/2026, Kris: «se mueve muy feo, no puedo ver bien la imagen»). Antes el gráfico
    // ampliado seguía al ratón: cualquier movimiento lo desplazaba. Ahora se queda QUIETO: un clic acerca ese punto
    // (×2,5), la rueda acerca o aleja donde está el ratón (hasta ×6), se ARRASTRA para recorrerlo y otro clic (sin
    // arrastrar) lo devuelve. Usa el mismo transform que el celular (_pzPoner).
    if (!this._tactil) {
      const img = el.querySelector('.ld-img')
      let d = null   // el arrastre en curso
      img.addEventListener('mousedown', e => {
        if (e.button !== 0 || !this._zoom) return
        e.preventDefault()
        d = { x0: e.clientX, y0: e.clientY, x: this._pz.x, y: this._pz.y, movio: false }
        marco.classList.add('arrastra')
      })
      window.addEventListener('mousemove', e => {
        if (!d) return
        const dx = e.clientX - d.x0, dy = e.clientY - d.y0
        if (!d.movio && Math.hypot(dx, dy) < 4) return
        d.movio = true
        this._pzPoner(this._pz.s, d.x + dx, d.y + dy)
      })
      window.addEventListener('mouseup', () => {
        if (!d) return
        marco.classList.remove('arrastra')
        this._arrastro = d.movio
        d = null
      })
      img.addEventListener('click', e => {
        if (this._arrastro) { this._arrastro = false; return }   // fue un arrastre, no un clic
        this._alternarZoom(e)
      })
      marco.addEventListener('wheel', e => {
        if (!this._url || img.classList.contains('hidden')) return
        e.preventDefault()
        const s0 = this._pz.s, s = Math.min(6, Math.max(1, s0 * Math.exp(-e.deltaY * 0.0018)))
        if (s === s0) return
        this._pzEn(s, e, false)
      }, { passive: false })
    }
    let g = null   // el gesto en curso
    let p = null   // el pellizco o el recorrido del gráfico ampliado (celular)
    let toque = null   // el último toque corto, para el doble toque
    const dos = (a, b) => ({ d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) || 1,
                             x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2 })
    const empezar = e => {
      const pz = this._pz, c = this._pzCentro()
      if (e.touches.length >= 2) {
        const m = dos(e.touches[0], e.touches[1])
        p = { tipo: 'pellizco', d0: m.d, s0: pz.s, ux: (m.x - c.x - pz.x) / pz.s, uy: (m.y - c.y - pz.y) / pz.s }
      } else {
        const t = e.touches[0]
        p = { tipo: 'mover', x0: t.clientX, y0: t.clientY, tx: pz.x, ty: pz.y }
      }
    }
    marco.addEventListener('touchstart', e => {
      const t = e.touches[0]
      if (this._tactil && this._url && !this._anim) {
        if (e.touches.length >= 2) { if (g) { g = null; this._volver() } empezar(e); return }
        if (this._zoom) { empezar(e); return }
      }
      g = null
      p = null
      if (this._zoom || this._anim || e.touches.length > 1) return
      g = { x0: t.clientX, y0: t.clientY, t0: performance.now(), dx: 0, eje: null, raf: 0, quieto: true }
    }, { passive: true })
    marco.addEventListener('touchmove', e => {
      if (p) {
        e.preventDefault()
        const c = this._pzCentro()
        if (p.tipo === 'pellizco' && e.touches.length >= 2) {
          const m = dos(e.touches[0], e.touches[1])
          const s = Math.min(5, Math.max(0.85, p.s0 * m.d / p.d0))
          this._pzPoner(s, m.x - c.x - p.ux * s, m.y - c.y - p.uy * s, false, true)
        } else if (p.tipo === 'mover') {
          const t = e.touches[0]
          this._pzPoner(this._pz.s, p.tx + t.clientX - p.x0, p.ty + t.clientY - p.y0)
        }
        return
      }
      if (!g) return
      const t = e.touches[0], dx = t.clientX - g.x0, dy = t.clientY - g.y0
      if (Math.hypot(dx, dy) > 10) g.quieto = false
      if (!g.eje && Math.hypot(dx, dy) > 8) g.eje = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y'
      if (g.eje !== 'x') return
      g.dx = dx
      if (!g.raf) { const gg = g; g.raf = requestAnimationFrame(() => { gg.raf = 0; if (g === gg) this._arrastre(gg.dx) }) }
    }, { passive: false })
    marco.addEventListener('touchend', e => {
      const fin = e.changedTouches[0], ahora = performance.now()
      // Dos toques seguidos en el mismo sitio: amplía ahí, o vuelve a tamaño normal.
      const doble = () => {
        if (!this._tactil || !this._url || !fin) return false
        if (toque && ahora - toque.t < 320 && Math.hypot(fin.clientX - toque.x, fin.clientY - toque.y) < 30) {
          toque = null
          if (this._zoom) this._quitarZoom(true)
          else { const c = this._pzCentro(), s = 2.5; this._pzPoner(s, -(fin.clientX - c.x) * (s - 1), -(fin.clientY - c.y) * (s - 1), true) }
          return true
        }
        toque = { t: ahora, x: fin.clientX, y: fin.clientY }
        return false
      }
      if (p) {
        if (e.touches.length) { empezar(e); return }   // de dos dedos a uno: sigue recorriendo con el que queda
        const pell = p.tipo === 'pellizco', quieto = !pell && fin && Math.hypot(fin.clientX - p.x0, fin.clientY - p.y0) < 10
        p = null
        if (quieto && doble()) return
        if (!quieto) toque = null
        if (this._pz.s < 1.05) this._pzPoner(1, 0, 0, true)
        else this._pzPoner(this._pz.s, this._pz.x, this._pz.y, true)   // si se salió del borde, vuelve
        return
      }
      if (!g) return
      const { dx, eje, t0, raf, quieto } = g
      g = null
      if (raf) cancelAnimationFrame(raf)
      if (quieto && ahora - t0 < 300) { if (doble()) return } else toque = null
      if (eje !== 'x') return
      const v = Math.abs(dx) / Math.max(1, performance.now() - t0), d = dx < 0 ? 1 : -1
      const pasa = this._items[this._i + d] && (Math.abs(dx) > marco.clientWidth * 0.22 || (v > 0.45 && Math.abs(dx) > 30))
      if (pasa) this._deslizar(d, dx); else this._volver()
    })
    marco.addEventListener('touchcancel', () => {
      if (p) { p = null; this._pzPoner(this._pz.s < 1.05 ? 1 : this._pz.s, this._pz.x, this._pz.y, true) }
      if (g) { g = null; this._volver() }
    })
    // Al girar el celular, el gráfico ampliado vuelve a su tamaño: los bordes del recorrido ya no valen.
    if (this._tactil) matchMedia('(orientation: portrait)').addEventListener?.('change', () => this._quitarZoom())
    // En captura y cortando: debajo puede haber otras pantallas que también escuchan Esc y las flechas.
    // Las 3 gráficas, abiertas encima, mandan sobre el teclado.
    window.addEventListener('keydown', e => {
      if (!this.abierto() || TresGraficas.abierta()) return
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName)) return
      const tecla = {
        Escape: () => (this._zoom ? this._quitarZoom() : this._hoja ? this._alternarHoja() : this.cerrar()),
        ArrowLeft: () => this._mover(-1),
        ArrowRight: () => this._mover(1),
        a: () => this._alternarHoja(), A: () => this._alternarHoja(),
        z: () => this._alternarZoom(), Z: () => this._alternarZoom(),
        d: () => this._alternarTira(), D: () => this._alternarTira(),
      }[e.key]
      if (!tecla) return
      e.stopImmediatePropagation()
      e.preventDefault()
      tecla()
    }, true)
    // El gráfico se queda con el alto que dejan la placa y el banner: las tres piezas van juntas y
    // centradas. Si cambia la pantalla o el banner (un día con dos operaciones), se vuelve a medir.
    // El «atrás»: con las 3 gráficas encima, cierra solo esas y el visor sigue (vuelve a dejar su entrada).
    window.addEventListener('popstate', () => {
      if (!this.abierto()) return
      if (TresGraficas.abierta()) { TresGraficas.close(); history.pushState({ visor: 1 }, ''); return }
      this._quitar()
    })
    const ro = new ResizeObserver(() => this._medir())
    ;[el, el.querySelector('.ld-arriba'), el.querySelector('.vs-abajo')].forEach(n => ro.observe(n))
    this._el = el
  },

  _medir() {
    const el = this._el
    if (!this.abierto()) return
    const cs = getComputedStyle(el)
    const libre = el.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom)
      - el.querySelector('.ld-arriba').offsetHeight - el.querySelector('.vs-abajo').offsetHeight
      - 2 * (parseFloat(cs.rowGap) || 0)
    el.style.setProperty('--ld-alto', `${Math.max(120, Math.floor(libre))}px`)
  },

  // En el celular, también las flechas deslizan; en el escritorio, el cambio es directo.
  _mover(d) { if (this._tactil) this._deslizar(d); else this._ir(this._i + d) },

  // El gráfico al tamaño de su pantalla. En el celular, al del lado LARGO: girarlo es la forma de ver el detalle
  // (Kris, 17/11/2026, «A + C»), y pedido al ancho del celular derecho se veía borroso al girarlo.
  _src(url) {
    if (!this._tactil) return imgOpt(url)
    return imgOpt(url, Math.max(innerWidth, innerHeight) * (devicePixelRatio || 1))
  },

  // ── Pasar de día deslizando (celular) ──
  // Se mueve lo que se ve del día (el gráfico, o el aviso «Sin gráfico») y, a su lado, el gráfico del vecino
  // en una segunda imagen («fantasma»). Solo transform: fluido aunque el celular vaya justo.
  _HUECO: 24,
  _piezas() {
    const el = this._el, img = el.querySelector('.ld-img')
    return { img, fan: el.querySelector('.ld-fantasma'), act: img.classList.contains('hidden') ? el.querySelector('.vs-sin-img') : img,
             ancho: el.querySelector('.ld-marco').clientWidth + this._HUECO }
  },
  // La URL del gráfico del vecino: null si no tiene (o aún no se sabe), undefined si no hay día de ese lado.
  _vecino(d) {
    const it = this._items[this._i + d]
    return it ? (it.url || this._urls.get(`${it.fuente}|${it.fecha}`) || null) : undefined
  },
  _arrastre(dx) {
    const { fan, act, ancho } = this._piezas(), d = dx < 0 ? 1 : -1, url = this._vecino(d)
    if (url === undefined) dx *= 0.3          // no hay día de ese lado: el gráfico se resiste
    act.classList.remove('entra')             // la animación de entrada taparía el transform
    act.style.transition = fan.style.transition = 'none'
    act.style.transform = `translateX(${dx}px)`
    this._lado = d
    if (url) {
      const src = this._src(url)
      if (fan.getAttribute('src') !== src) fan.src = src
      fan.hidden = false
      fan.style.transform = `translateX(${dx + d * ancho}px)`
    } else fan.hidden = true
  },
  _deslizar(d, dx = 0) {
    const n = this._i + d
    if (!(n >= 0 && n < this._items.length) || this._anim) return
    this._quitarZoom()
    this._arrastre(dx || -d)
    const { img, fan, act, ancho } = this._piezas()
    void act.offsetWidth
    act.style.transition = fan.style.transition = 'transform 260ms cubic-bezier(0.2, 0.8, 0.2, 1)'
    act.style.transform = `translateX(${-d * ancho}px)`
    fan.style.transform = 'translateX(0)'
    this._anim = true
    setTimeout(async () => {
      const src = fan.hidden ? null : fan.getAttribute('src')
      act.style.transition = img.style.transition = 'none'
      if (src && img.getAttribute('src') !== src) { img.src = src; try { await img.decode() } catch {} }
      act.style.transform = img.style.transform = ''
      fan.hidden = true
      fan.style.transform = ''
      this._anim = false
      this._ir(n)
    }, 270)
  },
  _volver() {
    const { fan, act, ancho } = this._piezas()
    act.style.transition = fan.style.transition = 'transform 220ms cubic-bezier(0.2, 0.8, 0.2, 1)'
    act.style.transform = ''
    if (!fan.hidden) fan.style.transform = `translateX(${(this._lado || 1) * ancho}px)`
    setTimeout(() => { if (!this._anim) fan.hidden = true }, 230)
  },

  _ir(n) {
    if (!(n >= 0 && n < this._items.length) || n === this._i) return
    this._quitarZoom()
    this._i = n
    this._pintar()
  },

  // El día de una fuente, pedido una sola vez por apertura del visor.
  _dia(item) {
    const k = `${item.fuente}|${item.fecha}`
    if (!this._cache.has(k)) {
      this._cache.set(k, Calendarios.diaVisor(item.fuente, item.fecha).catch(err => {
        console.warn('[visor]', k, err)
        return { error: true, tono: 'o', celdas: this.celda('Resultado', '<span class="cz-rb r-o">SIN DATOS</span>') +
          '<div class="mh-stat vs-nota"><span>No se pudo leer este día</span></div>' }
      }))
    }
    return this._cache.get(k)
  },

  // Los dos vecinos: su día y su gráfico, ya pedidos.
  _precargar() {
    ;[this._items[this._i - 1], this._items[this._i + 1]].forEach(it => {
      if (!it) return
      this._dia(it).then(d => {
        const u = it.url || d?.url
        if (!u) return
        this._urls.set(`${it.fuente}|${it.fecha}`, u)
        // Pedido y decodificado ya: al deslizar, el vecino aparece sin que el celular se pare a abrirlo.
        const im = new Image()
        im.decoding = 'async'
        im.src = this._src(u)
        im.decode?.().catch(() => {})
        this._pre = [...(this._pre || []).slice(-3), im]
      })
    })
  },

  // Fecha y quién; las flechas, apagadas en los extremos. (La cuenta «12 de 47» se quitó el 01/12/2026: la tira de
  // Días ya dice dónde se está.)
  _cabecera() {
    const el = this._el, it = this._items[this._i]
    const f = Calendarios.FUENTE[it.fuente] || { nombre: '', color: 'neutro' }
    el.style.setProperty('--c', f.color === 'neutro' ? 'var(--text2)' : `var(--${f.color}-txt)`)
    // En los días de Kris, sin «MÍO» (22/12/2026): en los de Chaumer, el bot y el manual el nombre sí distingue.
    const quien = el.querySelector('.ld-quien')
    quien.textContent = it.fuente === 'mio' ? '' : f.nombre
    quien.hidden = it.fuente === 'mio'
    const dia = new Date(`${it.fecha}T12:00:00`)
    const largo = dia.toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
    // En el celular, corta («Vie 14 ago 2026»): la placa va en una sola fila (Kris, 17/11/2026).
    const DS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'], MS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']
    el.querySelector('.ld-fecha').textContent = matchMedia('(max-width: 768px)').matches
      ? `${DS[dia.getDay()]} ${dia.getDate()} ${MS[dia.getMonth()]} ${dia.getFullYear()}`
      : largo.charAt(0).toUpperCase() + largo.slice(1)
    el.querySelector('.ld-ant').disabled = this._i === 0
    el.querySelector('.ld-sig').disabled = this._i === this._items.length - 1
    return largo
  },

  _ponerImagen(url, largo) {
    const img = this._el.querySelector('.ld-img'), sin = this._el.querySelector('.vs-sin-img')
    img.classList.toggle('hidden', !url)
    sin.classList.toggle('hidden', !!url)
    this._url = url || null
    if (url) {
      const src = this._src(url)
      if (img.getAttribute('src') !== src) { img.src = src; this._entra(img) }
      img.alt = `Gráfico del ${largo}`
    } else img.removeAttribute('src')
  },

  // Las placas entran con un giro corto, como en el portal, y lo repiten al pasar de día.
  // La animación se reinicia con su propia API: con `void offsetWidth` cada entrada obligaba a medir la
  // pantalla entera a mitad del toque, y eran tres por día (17/11/2026, lo que trababa al abrir).
  _entra(nodo) {
    if (!nodo.classList.contains('entra')) { nodo.classList.add('entra'); return }
    const anims = nodo.getAnimations?.() || []
    if (anims.length) anims.forEach(a => { a.cancel(); a.play() })
    else { nodo.classList.remove('entra'); requestAnimationFrame(() => requestAnimationFrame(() => nodo.classList.add('entra'))) }
  },

  async _pintar() {
    const el = this._el, it = this._items[this._i], token = ++this._token
    const largo = this._cabecera()
    this._marcarTira()
    this._entra(el.querySelector('.ld-arriba'))
    // El gráfico sale ya si la lista trae su URL; si no (Trades), en cuanto llega el día.
    if (it.url) this._ponerImagen(it.url, largo)
    const abajo = el.querySelector('.vs-abajo')
    abajo.classList.add('cargando')
    if (this._hoja) this._cuerpoHoja('<p class="vs-cargando"><i class="ti ti-loader-2"></i> Cargando…</p>')
    this._precargar()

    const d = await this._dia(it)
    if (token !== this._token) return   // ya se pasó a otro día
    if (!it.url) {
      this._ponerImagen(d.url, largo)
      // Trades no trae las URLs: el día ya visto pone su gráfico en su miniatura.
      if (d.url) { it.url = d.url; this._miniImagen(this._i) }
    }
    const banner = el.querySelector('.vs-banner')
    banner.className = `mh-box vs-banner tone-${d.tono || 'o'}`
    banner.innerHTML = d.celdas || ''
    // La imagen con placas (FotoChaumer, 25/11/2026) ya dice el día, la entrada y el resultado: ni fecha ni banner.
    el.classList.toggle('con-placas', !!d.placas)
    abajo.classList.remove('cargando')
    this._entra(banner)
    el.querySelector('.vs-mas').classList.toggle('hidden', !d.analisis)
    if (this._hoja) this._cargarAnalisis(d, token)
  },

  // ── El zoom ──
  // Acercado, el gráfico se agranda alrededor del punto que hay bajo el ratón o el dedo (transform-origin),
  // así que moverlos lo recorre sin arrastrar. Al acercar se pide en grande (2560 px) para que no se vea borroso.
  // Escritorio (04/12/2026): acerca ×2,5 el punto del clic (o el centro, con la tecla Z), con una transición
  // suave, y se queda quieto. Otro clic lo devuelve.
  _alternarZoom(e) {
    const img = this._el.querySelector('.ld-img')
    if (!this._url || img.classList.contains('hidden')) return
    if (this._zoom) { this._quitarZoom(true); return }
    this._pzEn(2.5, e && 'clientX' in e ? e : null, true)
  },

  // Escala a `s` dejando quieto el punto de la imagen que hay bajo `p` (el ratón); sin `p`, desde el centro.
  _pzEn(s, p, anim) {
    const { s: s0, x: x0, y: y0 } = this._pz
    if (!p) { this._pzPoner(s, x0 * s / s0, y0 * s / s0, anim); return }
    const c = this._pzCentro(), px = p.clientX - c.x, py = p.clientY - c.y
    this._pzPoner(s, px - (px - x0) * s / s0, py - (py - y0) * s / s0, anim)
  },

  _quitarZoom(anim = false) {
    if (!this._zoom) return
    this._pzPoner(1, 0, 0, anim)
  },

  // ── El zoom del celular (01/12/2026) ──
  // El gráfico se escala desde su centro y se desplaza (x, y): el punto bajo los dedos se queda bajo los dedos.
  // Ampliado puede salirse del marco del gráfico hasta llenar el ancho de la pantalla, pero no dejar hueco
  // dentro. Por debajo de 1, solo mientras se pellizca: al soltar vuelve.
  _pz: { s: 1, x: 0, y: 0 },
  _pzCentro() {
    const img = this._el.querySelector('.ld-img'), m = img.parentElement.getBoundingClientRect()
    return { x: m.left + img.offsetLeft + img.offsetWidth / 2, y: m.top + img.offsetTop + img.offsetHeight / 2 }
  },
  _pzPoner(s, x, y, anim = false, libre = false) {
    const img = this._el.querySelector('.ld-img'), marco = img.parentElement
    if (!libre) {
      const mx = Math.max(0, (s * img.offsetWidth - marco.clientWidth) / 2), my = Math.max(0, (s * img.offsetHeight - marco.clientHeight) / 2)
      s = Math.max(1, s)
      x = Math.min(mx, Math.max(-mx, x))
      y = Math.min(my, Math.max(-my, y))
    }
    const ampliado = s > 1.001
    if (ampliado && !this._zoom) {
      img.classList.remove('entra')   // su animación de entrada taparía el transform
      // En grande, para que al acercar no se vea borroso.
      const grande = imgOpt(this._url, 2560), url = this._url
      if (img.getAttribute('src') !== grande) {
        const pre = new Image()
        pre.onload = () => { if (this._zoom && this._url === url) img.src = grande }
        pre.src = grande
      }
    }
    this._pz = ampliado ? { s, x, y } : { s: 1, x: 0, y: 0 }
    this._zoom = ampliado
    marco.classList.toggle('pellizco', ampliado || libre)
    img.style.transition = anim ? 'transform 220ms cubic-bezier(0.2, 0.8, 0.2, 1)' : 'none'
    img.style.transform = ampliado || libre ? `translate3d(${x}px, ${y}px, 0) scale(${s})` : ''
  },

  // ── La tira de días ──
  // Una miniatura por día del recorrido (imagen de 240 px, perezosa: solo baja la que se ve), con la fecha y
  // el borde del resultado. El día abierto, resaltado y centrado. Abierta, le quita alto al gráfico (_medir).
  _alternarTira() {
    this._tira = !this._tira
    try { localStorage.setItem(this.TIRA_KEY, this._tira ? '1' : '0') } catch {}
    this._pintarTira()
  },

  _pintarTira() {
    const el = this._el, tira = el.querySelector('.vs-tira'), btn = el.querySelector('.vs-dias')
    tira.classList.toggle('hidden', !this._tira)
    btn.classList.toggle('abierta', this._tira)
    btn.setAttribute('aria-pressed', String(this._tira))
    if (!this._tira) { tira.innerHTML = ''; return }
    const dm = f => `${f.slice(8)}/${f.slice(5, 7)}`
    tira.innerHTML = this._items.map((it, i) => `
      <button type="button" class="vs-mini" role="listitem" data-i="${i}" title="${dm(it.fecha)}/${it.fecha.slice(0, 4)}">
        <span class="vs-mini-img">${it.url ? `<img loading="lazy" alt="" src="${imgOpt(it.url, 240)}">` : '<i class="ti ti-photo-off"></i>'}</span>
        <span class="vs-mini-f">${dm(it.fecha)}</span>
      </button>`).join('')
    this._marcarTira()
    this._tonosTira()
  },

  _miniImagen(i) {
    const caja = this._el.querySelector(`.vs-mini[data-i="${i}"] .vs-mini-img`), it = this._items[i]
    if (caja && it?.url) caja.innerHTML = `<img loading="lazy" alt="" src="${imgOpt(it.url, 240)}">`
  },

  // El día abierto, resaltado y centrado en la tira.
  _marcarTira() {
    if (!this._tira) return
    const tira = this._el.querySelector('.vs-tira')
    tira.querySelectorAll('.vs-mini.actual').forEach(b => { b.classList.remove('actual'); b.removeAttribute('aria-current') })
    const b = tira.querySelector(`.vs-mini[data-i="${this._i}"]`)
    if (!b) return
    b.classList.add('actual')
    b.setAttribute('aria-current', 'true')
    tira.scrollTo({ left: b.offsetLeft - (tira.clientWidth - b.offsetWidth) / 2,
                    behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  },

  // Los bordes: el tono de cada día, pedido por mes y fuente (una lectura por mes, no por día).
  _tonosTira() {
    const grupos = new Map()
    this._items.forEach((it, i) => {
      const k = `${it.fuente}|${it.fecha.slice(0, 7)}`
      if (!grupos.has(k)) grupos.set(k, [])
      grupos.get(k).push(i)
    })
    const items = this._items
    grupos.forEach((idx, k) => {
      if (!this._tonos.has(k)) {
        const [fuente, ym] = k.split('|'), [y, m] = ym.split('-').map(Number)
        this._tonos.set(k, Calendarios.tonosMes(fuente, y, m).catch(err => { console.warn('[visor] tonos', k, err); return {} }))
      }
      this._tonos.get(k).then(tonos => {
        if (this._items !== items || !this._tira) return
        idx.forEach(i => {
          const t = tonos[items[i].fecha]
          if (t) this._el.querySelector(`.vs-mini[data-i="${i}"]`)?.classList.add(`tone-${t}`)
        })
      })
    })
  },

  // ── La hoja del análisis ──
  _alternarHoja() {
    this._hoja = !this._hoja
    this._pintarHoja()
    const token = this._token
    if (this._hoja) this._dia(this._items[this._i]).then(d => this._cargarAnalisis(d, token))
  },

  // El análisis va DEBAJO del gráfico (01/12/2026, Kris): al abrirlo, la pantalla baja hasta él; al cerrarlo,
  // vuelve arriba. El gráfico nunca queda tapado.
  _pintarHoja() {
    const el = this._el, hoja = el.querySelector('.vs-hoja')
    hoja.classList.toggle('hidden', !this._hoja)
    el.querySelector('.vs-mas').classList.toggle('abierta', this._hoja)
    if (this._hoja) {
      this._entra(hoja)
      requestAnimationFrame(() => el.scrollTo({ top: hoja.offsetTop - 56, behavior: 'smooth' }))
    } else el.scrollTo({ top: 0, behavior: 'smooth' })
  },

  _cuerpoHoja(html) {
    const c = this._el.querySelector('.vs-hoja .dv-body')
    c.innerHTML = html
    c.parentElement.scrollTop = 0
    return c
  },

  async _cargarAnalisis(d, token) {
    if (!d?.analisis) { this._cuerpoHoja('<p class="modal-empty-sub">Este día no tiene análisis.</p>'); return }
    this._cuerpoHoja('<p class="vs-cargando"><i class="ti ti-loader-2"></i> Cargando…</p>')
    let a
    try { a = await d.analisis() }
    catch (err) { console.warn('[visor] análisis:', err); a = { html: '<p class="modal-empty-sub">No se pudo leer el análisis de este día.</p>' } }
    if (token !== this._token || !this._hoja) return
    const c = this._cuerpoHoja(a.html || '<p class="modal-empty-sub">Este día aún no tiene análisis.</p>')
    a.wire?.(c)
  },
}
