# Trading Journal NQ Futures

Dashboard personal de operativa diaria en NQ/MNQ Futures (1 min), Metodología Chaumer.
100% serverless, ~$0.40/mes. Frontend vanilla, sin frameworks — y así se queda.

## Invariantes

Lo que no se toca sin aprobación explícita. Una línea cada una; el porqué, en el puntero.

- **Disciplina** — el criterio vive SOLO en `js/db.js`, y un día cuenta las reglas de **su etapa**,
  activas o no (`activa` solo decide qué se ve para marcar). Desde el 01/10 la etapa 2 cuenta **trades** dentro de las
  reglas según el motor (¿cumplía las reglas?, no «¿lo mismo que el bot?»), y desde el 18/11 **los días conectados sin trade**:
  ✓ si el plan no daba nada, ✗ si daba un setup que no se tomó. `.claude/rules/disciplina.md` · D-004, D-024, D-052, D-057.
- **P&L** — `trades.profit` es **NETO**; `commission` es el round-trip total. D-002.
- **Riesgo en PUNTOS, no en dólares** — MNQ = $2/punto, NQ = $20/punto. D-005.
- **Horas: NinjaTrader va en hora de Colombia (UTC-5), no ET.** Convertir a ET antes de razonar
  sobre RTH o premercado. `.claude/rules/ninjatrader.md`.
- **Fechas: `hoyISO()` / `isoLocal()` de `db.js`, NUNCA `new Date().toISOString().slice(0,10)`**:
  pasa a UTC y desde las 19:00 locales da ya el día siguiente. Sobre una fecha anclada al mediodía
  (`new Date(f + 'T12:00:00')`) sí vale — por eso `getWeekKey` y `mondayOf` se quedan así.
- **Guardar sesión** — el Worker escribe el payload TAL CUAL en `sesiones`: una clave que no sea
  columna revienta el guardado entero. `.claude/rules/sesion.md`.
- **El Worker se autentica con el login del Journal** (`Authorization: Bearer <access_token>` de
  Supabase, vía `DB.cabecerasWorker()`), nunca con una clave aparte: una credencial que solo viva en
  el `localStorage` se pierde al borrar los datos del sitio y no se recupera. Checkpoint 12/10.
- **Toda respuesta del Worker lleva `Access-Control-Allow-Origin`, también las de error.** Sin esa
  cabecera el navegador descarta la respuesta y `fetch` miente con `Failed to fetch`: el código real
  nunca llega al JS. Checkpoint 12/10.
- **Coach IA — ⏸ APAGADO desde el 01/12/2026** con un interruptor, `COACH_ACTIVO = false` en `js/config.js`:
  sin las pestañas Coach IA y Días anteriores, sin la casilla «Coach» del paso a paso, sin la API Key en Ajustes.
  **No se borra nada** (código, markup, datos): Kris lo quiere poder encender otra vez. Nada nuevo debe depender
  del Coach. Si se enciende: caché por prefijo, la gráfica no se persiste, historial cortado a la fecha; en la
  etapa 2 el plan de Chaumer va **primero** en el system. `.claude/rules/coach.md`.
- **Sesión Operativa** — nada interactivo dentro de `#sessionFieldset` en modo lectura; los trades
  del día no se filtran por cuenta principal. `.claude/rules/sesion.md`.
- **Navegación: 4 botones** (Calendario, Análisis, Sesión, Otros; máximo 6: el 7º recorta las etiquetas en móvil).
  **En el celular, desde el 01/12/2026:** barra a todo el ancho con el Calendario en el centro; Análisis y Disciplina
  a la izquierda, Comparador y Otros a la derecha; Sesión, en la hoja de Otros (`js/marco.js`, `montarDock`).
  Disciplina y Apex viven en Otros desde el 10/11/2026, y el Comparador (los 4 calendarios) desde el 12/11: el
  Calendario es solo el mío. Una sección nueva va
  a `Otros.ITEMS` **y** a `Nav.PADRE` (sin la segunda, la barra se queda apagada).
- **Un solo título por pantalla**, el de la barra: las secciones no llevan `<h2>`; el dato variable va
  a `Nav.setContexto()` y los controles de sección a `Nav.HERRAMIENTAS`.
