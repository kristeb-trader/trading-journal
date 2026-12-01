---
paths:
  - "js/coach.js"
  - "TelegramBot/worker.js"
---

# Coach IA — invariantes

> ⏸ **APAGADO desde el 01/12/2026** (`COACH_ACTIVO = false` en `js/config.js`). Kris se quedó sin créditos y
> analiza sus días en los chats de Claude. No se borró nada; lo de abajo vale para cuando se vuelva a encender.

> **Romperlas no da error, da silencio.**

## El flujo

1. **Análisis Técnico** → 1ª llamada IA → 3 secciones (Contexto / Desarrollo / Validación)
2. **Chat** (opcional) → si la IA genera el diagnóstico estructurado, se auto-aplica al paso 3
3. **Diagnóstico Final** → 2ª llamada IA → 4 secciones (Veredicto / Errores / Aprendizaje /
   Resumen)

## Invariantes

- **El prompt lleva `cache_control`** (cada bloque del system + último turno de usuario). Es un match de
  PREFIJO byte a byte: cualquier cosa que varíe el system prompt o la serialización de un
  mensaje entre turnos mata el caché sin avisar. `llamarClaude` loguea escritos/leídos: si
  "leídos" sale 0 turno tras turno, se rompió el prefijo.
- **Caché de 5 min + toque, NO de 1 h** (D-033). La de 1 h cuesta 2× escribirla y nunca llega viva al día
  siguiente. `tocarCache` reenvía la última petición con `max_tokens: 0` cada 4 min (desde el INICIO de la
  anterior) hasta 15 min sin actividad. **Un toque que llega tarde no se envía**: escribiría la caché entera
  (~$0,44). El cuerpo del toque es el de la última petición TAL CUAL (ninguna clave extra: la API las rechaza).
- **Guardado automático** (`autoGuardar`) tras el análisis, cada mensaje y el diagnóstico. **Los errores NO**
  se guardan solos: los confirma Kris con «Guardar errores» (cuentan en la disciplina). Una sección que falta
  va como `null` a propósito: rehacer el análisis deja sin diagnóstico (por eso rehacerlo pide confirmación).
- **`panel`** sube en cada `resetPanel`: una respuesta que vuelve con otro número es de otro día y no se pinta
  ni se guarda (se guardaría con la fecha nueva). Su coste sí se apunta, al día de origen.
- **Volver a la pestaña no recarga** el mismo día con sesión en marcha (`refresh`): recargar vaciaba el chat,
  la lista de errores y el toque.
- **La gráfica NO se persiste** en `chat_messages` (se sustituye por un marcador de texto;
  vive en Cloudinary, `sesiones.imagen_url`). `chatSinImagenes` al guardar,
  `restaurarImagenEnChat` al retomar. La tabla llegó a pesar 42 MB por esto.
- **Historial y patrones del prompt están cortados a la fecha analizada** (`antesDe`): al
  analizar un día pasado, el Coach NO debe ver lo que vino después.
- **`saveErroresIA` BORRA los errores IA del día antes de reinsertar.** Solo se llama si la
  sesión revisó la lista (`erroresRevisados`); si no, guardar los eliminaría.
- **`sesiones.nivel_confianza` = confianza EN LA ENTRADA** desde el 11 ago (antes era
  "pre-sesión", que no discriminaba). Los valores previos significan lo viejo.
- **El Coach NO escribe emoción ni confianza** (16 ago). Volver a mandarlas desde aquí enviaría
  `null` y borraría lo registrado. Para el prompt se leen del dato guardado, **solo en los días de
  la etapa 1**: desde el 27/10/2026 nadie las registra (D-048) y en los días del plan (`conPlan`)
  no entran ni ellas, ni el contexto de mercado, ni la sección «Confianza en la entrada».
- **El Coach no tiene selector de fecha propio**: la manda la cabecera de Sesión Operativa
  vía `Coach.setFecha(date)`.

## El plan de Chaumer (fase 6, 24 sep)

Modelo **`claude-sonnet-5-5`** desde el 27/10 (D-050; antes `claude-opus-5-5`), `max_tokens` 16.000, `thinking: adaptive`,
`effort: medium` (el esfuerzo va por modelo en `MODELOS`), historial de 20 días. El razonamiento **no se apaga**
(`disabled` da 400 en los dos) y cuenta dentro de `max_tokens`. Los precios de `coach_uso` salen de `MODELOS`.

- **El system son DOS bloques, en este orden:** A = el plan (`construirBloquePlan`: instrucciones fijas + los
  5 documentos de `plan_documentos`), **solo en días de la etapa 2**; B = el día (`buildSystemPrompt`). A va
  primero porque es igual para todos los días de la etapa: la caché lo relee entre turnos y entre días. Un
  día de la etapa 1 va sin A, como siempre. Meter algo de la fecha en A rompe la caché de todos los días.
- **Con A delante, B no repite las reglas** (`conPlan`): ni las duras, ni la "estrategia v4", ni las del
  setup; un puntero corto en su lugar. Si el plan no carga, B lleva las reglas como siempre.
