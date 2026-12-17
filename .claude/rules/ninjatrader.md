---
paths:
  - "NinjaTrader/**"
  - "js/coach.js"
  - "js/db.js"
---

# NinjaTrader 8 — zona horaria y pipeline de captura

## ⏰ REGLA DE ORO — zona horaria (ya causó 2 bugs)

**NinjaTrader está configurado en hora de Colombia** (Tools → Options → General → Time zone
= `(UTC-05:00) Bogotá, Lima, Quito`), igual que el PC. Por lo tanto **TODO lo que NT exporta
viene en hora Colombia, NO en ET**: los `Time[]` de las velas y los `entry_time` /
`exit_time` que llegan a `trades`.

**Colombia no tiene horario de verano; Nueva York sí.** En verano (EDT, ~mar–nov) ET va 1 h
adelante: **09:30 ET = 08:30 Colombia**. En invierno coinciden.

**Siempre que se toque una hora, convertir a ET antes de razonar sobre sesión** (RTH =
09:30–16:00 ET, premercado = antes de 09:30 ET). Conversión correcta: tratar el dato como
`America/Bogota` (UTC-5 fijo) → convertir a `America/New_York` (maneja el DST solo).

**Los parámetros "RTH abre/cierra" del indicador van en ET: 930 / 1600.** Poner 830
(pensando en hora local) hacía tomar la vela de las 7:30 Colombia.

Los dos bugs que causó (jul 2026):
1. `SupabaseDailyLevels` convertía las velas con `Bars.TradingHours.TimeZoneInfo` (zona del
   template del CME = Central) en vez de la zona real de los `Time[]` → detectaba el RTH 1 h
   antes. Fix: zona de origen fija `SA Pacific Standard Time`.
2. El **Coach IA** leía `entry_time` como si fuera ET y llamaba "premercado" a un trade de
   las 08:36 (= 09:36 ET, plena apertura). Fix: `coach.js` convierte a ET antes del prompt.

**Al implementar algo con horas, verificar primero en qué zona viene el dato.** No asumir ET
solo porque el mercado sea de NY.

## Los indicadores y los AddOns