- **Importes: `fmtMiles` / `fmtDinero` de `db.js`, nunca `toFixed(0)`** — sin decimales y con miles
  (`2.212`); `toLocaleString('es-ES')` no agrupa los números de 4 dígitos.
- **Cada tabla de trades tiene UN rol:** `trades` = journal de la cuenta principal; `apex_trades` =
  todas las de Apex. **`apex.js` NO lee `trades`**: contaría dos veces e inflaría el drawdown. D-019.
- **Cerrado y no se reabre** — las 6 reglas con relleno en feb–may se quedan como están. D-007.
- **Los dos motores cambian juntos:** `lector.py` y `NinjaTrader/MotorChaumer.cs` (el del bot), con
  `scripts/bot/sincronia.py --sellar` a 0 diferencias; el hook rechaza el commit si no. **Los números, de Supabase**
  (`parametros_*`, Datos → Parámetros): el bot los lee al armarse y la cadena por fecha; `reglas.json` es la copia
  del plan, que se pone al día aparte. Ninguno escrito a mano. `.claude/rules/bot.md` · D-038 · D-055.

## Verificación

Nunca "debería funcionar". En orden:

1. `node --check <archivo>` en cada `.js` tocado.
2. Levantar el preview y **mirar la pantalla afectada**, con la consola abierta y sin
   errores.
3. Si se tocó un cálculo o la BD: un `SELECT` contra Supabase que confirme el número.
4. Si se tocó `NinjaTrader/*.cs`: avisar a Kris de que hay que **recompilar en NT8** — no
   basta con el push.

**El preview no pide contraseña**, nunca, ni aunque la sesión caduque: cae solo a la copia local
(`js/dev.local.js`, banda ámbar; `?login` fuerza el login). ⚠️ **Es una foto, no un espejo**: vale
para maquetación; un número de **hoy** se afirma con el paso 3. `.claude/rules/modo-local.md`.

## Diseño

Los diseños aprobados se guardan en `docs/disenos/`, uno por archivo,
`YYYY-MM-DD-tema.md`, con versión y estado en la cabecera. **El diseño aprobado manda
sobre la implementación.** Ya pasó que se implementara otra cosa y hubo que rehacerla.

## Datos

- **Supabase** (PostgreSQL), proyecto `jothoslozctflfrnysrx`. **RLS activo en todas las
  tablas**: política `auth_all` para `authenticated`; `anon` sin políticas. Bot, Worker e
  indicadores NT8 usan `service_role`. **El portal** lee con su rol `portal_lector`, que solo
  ve las vistas `portal_*` (D-023). `portal_op_jornadas` **publica** los trades de la cuenta principal desde el 21/10
  con `setup_codigo`, la imagen (`coalesce(imagen_limpia_url, imagen_url)`: la captura limpia, sin las placas, desde el 30/11) y `resumen_ia` de `sesiones` (D-041): renombrar esas columnas rompe el portal. **Excepción a propósito: `motor_fichas`** lleva la
  política `candado`, no `auth_all` (D-026). "Normalizarla" lo abre sin dar ningún error.
- **El esquema se consulta con `list_tables` del MCP**, no con un documento. Aquí solo va
  lo que el esquema no dice.
- **Migraciones:** `docs/migrations/`, nombre `YYYY-MM-DD-descripcion.sql`. **Las aplica
  Claude** vía `apply_migration` del MCP, usando el nombre del archivo como `name`.
  Índice y estado: `docs/migrations/INDICE.md`.
- Tras cualquier `ALTER TABLE`: `NOTIFY pgrst, 'reload schema';`. Tabla nueva: activar RLS
  + política `auth_all` + grants a `service_role`.
- **Reglas: soft-delete** (`activa=false`), nunca borrado físico — hay historial con FK.

