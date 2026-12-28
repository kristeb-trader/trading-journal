# NinjaTrader — qué hay, qué instalar y cómo se usa

**Actualizado:** 25/11/2026 · Es la referencia para **reinstalar NinjaTrader desde cero** y para recordar qué hace cada
pieza. La versión buena de cada archivo es **la de esta carpeta** del repositorio.

---

## 1 · Lo que se instala

Todos van en `Documentos\NinjaTrader 8\bin\Custom\`, cada uno en su carpeta.

### Indicadores · `Custom\Indicators\`

| Archivo | Qué hace | Dónde se pone | Depende de |
|---|---|---|---|
| **SupabaseAutoExport** | Exporta cada operación cerrada a Supabase. La cuenta principal (o las que empiezan por `PA-`) va al Journal (`trades`) y se lo pasa al bot de Telegram, que **ya no manda un mensaje aparte**: el trade sale en el pie de la foto de FotoChaumer, con la pregunta del setup (25/11/2026); el resto de cuentas Apex, a `apex_trades`. **Ignora las cuentas de simulación** (SimBot, Sim101, Playback) | Un gráfico de MNQ: una sola instancia vigila todas las cuentas | la clave de Supabase |
| **SupabaseDailyLevels** | Escribe los niveles del día en la sesión del Journal: apertura, máximo, mínimo y cierre de ayer; apertura de hoy; máximo y mínimo del premercado | Gráfico MNQ con la plantilla **ETH**. Propiedades: RTH abre **930**, cierra **1600** (hora de **Nueva York**) | la clave de Supabase |
| **MarcacionChaumer** | El **zigzag blanco** de corridas y retrocesos, en tiempo real. Es el de **tu gráfico operativo manual**: **independiente del bot**, no se toca sin tu sí | Tu gráfico de operar, 1 minuto. Propiedad: la cuenta que vigilas (al volver a plano tras operar, deja de dibujar) | nada |
| **FotoChaumer** | **La foto del día**: la ventana del gráfico de 1 minuto **tal cual, píxel a píxel** (tu ventana: si cambias su tamaño, la encaja y lo avisa en el Output). **Dos pantallas** (desde el 14/12/2026): en sus propiedades, **«Pantalla»** elige el **monitor MSI** (2503 × 1392) o el **portátil** (1536 × 816: tu 1920 × 1020 con la escala de Windows al 125 %), y cada una tiene su grupo con el ancho, el alto y los tamaños de las placas. **No cambies las propiedades de los indicadores ni pulses F5 con una operación abierta**: se recargan todos y el trade no llega al Journal. Sola **3 minutos después de que la cuenta principal quede plana** (si vuelves a operar, espera a la última salida), o a las **11:30 de Nueva York** si no operaste; y con el botón de la **cámara** de la barra. Va al Journal. **La pregunta del setup en Telegram** sale en cuanto se cierra el trade (desde el 17/12/2026), con la hora de entrada, los precios y los puntos, sin esperar la foto, y solo te pide el setup: un toque y el día queda guardado (el análisis, si quieres, en el Diario), así la foto final sale de una con el setup. **La sugerencia del motor** («🤖 El motor ve: …», con ✅ Sí, ese / ✏️ Cambiar) se calcula **mientras el trade sigue abierto**, en cuanto cierra la vela de tu entrada, y llega con la notificación; si el trade dura menos que eso, aparece en el mismo mensaje en cuanto esté (si aún no tocaste). **Desde el 02/12/2026 el motor propone el setup**: antes de mandarla, pide las velas del día y le pregunta al motor qué setup veía en la vela de tu entrada (`CadenaDiaria` + `subir_dia.py --setup-motor`, hasta ~1 min); en Telegram sale «🤖 El motor ve: …» con **✅ Sí, ese** o **✏️ Cambiar** (los botones de siempre). Si el motor no veía ninguno, la pregunta de siempre. **Los días sin operación** (desde el 04/12/2026), la captura de las 11:30 llega a Telegram con «¿Operaste hoy?» y el registro sigue como con /sesion (si ya registraste el día, no pregunta). **Cuando registras el día** (setup o motivo), arma la **foto final con sus placas** —desde el 03/12/2026, el día arriba a la izquierda (si es día FOMC, debajo de la fecha «Día FOMC · …», con el nombre de Fechas Especiales) y la entrada arriba a la derecha, encima del gráfico (deja algo de espacio vacío arriba en el gráfico para que no tapen velas); debajo de la fila de las horas, resultado, puntos, contratos, P&L y setup, o el motivo; el volumen se ve entero—, la pone en tu día del Journal (la letra de las placas, en el grupo **Placas**, y los tamaños, en el grupo de cada pantalla: cambiarlos rehace la foto de hoy; el portal de Alfredo publica la captura limpia, sin placas) y te la manda a Telegram como archivo; si cambias el setup o el motivo, la rehace. No pisa una imagen que hayas subido tú en el Diario (el botón sí). La ventana no puede estar minimizada | Tu gráfico de operar | `ChaumerNT`, la clave de Supabase, **Node** (la foto final, con `scripts/foto/componer.mjs` del repositorio) |
| **VistaMotorChaumer** | **El motor del bot dibujado en vivo**: zonas (las de premercado, desde la vela donde nacen; las vigentes, hasta las 10:30; 11:30 en invierno; el premercado, del servidor como el bot), zigzag, puntos de referencia (solo los que quedan entre la entrada y el objetivo de un reingreso; si el reingreso se opera, también el más cercano de más allá del objetivo), la franja de la operación y una línea arriba con lo que el motor tiene en marcha | El gráfico del bot (o donde quieras ver las zonas). Si está también MarcacionChaumer, apaga **Zigzag** en uno de los dos | `MotorChaumer`, `ChaumerNT`, el repositorio |

### AddOns · `Custom\AddOns\`

| Archivo | Qué hace | Cómo se usa | Depende de |
|---|---|---|---|
| **CadenaDiaria** | Sin ventana. A las **10:32** (11:32 en invierno) exporta las velas del día y lanza el puente —o **10 minutos después de que el bot salga de su operación**, si sale antes; al acabar la ventana lo vuelve a hacer con el día entero—: el motor, la ficha en Supabase, el gráfico y la publicación en el portal. Si el motor deja la operación abierta, vuelve a exportar **cada 30 minutos** hasta las 16:50 de Nueva York (la hora del cierre por hora); mientras, el calendario «Bot» del Journal la muestra como «abierta» | Nada: arranca solo con NinjaTrader | Python, el repositorio, la clave |
| **MotorChaumer** | **El motor del plan en C#**: la traducción literal de `lector.py`, **sellada** | No se ve: lo usan el bot y la vista | nada |
| **ChaumerNT** | Lo común del bot y la vista: configuración, sello, lecturas de Supabase, velas del día | No se ve | `MotorChaumer` |

### Estrategia · `Custom\Strategies\`

| Archivo | Qué hace | Cómo se usa | Depende de |
|---|---|---|---|
| **BotChaumer** | **El bot.** El **premercado** lo pide al servidor al cerrar la vela de las 8:30 (las velas que NinjaTrader arma al conectarse pueden traer un volumen falso: 14/10); la ventana, del gráfico. Al cierre de cada vela pregunta al motor qué orden debe estar viva y la pone: entrada stop, con los contratos que caben en $160 —**si el precio ya está en la entrada** al mandarla (la vela de la señal cerró a 1 tick), NinjaTrader rechaza el stop y el bot **entra a mercado**, salvo que el precio haya tocado ya el stop o el objetivo (12/11/2026)—; al llenarse, stop y objetivo exactos; nada más ese día. **A las 16:50 de Nueva York** (15:50 Col en verano), si sigue abierta, cancela stop y objetivo y **cierra a mercado** (CIERRE POR HORA). Solo opera en las cuentas de su lista blanca. Deja una fila por día en `bot_operaciones` | Gráfico MNQ 1 minuto ETH → clic derecho → **Strategies…** → BotChaumer, cuenta **SimBot**, Modo **Automatico**, **Enabled** | `MotorChaumer`, `ChaumerNT`, el repositorio, la clave |

### Herramienta de dibujo · `Custom\DrawingTools\`

| Archivo | Qué hace |
|---|---|
| **RR** | El Risk Reward que mide en **puntos**. Convive con el original de NinjaTrader |

### No se instala

| Archivo | Para qué |
|---|---|
| `pruebas/ArnesMotor.cs` | Solo lo usa `scripts/bot/sincronia.py` fuera de NinjaTrader, para comparar los dos motores |
| `archivo/FechaChaumer.cs` | **Archivado el 25/11/2026**: el recuadro de fecha y hora del gráfico. El día y la entrada van ahora en la placa de arriba de la foto final. Si estaba instalado: quitarlo del gráfico, borrar `Custom\Indicators\FechaChaumer.cs` y F5 |
| `archivo/ChecklistChaumer.cs` | **Archivado el 19/10/2026** (D-040): el panel del checklist, las noticias y el GO. Las noticias rojas se guardan ahora en el Journal: **Sesión → Diario → Noticias rojas → «Guardar noticias»**, antes de la apertura. Si estaba instalado: borrar `Custom\AddOns\ChecklistChaumer.cs`, F5, y si se quiere `checklist-chaumer-config.json` |

---

## 2 · Lo que hay fuera del repositorio · `Documentos\NinjaTrader 8\`

| Archivo | Qué | ¿Se crea solo? |
|---|---|---|
| `supabase-service-key.txt` | La clave secreta de Supabase (service_role). Sin ella nada escribe en el Journal | **No.** Está en el gestor de contraseñas. **Nunca en el repositorio** (es público) |
| `telegram-notify-secret.txt` | El secreto del aviso «Trade cerrado» de `SupabaseAutoExport` a Telegram. Es el mismo valor que el secreto `NOTIFY_SECRET` del Worker `trading-journal-bot` en Cloudflare. Sin él los trades se exportan igual, pero no llega el aviso (el Output lo dice) | **No.** Se guarda en el gestor de contraseñas. **Nunca en el repositorio** |
| `cadena-diaria.json` | Configuración de la cadena: carpeta de las velas, Python, el puente | Sí |
| `bot-chaumer.json` | Configuración del bot y la vista: ruta del repositorio, cuentas permitidas, si exige el GO. **`exigir_go` en `false`**: el GO lo sellaba el AddOn archivado y ya no lo escribe nadie; en `true`, el bot no se armaría nunca | Sí |
| `fotos-chaumer\` | **Desde el 28/12/2026 las imágenes van a OneDrive**, `Operativas\AAAA\Estadisticas AAAA\Graficas_Motor_Automatico_AAAA\`; aquí queda `control\` (y las fotos, si OneDrive no está). Las fotos de `FotoChaumer`: `AAAA-MM-DD-grafico.png` (el gráfico tal cual) y `AAAA-MM-DD.png` (la final, con placas); `AAAA-MM-DD-motor.png` lo deja la cadena (02/12/2026): lo que veía el motor en tu entrada, con tu operación y el juicio de la disciplina. En la subcarpeta `control\` (desde el 03/12/2026; antes, sueltos al lado de las fotos): `.url` (la última que subió al Journal: así sabe que no es tuya), `.salida` (la salida que ya tiene foto), `.placas` (los datos con que se armó la final) y `.telegram` (la final ya fue a Telegram) | Sí |
| `cadena-diaria\registro.txt` · `bot-chaumer\registro.txt` | Lo que hicieron la cadena y el bot. En `bot-chaumer\` quedan también los CSV del Strategy Analyzer | Sí |

---

## 3 · Instalar desde cero

1. **NinjaTrader:** zona horaria **(UTC−05:00) Bogotá** (Tools → Options → General).
2. **La librería JSON, antes de compilar** (CadenaDiaria, ChaumerNT y BotChaumer la usan). NinjaTrader
   la trae, pero **no la referencia**: sin este paso salen ~50 errores `CS0246`/`CS0103` con «`Newtonsoft`» y «`JObject`»
   (reinstalación del 12/10/2026).
   1. Copiar `C:\Program Files\NinjaTrader 8\bin\Newtonsoft.Json.dll` a `Documentos\NinjaTrader 8\bin\Custom\`.
   2. En el editor de NinjaScript: **clic derecho → References… → Add** → ese `Newtonsoft.Json.dll` → OK.
      (NinjaTrader lo apunta en `Custom\NinjaTrader.Custom.csproj`; no crea `AdditionalReferences.txt`.)
3. **Copiar todos los `.cs` de esta carpeta a la vez**, cada uno en su carpeta de la tabla, y **un solo F5** en el editor
   de NinjaScript. El bot y la vista no compilan sin `MotorChaumer` y `ChaumerNT`.
4. **Las claves:** `Documentos\NinjaTrader 8\supabase-service-key.txt` y `telegram-notify-secret.txt` (este, con el
   mismo valor que el secreto `NOTIFY_SECRET` del Worker de Telegram).
5. **La cuenta de simulación `SimBot`**, creada a mano.
6. **El repositorio** en `E:\Proyectos\Trading Journal` (o la ruta que diga `bot-chaumer.json`): el bot y la vista
   comprueban ahí el sello del motor.
7. **Python** en el PATH, con `matplotlib`: la cadena dibuja los gráficos con `dia.py`.
8. **Gráficos:** MNQ del **contrato vigente**, **1 minuto**, plantilla **ETH** (`<Use instrument settings>`).
9. **Conexión:** Tools → Connections → la conexión real → marcar **Connect on start up**. Se guarda al cerrar
   NinjaTrader. El **nombre de la cuenta** real es el que sale en NinjaTrader (p. ej. `334118`), no el de Apex: el
   ruteo del export es por ese nombre (`.claude/rules/ninjatrader.md`).
10. **Datos:** si un día falta en el histórico (lo avisa el bot en su registro: *«ventana incompleta»*), Tools →
   Historical Data → **Load** → MNQ del contrato, Minute, las fechas → Download.
9. **Poner los indicadores en los gráficos y guardar el espacio de trabajo** (File → Workspaces → Save). Compilar no
   basta: un indicador solo dibuja si está **añadido al gráfico**. El bot no dibuja nada; lo que se ve lo pinta
   **VistaMotorChaumer**. Al reinstalar el 13/10 el bot se armó bien, pero el gráfico salió vacío hasta añadirla.

---

## 4 · El bot, cada día

| Cuándo | Qué |
|---|---|
| Antes de las **8:31** (9:31 en invierno) | Anotar las noticias rojas en el checklist. Activar BotChaumer en **SimBot**. En el Output: `[BotChaumer] listo · cuenta SimBot · … · sello L:…` |
| **8:31** | En el Output: `premercado del servidor: N velas · …` (si alguna vela del gráfico era distinta, la lista) y `armado AAAA-MM-DD · noticias N · GO …` |
| Durante la ventana | **Nada de F5 ni recompilar**: desactiva o reinicia el bot |
| **10 min tras la salida del bot** | Si el bot opera y sale antes del fin de la ventana, la cadena hace ya la ficha y la imagen (el bot deja `chaumer/03_Bot/Velas bot/AAAA-MM-DD.salida`). Se ven en el Journal y el portal cuando el día esté registrado |
| **10:32** | La cadena hace la ficha del motor **con las velas que guardó el bot** (`chaumer/03_Bot/Velas bot/`): la imagen dice lo mismo que hizo el bot. Las velas que difieren del servidor salen en los avisos de la ficha |

**Si dice `NO OPERA en esta sesión` o `no se arma`**, el motivo viene en la misma línea. Los más comunes:

| Motivo | Qué hacer |
|---|---|
| *motor desincronizado* | Cambió el motor en el repositorio: copiar `MotorChaumer.cs` a `Custom\AddOns\` y F5 (fuera de la ventana) |
| *la cuenta … no está en la lista blanca* | Usar SimBot, o añadir la cuenta a `bot-chaumer.json` |
| *no trae el premercado* | El gráfico no es ETH, o le faltan datos desde las 19:00 del día anterior |
| *no pude leer las noticias* | Sin conexión con Supabase: ese día no opera, a propósito |
| *no pude leer de Supabase los parámetros de la cuenta* | Desde el 18/11 el bot lee sus números (stop, riesgo, umbral…) de **Datos → Parámetros** al armarse. Si dice *no tiene perfil*, asígnale uno a la cuenta en *Cuentas → perfil* (SimBot y Playback101 están en **Bot**). Sin conexión, ese día no opera, a propósito |
| *encendido tarde* | El bot se activó después de que el motor llenara su orden: no la persigue |
| *no pude pedir al servidor las velas del premercado* | Sin conexión de datos a las 8:30, o el servidor no respondió en 60 s: ese día no opera, a propósito |

---

## 5 · Cuando cambia una regla del plan

El motor del bot (`MotorChaumer.cs`) cambia **a la vez** que el de Python (`lector.py`), con la prueba de sincronía y el
sello nuevo (`.claude/rules/bot.md`). Lo único que te toca: **copiar `MotorChaumer.cs` a `Custom\AddOns\` y F5, fuera de
la ventana.** Si no se hace, el bot y la vista dicen *«motor desincronizado»* y no operan: es el candado funcionando.

`MarcacionChaumer` no cambia con las reglas de zonas; si alguna vez un cambio de corridas o retrocesos lo descuadra, la
sincronía lo avisa y el cambio se te pide a ti. **Desde el 21/10/2026 (plan 3.49)** una vela puede ser dos puntos de su
línea, igual que en el motor, y el orden de cada vela lo saca de los **ticks en vivo**: lo guarda en
`Documentos\NinjaTrader 8\marcacion-chaumer\AAAA-MM-DD.txt` para no perderlo al recompilar o reabrir el gráfico. Las
velas que no vio nacer en vivo usan el color, como el motor.
