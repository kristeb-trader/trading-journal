# En marcha

> Solo lo que está en curso. Lo terminado va a `docs/historial-proyecto.md`; las ideas y lo que
> está por comprobar, a `backlog.md`.

## El diseño «Cristal», ya oficial (18/11/2026)

Fundido en `main`: es el Journal (diseño `docs/disenos/2026-11-13-rediseno-cristal.md`). Kris sigue con los toques finales
pantalla a pantalla, ya sobre `main`.

- [ ] **Fase 7 · cierre:** borrar el CSS de `styles.css` que «Cristal» tapa y ya no se usa; reescribir las tablas de
  `.claude/rules/estilos.md` con los tokens nuevos; decidir si las maquetas de `design-mockups/` se quedan
- [ ] Los 141 textos de contraste justo (3,6–4,4) que quedan, dentro de piezas atenuadas a propósito

## El bot: BotChaumer en NinjaTrader (D-038)

Aprobado el 06/10. Diseño: `docs/disenos/2026-10-06-bot-chaumer.md`. Se valida en `SimBot` en vivo y con el Strategy
Analyzer y el Market Replay sobre el pasado. **Todo cambio de regla aprobado llega a la vez al motor y al bot** (§5).

- [x] **Fase 1 · los números en un sitio** (06/10): `parametros` en `reglas.json`; `lector.py` los lee de ahí;
  `minimo` y `decidir()` para correrlo vela a vela
- [x] **Fase 2 · el motor en C# y la sincronía** (06/10): `MotorChaumer.cs`, el arnés, `scripts/bot/sincronia.py`, el
  sello y el hook. 64 de 64 días idénticos, vela a vela incluida
- [x] **Kris:** `MotorChaumer.cs` y `MarcacionChaumer.cs` copiados y compilados (06/10). Mirar que la línea blanca sale igual
- [ ] **En cada clon del repo:** `git config core.hooksPath scripts/hooks` (este PC ya lo tiene)
- [ ] **Fase 3 · el bot**: código, tabla `bot_operaciones` y cuenta `SimBot` hechos. **Strategy Analyzer 17/17 iguales
  al motor** (07/10, MNQ 12-26, 13/09 → 06/10). Falta el **Market Replay** de dos días (Kris): 23/09 y 02/10
- [x] **§12 D0** (07/10): `MarcacionChaumer` restaurado tal cual e independiente del bot; la sincronía lo vigila sin tocarlo
- [x] **Kris:** `MarcacionChaumer.cs` y `MotorChaumer.cs` copiados y compilados (07/10)
- [x] **§12 D1** (07/10): `ChaumerNT.cs`; el Analyzer vuelve a dar 17/17, CSV idéntico al anterior
- [x] **Plan 3.45** (07/10, Kris): al estirarse la zona, el rompimiento que la estiró se cierra. Plan (`d580983`), los dos
  motores con sello nuevo (`cc233a1`), fichas de sep–oct rehechas y publicadas. 18 días cambian zonas; 07/10 y 01/07
  pasan a no operar
- [x] **Kris:** `MotorChaumer.cs` con el sello `L:bf7669a4…` compilado; el Analyzer con el motor nuevo da **18/18** (07/10)
- [x] **Abiertas del 07/10, cerradas el 22/10 con el plan 3.50** (D-045): la apéndice forma **bloque** con su zona y el
  rompimiento que la creó **se cierra**; si la zona que se toca ya fue traspasada, **no se estira**: nace aparte, recortada.
  Desde el 22/10. Los dos motores con sello `L:59bfb14f…`, **instalado y compilado por Kris el 22/10** (el bot arrancó con él)
- [x] **Bot:** distingue «encendido tarde» de una diferencia (07/10). Compilado por Kris el 07/10
- [x] **08/10 — primer día del bot en SimBot:** **COINCIDE** con el motor. Continuación alcista, orden 9:23, 2 × 31316.50
  (stop 31286.25, objetivo 31346.75), llena 9:24 sin deslizamiento, TARGET 9:29, +30.25 pts, **+$118.40 neto**.
  Sello correcto. Detalle menor: en los eventos del bot la S de las 8:56 acaba en 31169.75 y en el motor en 31169.50
  (un tick; no afectó a la operación) — mirar si se repite. **Supongo** que es la vela construida en vivo frente a la
  del histórico del servidor: se comprueba comparando esa vela en las dos fuentes