| Tabla | Lo que no se ve mirando las columnas |
|---|---|
| `sesion_checklist` | 1 fila = sesión × regla. **Sin fila = N/A**, no cuenta en disciplina. La sesión nace **limpia** (D-013) |
| `catalogo_reglas` | Rulebook canónico. Tres ejes deciden si una regla se evalúa: `bloquea_go`, `aplica_si` (siempre/dia_fomc/hay_noticia), `evidencia` (auto/declarada). `setup` NULL = común. **`etapa`** decide en qué disciplina cuenta. La etapa 2 (`origen` plan_*) la escribe **solo** `scripts/plan/sincronizar.mjs`: ni a mano ni desde la app |
| `diagnostico_errores` | `regla_codigo` = la regla que el error contradice → cuenta incumplida **aunque la casilla esté marcada**. NULL = psicológico |
| `sesion_noticias` | UNIQUE (fecha, hora): el CPI son 4 cifras a las 7:30 pero **un** evento con **una** ventana (±5 min). Se escribe **solo desde el Diario** («Guardar noticias», antes de la apertura: el bot las lee al armarse), D-040 |
| `objetivos` | Fila única. `cuenta_principal` alimenta P&L/Análisis/Coach y la lee el indicador NT8. `limite_perdida_dia`, **obsoleto**, igual que `stop_max_puntos` y `stop_max_usd`: el stop y el riesgo viven en `parametros_*` (D-055) |
| `chaumer_operativas` | **Solo el lado de Chaumer**: el de Kris se lee de `sesiones`+`trades`. `hora_entrada` en hora Colombia, **sin** `horaEt()` (D-017); `puntos` en puntos. El veredicto se calcula, no se guarda |
| `bt_*` | La bitácora de backtesting: nunca se mezcla con `trades` ni `apex_trades`. Se escribe con `bt_guardar_jornada` (una transacción, calcula el P&L). `pnl` **neto y congelado**: una jornada corregida **conserva** sus valores; `puntos` siempre positivo (el signo, `resultado`); `hora` en hora Colombia. El portal lee `portal_bt_*` |
| `plan_documentos` | Los 5 documentos del plan que lee el Coach. **Solo** `scripts/plan/sincronizar.mjs` (SQL por el MCP, `huella` sha256); el texto se edita en `chaumer/01_Plan` |
| `bot_operaciones` | BotChaumer (D-038): **una fila por día y cuenta**, también los días sin operación (`NO OPERA`) y los que un candado no dejó armarse (`NO ARMADO`, con `motivo`). La escribe el bot con `service_role`; `coincide_motor` lo rellenará la cadena (fase 5). **No** se mezcla con `trades` ni `apex_trades`. La lee el calendario **Bot** (P&L real, `pnl_neto`); antes de su primera fila (07/10) ese calendario enseña lo que marca el motor, **simulado**. El gráfico de cada día es el del motor, que se recalcula con el motor de hoy: el 14/10 y el 22/10 no es la operación del bot. El Strategy Analyzer no escribe aquí: deja un CSV local |
| `disciplina_discusiones` | «No estoy de acuerdo» con el juicio del motor (D-052): un día por fila. `abierta` **no cuenta** en la disciplina; `plan` (Kris tenía razón) **cuenta como ✓** desde el 01/12 (D-059) sin enseñar nada del motor; `motor`, como dijo el motor. La escriben la web y el bot de Telegram |
| `disciplina_correcciones` | La **causa** de una regla rota, corregida por Kris (18/11): el día sigue contando igual; cambia la etiqueta, el texto y la regla que suma en la fuga. Se escribe desde el visor («Corregir la causa»). `juicioDia` la aplica al primer ✗ (la caché la carga `DB.cargarCorrecciones`) |
| `parametros_*` | Los números que pueden cambiar, con su historial (D-055). **Un valor nunca se pisa**: un cambio es una fila nueva con su `desde`, y un día se juzga con el de su fecha. Riesgo y gestión **por perfil** (`operativa` = Kris, predeterminado; `bot`), la lectura del mercado **común** (perfil NULL); `ATM_DEFECTO` no se guarda (lo calcula `parametros_vigentes`). Una cuenta sin fila en `parametros_cuentas` usa el predeterminado. **El Journal lee los límites con `limiteDe(clave, {fecha, perfil})` (db.js; la caché la llena `DB.cargarParametros`), nunca un número escrito a mano: sin dato devuelve null y no se inventa. Desde la fase 5 (18/11):** el bot lee su perfil de aquí al armarse (`ChaumerNT.LeerParametros`; una cuenta de su lista blanca sin fila no se arma) y la cadena dibuja cada día con el perfil `bot` de esa fecha (`subir_dia.numeros_del_bot`; antes del 05/10, `reglas.json`). Lo del bot y lo común valen desde el siguiente día hábil. `reglas.json` y `PARAMETROS.md` son la copia: si se desfasan, la cadena lo anota (`plan_desfasado`) |
| `coach_uso` | Una fila por llamada del Coach: tokens, coste y `codigos_quitados`. **Sin texto** |
| `motor_fichas` | Lo que marcó el motor cada día. **Solo** `scripts/cadena/subir_dia.py` (`service_role`), a las 10:32 (11:32 en invierno), o 10 min después de que el bot salga de su operación si sale antes (y otra vez al acabar la ventana, entera). **Candado:** `authenticated` solo la lee si el día está registrado; `motor_estado(fecha)` dice si la hay sin enseñarla. `velas` (UTC) son para el agente: el Coach no las lee. Horas Colombia, precios en puntos. `origen_datos` = `bot` cuando la ventana sale de las velas que guardó el bot en vivo (`chaumer/03_Bot/Velas bot/`, mandan sobre el servidor; diseño 2026-10-19-velas-del-bot) |
| `sesiones` | `registrada_at` = el **primer** guardado (un trigger la congela): abre el candado de `motor_fichas` y decide qué gráficos del motor se publican; `diario_editado_at` = el último. `setup` y `setup_codigo` los sincroniza `fn_sync_setup_codigo`. La columna `noticias` existe pero no se usa (va a `sesion_noticias`), **ni `estado_emocional_fin_id`** (el estado al cierre vivía en `diagnosticos_diarios`). Desde el 27/10 **no se registran** la corrida, el contexto, las zonas en contra, la emoción ni la confianza (D-048): sus columnas guardan lo de antes, y ni la web ni el bot las mandan, **ni en null**, para no borrarlo. `imagen_placas` = la imagen ya lleva las placas de FotoChaumer (desde el 25/11): el visor no repite fecha ni banner; el Diario la pone en false si se sube otra a mano. `imagen_limpia_url` = la captura limpia de FotoChaumer (la que publica el portal); el Diario la vacía al subir otra a mano. Los **niveles de precio** los escribe NinjaTrader (indicador `SupabaseDailyLevels`): si el bot o el formulario los mandaran, en `[]`, los **borrarían**. Las **zonas naranjas** (`soportes_naranja`, `resistencias_naranja`) ya no las escribe nadie desde el 5 oct: el plan nuevo no las usa y el AddOn las quitó |

