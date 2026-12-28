---
paths:
  - "js/db.js"
  - "js/metrics.js"
  - "js/charts.js"
  - "js/calendar.js"
  - "js/disciplina.js"
  - "js/app.js"
  - "js/coach.js"
---

# Reglas de oro de la disciplina

> El criterio vive **solo** en `js/db.js`. Estuvo duplicado en 4 sitios y se
> desincronizó. Al tocar disciplina se cambia **ahí**, y `metrics` / `charts` /
> `calendar` / `disciplina` / `app` / `coach` delegan.
>
> Paso a paso con el ejemplo real de julio: `docs/Disciplina.md` — **leerlo antes de
> tocar cualquier métrica de disciplina.**

Funciones canónicas: `discContexto` · `esDiaHabil` · `sesionOpero` · `discFactorAplica` ·
`discAplicaContexto` · `reglaAutoResultado` · `maeEnPuntos` · `reglasRotasPorDia` ·
`reglaCumplida` · `calcDisciplinaStats`.

**Construye el contexto con `discContexto()` y pásale trades y errores COMPLETOS** — sin
filtro de cuenta ni de período. Son índices de "qué pasó ese día", no métricas.

## Etapas (24 sep, fase 5)

Cada regla pertenece a una **etapa** (`catalogo_reglas.etapa`) y cada día, a la etapa que
contiene su fecha (`disciplina_etapas`). **Un día cuenta las reglas de su etapa, activas o no.**
`activa` solo decide qué se ve para marcar (Diario, NinjaTrader). Funciones: `etapaDeFecha` ·
`reglaEnEtapa` · `etapaDelPeriodo` · `DB.checklistDeEtapa` · `DB.etapaVista`.
- Un período se mide con **una** etapa: la elegida en Disciplina o la de su día más reciente.
  Los días de la otra etapa no entran: las dos listas no se mezclan.
- Para la disciplina, pedir **todas** las reglas (`getChecklistItems()`), nunca
  `soloActivos: true`: eso borraba del pasado las reglas desactivadas.
- Sin etapas cargadas, `etapaDeFecha` da `undefined` y todo vuelve al criterio viejo (activas).

## La medida del plan (10 nov, D-052; antes D-047)

Desde `PLAN_MOTOR_DESDE` (01/10/2026) los días de la etapa 2 se miden **por el juicio de cada trade**: ¿cumplía las
reglas? El juicio lo escribe **`medir.py`** (`tu_operacion[i].juicio = {cumple, regla, texto}`); `db.js` solo suma:
`juicioDia` (sin_trade · pendiente · discusion · cuenta) · `resumenDisciplina` (%, racha, fuga) · `REGLA_TXT` ·
`DB.getMotorDisciplina` · `DB.getDiscusiones` / `abrirDiscusion` / `cerrarDiscusion`.
- **Sin `motor` en `discContexto`, todo sigue con la medida de las reglas** (como sin etapas). Cada pantalla que quiera la
  medida nueva carga `DB.getMotorDisciplina()` **y** `DB.getDiscusiones()` y los pasa. Hoy: calendario, Análisis,
  Disciplina, el visor del día y el Coach.
- **Cuentan los trades y los días conectados sin trade** (D-057, 18/11; antes «no operar nunca es fallo»): sin trade, ✓ si el
  plan con tus límites no habría llenado ninguna operación y ✗ `no_tomado` si sí (`tu_operacion.sin_trade`, de
  `subir_dia.operacion_con_limites`: el motor normal, con orden y llenado; un setup cuya orden no se llena no cuenta). Un día
  sin conexión no cuenta. `juicioDia` da un op con `sinTrade: true`. Un día en discusión (abierta) no cuenta; cerrada a favor de
  Kris (`plan`) es `anulado`: **cuenta como ✓** desde el 01/12 (D-059; sus ops pasan a `cumple: true, aFavor: true` y el
  juicio del motor queda en `juicio.motor`) y **no se enseña nada del motor** (ni en Disciplina, ni en el visor, ni en el Coach).
  `resumenDisciplina` suma `cuenta` **y** `anulado`.
- **Solo las reglas de su entrada** (D-053): nada se compara con la operación del bot, ni para dar por bueno un trade
  que coincide con ella. No vuelvas a meter al bot en la disciplina (ni en la pantalla, el visor, Telegram o el Coach).
- **El Diario no tiene casillas en los días del plan** (`renderChecklist` de `form.js`): las reglas las mide el motor.
- Los motivos del motor se reconocen por su frase (`MOTIVOS` de `medir.py`): **si `lector.py` cambia sus frases, se
  revisa esa tabla**; lo que no case cae en `otra` con su texto.
- `MEDIR_VERSION` entra en la huella de `tu_operacion`: al cambiar el juicio, se sube y `medir_pendientes` vuelve a medir.
  También al cambiar el motor (`tu_operacion.huella_motor`, 02/12): sin redibujar nada del bot.
- **Tu entrada se juzga contra la ORDEN del plan** (`medir.orden_del_plan`, `MEDIR_VERSION` 9, 02/12): vale si al
  llenarte había una orden válida (la «✓ orden enviada» de la pasada de auditoría) **ya puesta, sin cancelar** (5 velas
  sin consecución, el precio en el punto del stop, el fin de ventana: las reglas del motor) y a **4 ticks o menos** de tu
  precio (`TICKS_DE_MAS`). Si el plan la pone en tu vela o después: ✗ `anticipada` (Kris: «es entrada anticipada, se
  incumple reglas»); más lejos: ✗ `precio`, también si es deslizamiento (Kris: «déjalo así»); ya cancelada:
  ✗ `orden_cancelada`. Una orden a más de 5 puntos es otro setup. Sin orden cerca, los motivos de siempre.