- [x] **09/10 — SimBot:** Continuación bajista 8:44, llena 8:45 (1 × 31053, sin deslizamiento), **STOP a las 13:24**,
  −76 pts, −$153,30 neto. Misma entrada que el motor; su ficha quedó ABIERTA hasta la ampliación de las 15:02 → de ahí
  el calendario «abierta» y la cadena cada 30 min (`2429faa`)
- [x] **13/10 — SimBot** (tras reinstalar NinjaTrader): Reingreso bajista 8:41, cancelado (volvió al punto del stop);
  Continuación alcista 8:49, llena 8:50 (1 × 30795.25), **STOP 8:53**, −47.50 pts, −$95. La vista no lo enseñaba: se
  añadió con Calculate «On each tick» y metía cada vela con su primer tick. Arreglada: solo lee velas cerradas, sea
  cual sea el Calculate. **Kris:** copiar `VistaMotorChaumer.cs` y F5 fuera de la ventana
- [x] **14/10 — SimBot:** Reingreso bajista 8:32 (1 × 30518, llenado 30513.75, 17 ticks de deslizamiento), **STOP** 8:34,
  −69.75 pts, −$139,50. Con las velas reales el motor da la misma operación. El bot vio una zona de premercado que
  no existía (vela 8:03: >8.000 en el gráfico, 3.708 en el servidor; NinjaTrader abierto a las 8:01). Arreglado: el
  bot y la vista piden el premercado al servidor (diseño v1.14) y la vista dibuja las zonas de premercado desde donde
  nacen. **Kris:** copiar `ChaumerNT.cs` (AddOns), `BotChaumer.cs` (Strategies), `VistaMotorChaumer.cs` (Indicators), un F5
  fuera de la ventana
- [x] **Las velas del bot mandan** (19/10, Kris, diseño `2026-10-19-velas-del-bot.md`): el bot guarda la ventana como la vio
  en vivo (`datos/dia_bot/`) y la ficha se hace con ellas. Instalado por Kris. El 19/10, la 8:31 reconstruida (las velas en vivo
  se perdieron en la reconexión de las 9:34): ficha = Continuación bajista 9:04, STOP −43,75, como el bot. Validado por Kris
- [x] **Motor, 15/10:** al estirarse la zona, el rompimiento se cierra también en el registro de los setups (`910c9c2`,
  sello `L:a78eddb0…`, compilado por Kris). Validados por Kris: el reingreso bajista del 15/10 a las 9:13, descartado por el
  punto de referencia 29.780,25; y el que aparece el 01/07 (Reingreso bajista 9:09, consecución en la misma vela, STOP −26,75)
- [x] **Plan 3.48** (15/10, Kris): si la ventana abre dentro de una zona de premercado, su salida cuenta como su primer
  traspaso; traspasada luego en el otro sentido, inválida. Plan (`633b871`) y los dos motores (sello `L:1cc3609c…`). Ningún
  día del histórico cambia. **Kris:** copiar `MotorChaumer.cs` y F5 (editor y gráfico) **después de las 10:30**.
  **Comprobado** con las velas del 15/10: la zona de la 7:31 sale por abajo a las 8:32 y muere a las 8:35. Día de Fed sin
  reingreso: no opera, igual que el bot. La resistencia de las 8:57 (retroceso justo en el 50 %, 29.666,25) validada por Kris
- [x] **Plan 3.47** (14/10, Kris): el reingreso necesita una zona activa más allá del objetivo, a la que ir a testear
  (cualquiera, también de premercado, sin distancia máxima). Plan (`fb3223d`), portal (`8e3dd48`), los dos motores con
  sello `L:c34779e2…` (`924843c`, 70/70). Cambian: 14/10 STOP −65,50 → Reingreso bajista 8:49 TARGET +34,25; 08/07 → no opera
- [x] **Kris** (14/10): `MotorChaumer.cs` con el sello `L:c34779e2…` compilado. Validado el reingreso nuevo del 14/10 (8:49, zona del CPI): **coincide**
- [x] **Las zonas de premercado que se tocan se fusionan** (14/10, `51f382c`): la regla de superposición también en el
  premercado, en los dos motores. Cambió el marcado del 11/09 y el 14/07, ninguna operación