## Lenguaje visual

- **Tokens:** `css/styles.css`, bloque `:root`. Iconos: Tabler Icons · Gráficas: Chart.js (CDN).
- **Cada color semántico tiene DOS valores**: `base` para bordes y fondos, `-txt` para texto sobre
  oscuro. Usar la base en un `color:` es el error típico. ⚠️ **Al tocar UI: el token, NUNCA el hex.**
- ⚠️ **Deuda:** conviven dos lenguajes visuales y quedan literales sin tokenizar.
- **Tabla completa, superficies y cifras de la deuda: `.claude/rules/estilos.md`** — carga sola al
  abrir `css/**` o `index.html`.

## Stack y URLs

| Capa | Qué |
|---|---|
| Frontend | HTML + JS vanilla — GitHub Pages, se publica solo al hacer push (`.claude/rules/publicacion.md`) |
| BD | Supabase (PostgreSQL) |
| Proxy IA | Cloudflare Worker `broad-hall-c53f.kristerock.workers.dev` — **NO se despliega con push**: se pega a mano en el panel (`workers/proxy-ia/README.md`) |
| Análisis IA | ⏸ **Apagado** (01/12, `COACH_ACTIVO`) · Claude API `claude-sonnet-5-5` (`js/coach.js`) — adaptive thinking, effort medium, plan ligero + foco por veredicto, caché de 5 min con toque, guardado automático; consumo en `coach_uso` (D-033, D-049, D-050) |
| Imágenes | Cloudinary (`dq4n7bjta` / preset `trading-journal`) |
| Bot | Telegram → Cloudflare Worker #2 + KV. **Se despliega solo** al hacer push que toque `TelegramBot/**` |
| NT8 | Indicadores C# en `NinjaTrader/` |