- **`plan_documentos` lo escribe solo `scripts/plan/sincronizar.mjs`** (genera `salida-documentos.sql`, se
  aplica por el MCP y se comprueba con la huella sha256). Nunca a mano ni desde la app. Cada commit `plan:`
  (D-028) se cierra sincronizando: el Coach lo cachea en memoria (`DB.getPlanDocumentos`) hasta recargar.
- **Vigilante** (`quitarCodigosPlan`, solo con el bloque A): quita los códigos `R-/P-/G-/D-/C-` que el modelo
  cuele **entre paréntesis** antes de pintar y de guardar; los de fuera solo se avisan en la consola. Si
  `coach_uso.codigos_quitados` empieza a salir > 0, la instrucción ya no basta.
- **`stop_reason: "refusal"`**: se retira el turno de Kris del historial y se enseña «El modelo no ha querido
  responder a esto; prueba a reformular.».
- **`coach_uso`: una fila por llamada** (`registrarUso`) con tokens, coste y `stop_reason`, sin texto. Los
  precios viven en `PRECIO` (`coach.js`); si cambia el modelo, cambian ahí. Medido el 24/09: prefijo de
  ~88.000 tokens, sesión completa 0,92 USD, lecturas de caché desde el 2º turno. Los toques van con
  `stop_reason = 'toque'` y salida 0.

```sql
-- ¿funciona la caché y cuánto cuesta el mes?
select date_trunc('month', creado) mes, count(*) llamadas, sum(cache_leida) leidos, sum(coste_usd) usd
from coach_uso group by 1 order by 1;
```

## La ficha del motor (fase 7, 25 sep)

Lo que marcó el motor de Chaumer (`motor_fichas`) entra en el Coach por dos sitios:

- **La tarjeta** de arriba de la pestaña (`renderTarjetaMotor`), según `DB.motorEstado`: candado, pendiente,
  sin sesión completa, error o la ficha con su gráfico. Empieza el 10/09 (`CADENA_DESDE`). Al pintar una
  ficha llama a `motor_marcar_vista`: así se sabe si Kris editó su lectura **después** de verla.
- **La sección "LO QUE MARCÓ EL MOTOR ESE DÍA"**, en el **bloque B** y nunca en el A: meter algo de la fecha
  en A rompe la caché de todos los días.

- **Las velas de la ventana** (2 oct): `DB.getVelasMotor` + `fmtVelas` meten en el bloque B las ~120 velas de
  1 minuto de la ventana (hora Colombia, la del CIERRE, como NinjaTrader y el motor), para que el Coach mida
  con precios exactos y no a ojo sobre la imagen. Solo si hay ficha `ok`: mismo candado.

- **Tu operación, medida con el motor** (D-034): `ficha.tu_operacion` (la escribe `scripts/cadena/medir.py`
  desde el puente) entra en la sección del motor vía `fmtTuOperacion`. Es un **hecho** para la validación, no
  una opinión; el Coach sigue juzgando lo que el motor no cubre. Fichas anteriores sin medición: no sale nada.

Invariantes:
- **Las noticias se leen de `sesion_noticias`** (`DB.getNoticiasByDate`). `sesiones.noticias` existe pero
  **nunca se escribe**: leerla hacía creer al Coach que no había noticia (PCE el 30/09, NFP el 2/10).
- **El candado es de la BD** (D-026): si el día no está registrado, `getFichaMotor` devuelve `null` por RLS
  y la sección no sale. No se "arregla" en JavaScript.
- Las líneas del motor traen códigos del plan (`(R-40)`): se quitan con `quitarCodigosPlan(…, { avisar:
  false })` antes de entrar al contexto.
- Las horas del motor van en **hora Colombia**; la sección dice cuántas horas hay hasta ET ese día.
- El motor es **auditoría, no verdad**: la sección lo dice y nombra sus dos agujeros (el plazo de un
  rompimiento sin consecución y la secuencia de marcado).

## Cómo lee el contexto de premercado

NQ/MNQ es un **futuro continuo** (~23 h), así que la diferencia entre el cierre de ayer y la
apertura es **deriva overnight, NO un gap tradeable**. La IA no debe abrir el análisis con
"hay un gap" (antes lo hacía cada día); debe leer la relación de apertura (dentro/fuera del
rango de ayer y del overnight) y usar PDH/PDL y ONH/ONL como niveles de referencia.

Orden fijo del bloque de contexto:
1. **Datos de referencia** — PDO, PDH, PDL, cierre RTH/PDC, y **PDR** (Previous Day Range,
   = PDH − PDL, calculado).
2. **Contexto adicional** — deriva overnight, soporte/resistencia naranja.

## Horas

El Coach convierte las horas a **ET** antes del prompt (muestra la local entre paréntesis) y
fija RTH = 09:30–16:00 ET en la sección "HORAS Y SESIÓN". Ver
`.claude/rules/ninjatrader.md` — leía `entry_time` como si fuera ET y llamaba "premercado" a
un trade de plena apertura.

## Recomendaciones tipificadas (Fase 4B)

Implementado salvo **inyectar el catálogo de recomendaciones en el prompt**, para que
reutilice nombres en vez de duplicarlos. Ver `tasks/current.md`.