- **Tu stop y tu objetivo reales** (02/12): `trades.stop_inicial` / `objetivo_inicial`, de `SupabaseAutoExport`. Con los
  dos, `medir` los usa tal cual; sin ellos (trades de antes o sin órdenes de protección), los deduce con el 1:1 como siempre.
- **Tu gráfico del motor** (`subir_dia.grafico_tuyo`): `Operativas\AAAA\Estadisticas AAAA\Graficas_Motor_Automatico_AAAA\AAAA-MM-DD-motor.png` (OneDrive de Kris, desde el 28/12; `carpeta_fotos`),
  lo que marcaba el motor hasta tu entrada, con tu operación y el juicio. No va al Journal (Kris).
- **Los límites son los del perfil de la cuenta del trade en su fecha** (D-055, 17/11): `subir_dia.limites_de` →
  `parametros_vigentes`; van en `op.limites` y en la huella (editarlos en Datos rehace la medición de los últimos días).
  Los eventos salen de **una segunda pasada del motor en modo auditoría** (`eventos_con_stop`, en memoria: `lector.py`
  no se toca, el sello del bot tampoco): con ese `STOP_MAX` y **sin orden propia** (`_colocar` anota el setup y no deja
  la orden), así el motor mira el día entero y no se para tras llenar la suya. «El bot es aparte: la disciplina mide mis
  entradas» (Kris, 18/11; antes, el 02/11 el trade de las 10:27 salía «sin setup» porque el motor había entrado a las 9:34).
  Sin velas, la pasada normal, donde un «riesgo X pts» que quepa en su máximo no cuenta. Sin Supabase, los límites del bot.
- `REGLA_TXT` no lleva números: el de cada trade va en el texto de su juicio. Las etiquetas (`corto`) son las de Kris
  (18/11): «Ok», «Nada válido», «Sin consecución», «IRI no fluido», «Punto de ref. en contra»…
- **La causa corregida** (`disciplina_correcciones`, 18/11): cuando el motor acierta el rojo pero no el porqué, Kris la corrige
  desde el visor; `juicioDia` cambia la causa del primer ✗ (`juicio.corregido`, y `juicio.motor` guarda la del motor). No
  cambia ninguna cifra. Caché `_CORRECCIONES` (`DB.cargarCorrecciones`: el arranque y `getDiscusiones`).
- El aviso de Telegram (`avisarDisciplina`, en el bot) solo para días **registrados** (el candado) y **una vez**
  (`sesiones.disciplina_avisada_at`).

## Las siete invariantes

1. **Sábados y domingos no cuentan en NADA.** El AddOn crea filas de `sesiones` al abrir
   NT8; sin este filtro entraban como días operados.
2. **`no_opero = false` NO significa que operó** — es el default de la columna. Las Fases
   2/3 solo aplican si hubo **operativa real** (trades ese día o setup declarado).
3. **Los días sin conexión** (`no_opero=true` + `se_conecto=false`) quedan fuera de toda
   estadística, no solo de la disciplina.
4. **El checklist es auto-reportado y puede mentir.** Un error con `regla_codigo` tumba esa
   regla aunque la casilla esté en `true`.
5. **Hay reglas que NO se marcan: se calculan** (`evidencia='auto'`) — stop máximo, ventana
   de noticia y día FOMC. Devuelven true/false/**null**; `null` = sin evidencia y NO cuenta.
   Cuando el dato puede responder, responde el dato.
6. **Tercer eje de aplicabilidad: `aplica_si`** (`siempre` · `dia_fomc` · `hay_noticia`).
   Una regla solo se evalúa cuando había algo que cumplir; si no, su % se diluye en cientos
   de días sin riesgo y deja de significar nada.
   > ⚠️ La condición se comprueba **dentro de `reglaAutoResultado`**, no solo en
   > `discFactorAplica`: el Coach pide el resultado suelto y sin esa guarda reportaba
   > "violaste la regla del FOMC" en días que no eran FOMC (bug real, 3 ago).
7. **`bloquea_go`**: el GO cae DENTRO de la Fase 2, no al final del checklist. Las reglas
   que describen hechos posteriores a la entrada no lo bloquean — exigirlas obligaba a
   marcar lo que aún no había pasado o a perder el trade.

## El riesgo se mide en PUNTOS, no en dólares

**$ por punto según contrato: MNQ = $2, NQ = $20.** Normalizar mal el MAE lo infla ×10 en
los trades de NQ, y ya llevó a una conclusión falsa.

`objetivos.limite_perdida_dia` ($150) quedó **obsoleto**: es control de capital de Apex, no
una regla de proceso. **Ningún límite vive en `objetivos` ni escrito a mano** (D-055): `limiteDe('STOP_MAX' | 'RIESGO_MAX', { fecha })` de `db.js`, con el perfil de la cuenta en esa fecha, en las dos etapas y en la medida del plan. Sin dato, la regla devuelve `null` (sin evidencia), nunca un `|| 80`.

## Efecto lateral asumido (3 ago)

La **tasa de errores** y los **días limpios** tienen un denominador menor desde que salieron
los días sin conexión, así que sus porcentajes son más altos que los que Kris venía viendo.
Es lo pedido, no un bug.

## Cerrado y no se reabre (24 jul)

Seis reglas (`rei_zona`, `chk_contexto`, `chk_no_mover`, `rr_1a1`, `stop_max_puntos`,
`target_sin_zonas`) nacieron con el rulebook de junio, así que sus filas de **feb–may son
relleno en `true`** (288 ítems). Se quedan como están: limpiarlas bajaría la disciplina
global de 81,5% a 75,1% y rompería la comparabilidad con el histórico. La disciplina de
feb–may está inflada **por diseño aceptado**; leerla con esa salvedad. Ver
`docs/decisiones.md`.