- Producción: `https://kristeb-trader.github.io/trading-journal`
- Supabase: `https://jothoslozctflfrnysrx.supabase.co`
- Repo: `https://github.com/kristeb-trader/trading-journal` (**público**, `main`). Lo que se
  sube lo puede leer cualquiera, `chaumer/` incluido: nunca claves en el código. D-022

## Mapa del código

```
js/app.js         Boot, navegación SPA, SesionOperativa (pestañas + cabecera),
                  Modal.bannerDia / analisisDia = un día del journal para el visor,
                  Nav.HERRAMIENTAS = controles de sección en la barra superior
js/db.js          Toda query a Supabase + cálculo canónico de disciplina +
                  fmtMiles/fmtDinero (formato de importes) + imgOpt (imágenes de Cloudinary, optimizadas)
js/visor.js       El visor del día: el gráfico arriba (la placa con la fecha, solo si la foto no trae las suyas), el banner, la
                  fila Análisis · Días · 3 gráficas, la X flotante y el análisis DEBAJO (01/12); recorre la lista desde la que se entró (un calendario, lo filtrado en Trades, Disciplina)
js/form.js        Pestaña "Diario" de Sesión Operativa
js/marco.js       El marco «Cristal»: barra lateral por grupos, barra del celular con muesca,
                  hoja de Otros, tema claro/oscuro, buscador (Ctrl K), la isla, el día que sale de su casilla
js/portada.js     La portada del Calendario: saludo, meta del mes (disciplina), Lo que destaca, Esta semana
js/pasos.js       El día paso a paso en Sesión · js/movimiento.js  entradas, cifras que cuentan, luz al cursor
css/cristal.css   La capa visual «Cristal», después de styles.css: lo que se vea, se toca aquí
js/coach.js       ⏸ Apagado (COACH_ACTIVO): pestaña "Coach IA" (3 etapas) + renderHistorial = "Días anteriores"
js/calendar.js    Calendario mensual (Mío, en P&L) · js/metrics.js  KPIs + curva (pintarEquity)
js/calendarios.js El Comparador (Otros): los 4 calendarios (Mío · Chaumer · Bot · manual) y la vista de los 3 últimos;
                  comparte con calendar.js el mes y el filtro de cuentas
                  · TresGraficas (app.js): las 3 gráficas del día a pantalla completa
js/charts.js      Sección Análisis (Mío · Bot · Chaumer: los dos últimos, de `Calendarios.opsAnalisis`) · js/disciplina.js  Disciplina: el anillo y dos subpantallas (Dentro / Fuera de las
                  reglas); «Ver las N gráficas» abre el visor recorriendo solo esos días
js/apex.js        Apex Tracker · js/experimentos.js  Laboratorio
js/estrategia.js  El plan de Chaumer y la etapa anterior, de solo lectura · js/fechas.js  Fechas Especiales
js/chaumer.js     Comparador Chaumer vs yo (pestañas Diferencias y Registrar)
js/backtesting.js Bitácora de backtesting: registrar, corregir, borrar (bt_*)
js/account-filter.js  Filtro de cuentas compartido (nombre COMPLETO)
js/table.js       Trades · js/data.js  Datos (catálogos) · js/gallery.js  Imágenes
js/parametros.js  Datos → Parámetros: perfiles por cuenta, riesgo con su historial (D-055)
css/styles.css    Dark mode + responsive
NinjaTrader/      SupabaseAutoExport (trades) · SupabaseDailyLevels (niveles) ·
                  RR (Risk Reward en PUNTOS) · CadenaDiaria (AddOn: exporta el día y lanza el puente) ·
                  MarcacionChaumer (el zigzag blanco, en el gráfico manual de Kris: independiente del bot, no se toca) ·
                  MotorChaumer (lector.py en C#, sellado: lo usa el bot) · pruebas/ArnesMotor ·
                  BotChaumer (la estrategia: opera lo que marca el motor, solo en su lista blanca) ·
                  VistaMotorChaumer (el motor del bot dibujado en vivo: zonas, zigzag, operación) ·
                  ChaumerNT (lo común del bot y la vista: config, sello, Supabase, velas UTC) ·
                  FotoChaumer (la foto del día, sola tras cerrar o con su botón, a `sesiones.imagen_url`; al registrar
                  el día, la final con placas vía `scripts/foto/componer.mjs`: la automática no pisa la del Diario) ·
                  archivo/ChecklistChaumer (archivado el 19/10: las noticias van por el Diario, D-040) · archivo/FechaChaumer (25/11)
scripts/bot/      sincronia.py: los dos motores, vela a vela, y el SELLO · scripts/hooks/pre-commit lo exige ·
                  comparar.py: el CSV del Strategy Analyzer contra el motor
scripts/cadena/   El puente de la cadena diaria: motor → gráfico → ficha en Supabase → portal;
                  medir.py: la operación de Kris medida con el motor (D-034) ·
                  historico.py: las fichas simuladas del bot de antes de septiembre (solo crea; nada al portal)
scripts/plan/     El plan de Chaumer → reglas.json, catalogo_reglas y plan_documentos
scripts/foto/      componer.mjs: la foto del día con sus placas (la llama FotoChaumer; puppeteer del portal)
scripts/herramientas/  medir-tokens · respaldo.ps1 (a diario, 11:00, a OneDrive: tarea de Windows)
TelegramBot/      Bot (Cloudflare Worker) · workers/proxy-ia/  copia del Worker proxy IA
```