## Días del plan: el día se lee solo como lo lee el plan (D-035, 3 oct)

Con el bloque A delante (`conPlan`), el bloque B **no lleva el contexto viejo**: ni «CÓMO LEER EL CONTEXTO DE
PREMERCADO», ni PDH/PDL/ONH/ONL, ni deriva, ni «sesgo», **ni las zonas naranjas** (5 oct: Kris ya no las marca;
las zonas de premercado del plan son las de las velas sobre el umbral, y las da el motor), **ni el «Contexto de
mercado»** (27 oct: era el sesgo por otra puerta; ya no se registra). El Contexto se escribe
como **Apertura / Zonas / Noticias** (`formatoContexto`). Los días de la etapa 1, como siempre.

## El foco por juicio y el plan ligero (D-049, 27 oct; D-052, 10 nov)

- **`prepararContexto` arma B primero y después A:** de B salen la ficha, el setup y el juicio (`contextoDia`) con los
  que se eligen las reglas de A. En el system, A sigue delante. `analisisTecnico` prepara el contexto **antes** de
  escribir su instrucción, porque la instrucción lleva el foco; `llamarClaude(…, isFirst)` ya no lo rehace.
- **Foco:** `focoDelDia(juicio, ficha)` (system Etapa 1 **e** instrucción del análisis) y `veredictoEtapa3(juicio)`
  (system Etapa 3), con el juicio de `juicioDia` (D-052): regla rota → esa regla y por qué; dentro de las reglas → corto,
  a la ejecución (sin compararlo con el bot, D-053); sin trade → ✓ no había setup / ✗ setup no tomado: por qué no entró
  (D-057); en discusión → examinar la nota de Kris con las velas. Sin juicio (sin ficha, antes del 01/10, etapa 1) no sale
  nada y todo es como antes.
- **El método de la validación** (`METODO_VALIDACION`, 18/11, en el system de la Etapa 1 de los días de la etapa 2 y
  resumido en la instrucción): 1) qué zona y qué setup operó de verdad, **por su precio de entrada** —el juicio del motor
  empareja por el minuto y puede hablar de otro setup (05/11: juzgó el Reingreso de la 9:53, entrada 27.588, y Kris operó
  el de la 9:58)—; 2) la regla de ese setup paso a paso, una línea ✅/❌ con la vela y el precio (así la pinta
  `renderValidacion`, sin cambios); 3) la causa = el primer paso que falla, y qué habría pasado si se hubiera cumplido.
  El ejemplo es el 05/11 («Reingreso sin consecución»), el que Kris dio por bueno. Si cambia el formato de VALIDACIÓN,
  el ejemplo cambia con él.
- **Plan ligero:** `construirBloquePlan(docs, contextoDia)` → índice de las 34 reglas + `reglasDelDia` enteras (sin la
  tabla de metadatos) + parámetros. `REGLAS_SIEMPRE` y `REGLAS_SETUP` deciden las fijas; las citadas por el motor
  (`R-\d\d` en eventos, avisos y `tu_operacion`) se añaden solas. **Sin ficha, o si el documento de reglas cambia de
  forma (< 20 reglas al trocearlo), el plan entero.** Si cambia el formato de `## R-xx · Título` en `chaumer/01_Plan/reglas`,
  revisar `trocearReglas`.
- **Casillas:** sin fila (sin marcar) → «sin marcar: no cuenta», nunca ✗ (D-013, D-040).
- **Día cerrado a favor de Kris** (`disciplina_discusiones.estado = 'plan'`, juicio `anulado`, 12/11): ni la tarjeta del
  motor (`renderTarjetaMotor`), ni la sección «LO QUE MARCÓ EL MOTOR», ni la disciplina, ni el foco. Las velas sí: son
  precios, no el juicio del motor. La ficha sigue eligiendo las reglas del plan ligero (no se ve).

## Modo prueba (`?modelo=opus`)

Para comparar modelos con un mismo día: con un `?modelo=` distinto de `MODELO_DEFECTO` (hoy, `?modelo=opus`) el Coach
usa ese modelo con su esfuerzo, **no guarda nada** (ni automático ni con el botón) y avisa arriba. El consumo sí va a
`coach_uso`, con su modelo y su precio.

## ⚠️ El formato de salida se define en DOS sitios

`buildSystemPrompt` (system prompt) **y** `instruccionFormato` dentro de `analisisTecnico`
(mensaje del turno del usuario). El segundo **pesa más**: va en el turno del usuario, más
cerca de la atención del modelo. Desde el 3 oct, el formato del Contexto sale de una sola
función (`formatoContexto`) que usan los dos: es el camino para el resto de secciones.

Cambiar solo el system prompt NO funciona — pasó el 16 ago con los resúmenes "En corto:":
el modelo siguió el mensaje de instrucción, que aún tenía el formato viejo, y la única
sección que salió bien fue Aprendizaje, cuyo formato vive solo en el system prompt.

**Y el render nunca debe depender de que el modelo obedezca:** si falta la marca
`En corto:`, `resumenDerivado()` saca el resumen del propio texto y el detalle se pliega
igual. El muro técnico no se muestra jamás.