- [x] **Plan 3.46** (09/10): cierre por hora a las 16:50 de Nueva York, en el plan, el portal, los dos motores (caso sintético en la sincronía), el bot, la cadena, `bot_operaciones` y el calendario
- [x] **Kris, fuera de la ventana** (comprobado el 22/10: todo lo instalado es idéntico al repositorio): copiar `MotorChaumer.cs`, `CadenaDiaria.cs` (a `Custom\AddOns\`), `BotChaumer.cs` (a `Custom\Strategies\`) y `VistaMotorChaumer.cs` (a `Custom\Indicators\`), y un solo F5. Sin el motor nuevo, el bot y la vista dicen «motor desincronizado»
- [x] **Plan 3.62** (16/11, Kris): la zona superada cambia de papel (Reingreso, forma c) y el stop de todo reingreso va en el último retroceso. Plan y motores (`2300618`, sello `L:d5c169fc…`, 93/93), portal, fichas de septiembre. Cambian 5 operaciones (D-054)
- [x] **Kris** (16/11): `MotorChaumer.cs` con el sello `L:d5c169fc…` copiado y compilado
- [x] **Plan 3.64** (18/11, Kris): el retroceso nuevo trae un stop nuevo. Plan y motores (`16b6b24`, sello `L:b57be514…`, 95/95), bot (`4ea110a`), portal, disciplina del 12/11 y el 18/11 (D-056)
- [x] **Kris** (18/11): `MotorChaumer.cs` (sello `L:b57be514…`) y `BotChaumer.cs` copiados y compilados. Disciplina medida otra vez con su sí: 06/10, 08/10, 05/11, 12/11 y 18/11; la discusión del 12/11, cerrada a su favor
- [ ] **Kris, fuera de la ventana:** copiar `MotorChaumer.cs` (sello `L:1782c3b8…`, plan 3.65) a `Custom\AddOns\` y F5. Sin eso el bot no opera
- [ ] **§12 D2** `VistaMotorChaumer`: código hecho (07/10). **Kris:** copiar a `Custom/Indicators`, F5 y el Market Replay del 23/09 y el 02/10 con el bot y la vista
- [ ] **Fase 4 · el pasado entero**: velas desde el 12/06/2025, Strategy Analyzer, Market Replay, informe
- [ ] **Fase 5 · SimBot en vivo**, con la comparación diaria en la cadena

## Coach + motor: «el motor mide, el Coach juzga» (D-034)

> ⏸ **En pausa: el Coach está apagado desde el 01/12/2026** (`COACH_ACTIVO`, `js/config.js`). Lo de abajo
> espera a que se vuelva a encender.

Ruta acordada con Kris el 02/10: **B → A → C**, E cuando se quiera, D descartada. Hechos B (noticias y velas al
Coach) y A (`scripts/cadena/medir.py`: la operación de Kris medida con el motor, en `ficha.tu_operacion`).

- [ ] **La prueba real, al final (Kris, 03/10), con un día sin analizar** (28/09 → 2/10): Opus en la pestaña
  normal (se guarda) y Sonnet 5.5 con `?modelo=sonnet` (no guarda), lado a lado. Mirar: que no pregunte precios,
  que use la medición del motor, el Contexto según el plan; y en `coach_uso`, el coste de cada uno y los `toque`
- [x] **C**, hecha el 27/10 como D-049 (foco por veredicto + plan ligero): no hizo falta esperar, D-047 ya dio al
  motor la última palabra
- [ ] **Primer análisis real con D-049 + Sonnet (D-050)** — recargar con Ctrl+F5 antes: el del 27/10 corrió aún con la
  versión vieja. Mirar que se centre en el veredicto y, en `coach_uso`, `claude-sonnet-5-5` y ~$0,12 la primera llamada
- [ ] **E:** que el puente no escriba dentro del repo (`noticias_rojas.txt`, `dias_fed.txt`) ni publique desde la
  copia de trabajo
- [ ] Pregunta abierta a Kris: ¿un solo botón para análisis + diagnóstico? (El contexto viejo ya se decidió: fuera, D-035)

## Backtesting de Chaumer

Las reglas están cerradas. **Cada duda se resuelve cuando aparezca en un día concreto**, con ese día
delante: nada de listas previas (decisión de Kris, 28/09). Si cambia el motor, su regresión
(`python scripts/cadena/prueba_motor.py`); si cambia el plan, el sí de Kris y su commit `plan:`.

**Objetivo (Kris, 28/09):** poder hacer el backtesting completo **de cualquier fecha**, no de un tramo fijo.
El motor corre sobre cualquier día del que haya velas de 1 minuto; lo que limita es qué velas hay.

- **Cómo va:** Kris pide el día; Claude lo marca a ciegas con el motor (corrida fluida 3.38), lo revisa a mano y
  entrega; se compara. **Si Kris dice «sí» o «perfecto» es que coincide, y va a la galería sin volver a preguntar**
  (30/09); un cambio de regla o un día que no coincide sí se le pregunta. **Al cerrar cada día se pasa el puente**
  (`python scripts/cadena/subir_dia.py AAAA-MM-DD`) para que el Journal —las 3 gráficas, la disciplina y el Coach— tenga su ficha
  y su gráfico, igual que el portal (Kris, 30/09). Hechos: 1/09 (+15,75), 2/09 (+29,00), 3/09 (+24,00), 4/09 (+16,75), 8/09 (no opera) y 9/09 (+67,25)
- **Arreglado (30/09):** los dos huecos del motor que salieron el 4/09 y el 8/09 — la corrida de la apertura se juzga
  siempre, deje o no zona de corrida; y la zona de premercado sin papel mira los dos lados. Ninguna operación cambia
- **Velas:** NinjaTrader las tiene guardadas desde el 12/06/2025 (MNQ 09-25, 12-25, 03-26, 06-26, 09-26, 12-26):
  se exportan por **contrato** (el de ese vencimiento, no el siguiente). El backtesting a mano de 2025 (116 gráficos,
  01/08/2025 → 16/01/2026) queda cubierto. Septiembre, en `datos/dia/Septiembre.txt` (MNQ 09-26, 31/08 → 18/09)
- **Estudio de caso, guardado para revisar (Kris, 23/11): las Continuaciones en un movimiento extendido.** Kris ve que
  cuando el movimiento ya viene extendido y la entrada es una Continuación, sale por stop. Hacen falta varios casos
  antes de proponer nada. Casos hasta hoy: **lunes 23/11, largo** · **viernes 20/11**. Se añaden los que vaya dando

Dudas que ya salieron, para reconocerlas si vuelven: `docs/historial-proyecto.md`, checkpoints del 28/09 y del 30/09.

**Las Sesiones (D-029, 28/09):** `chaumer/05_Backtesting/` es `kris/` (el backtesting a mano) y `claude/`
(un gráfico por día + su `.json`; el protocolo del chat «Backtesting» en `claude/protocolo/LEEME.md`).
La publicación automática funciona desde el 29/09: el AddOn exportó a las 10:32 en `claude\motor\datos\dia\` y
el puente subió el día solo (`6461e1a`).

## El portal: «Reglas», «Mapa» y las páginas de cada paso

Desde el 20/10 el plan se ve en **«Reglas»** (`/plan`, D-043): los 8 pasos como mapa, sus apartados y cada apartado
completo. El mapa de las 7 piezas (`/mapa`) y las 8 páginas de paso siguen publicados, pero **solo los ve Kris**
(D-042). El contenido de cada apartado se edita en `chaumer/04_Web/src/contenido/plan/` y cambia en las dos vistas.

- [ ] **Kris compara** las 8 páginas de paso con «Reglas» y decide si se quedan o se retiran. Si se retiran: sacarlas
  del menú no basta, hay que decidir qué hacer con los enlaces `/<paso>/#apartado` de la lista de «Reglas» sin JavaScript
- [x] **R-13** (superposición) ya se explica, en «Generación de zonas» y en «La zona apéndice» (22/10, `189701d`), con la
  3.50: la zona ya traspasada no se estira
- [x] **Los planes 3.49 y 3.50 en el portal** (22/10, `189701d`): la vela de dos vueltas y la zona apéndice en bloque,
  con 8 diagramas nuevos (`public/conceptos/29`–`36`) revisados por Kris
- [ ] El **mapa de las 7 piezas en el celular** sigue sin mirar de verdad. Mientras esté oculto, no corre prisa

## Portal de Alfredo

Rescatados de `chaumer/04_Web/ESTADO_FASE_2.md` al archivarlo (28/09, D-030). Estaban ahí desde el 24/09.

- [ ] **Crear la clave del operador** para ver y borrar las observaciones desde fuera del portal:
  `npx wrangler pages secret put CLAVE_OPERADOR --project-name=plan-operativo-nq` — **Kris** (`chaumer/04_Web/DESPLIEGUE.md`)
- [ ] **Alfredo no puede dejar observaciones en los ocho módulos** (premercado, zonas, setups, jornada, entrada,
  filtros, dentro y riesgo): solo en casos reales y vocabulario, y `/observaciones` es de solo lectura. Es la razón
  de ser del portal
- [ ] Simplificar la prosa de los casos reales, que todavía suena a auditoría
- [ ] Pasarle la dirección a Alfredo — **Kris**. El 20/10 iba a mandarle `/operativa/`; Alfredo ve el menú corto (D-042)

## NinjaTrader: el MAE con cada precio (23/10)

- [ ] **Kris:** copiar `NinjaTrader/SupabaseAutoExport.cs` a `Custom\Indicators\` y F5 **fuera de la ventana** (sin
  operación abierta: al recompilar, el indicador se reinicia). Desde entonces el MAE/MFE se mide con cada precio y los
  trades de un minuto dejan de guardarse en 0. Comprobar en el primer trade que `mae` no sale 0

## Parámetros en Supabase, por perfil (17/11, D-055)

Aprobado en el chat el 17/11. «Mi operativa» 100 pts / $200 desde el 01/10; «Bot» 80 / $160.

- [x] **Fase 1 · las tablas** (17/11): `parametros_*`, `parametros_vigentes` / `parametros_de_cuenta`. El perfil Bot = `reglas.json`, 0 diferencias
- [x] **Fase 2 · la pestaña Parámetros en Datos** (17/11): perfiles, riesgo con su historial, lo común y técnicos (solo lectura hasta la fase 5), cuentas → perfil, Mi cuenta, contratos calculados
- [x] **Fase 3 · la disciplina con el perfil de la cuenta** (17/11): `medir.py` v4, segunda pasada del motor con su stop; oct 11/18, nov 3/8
- [ ] **06/10, 08/10 y 12/11**: con el motor de hoy su juicio cambia (06/10 ✓ → corrida no fluida; 08/10 sin setup → 4 contratos;
  12/11 sin consecución → el stop del plan, 126, pasaba de 100). No se reescribieron: preguntar a Kris si se rehacen con el motor de hoy
- [x] **Fase 4 · fuera los números escritos a mano** (18/11): `limiteDe` en todo el Journal; fuera la casilla de Estrategia y el stop de Claves y objetivos
- [ ] **La copia del plan** (`PARAMETROS.md` → `reglas.json`): hoy dice lo mismo que Supabase. Cuando Kris cambie un número del bot o común en Datos, ponerla al día en un commit `plan:` (`plan_desfasado` lo anota en el registro de la cadena)
- [x] **Fase 5 · el bot lee su perfil de Supabase** (18/11): `ChaumerNT.LeerParametros` al armarse; la cadena, el perfil bot por fecha; Datos edita el Bot y lo común
- [ ] **Kris:** copiar `ChaumerNT.cs`, `BotChaumer.cs` y `VistaMotorChaumer.cs` y F5 fuera de la ventana; mirar en el Output «parámetros de SimBot: …» al armarse

## Disciplina: ¿tu trade cumplía las reglas? (10/11, D-052)

- [ ] **El juicio empareja por el precio de entrada, no por el minuto** (`medir.py`): el 05/11 juzgó el Reingreso de la 9:53 (entrada 27.588) y Kris operó el de la 9:58, que fallaba por la consecución. Etiqueta correcta: «sin consecución». Ensayo sobre oct–nov antes de escribir

- [ ] Un día registrado **desde la web** después de que el motor midiera no recibe el aviso de Telegram (ninguno de los
  dos caminos lo ve). Si molesta, que el guardado del Diario llame a `/disciplina`
- [ ] **Kris:** el secreto nuevo del aviso de trade (checkpoint 10/11c): pegar el valor de
  `Documentos\NinjaTrader 8\telegram-notify-secret.txt` en Cloudflare (Worker `trading-journal-bot`, `NOTIFY_SECRET`,
  tipo **Secret**) y recompilar `SupabaseAutoExport` (F5) sin operación abierta. Hasta entonces no llega «Trade cerrado»

## Con fecha (las hace Claude)

- **21/10**: primer día de la Operativa diaria en el portal: que el trade salga en `/operativa/` y en la portada, con su setup, su nota y su gráfico
- **28/10** (Fed): la ficha sale con `dia_fed` y el motor ve reingresos
- **2/11** (invierno): vela base 9:31; el AddOn exporta a las 11:32
- **≈10/12** (cambio de contrato): el AddOn pasa solo a `MNQ 03-27`