## La carpeta `chaumer/`

El plan de trading de Alfredo Chaumer, su **portal** y las **Sesiones** del motor, traídos el 24 sep
(`docs/disenos/2026-09-24-unificacion-chaumer.md`). **Tiene sus propias reglas** —`chaumer/CLAUDE.md` y `chaumer/04_Web/CLAUDE.md`—,
que se cargan al abrir sus archivos. Desde fuera, lo que no puede fallar:

- **`chaumer/01_Plan/` se cambia solo con el sí de Kris, cambio a cambio**, en su commit `plan: …` y
  sincronizado (`sincronizar.mjs`, huellas, `npm run verificar`). Lo que se vea mal, se le dice.
- **El portal es otra web** (Astro, Cloudflare Pages): el "vanilla" no le aplica. Se publica solo, con
  sus propios secretos. **Alfredo ve el portal y nada más**; el repositorio, en cambio, es público.
- **En `chaumer/` no se crean documentos nuevos** (D-030): cada cosa a su sitio del Journal.

## Estado

Todas las secciones funcionando. **El Journal es el diseño «Cristal»** desde el 18/11/2026: se fundió en `main` y es
el único. Todo cambio se hace **en esta carpeta, en `main`**, encima de él. La rama `rediseno-cristal`, su carpeta
`E:\Proyectos\Trading Journal cristal` y la dirección de prueba `/nuevo/` **ya no se usan**: no se trabaja ahí aunque
la carpeta siga en el disco (la dirección de prueba manda a la de siempre). El
diseño antiguo solo vive en la etiqueta `diseno-anterior-2026-11-13`: no se copia nada de él. **Qué está en marcha y qué falta: `tasks/current.md`.**

## Dónde está lo demás

| Busco | Está en |
|---|---|
| En qué estamos y qué falta | `tasks/current.md` · `tasks/backlog.md` |
| **Por qué** se decidió algo así | `docs/decisiones.md` |
| Cómo se calcula la disciplina, con ejemplo real | `docs/Disciplina.md` |
| La metodología Chaumer (el plan vigente) | `chaumer/01_Plan/` — `docs/metodologia-chaumer.md` es el rulebook de la etapa 1 |
| Qué pasó y cuándo | `docs/historial-proyecto.md` |
| Diseños aprobados | `docs/disenos/` |
| Estado de las migraciones | `docs/migrations/INDICE.md` |
| Qué se instala en NinjaTrader, cómo, y el uso diario del bot | `NinjaTrader/LEEME.md` |
| Documentación del sistema viejo (no vigente) | `docs/archivo/` |

<!-- Las rutas van entre backticks a propósito: asi son texto literal. Sin backticks,
     una ruta precedida de arroba seria un import, y ese archivo se cargaria entero
     en cada sesion. Ver docs/disenos/2026-08-16-reestructuracion.md seccion 13.1. -->