| Archivo | Qué hace |
|---|---|
| `SupabaseAutoExport.cs` | Exporta trades. Una instancia monitorea varias cuentas. **Desde el 02/12/2026** apunta también el stop y el objetivo con que entraste (`Account.OrderUpdate`: el primer StopMarket/StopLimit y el primer Limit en sentido contrario a la entrada, desde 5 s antes de entrar) en `stop_inicial` / `objetivo_inicial`; si mueves el stop, queda el inicial. Sin órdenes de protección, `null` |
| `SupabaseDailyLevels.cs` | Escribe los niveles de referencia del día en `sesiones` |
| `archivo/ChecklistChaumer.cs` | **Archivado el 19/10/2026, no se instala** (D-040). Era el panel del checklist, las noticias y el GO. Las noticias se guardan desde el Diario («Guardar noticias»); el GO ya no lo escribe nadie, así que `exigir_go` tiene que seguir en `false` |
| `CadenaDiaria.cs` | AddOn sin ventana: exporta las velas del día y lanza el puente del motor (fase 7) |
| `MarcacionChaumer.cs` | El zigzag blanco del motor en tiempo real, con su propia copia `ZigzagChaumer` (probada en 100 días el 5 oct). **Es el indicador del gráfico operativo de Kris y no se toca sin su sí; independiente del bot** (07/10/2026: se restauró tal cual tras un día dependiendo de `MotorChaumer`). `scripts/bot/sincronia.py` compara su zigzag con el motor sin modificarlo. **Plan 3.49 (21/10/2026, D-044):** la vuelta dentro de la vela, como el motor, con la fecha escrita en `ZigzagChaumer.VUELTA_EN_VELA_DESDE` (no lee el repositorio); el orden de cada vela, de los ticks en vivo (`Calculate.OnPriceChange`, solo marca al cerrar la vela), guardado en `Documentos\NinjaTrader 8\marcacion-chaumer\AAAA-MM-DD.txt`; sin él, el color |
| `archivo/FechaChaumer.cs` | **Archivado el 25/11/2026** (el recuadro de fecha y hora): el día y la entrada van en la placa de arriba de la foto final. No se instala |
| `FotoChaumer.cs` | La foto del día (16/11/2026). **Desde el 25/11, el gráfico tal cual** (la ventana de Kris: 2339 × 1392 hasta el 30/11, **2503 × 1392 desde el 01/12**, más ancha para una foto más panorámica; si no mide eso, se encaja y avisa. **Desde el 14/12/2026, dos pantallas** a elegir en «Pantalla»: grupo «Monitor MSI», 2503 × 1392, y grupo «Portátil», **1536 × 816** —su 1920 × 1020 en pantalla con la escala de Windows al 125 %: NinjaTrader captura en sus unidades, no en píxeles—, cada una con su ancho, alto y tamaños de placa; la letra y las esquinas, comunes en «Placas») en `-grafico.png`, y **la final con placas**: cada minuto (`MirarPlacas`, en segundo plano) llama a `node scripts/foto/componer.mjs --firma`; con el día registrado y la firma de los datos cambiada, la arma (`--grafico --salida`), la sube con `imagen_placas = true` (la limpia queda en `imagen_limpia_url`: la publica el portal, 30/11/2026). El estilo, en las propiedades del grupo «Placas» (`PlacaFuente`, tamaños, esquinas) → `--estilo`, que entra en la huella: cambiarlo rehace la de hoy. (La versión 4, una sola placa abajo con la fecha, duró unas horas del 01/12: la 5 vuelve a la fecha arriba, con fondo negro.) Las placas, de borde a borde; **desde el 30/11 (versión 2)**, redondeadas, separadas del gráfico por una franja negra y con el borde 3D del banner del visor del Journal (`DISENO` en `componer.mjs`, entra en la huella; «Esquinas» en 0 = las del diseño; la letra de abajo, la del banner medida, ×1,63, y «Cifras» 40 / «Etiquetas» 17, los valores viejos guardados, = las del diseño). `SinMarco` quita las franjas de negro puro de los lados (el borde invisible de la ventana que Windows deja para redimensionarla: 15 px por lado en la de Kris), y desde el 03/12/2026 (**versión 6**, la guía de Kris) `componer.mjs` corta la captura bajo la fila de las horas (fuera pestañas, barra de desplazamiento y «NINJATRADER»; el volumen, entero), pone **la fecha arriba a la izquierda y la entry arriba a la derecha, encima del panel del precio** (siempre ahí aunque tapen: Kris prefiere tapar precio anterior y deja espacio vacío arriba en el gráfico) y la placa de las cifras debajo de las horas (**un día FOMC**, 09/12/2026, debajo de la fecha y en la misma placa, «🏛 Día FOMC · <nombre>» en el ámbar FOMC del Journal, de `catalogo_fechas` tipo `fomc` activa: el nombre se cambia en Fechas Especiales); la línea de las horas y el eje de precios los mide en los píxeles de la captura (`medir`), así que la foto mide unos 1463 px de alto con la ventana de 1392 y la manda a Telegram como archivo (`/foto` con `final`, una vez: `.telegram`). Solo desde `PLACAS_DESDE` (25/11/2026). Las propiedades nuevas se llaman distinto a propósito: `Ancho/Alto` (2000 × 1190) seguían en el espacio de trabajo. **La automática va también a `/foto` del bot de Telegram** (25/11/2026; `X-Notify-Token` de `telegram-notify-secret.txt`, PNG en base64): **desde el 17/12/2026 la pregunta del setup ya no la espera**: sale con `/notify`, en cuanto cierra el trade, con la entrada (hora de Supabase, precios y puntos), así el setup está confirmado al hacer la captura y la final sale de una; la foto de tras un trade ya no pregunta nada (su `setup_motor` ya no se usa). **Sin operación** (04/12/2026): la de las 11:30, sin trade pendiente ni trades del día en KV, arranca el registro con la foto (`preguntarSinOperacion`: «¿Operaste hoy?», como /sesion; `puedePreguntar` lo calla si el día ya está registrado o hay uno en curso; desde el 17/12/2026 una vez al día, `s:fecha` en KV, y si la foto no llega, el cron del Worker pregunta sin foto desde las 11:35 de Nueva York, de lunes a viernes, si no hubo trades). **El setup del motor (02/12/2026, Kris: opción «el motor propone y yo confirmo»; desde el 17/12/2026 con el trade ABIERTO):** `MirarSetupDelMotor`, en cuanto cierra la vela de la entrada (+5 s, una vez por entrada, la de `EntradaAbierta` desde las ejecuciones del día), llama a `CadenaDiaria.SetupDelMotor(dia, entrada)` con «HH:mm:ss precio Long|Short cuenta» (el puente no espera a que el trade esté en Supabase: `--setup-motor fecha velas …entrada`) y manda la propuesta a `/setup` del bot, que la guarda (`m:fecha`) para la pregunta de `/notify` o, si ya salió y Kris no tocó, la pinta en ese mensaje; la foto ya no la lleva. Antes: `CadenaDiaria.SetupDelMotor(dia)` (público, desde el hilo de fondo de `AvisarTelegram`) pide las velas del día hasta la última cerrada a `Documentos\NinjaTrader 8\cadena-diaria\setup-AAAA-MM-DD.txt` (no toca `datos\dia` ni sus marcas) y lanza `subir_dia.py --setup-motor`, que solo lee (`medir.setup_visto`: la línea del motor de su primera entrada, la misma ventana y sentido que el juicio); el resultado va en `setup_motor` y el bot lo propone con «✅ Sí, ese» / «✏️ Cambiar». No escribe en Supabase ni en `motor_fichas`; la disciplina no lo usa (el juicio nunca mira el setup declarado). `Chart.GetScreenshot(ShareScreenshotType.Window, null)` (verificado por reflexión: tipos `None, Chart, Grid, Tab, Window`), encajada en Ancho × Alto, a `Documentos\NinjaTrader 8\fotos-chaumer\`, a Cloudinary (preset sin firma del Diario) y a `sesiones.imagen_url` por upsert `merge-duplicates`. Sola a los N min de que `objetivos.cuenta_principal` quede plana (reconstruido desde `acc.Executions` del día, cada 5 s) o a las 11:30 NY sin operación. **La automática no pisa** una `imagen_url` que no sea la suya (`.url`); el botón (`ventana.MainMenu`), sí. **Las marcas** (`.salida`, `.url`, `.placas`, `.telegram`) van en `fotos-chaumer\control\` desde el 03/12/2026 (`Ruta`: lo que no es `.png`); al cargar, `OrdenarMarcas` mueve allí las que quedaban sueltas. En la carpeta, solo imágenes. Es un **icono de cámara** (17/11/2026): la fuente de iconos de NinjaTrader (`IconsFamily`, `NinjaTrader.Gui.Tools.Icons`) no trae cámara, así que va `` de Segoe Fluent Icons / MDL2, con el `Style` de un botón que ya esté en la barra (y su color). Usa `ChaumerNT` |
| `MotorChaumer.cs` | **`lector.py` en C#**, traducción literal y sellada (D-038). Lo usa el bot. Va en `Custom\AddOns\`. Se cambia junto con `lector.py`: `.claude/rules/bot.md` |
| `BotChaumer.cs` | **La estrategia del bot** (D-038). Va en `Custom\Strategies\`. Opera lo que diga `MotorChaumer` al cierre de cada vela, con candados; registro en `bot_operaciones`; configuración en `Documentos\NinjaTrader 8\bot-chaumer.json`. En un gráfico solo opera en tiempo real (y en Market Replay); en el Analyzer (cuenta `Backtest`), sobre el histórico, y deja un CSV en `Documentos\NinjaTrader 8\bot-chaumer\` |
| `VistaMotorChaumer.cs` | **El motor del bot dibujado en vivo** (§12 del diseño del bot): zonas, zigzag, puntos de referencia, la operación y una cabecera, con el estándar de `dia.py`. Corre `MotorChaumer` al cierre de cada vela; solo el último día con ventana. Va en `Custom\Indicators\`. No es `MarcacionChaumer` |
| `ChaumerNT.cs` | Lo común de `BotChaumer` y `VistaMotorChaumer`: configuración (`bot-chaumer.json`), sello y parámetros, lecturas de Supabase de un día, velas en UTC desde `Bars`. Va en `Custom\AddOns\`. `MarcacionChaumer` **no** lo usa |
| `pruebas/ArnesMotor.cs` | Consola para `scripts/bot/sincronia.py`. **No se instala** en NinjaTrader |

## Instalación desde cero (07/10/2026)

**La guía para Kris es `NinjaTrader/LEEME.md`**: qué hace cada pieza, la configuración, los pasos, el uso diario del bot y
qué hacer si algo falla. **Si se añade, quita o mueve un `.cs`, se actualiza allí** (y la tabla de abajo). Resumen:
todo sale de `NinjaTrader/` del repositorio, **la versión del repo es la buena**. Se copian **todos a la vez** y un solo
F5: `BotChaumer` y `VistaMotorChaumer` no compilan sin `MotorChaumer` y `ChaumerNT`.

| Carpeta de `Documentos\NinjaTrader 8\bin\Custom\` | Archivos |
|---|---|
| `Indicators\` | `SupabaseAutoExport.cs` · `SupabaseDailyLevels.cs` · `MarcacionChaumer.cs` · `VistaMotorChaumer.cs` · `FotoChaumer.cs` |
| `AddOns\` | `CadenaDiaria.cs` · `MotorChaumer.cs` · `ChaumerNT.cs` |
| `Strategies\` | `BotChaumer.cs` |
| `DrawingTools\` | `RR.cs` |
| **No se instala** | `pruebas/ArnesMotor.cs` (solo para `scripts/bot/sincronia.py`) · `archivo/ChecklistChaumer.cs` (archivado, D-040) · `archivo/FechaChaumer.cs` (archivado el 25/11/2026) |

En `Documentos\NinjaTrader 8\` (fuera del repo):

| Archivo | Qué | ¿Se crea solo? |
|---|---|---|
| `supabase-service-key.txt` | La service_role key. **Secreta: no está en git.** Sin ella no escriben a Supabase ni los indicadores, ni el bot, ni la cadena | **No**: copiarla del gestor de contraseñas |
| `telegram-notify-secret.txt` | El `X-Notify-Token` de `/notify` (aviso «Trade cerrado» de `SupabaseAutoExport`); el mismo valor, secreto `NOTIFY_SECRET` del Worker. **Secreto: no está en git** (hasta el 10/11/2026 estaba en el `.cs`; aquel valor está quemado) | **No**: del gestor de contraseñas |
| `cadena-diaria.json` | Carpeta de las velas, Python y el puente | Sí |
| `bot-chaumer.json` | Ruta del repositorio, lista blanca de cuentas, exigir GO (**en `false`**: sin el AddOn nadie sella el GO) | Sí |

Además: zona horaria de NT **Bogotá (UTC−5)**; la cuenta de simulación **`SimBot`** creada a mano; el repositorio en
`E:\Proyectos\Trading Journal` (el bot y la vista leen de él `lector.py`, `MotorChaumer.cs` y `reglas.json` para el
sello); **Python** en el PATH con `matplotlib` (la cadena dibuja los gráficos con `dia.py`); y en cada clon del repo,
`git config core.hooksPath scripts/hooks`.

## CadenaDiaria (fase 7, 25 sep)

Arranca con el Control Center. Cada minuto, si hay conexión con precios, mira los **últimos 5 días
hábiles** y hoy (si ya pasaron las 11:32 de Nueva York = 10:32 Col en verano, 11:32 en invierno). Cada
día **sin archivo** en `datos\dia\` lo pide con `BarsRequest` y lo escribe como la exportación manual
(`yyyyMMdd HHmmss;o;h;l;c;v`, UTC, hora de cierre, punto decimal); luego lanza
`python scripts/cadena/subir_dia.py --pendientes` sin consola.

- **Tras la salida del bot** (04/11/2026, Kris): `BotChaumer` deja `chaumer\03_Bot\Velas bot\AAAA-MM-DD.salida` (la hora UTC
  a la que salió de su operación). Si es antes del fin de la ventana, la cadena exporta el día **10 minutos después**,
  hasta esa hora, deja `AAAA-MM-DD.parcial` junto a las velas y lanza el puente: la ficha y la imagen salen ya.
  `subir_dia.minimo_del_dia()` ve la marca y deja leer el día con menos de 30 velas de ventana. Al acabar la ventana
  (11:32 de Nueva York) la cadena lo reemplaza por el día entero y quita la marca. Config: `carpeta_bot` en
  `cadena-diaria.json` (por defecto, la de arriba).

- **Horas:** `Bars.GetTime` viene en la zona de NinjaTrader (`Globals.GeneralOptions.TimeZoneInfo`,
  hoy `SA Pacific Standard Time`) y se pasa a UTC con ella; la ventana se calcula con la zona de Nueva
  York de Windows. Nada de horas fijas.
- **Contrato:** el del último rollover de `MasterInstrument.RolloverCollection` con fecha ≤ el día (hoy
  `MNQ 12-26`), con la merge policy global.
- **Mide tu operación** (02/10/2026, D-034): `medir.py` pone cada trade de Kris al lado de la operación del motor
  y lo guarda en `ficha.tu_operacion`. **No añade reglas**: solo usa los filtros con los que el motor juzga la
  suya. `medir_pendientes` (en cada `--pendientes`) la rehace sin redibujar si los trades cambian.
- **Operación abierta** (06/10/2026): si el motor deja la operación del día sin stop ni objetivo al acabar los
  datos (10:30), el puente deja `AAAA-MM-DD.abierta` junto a las velas. El AddOn vuelve a exportar ese día,
  **reemplazando** el archivo, **cada 30 minutos** mientras siga abierta (12:00, 12:30 … de Nueva York; desde el
  09/10/2026, antes solo a las 13:30 y las 16:00), hasta las 16:50 (15:50 Col en verano): la hora del cierre por hora del plan, así que con esa vela el motor ya la cierra; el puente lo recalcula solo
  (la huella de datos mira el día entero). Después queda ABIERTA. Mientras tanto, el calendario «Bot» del Journal (en sus días simulados) la
  pinta como **«abierta»** (ámbar, reloj de arena) y no suma puntos.
  El motor sigue la operación hasta la última vela que haya, no hasta el fin de ventana (R-33).
- **Las velas del bot mandan** (19/10/2026, `docs/disenos/2026-10-19-velas-del-bot.md`): `BotChaumer` guarda cada vela de la
  ventana (8:31 → 16:50 de Nueva York) tal como la vio en vivo en `chaumer\03_Bot\Velas bot\AAAA-MM-DD.txt`, solo añadiendo, y la
  relee al reiniciarse. `subir_dia.py` (`fuente()`) hace la ficha con una mezcla: el servidor y, encima, las velas del bot;
  `origen_datos = 'bot'` y las velas distintas en los avisos. Caso de origen: 19/10, la 8:31 un tick distinta cambió el día.
- **Publica solo:** al terminar, `subir_dia.py` hace commit y push de los gráficos de `chaumer\03_Bot\Graficas bot AAAA\` (desde octubre de 2026; antes, `chaumer\05_Backtesting\claude\`)
  de los días **ya registrados** (el candado del motor, D-029). Es el único proceso que hace push sin nadie delante.
- **Configuración:** `Documentos\NinjaTrader 8\cadena-diaria.json` (la relee cada minuto: cambiarla no
  pide recompilar). **Registro:** `Documentos\NinjaTrader 8\cadena-diaria\registro.txt`.
- **Si algo no cuadra**, `subir_dia.py --comparar` compara línea a línea la carpeta `datos\dia_auto\`
  con `datos\dia\` (las dos en `chaumer\05_Backtesting\claude\motor\` desde el 28/09/2026): para volver a verificar, se apunta la configuración a `dia_auto` unos días y se
  exporta a mano en paralelo. Verificado así el 24–25/09: 6 de 6 días idénticos.

## MAE / MFE (23 oct 2026)

`SupabaseAutoExport` mide el peor y el mejor precio del trade **con cada operación del mercado** (`OnMarketData`,
`MarketDataType.Last`) y añade siempre el precio de salida. Antes lo hacía en `OnBarUpdate` con `Calculate.OnBarClose`,
o sea **al cerrar cada vela**: un trade que abría y cerraba en el mismo minuto quedaba con **MAE = MFE = 0** (20/10,
10/09, 05/08, 08/07 y 5 de `apex_trades`), y en los demás faltaba el tramo de la última vela y sobraban precios de la vela
de entrada anteriores a entrar. Los 9 guardados en 0 se corrigieron (`docs/migrations/2026-10-23-mae-*.sql`): lo que no se
puede saber queda en **NULL, no en 0**, porque `db.js` lee 0 como «0 puntos en contra» y aprobaba el stop y el riesgo.
Los MAE anteriores al arreglo son aproximados (por vela), no exactos.

## Routing de trades (`SupabaseAutoExport`)

Rutea **por nombre de cuenta**: la que empieza por `PA-` **o la cuenta principal
configurada** (`objetivos.cuenta_principal`, que el indicador lee de Supabase al iniciar) →
tabla `trades` + notificación de Telegram. El resto (evaluaciones Apex) → `apex_trades`,
sin notificar. Estado de trade por-cuenta, para no mezclar trades simultáneos.

Por eso una cuenta de **evaluación** puede alimentar el journal. Al cambiar de cuenta
principal basta con elegirla en Datos: el indicador **la refresca cada 5 min** (16 ago 2026).
Ni reiniciar NinjaTrader ni recompilar.


**Simulación y playback nunca se registran con "Registrar todas" en ON** (18 ago 2026):
`EsCuentaSimulada(acc)` mira `acc.Connection.Options.Provider` (`Cbi.Provider.Simulator` /
`Playback`), con respaldo por nombre (`Sim*`, `Playback*`). **Escape:** apagar "Registrar
todas" y poner la cuenta de simulación en un slot `Cuenta N` — ahí la intención es
explícita y sí se registra.

**Dónde acaban esos trades:** en `apex_trades`, como cualquier cuenta que no sea `PA-*` ni
la principal. Y **no** aparecen en el Apex Tracker: `apex.js` empareja los trades contra las
cuentas de `apex_cuentas` (`t.account === cta.numero_cuenta`), así que una cuenta que no
está dada de alta ahí es una fila huérfana — guardada, invisible. Para verlas hace falta una
pantalla que las lea; hoy no existe.

## Niveles de referencia (`SupabaseDailyLevels`, v2.1)

Escribe en la tabla `sesiones` (no en una tabla aparte) por `sesion_date`, vía upsert con
`on_conflict=sesion_date` + `Prefer: resolution=merge-duplicates` (requiere el UNIQUE en
`sesiones(sesion_date)`).

| Nivel | Columna |
|---|---|
| PDO | `precio_apertura_ayer` |
| PDH | `precio_max_ayer` |
| PDL | `precio_min_ayer` |
| PDC | `precio_cierre_ayer` |
| Apertura de hoy | `precio_apertura` |
| ONH / ONL | `precio_max_pre` / `precio_min_pre` |

**Lección que costó muchas iteraciones:** `AddDataSeries` con plantilla de horario NO aplica
de forma fiable aquí (el overload de 3 args corre pero da ETH; el de 5 args tumba el
indicador). Solución: el indicador **no usa series con trading hours** — clasifica las velas
del gráfico por hora de Nueva York. Por eso el gráfico DEBE estar en
`<Use instrument settings>` (ETH, sesión completa). El push solo ocurre en tiempo real al
abrir un nuevo RTH; el `Print` de diagnóstico corre sobre histórico (sirve para verificar sin
mercado abierto).

**Anti-sobreescritura:** como el indicador escribe estos niveles, ni el bot de Telegram ni el
formulario web deben pisarlos. El bot ya no pide ningún nivel de precio. El formulario carga
la sesión del día al abrir (`prefill` con `suppressAutoLoad`) para que salgan prellenados y
se conserven al guardar.

## Guarda de fin de semana

`ChecklistChaumer` (archivado el 19/10/2026) tenía `EsFinDeSemana()` para no dejar filas fantasma
en `sesiones` al abrir NT8 un sábado. Las que ya dejó antes siguen en la BD: por eso sigue haciendo falta
el filtro de `.claude/rules/disciplina.md`, invariante 1.


## Anti-replay de ejecuciones (18 ago 2026) — trades fantasma

`SupabaseAutoExport` **no** reconstruye trades desde una lista: lleva una máquina de estados
por cuenta (`NetQty`: de 0 a ≠0 abre, de ≠0 a 0 cierra y publica).

**Cuando el indicador se resuscribe** —recompilar, reconectar, recargar el gráfico— NT le
vuelve a entregar las ejecuciones de la sesión, y las entrega **de la más reciente a la más
antigua**. Con el estado recién reiniciado, el fill de **salida** se leía como apertura y el
de **entrada** como cierre: nacía un **trade espejo** con el P&L duplicado.

**Las tres huellas de un fantasma** (sirven para cazarlos en la BD):

```sql
select * from trades      where exit_time < entry_time;
select * from apex_trades where exit_time < entry_time;
```

- `exit_time < entry_time`
- `mae = 0 and mfe = 0` — `OnBarUpdate` nunca llegó a seguirlo
- `exit_name` con el nombre de la orden de **entrada** (`External` si la entrada fue manual)

Se encontraron dos: `trades` #108 (18-ago, +77,96) y `apex_trades` #125 (24-jun, −1.593,80,
que inflaba el drawdown de la evaluación `APEX-232411-11`).

**Los tres candados** en `OnAccountExecutionUpdate`:

1. `if (e.Operation != Cbi.Operation.Add) return;` — el enum es **`Add`**, no `Insert`
   (`NinjaTrader.Cbi.Operation = {Add, Update, Remove}`, verificado por reflexión).
2. `if (ex.Time < subscribedAt) return;` — `subscribedAt` se sella en `State.DataLoaded`
   con 30 s de holgura por el desfase de reloj.
3. `HashSet` de `ExecutionId` ya procesados.

## Verificar un `.cs` sin abrir NinjaTrader

El `csc` del sistema (`C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe`) es **C# 5**
y se atraganta con los `=>` y `?.` que NT8 sí acepta, así que no vale por sí solo. Lo que sí
vale es **comparar contra la baseline**:

```bash
git show HEAD:NinjaTrader/X.cs > baseline.cs
# compilar baseline.cs y X.cs con csc y comparar la lista de errores
```

Si la lista de errores es **idéntica**, el cambio no añade problemas de sintaxis. Y los tipos
o miembros nuevos se confirman por reflexión sobre `NinjaTrader.Core.dll`
(`[Reflection.Assembly]::ReflectionOnlyLoadFrom`). Referencias para compilar:
`C:\Program Files\NinjaTrader 8\bin\*.dll` + `Documents\NinjaTrader 8\bin\Custom\NinjaTrader.Custom.dll`
+ las de WPF en `…\v4.0.30319\WPF\`.

`CadenaDiaria.cs` está escrito en C# 5 a propósito y ese `csc` lo compila **entero**, sin errores: ahí
no hace falta la baseline, y la DLL compilada se puede cargar para probar sus funciones sin NinjaTrader.

## ⚠️ Tras editar cualquier `.cs`

**Hay que recompilar en NinjaTrader 8** (F5 en el editor de NinjaScript). El push a git no
basta: el indicador que corre es el compilado. Avisar a Kris explícitamente.
