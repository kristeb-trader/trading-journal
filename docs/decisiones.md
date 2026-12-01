# Decisiones del proyecto

> Por qué las cosas son como son. Cuando dentro de seis meses te preguntes "¿por qué
> hicimos esto así?", la respuesta está aquí y no hay que deducirla del código ni bucear
> en 1.900 líneas de historial.
>
> **Formato:** decisión · motivo · alternativas descartadas · fecha. Una entrada por
> decisión, la más reciente arriba. No se reescriben: si una decisión se revierte, se
> añade una entrada nueva que la sustituye y se marca la vieja como *Sustituida*.

---

## D-059 — Una discusión cerrada a tu favor cuenta como ✓

*Sustituye, de D-052, «cerrada a favor de Kris (`plan`), el día no cuenta».*

**Decisión (Kris, 01/12/2026).** Si cierras una discusión diciendo que tenías razón tú, ese día **cuenta como ✓**: «Ok» si
operaste (tu entrada cumplía), «Nada válido» si no operaste (no había setup que tomar). Sigue sin enseñarse nada del motor
ese día (12/11): ni en Disciplina, ni en el visor, ni en el Coach.

**Motivo.** Hasta hoy, darte la razón **borraba** el día del cálculo, como si no hubiera pasado. Pero si tenías razón,
fue disciplina. Caso: el 01/12 no operaste; el motor decía «setup válido no tomado» y tú, «corrida no fluida para
operar», y lo cerraste a tu favor. Con la regla nueva, noviembre pasa de 11/16 a **13/18** (el 11 y el 12 suman) y el
01/12 cuenta como ✓.

**Alternativa descartada.** Seguir sin contarlos: lo de D-052 («si el motor se equivocó, se corrige el motor y el día no
cuenta»). El motor se sigue corrigiendo aparte cuando hace falta; el día, que fue disciplina, cuenta.

---

## D-058 — La foto del día lleva sus placas, y el gráfico va píxel a píxel

**Decisión (Kris, 25/11/2026).** Desde el 25/11/2026 la imagen del día es la foto final de FotoChaumer: arriba el día y la
entrada; en el medio el gráfico de 1 minuto **tal cual** (2339 × 1392, su ventana, sin reescalar); abajo resultado,
puntos, contratos, P&L y setup (o el motivo), con el color del resultado. Se arma cuando el día está registrado, porque el
setup y el motivo los pone Kris después de la foto. **Los días anteriores no cambian.** El visor no repite lo que la imagen
ya dice (`sesiones.imagen_placas`). **30/11 (Kris):** el portal de Alfredo publica la captura **limpia**, sin placas (`sesiones.imagen_limpia_url`); el Journal, la de las placas. Y las placas pasan a ir de borde a borde, pegadas al gráfico (2339 × 1624), con la letra y los tamaños en las propiedades de FotoChaumer, para que Kris los cambie sin pedirlo. El mismo día, la versión 2: placas redondeadas, con una franja negra hasta el gráfico y el borde 3D del banner del visor del Journal (el de antes del 25/11); la de arriba, de un solo tono.

**Motivo.** La foto se reducía a 2000 × 1190 y las letras quedaban al 86 %; y Kris quería la imagen estandarizada y con
las placas que ve en el Journal, para que el día se entienda solo con ella (Telegram, el portal, una galería).

**Alternativas descartadas.**
- **Ventana de 2560 × 1236 para una imagen de 2560 × 1600:** obligaba a cambiar la forma de su gráfico. Se mide su ventana y
  la imagen se ajusta a ella (2339 × 1712).
- **Tarjetas sobre el gráfico (modelo B):** tapaban velas y volumen. **C, D y E:** descartadas por Kris.
- **Fotografiar la pantalla:** sale lo que tape el gráfico (la ventana de Claude, los trazos de Epic Pen). Se queda
  `Chart.GetScreenshot`, que dibuja la ventana por dentro.
- **Armarla con WPF en NinjaTrader:** sin la letra del Journal (Manrope no está instalada); el HTML con puppeteer reproduce
  el boceto aprobado tal cual.

---

## D-057 — Un día sin operar también se juzga: ✓ si el plan no daba nada, ✗ si daba un setup que no tomaste

*Sustituye, de D-052, «no operar nunca es fallo».*

**Decisión (Kris, 18/11/2026).** *«Un día que no se opera porque no dio un setup válido sí es cumplir disciplina, pero
realmente validar que no se haya presentado setup válido, porque de pronto puede pasar que por miedo no se haya entrado.
[…] Es diferente cuando realmente no me conecto a operar: ese día no hay nada que evaluar.»*
- **Te conectaste, no operaste y el plan, con tus límites, no daba ninguna operación** → ✓ («no operar era lo correcto»).
- **Te conectaste, no operaste y el plan sí daba una operación** → ✗ **setup válido no tomado** (`no_tomado`), con su hora.
- **No te conectaste** (`no_opero` y `se_conecto = false`) → fuera, como siempre.

**La vara.** «El plan daba una operación» = el motor, con los límites del perfil de la cuenta principal y operando de
verdad (con su orden y su llenado), habría **llenado** una (`subir_dia.operacion_con_limites` →
`tu_operacion.sin_trade`). Un setup válido cuya orden no se llena no se podía tomar y no cuenta: el 29/10, el Reingreso de
las 9:01 no llegó a su entrada → ✓ (Kris eligió esta y no la estricta).

**Motivo.** «No operar nunca es fallo» no distinguía no operar porque no había nada de no operar por miedo. Medido el
18/11 sobre los días conectados sin trade: 12/10 ✓, 23/10 ✗ (Continuación alcista 9:47, TARGET), 29/10 ✓, 30/10 ✗
(Reingreso alcista 9:35, TARGET), 03/11 ✓; el 13/11 no se conectó. Octubre de 10/18 a **12/22**, noviembre de 5/9 a **6/10**.

**Alternativas descartadas.**
- **Seguir sin contar los días sin trade:** era lo de D-052; Kris: «no estás siendo estricto ni razonable».
- **Cualquier setup válido no tomado es ✗, aunque su orden no se llenara:** Kris eligió que cuente solo el que se habría llenado.
- **Juzgar con los límites del bot:** la disciplina es de Kris, con los suyos (D-055).

---

## D-056 — El retroceso nuevo trae un stop nuevo

**Decisión (Kris, 18/11/2026, plan 3.64).** Si el stop de un rompimiento (Continuación o Reingreso) pasa de `STOP_MAX`
y, dentro del plazo de consecución, una vela no hace la consecución y hace un retroceso nuevo, el extremo de ese
retroceso es el stop nuevo y la entrada sigue siendo la misma; si con él se cumplen todas las reglas del setup, se
opera. Si el retroceso dura varias velas, el stop va con él; pasado el plazo, la entrada se invalida. Si el primer stop
ya cabía, los dos valen y elige el operador; **el bot se queda con la orden que ya puso**.

**Motivo.** *«Si después de un rompimiento hace un nuevo retroceso que favorece mi riesgo yo puedo usar ese nuevo
riesgo para el stop y la entrada sigue siendo la misma»* (caso del 18/11, 9:55–9:57: riesgo de 196,75 a 87,50).

**Medido antes de cambiar nada**, en una copia del motor sobre 95 días: con el tope de 80 cambian 2 operaciones
(12/11, 29/07); con el de 100 de Kris, 4 (18/11, 5/11, 29/07, 31/07). Revisadas por Kris.

**Alternativas descartadas.**
- **Cancelar la orden si el retroceso sigue:** *«si el retroceso nuevo dura más de una vela no pasa nada, mientras esté
  dentro del rango»*. El stop va con él.
- **Que el bot cambie a la orden del stop más corto cuando la primera ya cabía:** los dos valen; el bot no persigue.

---

## D-055 — Los parámetros, en Supabase, con un perfil por cuenta: el del bot y el de Kris

**Decisión (Kris, 17/11/2026).** Los números que pueden cambiar viven en **Supabase**, con su historial (`desde`), y
**no en un documento**: *«eso no debería estar mejor en la base de datos centralizado en una tabla de parámetros, y en
alguna parte de Datos, una pestaña con todos esos parámetros centralizados?»*. Y en **perfiles por cuenta**: *«unos
parámetros únicamente para el bot, y otros para la estrategia y medir la disciplina»*. Hoy, «Mi operativa» (Sim101,
APEX-232411-15) con **100 pts / $200 desde el 01/10/2026**, y «Bot» (SimBot) con los 80 / $160 del plan.
- **Riesgo y gestión, por perfil** (`STOP_MAX`, `RIESGO_MAX`, `OPS_POR_SESION`, `RATIO_TARGET`). **La lectura del
  mercado, común** (volumen, noticia, consecución, horarios): el motor lee el día una vez, y el juicio de Kris y el del
  bot salen de las mismas zonas.
- **Un valor nunca se pisa**: un cambio es una fila nueva con su fecha, y cada día se juzga con el valor de su perfil ese
  día. `ATM_DEFECTO` no se guarda: es `STOP_MAX` en ticks.

**Motivo.** El 17/11 el stop vivía en seis sitios que ya no coincidían: Estrategia (100), Claves y objetivos (200 $),
`PARAMETROS.md` (80), la tabla de contratos de $160, y textos con «80» escritos a mano en el Journal. Kris subió el
límite en uno y los demás siguieron diciendo otra cosa.

**Alternativas descartadas.**
- **`PARAMETROS.md` como única fuente** (la primera propuesta): Kris no quiere los números en un documento de texto.
- **Un solo juego de números para todo:** subir el stop de Kris a 100 cambiaba también lo que opera el bot.

**Fases** (aprobadas en el chat el 17/11): 1 las tablas · 2 la pestaña Parámetros en Datos · 3 la disciplina con el perfil
de la cuenta · 4 fuera los números escritos a mano (Estrategia, textos, Coach, el plan como copia) · 5 el bot lee su perfil
de Supabase (una recompilación). Hasta la 4, `PARAMETROS.md` → `reglas.json` sigue siendo lo que leen los motores.

---

## D-054 — La zona superada cambia de papel, y el stop de todo reingreso va en el último retroceso

**Decisión (Kris, 16/11/2026, plan 3.62).** Una zona superada en un sentido (rompimiento + consecución) **cambia de
papel**: el soporte roto pasa a ser resistencia, y al revés. Si luego se rompe en sentido contrario con consecución, es
una entrada; con una zona ya cotizada más allá del objetivo, **Reingreso** (forma c). Con el camino libre no se opera.
**El stop de todo reingreso —formas a, b y c— va en el extremo del último retroceso** antes del rompimiento; riesgo y
objetivo, como en la Continuación (`STOP_MAX`, 1:1).

**Motivo.** El 16/11 a las 10:53: *«esa zona fue rota como soporte y no me generó entrada, no pasa nada, pero después
generó un setup claro de reingreso alcista»*. Las zonas siempre se ven para algo: entrar, filtrar objetivos, cruzarse con
otra zona y saber cuándo mueren. El stop desde el rompimiento fallido daba ~200 puntos; el del último retroceso, 68,50.

**Medido antes de cambiar nada**, en una copia del motor sobre 93 días: cambian 5 operaciones, revisadas por Kris (16/11,
30/10, 8/09, 29/07, 13/07); de −203,00 a −261,00. El 13/07 de la 9:41, el ejemplo del plan de lo que no es reingreso,
pasa a serlo.

**Alternativas descartadas.**
- **Límites de stop propios para el reingreso:** *«el reingreso y la continuación manejan los mismos límites de stop y targets»*.
- **Operar la forma c como Continuación con el camino libre:** para una Continuación Kris espera a que se forme una zona nueva.

---

## D-053 — La disciplina mide solo las reglas de tu entrada; el Diario ya no tiene casillas

*Afina D-052.*

**Decisión (Kris, 12/11/2026).** *«Medir las reglas únicamente de mi entrada, no vamos a comparar la entrada con el bot…
quiero quitar el check de sesión, el de fase 2… dejar todo lo máximo de manera automatizada.»*
- **El juicio no se compara con la operación del bot**, ni para dar por bueno un trade que coincide con ella (`medir.py`,
  `MEDIR_VERSION` 3). Los contratos se miden con el stop que el plan da a **su** setup en la vela de la entrada.
  Fuera de la disciplina toda mención al bot: pantalla, visor, Telegram y la sección del Coach.
- **El Diario no tiene casillas en los días del plan** (desde el 01/10): las reglas las mide el motor. Los días de la
  etapa 1 conservan las suyas.

**Motivo.** La disciplina es del proceso de Kris: comparar con el bot mezcla dos preguntas. Las dos casillas que
quedaban (corrida fluida, punto de referencia) ya las juzga el motor en la vela de la entrada.

**Lo que cambia en los números.** Nada en los totales (octubre 10 de 18). Tres trades pasan de «contratos» a «sin setup»
(08/10, 14/10 y 10/11): con el motor de hoy, en esas entradas no había setup, que es la regla de fondo; antes «contratos»
saltaba primero.

**Pendiente, no ahora:** comparar con el bot, como métrica mensual de validación de diferencias, aparte de la disciplina
(`tasks/backlog.md`).

---

## D-052 — La disciplina pregunta «¿tu trade cumplía las reglas?», no «¿hiciste lo mismo que el bot?»

*Sustituye la medida de D-047.*

**Decisión (Kris, 10/11/2026).** *«No lo estoy mirando, no me aporta nada… no operar lo mismo del bot no significa que no
cumpla la disciplina.»* Desde el 01/10, la disciplina cuenta **trades dentro de las reglas ÷ trades juzgados**. El juicio
de cada trade lo da el motor en la vela de la entrada (`medir.py` → `tu_operacion[i].juicio = {cumple, regla, texto}`):
lo que ya mide (stop > 80, ventana, noticia, objetivo con zona, contratos) y lo que decidió el motor (✓ orden enviada, o el
motivo del ✗). **No operar nunca es fallo.** Cuatro piezas, aprobadas juntas («todo»):
1. **La pregunta nueva**: otro setup válido cuenta (el 06/10, a las 8:41, sin ser el trade del bot de las 10:07).
2. **«No estoy de acuerdo»** (`disciplina_discusiones`): el día no cuenta hasta cerrarlo; `motor` vuelve a contar, `plan`
   no (y se corrige el plan, con su sí).
3. **El aviso en Telegram** al registrar el día (o cuando el motor mide, si registró antes): una vez, solo días
   registrados (el candado, D-026).
4. **La pantalla mínima**: la fuga (la regla más rota, con sus notas de esos días) arriba; dentro de las reglas · racha ·
   en discusión; un cuadrito por día.

**Motivo.** D-047 ponía «otro» o «fuera» a todo trade distinto del del bot y no decía qué regla rompía: Kris no abría la
pantalla. Medido sobre los 23 trades del 01/10 al 09/11: octubre 10 de 18; noviembre 0 de 5, con una fuga clara —stop de
más de 80 en 04, 05 y 06/11— que sus propias notas explican («sobreextendido», «posible movimiento extendido»).

**Alternativas descartadas.**
- **Seguir midiendo contra el trade del bot:** el bot elige el primero válido; el plan no obliga a ese y no a otro.
- **Contar los días sin operar:** no operar no es ni acierto ni fallo de disciplina; inflaba el % en los días laterales.
- **Ejecución, alarmas y lectura de D-047:** se quitan. Los contratos pasan a ser una regla del juicio; la entrada a ±5
  pts no es una regla del plan.
- **Leer los motivos del motor en `db.js`:** van en `medir.py`, junto a la medición y en el idioma del motor; `db.js` solo
  suma. Si `lector.py` cambia sus frases, un motivo nuevo cae en `otra` con su texto.

Diseño: `docs/disenos/2026-11-10-disciplina-reglas.md`.

---

## D-051 — Lo que decide el setup es a dónde va el objetivo; el reingreso por cambio de tendencia

**Decisión (Kris, 28–29/10/2026, plan 3.52).** **Continuación** = rompimiento con consecución hacia un **espacio nuevo**:
más allá del objetivo no hay ninguna zona activa nacida desde la apertura de Nueva York. **Reingreso** = hacia una **zona
ya cotizada** en el día, con el camino libre; nace de un rompimiento que falla (forma a) o de un **cambio de tendencia**
(forma b: el mercado frena, deja una zona que no rompe, deja la contraria y la rompe con consecución). La forma b no pide
la fluidez de `R-40` y se opera en día de Fed. La zona a la que ir tiene que haber nacido desde la apertura: una de
premercado no cuenta. Y `BLOQUE_DESDE` (D-045) pasa a **todos los días**, contra lo que se decidió el 22/10.

**Motivo.** El 28/10 (Fed) Kris vio un reingreso alcista a las 8:54 que el motor llamaba Continuación y descartaba por el
día de Fed: *«no es continuación, porque el camino no está libre, es una zona ya cotizada»*. Al revisar el 8/09 apareció
un soporte que salía inactivo solo porque ese día se leía sin el bloque.

**Medido antes de cambiar nada**, en copias aparte sobre 81 días. La primera versión (cualquier zona más allá, también de
premercado) cambiaba 8 operaciones y perdía 100 puntos; con la zona nacida desde la apertura y el bloque en todos los
días cambian 4 (28/10, 8/10, 8/09, 31/07), revisadas una a una: de 65 a 66 operaciones, de −144,50 a −172,00.

**Alternativas descartadas.**
- **«Espacio nuevo» = pasar del máximo o mínimo del día:** Kris eligió que no haya zona activa más allá del objetivo.
- **Exigir la fluidez también en la forma b:** *«en un reingreso necesitamos es un cambio de tendencia»*.
- **Contar las zonas de premercado como destino:** *«en ese caso no sería un reingreso, sino una continuación»*.

---

## D-050 — El Coach pasa a Sonnet 5.5, con esfuerzo `medium`

*Sustituye el modelo de D-025 (Opus 5.5, esfuerzo `low`).*

**Decisión (Kris, 27/10/2026).** «No he usado el Coach porque me sale muy caro.» Modelo `claude-sonnet-5-5`, razonamiento
adaptativo, esfuerzo `medium`. Opus 5.5 queda como modo prueba (`?modelo=opus`, no guarda nada).

**Motivo.** Desde D-034 y D-049 lo difícil llega medido —el veredicto, la operación de Kris contra el motor, las velas
exactas—: el Coach explica, no mide, y Sonnet cuesta la mitad ($2 / $10 por millón frente a $4 / $20). `medium` y no
`low`: los días que importan (los que te sales del plan) piden razonar el porqué, y cuesta ~2 céntimos más. No `high`:
más caro y lento sin ganancia clara aquí. Estimado con D-049: ~$0,17–0,19 por día (~$0,34 con Opus; $0,63 hasta hoy).

**Sin `fallbacks` de modelo** ante una negativa de los filtros de seguridad: el Worker no reenvía la cabecera
`anthropic-beta` que exigen, y para un análisis de trading el riesgo es bajo. Una negativa ya se trata (se retira la
pregunta y se avisa). Si apareciera, se añade la cabecera en el Worker.

**Descartado.** Seguir con Opus: el análisis del 27/10 con Opus fue muy bueno, pero Kris no usa el Coach por el coste, y
un Coach que no se usa no aporta nada. La comparación con un mismo día queda posible con `?modelo=opus`.

---

## D-049 — El Coach parte del veredicto del motor y lee solo las reglas del día

*Cierra la «C» de D-034, antes de lo previsto: D-047 ya hizo del motor el juez oficial de la disciplina.*

**Decisión (Kris, 27/10/2026).** Tres cambios al Coach, en los días del plan con ficha del motor:
- **Foco por veredicto (A).** El análisis parte del veredicto del día (`veredictoDia`) y se centra en él: «igual» →
  corto, a la ejecución; «otro» / «fuera» → la diferencia con el plan y por qué; «aviso» → por qué no entró; «bien» →
  muy corto. El VEREDICTO del diagnóstico empieza por el del motor y solo lo contradice argumentando uno de sus dos
  agujeros. Lo escriben `focoDelDia` y `veredictoEtapa3`, que usan los dos sitios del formato.
- **Plan ligero (B).** En vez de los cinco documentos (~150.000 caracteres), el índice de las 34 reglas, el texto
  completo solo de las que deciden el día (las de siempre —tamaño, rompimiento, vigencia, orden, una operación, stop y
  objetivo, salidas—, las del setup de Kris y del motor, las que citó el motor y noticia o Fed) y los parámetros: ~50.000
  (33 %). Sin ficha del motor, el plan entero como antes.
- **Casillas sin marcar:** llegan como «sin marcar: no cuenta», no como ✗ (desde D-040 a menudo quedan sin marcar).

**Motivo.** Kris no usaba el Coach desde el 06/10. Desde D-047 el veredicto lo da gratis el motor cada día (octubre: 11
«igual», 7 «otro/fuera», 1 «bien», 1 «aviso»): el Coach aporta donde el motor no llega —por qué te saliste, qué viste,
el error psicológico—, y no necesita releer las 34 reglas para juzgar lo que ya está medido. Estimado: el análisis de
~$0,49 a ~$0,26 con Opus (~$0,13 con Sonnet); el día completo, de ~$0,63 a ~$0,34.

**Descartado.** Esperar semanas de «motor y Coach coinciden» antes de B (la condición de D-034): el Coach no se usaba,
así que nunca se iba a medir, y D-047 ya dio al motor la última palabra. Quitar también los «Por qué» de las reglas del
día: son lo que le deja explicar la regla en los días en que te sales.

---

## D-048 — El registro del día se queda en lo que se usa: setup, análisis, errores

**Decisión (Kris, 27/10/2026).** Ni Telegram ni el Diario preguntan ya **la corrida** (número y velas), **el contexto
de mercado**, **las zonas en contra**, **la emoción al llegar**, **la confianza en la entrada** ni **la emoción al
cierre**. Telegram queda en ¿operaste? → setup → análisis. El Coach deja de recibirlas en los días del plan (los de la
etapa 1 las siguen viendo), y el comparador Chaumer deja de enseñar la confianza. **Lo registrado se queda** en
`sesiones` y `diagnosticos_diarios`; ni el Diario ni el bot mandan esas columnas, ni en null, para no borrarlo.

**Motivo.** Revisadas una a una con los 23 días del plan (24/09–27/10):
- **Corrida y zonas en contra:** no las leía nadie. Lo que el plan pide (corrida fluida, objetivo libre de zonas) lo
  juzga el motor con las velas. Zonas en contra: «No» los 24 días, y Telegram guardaba «No» aunque no se contestara.
- **Contexto de mercado:** el Coach lo leía y era el sesgo que D-035 sacó («origen sí, sesgo no»); «Mixto» 14 de 20.
- **Emoción al llegar:** «Tranquilo» 12 de 15. **Al cierre:** repetía el resultado («Confiado» los días verdes).
  **Confianza:** 3 estrellas 13 de 20 y anotada después del trade, teñida por el resultado. El Coach las mencionó en
  3 días, el último el 06/10.
- Lo psicológico que sí cuenta ya tiene su sitio: los **errores psicológicos** del diagnóstico (Duda, Miedo, Afán…),
  que se anotan cuando pasan y cuentan en la disciplina.

**Alternativas descartadas.**
- **Conservar la confianza:** solo valdría anotada antes de que se resuelva el trade; Kris prefirió quitarla.
- **Borrar las columnas:** guardan feb–oct (110 días con corrida); un estudio futuro por número de corrida lo contaría
  el motor (`tasks/backlog.md`).

---

## D-047 — Desde el 01/10 la disciplina pregunta «¿era ese el trade del plan?» y responde el motor

*Sustituida su medida por D-052 (10/11/2026): la pregunta pasa a ser «¿tu trade cumplía las reglas?».*

**Decisión (Kris, 23/10/2026).** En la etapa 2, desde el **01/10/2026**, la disciplina cuenta **días** por su veredicto, no
ítems: `igual` (operó lo que marcaba el motor) y `bien` (ninguno operó) a favor; `fuera` (el motor no operaba) y `otro`
(operaba otra cosa) en contra. **Los días en que el plan operó y Kris no son un aviso**: se enseñan y no cuentan. La
ejecución (entrada a ±5 pts, contratos con el stop del plan), las alarmas (las automáticas de siempre) y la lectura (la
casilla frente al motor) se ven aparte y **no forman el porcentaje**. Del 24/09 al 30/09, la medida de las 9 reglas.
Pantalla: la **OPCIÓN A** del boceto (*«soy más visual: estilo dashboard»*).

**Motivo.** Octubre daba **98 %** con **10 de 16** días siguiendo el plan: las automáticas son el perímetro (MNQ, ventana,
una operación…) y se cumplen operando fuera del plan; las dos casillas coincidían con el motor en 7 de 15 días (el 07/10 y
el 15/10 Kris marcó ✓ el punto de referencia en trades que el motor descartó por el punto de referencia). Y el riesgo se
medía con el MAE: el 08/10, 4 contratos donde cabían 2, salía cumplido. `ficha.tu_operacion` (D-034) ya decía, trade a
trade, si coincidía con el motor.

**No mira el resultado.** El 07/10 y el 15/10 Kris ganó saltándose el plan; con la medida en dinero esos días serían
buenos. En este tramo el plan va en negativo, así que medir «el coste de la indisciplina» en dólares premiaría saltárselo.

**Alternativas descartadas.**
- **Una etapa 3:** el Coach y el catálogo preguntan por `etapa === 2` en varios sitios y la etapa 2 solo la escribe
  `sincronizar.mjs`. Es una fecha dentro de la 2 (`PLAN_MOTOR_DESDE`), como `RIESGO_MAX_DESDE`.
- **Recalcular desde el 24/09:** Kris eligió el 01/10.
- **Que los días perdidos cuenten como fallo:** Kris, como aviso.
- **Guardar el veredicto:** se calcula; si se corrige el motor, las fichas y `tu_operacion` se rehacen y el número también.

Diseño: `docs/disenos/2026-10-23-disciplina-plan.md`.

---

## D-046 — El reingreso no tiene plazo de velas: vale mientras la zona esté viva y tenga espacio de recorrido

**Decisión (Kris, 22/10/2026, plan 3.51).** Se quita *«el reingreso es inmediato o no es»* (27/08/2026): pasar del extremo
de la vela de consecución ya no cierra la ventana. El reingreso puede llegar en cualquier vela mientras la zona esté viva,
siempre que tenga espacio de recorrido: riesgo dentro de `STOP_MAX`, ninguna zona activa ni punto de referencia vivo entre
la entrada y el objetivo, y una zona a la que ir. **Aplica a todos los días**, no desde una fecha.

**Motivo.** El 22/10 la vela de las 9:00 pasó 2,5 puntos del extremo de la consecución y después atravesó la resistencia
entera; la de las 9:01 dio la consecución. Para Kris era un reingreso válido (él lo operó) y el motor no lo veía: operó una
Continuación alcista una vela después (−53,25).

**Medido antes de cambiar nada**, en una copia aparte sobre 76 días: cambia la operación de 4 (22/10, 20/08, 29/07, 9/07),
de 59 a 61 operaciones y de −107,75 a −97,00. Kris los revisó uno a uno en imágenes. El 9/07 cambia sin que el reingreso se
llene: su orden va primero y la Continuación entra una vela después (Kris: *«c, pero nunca la llenó»*).

**Alternativas descartadas.**
- **Un límite de velas:** Kris: *«mientras la zona esté viva, sin límite de velas»*.
- **Desde una fecha, como D-044 y D-045:** los cuatro días que cambian se revisaron y se dieron por buenos.
- **Que un reingreso a la espera de su consecución no tape una Continuación:** Kris eligió que la orden del reingreso va
  primero.

---

## D-045 — La apéndice forma bloque con su zona; tras un traspaso la zona nueva no estira la vieja

**Decisión (Kris, validado con Alfredo, 22/10/2026, plan 3.50).** Solo es **apéndice** la zona que nace de un rompimiento
**sin** consecución, y forma un **bloque** con su zona: se entra rompiendo la apéndice, y se superan y mueren juntas por los
bordes exteriores; el rompimiento que la creó se cierra. La zona que deja una estructura nueva **tras** rompimiento y
consecución es normal e independiente: si toca la zona ya traspasada, no la estira, nace aparte recortada en su borde.
**Desde el 22/10/2026** (`BLOQUE_DESDE`). Diseño: `docs/disenos/2026-10-21-zona-apendice-bloque.md`.

**Motivo.** El 21/10 la vela de las 8:40 traspasó el soporte de las 8:34 y se dio la vuelta: el motor estiraba ese soporte y
lo mataba con un traspaso que para Kris no era de esa zona. Y entrar en una zona con su apéndice en contra es, en palabras
de Kris, *«incorrecto»*.

**Medido antes de cambiar nada**, en una copia aparte sobre 76 días: cambian las zonas de 39 y la operación de uno (31/07,
+72,00 → +61,25). Kris lo revisó en imágenes antes de aprobarlo.

**Alternativas descartadas.**
- **Contar el bloque también para las zonas nacidas tras la consecución:** era lo que se planteó el 21/10 y no cuadraba con
  los casos dibujados; Alfredo lo aclaró: esa zona no es apéndice.
- **Aplicarlo a todo el histórico:** Kris no quiere rectificar días cerrados (como en D-044).

---

## D-044 — Una vela puede ser dos puntos de la marcación, desde el 21/10/2026, en todo a la vez

**Decisión (Kris, 21/10/2026, plan 3.49).** Si una vela pasa de los dos extremos de la anterior, puede cerrar un
movimiento y abrir el siguiente: la marcación baja a su mínimo y sube a su máximo, o al revés. Cambia **a la vez** el
plan (`R-05`, `R-06`, `R-09`), el motor (`lector.py`), el del bot (`MotorChaumer.cs`) y el indicador del gráfico
operativo (`MarcacionChaumer`), **desde el 21/10/2026** (`VUELTA_EN_VELA_DESDE`): los días anteriores se leen como se
leyeron. Diseño: `docs/disenos/2026-10-21-vuelta-en-la-vela.md`.

**Motivo.** La vela de las 08:40 del 21/10 bajó primero bajo el mínimo de la anterior y después superó su máximo; la
marcación bajó al mínimo y perdió el pico. El color ya acertaba el orden: lo que faltaba era dejar dar la segunda
vuelta. Medido: 166 velas así en 34 días, todos los días.

**El orden.** El motor y el bot, por el color (azul o sin cuerpo, primero el mínimo), porque el motor de Python no ve
ticks y el sello no podría comprobar un bot que los usara. El indicador, por los **ticks en vivo** (guarda el orden en
`Documentos\NinjaTrader 8\marcacion-chaumer\AAAA-MM-DD.txt`) y, sin ellos, por el color.

**Alternativas descartadas.**
- **Solo en el indicador** (opción A): la línea de Kris en vivo tendría puntos y zonas que el motor, el bot y el
  backtesting no tienen. Kris: *«la idea es que quede todo bien»*.
- **Sin fecha, para todo el histórico:** cambiar `lector.py` hace que la cadena rehaga los últimos días; sin la fecha
  se habrían rectificado días ya cerrados, que Kris no quiso.

---

## D-043 — «Reglas»: el plan de la jornada como mapa; las páginas de cada paso, solo para Kris

**Decisión (Kris, 20/10/2026).** El portal tiene **«Reglas»** (`/plan`): los 8 pasos de la jornada alrededor de un
núcleo, como el mapa; al entrar en un paso, sus apartados en orden con su gráfico; al pulsar uno, el apartado
**completo**. Las 8 páginas de cada paso siguen existiendo, idénticas, pero **salen del menú de todos menos el
de Kris** (`oculto`, D-042), para que él compare. El mapa de las 7 piezas sigue como «Mapa», oculto. Diseño:
`docs/disenos/2026-10-20-reglas-plan-jornada.md`.

**Motivo.** El plan se entiende mejor como recorrido del día que como lista de páginas, y Kris quería la estética
del mapa. Lo innegociable era no perder nada: cada apartado explica con texto y gráficos.

**Cómo se garantiza que no se pierde nada.** El contenido de los 37 apartados vive **una sola vez**, en
`src/contenido/plan/<paso>/<apartado>.astro`, y lo usan las dos vistas. Comprobado al hacerlo: el HTML publicado
de las 8 páginas quedó idéntico, y las 37 láminas tienen el mismo texto y los mismos 32 gráficos que su página.
**Para corregir un apartado se edita su componente**, y cambia en las dos vistas.

**De paso:** la R-13, la única regla que no citaba ningún apartado, se cita en «Cuando no llega la consecución».

**Alternativas descartadas.**
- **Copiar el contenido a la página nueva:** se desincroniza a la primera corrección.
- **Que el mapa lleve a la página de cada paso:** Kris pidió que no fuera otra página.
- **Al entrar en un paso, enseñar sus reglas en vez de sus apartados:** se pierde el orden del día.

---

## D-042 — El portal oculta cuatro secciones del menú, salvo en el navegador de Kris

**Decisión (Kris, 20/10/2026).** **Mapa** (antes «Las reglas»), **Casos reales**, **Checklist diaria** y
**Observaciones** salen del menú del portal. Kris los sigue viendo en su navegador: abre el portal una vez con
`?todo` al final de la dirección y ese navegador queda marcado (`localStorage`, clave `portal-ver-todo`);
`?normal` lo desmarca. Se hace en `Marco.astro` con `oculto: true` en el ítem.

**Lo que se acepta a sabiendas.** **Ocultar no es cerrar:** las cuatro páginas siguen abiertas para quien tenga
la dirección, el texto de las reglas sigue enlazando a cada regla, y el bloque del mapa de la portada se queda
(Kris lo pidió así). Si algún día hay que impedir la entrada, la vía es Cloudflare Access sobre esas rutas
(`chaumer/04_Web/DESPLIEGUE.md`, «Si algún día hay que cerrar la puerta»).

**Alternativas descartadas.**
- **Un grupo plegado «Más»**: Alfredo también lo vería.
- **Cloudflare Access ya**: cierra de verdad, pero obliga a iniciar sesión y el portal es de entrada libre.

---

## D-041 — El portal enseña la operativa real de la cuenta principal

**Decisión (Kris, 20/10/2026).** El portal tiene una página nueva, **Operativa diaria**, encima de Backtesting, con
los trades de la cuenta principal del Journal (`objetivos.cuenta_principal`) **a partir del 21/10/2026**, con todo:
P&L, setup, el análisis del día y su gráfico. Sin valor inicial: la curva arranca en $0. Diseño:
`docs/disenos/2026-10-20-operativa-diaria-portal.md`.

**Motivo.** Que Alfredo vea cómo se está aplicando su plan día a día, con la misma página que ya conoce del
backtesting. Lo anterior al 21/10 no sale: era otra etapa y mezclaría dos métodos en una misma curva.

**Lo que se acepta a sabiendas.** El portal es de entrada libre (02/09/2026): **cualquiera con la dirección** ve
los trades, el P&L y las notas del día. Kris lo aceptó explícitamente («sí, muéstralo todo»). Y como la página
sigue a la cuenta principal, **el día que pase a `334118` (D-039) enseñará la cuenta real** sin tocar nada.

**Cómo.** Una vista `portal_op_jornadas` con la misma forma que `portal_bt_jornadas`, leída con la misma llave
de `portal_lector` (ningún secreto nuevo); la página reutiliza el componente de Backtesting (`Bitacora.astro`).

**Alternativas descartadas.**
- **Ocultar las observaciones**: se ofreció, y Kris prefirió enseñarlo todo.
- **Mostrar desde febrero**: mezclaba la etapa 1 con el plan de Chaumer.

---

## D-040 — Se archiva el AddOn ChecklistChaumer; las noticias rojas se guardan desde el Diario

**Decisión (Kris, 19/10/2026).** El AddOn `ChecklistChaumer` de NinjaTrader se **archiva**: pasa a
`NinjaTrader/archivo/` y deja de instalarse. El código se conserva, no se borra. Las **noticias rojas**, lo
único suyo que se seguía necesitando, se guardan desde **Sesión → Diario → Noticias rojas**, con el botón
**«Guardar noticias»**, que las escribe al momento, sin enviar el Diario. Diseño:
`docs/disenos/2026-10-19-noticias-sin-addon.md`.

**Motivo.** En la etapa 2 solo quedaban dos reglas para marcar a mano (`p2_corrida_fluida` y
`p2_punto_referencia`), y Kris ya las tiene interiorizadas: marcarlas no aportaba. El GO
(`sesiones.checklist_go_at`) no lo lee nadie, porque el bot tiene `exigir_go = false`. Las noticias, en cambio,
sí hacen falta **antes de la apertura**: el bot las lee al armarse y la cadena de las 10:32 las copia para el
motor (R-35). Por eso el Diario necesitaba guardarlas al instante y no solo al final de la sesión.

**Qué cambia.**
- Las 2 reglas manuales, si no se marcan en el Diario, quedan sin fila, y sin fila son N/A (D-013): la
  disciplina de la etapa 2 se mide con las reglas automáticas.
- `DB.saveNoticias` ya no borra todo para volver a insertar: hace upsert por (fecha, hora) y luego borra solo
  las que se quitaron, para que el bot nunca lea la tabla vacía a medias. Dos noticias a la misma hora se
  funden en una fila con « / », como hacía el AddOn.
- La fila del día en `sesiones` la crea el botón (`DB.asegurarSesion`) sin `registrada_at`: guardar noticias
  no cuenta como registrar el día ni abre el candado del motor.

**Alternativas descartadas.**
- **Un comando en el bot de Telegram** (`/noticia 07:30 CPI`): es más cómodo desde el celular, pero es código
  nuevo en el Worker. Queda para más adelante si el Diario se queda corto.
- **Un AddOn reducido, solo de noticias**: era seguir dependiendo de NinjaTrader para algo que no es de
  NinjaTrader.

---

## D-039 — La cuenta real está configurada, pero la principal sigue siendo Sim101

**Decisión (Kris, 12/10/2026).** La cuenta real de NinjaTrader (se llama `334118`, no `APEX-…`) ya está
conectada, con arranque automático, pero **`objetivos.cuenta_principal` se queda en `Sim101`** mientras Kris
opere solo simulación. Se pasa a `334118` **el día que empiece a operar la real**. Cierra la revisión que D-016
dejaba pendiente «cuando se abra la cuenta real».

**Motivo.** El ruteo del export manda al Journal **solo** la cuenta principal (y las `PA-*`). Con `334118` como
principal y operando solo en `Sim101`, los trades de simulación caerían en `apex_trades`; como `Sim101` no está
dada de alta en el Apex Tracker, **no se verían en ninguna pantalla**: sin P&L, Calendario, Coach ni Telegram.

**Cómo se cambia.** Otros → Datos → cuenta principal. El indicador la relee cada 5 minutos: sin recompilar y sin
reiniciar. Los trades que ya estén en `apex_trades` de ese periodo **no se mueven solos**.

**Qué hay que tener puesto en el indicador.** `SupabaseAutoExport` con **«Registrar todas» en OFF** y las dos
cuentas en sus slots (`Sim101` y `334118`): con «todas» en ON la simulación se excluye (D-016). Si la real se
operara por error con la principal en `Sim101`, el trade se guarda en `apex_trades` y se puede recuperar.

**Alternativa descartada.** Poner `334118` como principal desde ya, por coherencia. El Journal mide **proceso** y
hoy el proceso está en la simulación: dejaría de ver todo lo que Kris opera.

---

## D-038 — Se construye el bot: el motor opera en NinjaTrader, y todo cambia junto

**Decisión (Kris, 06/10/2026).** Se construye `BotChaumer`, una estrategia de NinjaTrader que opera el plan tal como
lo marca el motor, **sin esperar** a saber si el motor gana: se valida en una cuenta de simulación `SimBot` en vivo y
sobre el pasado con el Strategy Analyzer y el Market Replay. Se levanta para el bot la regla *«los scripts de
05_Backtesting son de auditoría, nunca de operación»*: los scripts siguen siendo de auditoría y el único código
operativo es el bot, que solo opera las cuentas de su lista blanca. Condición de Kris: **un cambio de regla aprobado
llega a todo —motor, bot, cadena— o a nada.** Dentro del diseño aprobado: el bot pone stop y objetivo exactos al
llenarse (en vez de la ATM `K1` y el ajuste a mano) y en `SimBot` opera sin exigir el GO del checklist, anotando si
lo hubo. Diseño: `docs/disenos/2026-10-06-bot-chaumer.md`.

**Motivo.** Medir el plan en vivo, con órdenes reales de simulación, cada día y sin que dependa de que Kris marque.
La sincronía es la condición para que lo que mida el bot sea el plan y no una versión vieja de él.

**Cómo se sostiene la sincronía.** Los números del plan, en un solo sitio (`PARAMETROS.md` → `parametros` de
`reglas.json`, que leen los dos motores); la lógica, en `lector.py` y su traducción literal `MotorChaumer.cs`, atadas
por una prueba vela a vela con 0 diferencias y un sello (la huella de `lector.py`) que el hook de git y el propio bot
comprueban: con el sello viejo, el bot no opera.

**Comprobado antes de decidir.** El motor corrido vela a vela, como en vivo, decide exactamente lo mismo que con el
día entero: 33 días, 1.463 velas, 0 diferencias. No ve el futuro.

**Alternativas descartadas.** Esperar a medir el motor sobre un año antes de construir (lo que se propuso primero):
Kris prefiere medir con el bot. Llamar al motor de Python desde NinjaTrader: un proceso externo en el camino de las
órdenes. Un solo motor en C# que use también la cadena: obliga a rehacer gráficos, fichas y la regresión, que
funcionan.

---

## D-037 — La marcación en tiempo real es una copia literal del motor, y se prueba contra él

**Decisión (Kris, 05/10/2026).** El indicador `MarcacionChaumer` dibuja el zigzag blanco con una traducción
**literal** de `lector.leer_sesion` (`piv`), sin reinterpretar nada. Su pieza de cálculo no depende de
NinjaTrader, para poder compararla con el motor de Python con los mismos datos. Una nueva versión se entrega solo
si da los mismos vértices que el motor en todos los días con datos.

**Motivo.** La línea blanca es lo que Kris compara con su marcación manual y con los gráficos del backtesting: si
el indicador y el motor discrepan, no hay forma de saber cuál tiene razón. Con la copia exacta y la prueba, una
diferencia es siempre un fallo del indicador, nunca una segunda lectura de la regla.

**Coste asumido.** Hay **dos copias de la misma regla** (el motor en Python y el indicador en C#). Si cambia una
regla de corrida o de retroceso en el plan, hay que cambiar las dos y repetir la comparación.

**Alternativas descartadas.** Llamar al motor desde el indicador: el motor trabaja con archivos y el indicador
necesita calcular al cierre de cada vela, dentro de NinjaTrader. Una versión "propia" más sencilla del zigzag:
abre la puerta a que marque distinto del backtesting.

**Reglas de fin y de inicio.** Empieza con la vela de apertura de Nueva York, nunca con una hora fija (el 1 de
noviembre la hora de Colombia cambia respecto a la de Nueva York). Termina cuando la **cuenta vigilada** vuelve a
plano tras operar —la cuenta se elige en las propiedades—, o a las 120 velas si no hay operación. Solo dibuja hoy.

---

## D-036 — Marcar la última regla manual es el GO: no hay botón

**Decisión (Kris, 30/09/2026).** En el AddOn del checklist, con una sola regla manual por setup, «al colocar el
check de la única regla manual ya daría el go». Al marcarla se sella `checklist_go_at` y la barra de abajo
muestra «✓ VISTO BUENO PARA OPERAR». Esa barra ya no es un botón: sigue a las casillas y desmarcar la devuelve a
pendiente. La hora ya sellada en BD **no se borra** al desmarcar.

**Motivo.** Las reglas automáticas dejaron de pintarse, así que el botón pedía un clic extra sin que quedara nada
por confirmar, y su contador («faltan 8 de 8») contaba reglas que ya no se ven.

**Sellar solo por una marca hecha a mano.** El poll de 5 s también cambia casillas (las trae de BD) y no puede
dar el GO: si lo diera, una casilla vieja en BD sellaría el visto bueno de un día nuevo.

**Alternativas descartadas.** Mantener el botón (clic de más). Borrar `checklist_go_at` al desmarcar: perdería la
hora del primer visto bueno, que es el dato que importa.

**Nota.** La captura de zonas naranjas en el AddOn, que D-035 dejaba «para otra sesión», se quitó el 05/10; su
lugar lo ocupa una tabla fija de contratos según el stop.

---

## D-035 — En los días del plan, el Coach lee el día solo como lo lee el plan

**Decisión (Kris, 03/10/2026).** «El contexto viejo ya no me sirve, solo nos vamos a centrar en el nuevo plan
Chaumer.» En los días de la etapa 2 el Coach deja de recibir y de escribir el contexto de antes del plan
(sesgo por el rango overnight, máximo y mínimo de ayer, deriva nocturna, líneas verde y roja). El Contexto se
escribe como lo lee el plan: **vela de apertura, zonas de premercado vigentes y noticia**. El desplegable
«Referencias del día» enseña solo las noticias. Los días de la etapa 1 no cambian.
**05/10 (Kris):** fuera también las **zonas naranjas** que marcaba a mano —«eso ya no lo veo con el nuevo plan»—;
las zonas de premercado del plan son las de las velas sobre el umbral de volumen, y las da el motor. Su captura
en el AddOn de NinjaTrader se quita en otra sesión.
**27/10 (Kris):** fuera también el **contexto de mercado** (Alcista fuerte … Bajista fuerte), que el Coach seguía
recibiendo: era el mismo sesgo por otra puerta. Ni Telegram ni el Diario lo piden ya, igual que la corrida y las
zonas en contra (esas las comprueba el motor); lo registrado se queda en `sesiones`.

**Motivo.** El Coach mezclaba dos lecturas en la misma frase (24/09: «día rotacional» y «la vela de las 08:31
declaró el día bajista»), y el plan dice que es la única fuente de reglas, sin análisis técnico genérico.

---

## D-034 — El motor mide, el Coach juzga

**Decisión (Kris, 02/10/2026).** El plan vivía en tres traducciones que no se hablaban: el texto (que lee el
Coach y mide a ojo sobre la imagen), el motor (que mide exacto con las velas, gratis, en el PC de Kris) y las
reglas del checklist. Se unen así, por pasos:
- **B (hecho):** el Coach recibe lo que ya existía: las noticias de `sesion_noticias` (leía una columna vacía) y
  las ~120 velas de la ventana de `motor_fichas`.
- **A (hecho):** el puente mide **la operación de Kris** con el mismo motor (`scripts/cadena/medir.py`) y la
  guarda en `ficha.tu_operacion`: si coincide con la del motor, las diferencias de entrada/stop/objetivo/riesgo,
  el stop máximo, si el objetivo cruza una zona vigente, la noticia y lo que anotó el motor justo antes. El stop
  y el objetivo de Kris se deducen de la salida y del 1:1; con salida a mano, «no se puede saber».
- **C (después):** que la IA deje de releer el plan entero (~$0,15 por día en vez de ~$0,46) solo cuando A haya
  demostrado durante semanas que motor y Coach coinciden.

**Motivo.** Medir dos veces, y la medición cara era la peor: el 24/09 el Coach pidió a Kris «el mínimo exacto
de la vela de las 08:43» mientras el motor lo tenía. Con A sale lo que nadie había visto: el 9/09 Kris hizo la
misma operación que el motor con el stop **35,25 pts más corto** — a él le saltó el stop y al motor, con el
del plan, le dio objetivo.

**Reglas que no se rompen.** `medir.py` **no añade metodología** (chaumer/CLAUDE.md, regla 1): solo usa los
filtros que el motor aplica a su propia operación (`_libre`, `STOP_MAX`, `_noticia`) y sus eventos. No toca
`lector.py`. Va bajo el candado de la ficha. Un paso ligero del puente (`medir_pendientes`) la pone al día sin
redibujar ni subir el gráfico, cuando faltan o cambian los trades.

**Descartado.** Calcularlo en la app (una cuarta traducción del motor, en JavaScript). **D:** sacar la cadena a
la nube — NinjaTrader tiene que estar abierto igual para sacar las velas, así que no gana nada en lo importante.

---

## D-033 — El Coach baja de coste: caché de 5 min con toque, guardado automático y prompt sin repetidos

*Sustituye en parte a D-025: la caché ya no es de 1 h y el historial son 20 días, no 60.*

**Decisión (Kris, 02/10/2026).** Kris dejó de usar el Coach por el coste: del 24/09 al 2/10 operó 6 días y
solo uno tiene diagnóstico guardado. Se aplica todo lo que abarata **sin tocar lo que el Coach sabe**:
- **Caché de 5 min en vez de 1 h, con «toque».** Escribir la caché cuesta 1,25× la entrada con 5 min y 2×
  con 1 h: con ~88.000 tokens, **$0,44 frente a $0,70 cada día**. Para que las pausas no la maten, mientras
  el Coach está abierto se reenvía la última petición con `max_tokens: 0` cada 4 min (una lectura, ~$0,02),
  hasta 15 min sin actividad. Un toque que llega tarde (pestaña dormida) no se envía: escribiría la caché
  entera para nada.
- **Guardado automático** tras el análisis, cada mensaje y el diagnóstico. Los **errores** siguen esperando
  a Kris («Guardar errores»): cuentan en la disciplina. El 1/10 se hizo el análisis dos veces —móvil y PC— y
  no se guardó ninguno: **$1,83 sin nada en la BD**.
- **Volver a la pestaña no recarga** el mismo día si hay sesión en marcha (antes la vaciaba).
- **Sin repetidos:** con el plan delante, el bloque del día ya no copia sus reglas (~4.500 tokens); el
  historial pasa de 60 a 20 resúmenes (~4.000), porque lo que se repite ya lo recoge «patrones».
- Rehacer el análisis de un día que ya lo tiene **pide confirmación**.

**Motivo.** El 75 % del coste diario era escribir la caché del prefijo, y se pagaba entero cada día porque
la de 1 h nunca llega viva al día siguiente. Estimado: ~$0,96 → ~$0,67 por día (~$19 → ~$13 al mes).

**Descartado.** Quitar los «Por qué» del plan (~15.000 tokens) o el glosario (~11.000): ahorran poco y
quitan justo lo que le deja explicar el porqué de cada regla. Análisis por lotes (la mitad de precio, pero
tarda de minutos a horas). Reducir la gráfica (un céntimo al día). **Pendiente:** comparar Sonnet 5.5 con
Opus 5.5 sobre un mismo día (cuesta la mitad en todo); lo decide Kris viendo los dos.

---

## D-032 — El Calendario se lee en puntos; el P&L de Chaumer y Claude se calcula

**Decisión (Kris, 29/09/2026).** Los cuatro calendarios —Mío, Chaumer, Claude y el
backtesting manual— muestran **puntos** como cifra principal y el P&L debajo. Incluye el
calendario de siempre: celdas, semanas, total del mes, la tarjeta *Puntos netos* y la curva.

- **Mío:** puntos por **precio**, trade a trade (`puntosDeTrade`, `db.js`); P&L el real.
- **Chaumer y Claude:** solo registran puntos. Su P&L se **calcula** con los datos de inicio
  del backtesting (`bt_cabecera`: hoy 1 MNQ, $2/punto, $1,02 de comisión) y se marca *calc.*
  Si Kris cambia esos datos en Otros → Backtesting, cambian estos P&L.
- **Manual:** el P&L guardado, congelado. No se recalcula.

**Motivo.** Es la única unidad que las cuatro fuentes comparten sin inventar nada, y es la
medida de riesgo del proyecto (D-005). Para comparar el mismo mes contra Chaumer y el motor,
el dinero no sirve: depende de cuántos contratos puso cada uno.

**Lo que hay que saber al leerlo.** Los puntos **no se multiplican por contratos**, así que un
mes puede ir en negativo en puntos y en positivo en dinero. Septiembre de 2026: **−14,5 pts y
+$43,88**, porque los trades ganadores llevaron más contratos. Por eso los dos números se ven
siempre juntos.

**Alternativas descartadas:**
- *Cada calendario en su unidad* ($ en Mío y el manual, puntos en los otros): no se podían
  comparar entre sí en la curva ni en los cuadros.
- *Interruptor $ / pts:* un control más para la misma decisión, que Kris ya tomó.

**Matiz (30/09/2026).** Dentro de cada calendario, la primera tarjeta y el total del mes muestran
el **P&L en grande y los puntos debajo**: Kris lo prefirió al usarlo. La pantalla principal, las
celdas, las semanas y la curva siguen en puntos. Las dos cifras se siguen viendo siempre juntas.

**Segundo matiz (30/09/2026, más tarde).** **Mi calendario vuelve entero a P&L**, como estaba antes de
D-032: celdas, semanas, total, tarjeta, curva y recuadro. Kris: «en mi calendario no me interesan los
puntos». Los puntos de Mío se ven **solo en la pantalla de los cuatro calendarios**, que es donde se
compara. Chaumer, Claude y el manual siguen como en el matiz anterior. Los puntos se muestran
**redondeados al entero** en todos los calendarios.

Diseño: `docs/disenos/2026-09-29-cuatro-calendarios.md`.

---

## D-031 — El portal no consulta `prefers-reduced-motion`

**Decisión (Kris, 29/09/2026).** El portal se anima **siempre**, sin preguntar al sistema
operativo. Se quitaron todas las consultas de la media query: la regla general de `base.css`, la
de la cinta del banner, la de las tarjetas de la portada, la del revelado en `Marco.astro` y la
del mapa.

**Motivo.** El Windows de Kris pedía movimiento reducido —medido en su máquina: `matchMedia
('(prefers-reduced-motion: reduce)').matches` daba `true`— y el portal se veía **congelado** en
Chrome y en Edge: la cinta de precios parada, el mapa sin animación. En el iPhone, que no tiene la
preferencia activada, todo se movía. El interruptor de Windows no aparecía donde debería
(`VisualFXSetting = 3`, personalizado), y Kris pidió resolverlo en el portal.

**Referencia.** La página que sirvió de guía para el mapa
(`musar-skill-tree-navigator.vercel.app`) tampoco la consulta: cero apariciones en sus 16 archivos
CSS y sus 7 de JavaScript.

**Lo que se pierde, dicho claro.** Quien tenga esa preferencia activada por necesidad —el
movimiento puede provocar mareo real— ya no tiene forma de apagar la animación del portal. Se le
advirtió antes de hacerlo y lo confirmó. Alfredo también entra al portal.

**Alternativas descartadas:**
- *Dejarlo como estaba* y que Kris encendiera el interruptor de Windows: no lo encontraba, y era
  su portal.
- *Punto medio* (apagar solo el movimiento grande y ambiental, mantener los cambios cortos de
  estado): se le ofreció y eligió el comportamiento completo.

**Lo que SÍ se conserva:** `?sin-movimiento`. Deja el mapa en su estado final y estable, y es lo
que usa `npm run verificar` (`scripts/vista.mjs` lo añade al visitar `/mapa`) para que sus
capturas sean reproducibles. Sin eso, el vigilante mediría un fotograma distinto en cada pasada.

---

## D-030 — En `chaumer/` no nacen documentos; lo que ya no vale se archiva

**Decisión (Kris, 29/09/2026).** `chaumer/` se queda con lo que de verdad se usa: el plan, las imágenes que
publica el portal, el portal y las Sesiones. **No se crean documentos nuevos allí**: cada cosa va a su sitio del
Journal (tabla en `chaumer/CLAUDE.md`). Lo que ya no describe el proyecto va a `docs/archivo/chaumer/`, con un
`LEEME` que dice en qué miente cada archivo.
- Archivados: `FASES`, `ESTADO_FASE_2`, `DISENO_PORTAL`, `DIAGNOSTICO_PORTAL`, `CAMBIO_IRI_A_CONTINUACION`,
  `DISENO_COACH` y `chaumer/_Historia/` (que hasta hoy solo estaba en disco). Antes, sus 4 pendientes vivos
  pasaron a `tasks/current.md` y sus 3 reglas vivas al `CLAUDE.md` del portal.
- `DESPLIEGUE.md`, reescrito: decía que el portal se subía a mano y que el código era privado.
- `DISENO_BACKTESTING` pasa a `docs/disenos/2026-09-09-bitacora-backtesting.md`.
- Borrados (git los conserva): 28 imágenes de trabajo, 9 imágenes que no enseñaba ninguna página, los textos
  del portal (Kris: ya no se usan) y sus dos scripts, un script de un solo uso y tres archivos sueltos.
- La materia prima (transcripciones de Chaumer) va al archivo **en disco, fuera de git**: es de terceros y el
  repositorio es público.

**Motivo.** Hasta el 25/09 Cowork y Claude Code se comunicaban escribiéndose documentos, y cuando Cowork
desapareció (D-028) se quedaron; sin una regla de dónde va cada cosa, cada chat abría el suyo. El estado estaba en
cinco sitios, había documentos que mentían, y 4 pendientes solo existían en un archivo de seguimiento que ya
nadie leía.

**Alternativas descartadas.** Reorganizar también `01_Plan/`: cada archivo del plan es un cambio que necesita el
sí de Kris, y el portal, el Coach y los scripts leen esos nombres. No es donde estaba el desorden.

**Diseño:** `docs/disenos/2026-09-28-orden-chaumer.md`.

---

## D-029 — «Test ciego» pasa a llamarse Sesiones, y `05_Backtesting` se queda en dos carpetas

**Decisión (Kris, 28/09/2026).** Las sesiones de julio y las del test ciego de septiembre son lo mismo:
días marcados vela a vela con el plan. Desde hoy se llaman **Sesiones**, en el portal, en el plan (3.34) y
en el código.
- **El portal** las enseña en una sola pestaña, con la misma tarjeta: la fecha arriba, el gráfico, el
  resultado con su color y los **puntos** (no la hora de salida), y el setup en un solo color.
- **`05_Backtesting/`** tiene dos carpetas y nada más: `kris/` (su backtesting a mano, imágenes fuera de
  git) y `claude/` (un `AAAA-MM-DD.png` por día con su `.json`, más `protocolo/` y `motor/`, que incluye
  los datos). El motor dibuja el gráfico del día ahí, en vez de en AppData.
- **El gráfico lo dibuja siempre el motor.** El resultado de la tarjeta: el de la tabla del plan si el día
  está en ella; si no, el del `.json` del motor. Julio y septiembre se redibujaron con el motor de hoy y
  dan, los 21 días, lo mismo que las tablas.
- **El hueco declarado `P-29` sigue abierto** con otro nombre, «las sesiones de validación», y dice por
  escrito que las de julio no cuentan para cerrarlo: se marcaron con el operador delante.
- Lo que ya estaba escrito (este archivo, `HISTORIAL.md`, `CIERRE_FASE_1.md`, D-026 y D-028) **conserva
  el nombre de entonces**.

**Motivo.** Siete sitios para lo mismo (`05_01_Operativo`, `05_02`, `test_ciego`, `Back_claude`, `mio`,
el motor suelto, `datos`, más AppData y `02_Assets/galeria/sesiones`) y dos pestañas del portal que
enseñaban lo mismo con tarjetas distintas. Los gráficos viejos, además, ya no decían lo que dice el plan.

**Consecuencias asumidas.**
- Un PNG al día entra en git (~130 KB; ~33 MB al año).
- **Se publican solos, pero solo los días registrados** (decidido el mismo 28/09): al terminar cada pasada,
  `subir_dia.py` hace commit de los gráficos y `.json` nuevos de `claude/` de los días con `registrada_at` y
  push a `main`. Así el candado del motor sigue en pie también en el portal. No sube si la rama no es
  `main`, si GitHub va por delante o si hay commits locales sin subir (serían trabajo retenido de otra
  sesión y se publicarían de paso); lo apunta en el registro y lo reintenta en la siguiente pasada.
- `CadenaDiaria.cs` lleva la ruta nueva como valor por defecto; manda `cadena-diaria.json`, así que
  recompilar en NT8 no es urgente.

**Diseño:** `docs/disenos/2026-09-28-sesiones-y-carpetas.md`.

---

## D-028 — El plan de Chaumer se trabaja desde Claude Code; Cowork deja de existir

**Decisión (Kris, 25/09/2026).** El plan (`chaumer/01_Plan`), el test ciego, `lector.py`/`dia.py` y los
diagramas del método se trabajan desde Claude Code. `01_Plan` deja de ser de solo lectura y pasa a ser
**de escritura con aprobación**:
- Un cambio del plan solo entra con el **sí de Kris, cambio a cambio — erratas incluidas**.
- Va en su propio commit `plan: …`, nunca mezclado con portal o Journal, y sube la versión (`ESTADO.md` y
  la tabla de versiones de `TRADING_PLAN_CHAUMER.md`).
- No está cerrado hasta sincronizarlo: `sincronizar.mjs`, los dos SQL con sus huellas, `npm run verificar`
  del portal y, si tocó `lector.py`, la regresión del motor.
- **`PROPUESTAS_AL_PLAN.md` y `PENDIENTE_PORTAL.md` se archivan** (`docs/archivo/chaumer/`). Lo que se vea
  del plan trabajando en otra cosa se le dice a Kris en el momento o va a `tasks/current.md`: no se corrige
  de paso.
- Los diagramas los genera Claude Code en una sesión del plan y Kris los revisa uno a uno antes de
  colocarlos.
- El test ciego se hace en una sesión nueva que no lee `mio/` ni ninguna tabla de Kris de ese día hasta
  haber entregado (`test_ciego/LEEME_BACK_DIARIO.md`).

**Motivo.** Una sola herramienta en vez de dos. Un cambio del plan llega al Coach y al portal en la misma
sesión, en vez de quedarse «pendiente de Cowork»: el 25/09 había cinco así, uno desde el 08/09.

**Consecuencias asumidas.**
- La separación entre quien escribe el plan y quien escribe el código deja de ser de herramienta y pasa a
  ser de procedimiento: el sí de Kris y el commit `plan:`. `git log -- chaumer/01_Plan` es ahora el registro
  de los cambios aprobados.
- La ceguera del test ciego depende de instrucciones, no de un candado: Claude Code tiene a mano el MCP de
  Supabase y `mio/`, que Cowork no veía.
- El texto del Coach (`INSTRUCCIONES_PLAN`) cambió: la caché del bloque A se reescribe una vez.
- El comentario de `plan_documentos` se actualizó (`2026-09-25-plan-sin-cowork.sql`).

**Descartado.** Mantener la bandeja de propuestas, en `04_Web/` o subida a `chaumer/` (Kris: se archiva, «ya
que estamos haciendo otra reestructuración»). Que la aprobación la compartiera Alfredo en los cambios de
metodología. Que Claude corrigiera la redacción sin preguntar: el cambio de metodología que se coló una
vez entró justo así.

**Sustituye** a la parte de D-024, D-025 y D-026 —y a la regla 4 del diseño de unificación— que asignaba el
plan y el motor a Cowork.

**Fecha.** 2026-09-25

---

## D-027 — Las observaciones de Alfredo se quedan en D1; el portal suelta R2

**Decisión (Kris, 25/09/2026, fase 8 de la unificación Chaumer).**
- Las observaciones que Alfredo deja en el portal (y las respuestas del operador) **siguen en Cloudflare D1**.
  No se mudan a Supabase.
- El portal deja de estar conectado a **R2**. El bucket `chaumer-bitacora` y las tablas `bt_*` de D1 siguen en
  Cloudflare, sin usar: no se borró nada.

**Motivo.**
- En D1 hay **0 observaciones** (la API del portal, 25/09): no hay datos que mudar, y Kris no las considera
  relevantes para el Journal.
- Mudarlas obligaba a que la llave del portal **escribiera** en Supabase, contra D-023 (`portal_lector` solo lee),
  o a una segunda llave que Kris tendría que poner a mano en Cloudflare. No compensa para una tabla vacía.
- R2 no lo usaba ninguna línea de código desde la fase 4: los 83 gráficos están en Cloudinary (idénticos byte a
  byte) y en disco.

**Consecuencias asumidas.** El portal sigue dependiendo de D1 para una sola cosa. La copia de D1 y R2 a disco
que pedía el diseño no se hizo: este PC no tiene permiso en esa cuenta de Cloudflare, D1 está vacía y R2 está
duplicado en Cloudinary; además, nada se borró allí.

**Descartado.** Pasar las observaciones a Supabase con funciones de escritura para la llave del portal (opción
A) o con una segunda llave (B); quitar las observaciones del portal (D).

**Fecha.** 2026-09-25 · Diseño: `docs/disenos/2026-09-24-unificacion-chaumer.md` (fase 8)

---

## D-026 — El candado del test ciego vive en la base de datos, y el motor de Cowork se tocó

*Parcialmente sustituida por D-028 (25/09/2026): el plan y el motor ya no son de Cowork.*

**Decisión (Kris, 24/09/2026, fase 7 de la unificación Chaumer).**
- `motor_fichas` (lo que marcó el motor cada día) tiene RLS con una política **propia**, `candado`, y
  **no** `auth_all`: `authenticated` solo lee la ficha de un día **registrado** (`sesiones.registrada_at`,
  o una jornada de ese día en `bt_jornadas`). Sin políticas de escritura: solo `service_role` (el puente).
  `motor_estado(fecha)` dice si hay ficha y si está bloqueada **sin enseñarla**.
- `registrada_at` la pone el primer guardado del Diario o del bot, y un trigger la congela.
- `chaumer/05_Backtesting/lector.py` (el motor, de Cowork) se tocó en dos sitios y en nada más: la
  apertura sigue a Nueva York (vela base 9:31 Col en invierno) y los días de Fed anota los rompimientos y
  ve los reingresos.

**Motivo.**
- El test ciego: la lectura de Kris se escribe **antes** de ver lo que marcó el motor, o deja de medir su
  lectura. La app lee con `authenticated`: con `auth_all`, un candado en JavaScript sería de adorno (una
  consulta desde la consola lo salta).
- En `sesiones` hay fila **antes** de registrar (niveles, zonas naranjas, el GO del checklist): "existe la
  fila" no sirve para saber si Kris registró.
- Sin tocar el motor, desde el 2/11 habría tomado una vela de premercado como vela base, y los días de Fed
  no veía ningún reingreso. El 8/07 (validado NO OPERA) da con el motor arreglado un Reingreso con −64,75:
  llevado a Cowork (`chaumer/04_Web/PROPUESTAS_AL_PLAN.md`).

**Consecuencias asumidas.**
- `motor_fichas` es la **única** tabla del Journal con RLS que no es `auth_all`. Un Claude futuro que
  "normalice" la política abre el candado **sin ningún error**: por eso consta en `CLAUDE.md`.
- Cada cambio de `lector.py` se pasa por la regresión (`scripts/cadena/prueba_motor.py`): los días no Fed
  tienen que dar idéntico.

**Descartado** (de `chaumer/04_Web/DISENO_COACH.md`): la hora fija 10:45 y una tarea de Windows (se
rompía el 2/11 y dependía de que el PC estuviera encendido a esa hora; ahora lo lanza un AddOn de
NinjaTrader que además recupera los días que falten); R2 para el gráfico (va a Cloudinary, como la
bitácora); el candado en JavaScript; las herramientas `dia`/`velas` del Coach (la ficha va en su contexto).

**Fecha.** 2026-09-24 · Diseño: `docs/disenos/2026-09-24-cadena-diaria.md`

---

## D-025 — El Coach lee el plan de Chaumer entero y pasa a Claude Opus 5.5

*Parcialmente sustituida por D-028 (25/09/2026): el plan y el motor ya no son de Cowork.*

**Decisión (Kris, 24/09/2026, fase 6 de la unificación Chaumer).**
- En los días de la etapa 2, el Coach recibe los cinco documentos del plan (reglas con sus
  condiciones, parámetros, glosario, checklist y contextualización) como **primer bloque** del
  system, con caché de 1 h. Los días de la etapa 1 se analizan como antes.
- **Modelo: Claude Opus 5.5** (`claude-opus-5-5`), esfuerzo `low`, 16.000 tokens.
- **Sin cuaderno nuevo:** la memoria sigue siendo la de siempre (resúmenes de 60 días y errores
  repetidos).
- El plan es la única fuente de reglas; sin códigos de regla con Kris (y un vigilante que los
  quita); la contextualización no juzga incumplimientos.

**Motivo.**
- Desde la 5c el Coach solo veía el enunciado de cada regla: no podía juzgar una corrida fluida ni
  un stop con los números del plan. Con el plan entero lo hace — la primera prueba real (24/09)
  detectó un stop 11 puntos más corto de lo que marca el plan.
- `chaumer/` no se publica, así que el plan tiene que estar en Supabase para que la app lo lea.

**Consecuencias asumidas.**
- Coste medido el 24/09: **0,92 USD por sesión** (análisis + chat + diagnóstico), ≈ 19 USD al mes
  si se analizan los 21 días. Antes, con Sonnet 5 y sin el plan, rondaba 0,25–0,35. El prefijo
  son ~88.000 tokens (plan + día), casi el doble de lo estimado; lo compensa la lectura de caché.
- Cada vez que Cowork cambie el plan hay que sincronizar también `plan_documentos`.

**Descartado.** El Coach en el portal con base D1 y herramientas (`DISENO_COACH.md`, pensado para
otra cosa); el cuaderno de aprendizajes con bandeja de aprobación (Kris: la memoria de hoy basta);
seguir con Sonnet 5. El **candado del test ciego** no se descarta: se aplaza a la fase 7, porque hoy
el Coach no ve fichas ni velas del motor.

---

## D-024 — La disciplina se mide por etapas, y la etapa del plan de Chaumer empieza el 24/09

*Parcialmente sustituida por D-028 (25/09/2026): el plan y el motor ya no son de Cowork.*

**Decisión (Kris, 24/09/2026, fase 5 de la unificación Chaumer).**
- Cada regla pertenece a una **etapa** y cada día a la que contiene su fecha. Un día cuenta las
  reglas **de su etapa, activas o no**; `activa` solo decide qué se ve para marcar.
- **Etapa 2 = el plan de Chaumer, desde el 24/09/2026**, con el trade de ese día como piloto.
  Checklist **simple**, decidido línea por línea: **2 casillas** (corrida fluida en
  Continuación; punto de referencia en Reingreso) y **7 automáticas**. El resto de la
  checklist del plan, como guía. Las noticias se anotan como siempre.
- El texto se edita **solo en el plan** (Cowork); el Journal lo trae con un sincronizador de un
  solo sentido y lo enseña en Estrategia **de solo lectura**.

**Motivo.**
- La disciplina contaba las reglas activas de hoy sobre toda la historia: desactivar una regla
  la borraba del pasado. Le pasó a `rr_1a1` (135 casillas) sin que nadie lo notara. Montar la
  etapa nueva desactivando las 17 casillas de entonces habría borrado la historia entera.
  Comprobado con los datos reales: con etapas, la etapa 1 sale **idéntica** (813/916 = 89 %,
  mes a mes).
- Kris quiere un checklist que se use de verdad: 2 casillas que miden lo que el plan dice que
  más se falla, y lo demás comprobado por los datos, que no pueden «mentir».

**Consecuencias asumidas.**
- La disciplina de la etapa 2 es casi toda automática, y un día sin operar no tiene disciplina.
- «1 contrato» se comprueba con `trades.qty`, que solo es fiable desde que la principal es
  Sim101: la regularización de D-020 fue de fechas anteriores. Si se repitiera, daría falsos.
- El 24/09 guarda también sus 17 casillas viejas, que no cuentan en ninguna etapa.

**Descartado.** Una casilla por cada una de las 40 reglas (la mitad son definiciones de
dibujo, no se «cumplen» un día); las 18 casillas de la primera propuesta (Kris: «lo vamos a
dejar más simple»); empezar la etapa cuando NinjaTrader tuviera el checklist nuevo (Kris
prefirió hoy, como piloto).

---

## D-023 — El portal lee Supabase con un rol propio, y los gráficos van a Cloudinary

**Decisión (Kris, 24/09/2026, fase 4a de la unificación Chaumer).** La bitácora de
backtesting pasa de D1/R2 a Supabase. El portal la lee **desde su servidor** con un JWT de
rol **`portal_lector`**, que solo puede leer las vistas `portal_bt_cabecera` y
`portal_bt_jornadas`. Los 83 gráficos van a **Cloudinary** (carpeta `backtesting/`).

**Motivo.**
- **El mínimo permiso posible.** La `service_role` abre la base entera; si se filtrara desde
  Cloudflare, se llevaría trades, cuentas y sesiones. La llave de `portal_lector` solo lee
  lo que el portal ya enseña sin contraseña. Comprobado: lee las dos vistas y **no** lee
  `trades`, `bt_jornadas` ni escribe.
- **Las vistas corren con los permisos de su dueño** (no `security_invoker`): así el rol no
  necesita permiso sobre las tablas. Por eso se les quitan a mano los permisos por defecto
  de `anon` y `authenticated`, que Supabase da a todo objeto nuevo de `public`: si no, la
  clave anónima del Journal —pública en el repositorio— las leería.
- **Cloudinary** es donde el Journal ya guarda sus gráficos, y sube desde el navegador sin
  servidor. Las imágenes quedan públicas, como ya lo eran en el portal.

**Cómo se revoca la llave** sin tocar nada más: `revoke portal_lector from authenticator`.
Caduca a los 10 años. La firma el *Legacy JWT Secret*; si Supabase lo retira, hay que
volver a firmarla (`chaumer/04_Web/scripts/llave-portal.mjs`).

**Descartado.** `service_role` en Cloudflare (todo el poder para leer dos vistas); dar
permiso a `anon` sobre las vistas (la lectura sería desde el navegador, y el diseño lo
prohíbe); Supabase Storage (bucket privado = URLs firmadas y más código en el portal).

---

## D-022 — El repositorio `trading-journal` es público, de momento

**Decisión.** El repositorio sigue **público** en GitHub, `chaumer/` incluido, hasta que
haya presupuesto para GitHub Pro (unos 4 US$/mes) o se busque otra solución.

**Motivo.** Con la cuenta gratuita de GitHub, **Pages no publica repositorios privados**.
El 24/09 se puso privado tras subir `chaumer/` (fase 3 de la unificación) y el Journal cayó
entero, en la web y en el móvil (404 desde las 10:43). Kris eligió volver a público antes
que pagar.

**Qué queda a la vista, y lo sabe Kris:**
- **La metodología de Alfredo, más de lo que enseña el portal:** el plan fuente completo,
  el motor de backtesting, `FASES.md`, los diseños internos y la historia. El portal
  (`plan-operativo-nq.pages.dev`) ya enseñaba sin contraseña reglas, plan, glosario,
  parámetros, galería, backtesting y test ciego, pero con `noindex`; GitHub sí se indexa y
  se copia.
- **Del Journal:** el email, los números de las cuentas de Apex, cifras de resultados y
  disciplina en `docs/`, y el mapa de la arquitectura. **Ninguna clave secreta** (solo la
  pública de Supabase, protegida por RLS).

**Alternativas descartadas por ahora.** GitHub Pro (coste). Cloudflare Pages para el
Journal (cambia la dirección, hay que reinstalar la app del móvil y revisar los Workers).
Sacar `chaumer/` de la historia (push forzado prohibido, y deshace la fase 3).

**Lo que corrige.** `CLAUDE.md` decía "privado" y no lo era: el repositorio es público
desde su creación (10/05/2026). La revisión de la fase 3 se fió de eso y no lo comprobó.

**Se revisa** cuando haya presupuesto. Pendiente aparte: proteger el portal con Cloudflare
Access, y ver qué devuelve `/api/backtesting/export`, que responde 200 sin sesión (fase 4).

**Fecha.** 24/09/2026

---

## D-021 — El NQ del journal pasa a MNQ; en `apex_trades` se queda

**Decisión.** El único trade en NQ de `trades` (24-jun-2026, `trade_number` 86) se convierte
a **MNQ** respetando el valor del punto: los **−32,5 puntos** que se movió el precio no
cambian, solo el multiplicador ($20 → $2). Pasa de **−$653,80 a −$66,30**.

**Sustituye** la parte de [D-020] que dejaba ese trade sin regularizar por ser irreducible.
El otro irreducible, el **6-feb** (−$194,30 con 1 contrato), sigue como estaba: ahí el
problema no es el instrumento ni el tamaño, sino un stop que se dejó correr **96,5 puntos**
por encima del límite de 80. Es la única fila del journal fuera de ±160, y se queda así a
propósito.

**Motivo.** Con un solo contrato de NQ no había forma de entrar en el rango de ±$160 bajando
tamaño: el micro es el contrato más pequeño que existe. Convertirlo es la única vía, y es
coherente con el resto del journal, que es 100 % MNQ.

**Qué se recalculó.** `instrument`, `profit`, `commission` ($1,30 round-trip, la de los demás
MNQ 09-26 de 1 contrato de esas fechas), `mae` ($525 → $52,50), `mfe` ($70 → $7,00) y `etd`.
Dirección, precios y contratos **no se tocan**.

**`apex_trades` no se toca, y esto importa.** Ahí hay **17 trades en NQ** de las cuentas de
evaluación. En esas cuentas el NQ se operó de verdad y consumió drawdown a $20/punto — y el
drawdown es lo que decide si una cuenta se quema. Convertirlos daría un Apex Tracker que
miente sobre por qué se quemó cada cuenta. Journal regularizado, Apex real: la misma
separación de D-019.

**Verificado.** Puntos: −32,50 antes y después. **MAE en puntos: 26,25 antes y después**, así
que la disciplina da idéntico. P&L del journal: −$2.488,58 → **−$1.901,08**.

**Fecha.** 19 sep 2026 · Migración: `docs/migrations/2026-09-19-nq-a-mnq-en-el-journal.sql`

---

## D-020 — El journal se regulariza a ±$160 por trade; `apex_trades` guarda la verdad

**Decisión.** El 19 de septiembre de 2026, los **20 trades de `trades` que superaban ±$160
por haber operado con más contratos** se ajustaron bajando el número de contratos hasta
entrar en rango. Se recalcularon `qty`, `profit`, `commission`, `mae`, `mfe` y `etd`; los
precios de entrada y salida **no se tocaron**, porque los puntos que se movió el precio son
los que son. P&L del journal: **−$4.526,50 → −$2.488,58**.

**Motivo.** Kris quiere un histórico que refleje la operativa con el tamaño que considera
correcto, para leer su criterio sin que lo tape el tamaño. La simulación previa mostró que
**la mitad de la pérdida del año venía del tamaño, no del criterio**, y que agosto —−$2.160
reales— habría sido −$131 con un contrato.

**Lo que esto cuesta, y se asume a sabiendas.** El journal **deja de ser fiel a lo que
realmente se ejecutó**. No es una corrección de datos falsos (como los trades fantasma del
18-ago): el dato era verdadero y pasa a no serlo. Se acepta porque:

- **`apex_trades` conserva la verdad.** Las copias de esos mismos trades siguen con sus
  contratos reales, así que el Apex Tracker sigue mostrando el drawdown que de verdad se
  consumió. Las dos tablas divergen **a propósito**: journal regularizado, Apex real. Es la
  continuación natural de la D-019.
- **Hay respaldo completo** en `_bak_20260919_trades_regularizacion`, y la reversión es un
  `UPDATE ... FROM` por `trade_number`.
- **La disciplina no se mueve.** `mae` y `qty` se escalan a la vez, así que el **MAE en
  puntos** —lo que evalúa la regla del stop máximo— da idéntico. Verificado: 0 de 20 con el
  MAE o el MFE en puntos distinto, 0 cambios de signo.

> ⚠️ **Parcialmente sustituida por D-021 (19 sep):** el NQ del 24-jun acabó convertido a
> MNQ, así que el journal queda en −$1.901,08 y solo el 6-feb sigue fuera de ±160.

**Los dos que no se tocaron.** Ya estaban en **un solo contrato** y aun así pasaban de 160;
bajar contratos no era posible y Kris eligió dejarlos:

- **2026-02-06** · MNQ · 1 contrato · −$194,30 · **−96,5 puntos**. No es un problema de
  tamaño: es un stop que se dejó correr por encima del límite de 80 puntos. Regularizarlo
  habría borrado precisamente la señal que hace útil ese trade.
- **2026-06-24** · **NQ** · 1 contrato · −$653,80 · −32,5 puntos. Único NQ del histórico:
  $20/punto en vez de $2.

**Alternativas descartadas.** Convertir el NQ a un micro (falsea el instrumento, no solo el
tamaño) y recortar el P&L a −160 sin tocar contratos (dejaría la fila incoherente: el
profit no cuadraría con precios × contratos).

**Fecha.** 19 sep 2026 · Migración: `docs/migrations/2026-09-19-regularizar-trades-a-160.sql`

---

## D-019 — `trades` es el journal de UNA cuenta; `apex_trades` tiene todas las de Apex

**Decisión.** Desde el 18 de septiembre de 2026, `trades` guarda **solo la operativa de la
cuenta principal** bajo una única etiqueta (`Sim101`), con la cuenta real conservada en la
columna nueva `cuenta_origen`; y `apex_trades` guarda **todas** las cuentas de Apex con su
nombre real. **`apex.js` deja de leer `trades`.**

**Sustituye** al invariante anterior *"un trade vive en UNA tabla, nunca en las dos"*. Ese
invariante existía porque `apex.js` concatenaba ambas tablas y filtraba por cuenta, así que
una fila repetida se contaba dos veces. Al dejar de concatenar, la razón desaparece — pero
nace una regla nueva: **si `apex.js` vuelve a leer `trades`, el drawdown consumido se
infla**, que es lo que decide si una cuenta se quema.

**Motivo.** El histórico estaba partido en cuatro cuentas que se sucedieron en el tiempo
(PA-03 → Apex-14 → Apex-15 → Sim101), porque cada una fue la principal durante un tramo. No
se solapan: es una línea continua de operativa a la que solo le cambiaba la etiqueta, pero
Calendario y Análisis la mostraban troceada y había que ir eligiendo cuenta en el filtro
para ver el año entero. Con una sola etiqueta, el año se lee seguido.

**Alternativas descartadas.**

- **Copiar `apex_trades` → `trades`** para "ver todo junto". Es lo que parecía pedir el
  caso, y habría sido un error: de los 21 días de `apex_trades`, **20 ya existían en
  `trades`** — la misma operativa replicada en dos cuentas con distinto número de contratos
  (18-sep: +$86,96 en `trades` frente a +$1.067,96 en `apex_trades`). Habría contado esos
  días dos veces mezclando tamaños.
- **Renombrar en `trades` sin copiar a `apex_trades`.** Dejaba vacías las tarjetas PA-03
  (80 trades), Apex-14 (12) y Apex-15 (6), que leían su operativa de `trades`.
- **Dejarlo todo igual y usar "Todas las cuentas"** en el filtro. Funciona, pero el default
  es la cuenta principal y hay que cambiarlo en cada visita.

**Coste asumido.** El mismo trade existe en las dos tablas cuando se operó en una cuenta de
Apex que era la principal. Es deliberado: son dos contabilidades distintas, no una copia por
descuido. La integridad depende de que `apex.js` no vuelva a leer `trades`, y eso está
escrito en el propio `apex.js`, en `CLAUDE.md` y aquí.

**Pendiente.** Cuando la cuenta real sea la principal **y** esté dada de alta en
`apex_cuentas`, sus trades irán a `trades` por el routing de NT8 y el Apex Tracker no los
verá. Se resuelve con un trigger `after insert` en `trades`, sin recompilar NinjaTrader.
Mientras la principal sea `Sim101` —que no es cuenta de Apex— no hace falta.

**Fecha.** 18 sep 2026 · Diseño: `docs/disenos/2026-09-18-cuenta-unica-en-trades.md`

---

## D-018 — Dos setups: Continuación y Reingreso; la apertura deja de distinguirse

**Decisión.** Desde el 18 de septiembre de 2026 la estrategia tiene **dos familias**
—`continuacion` y `reingreso`— y **cuatro variantes** (cada una en sus dos direcciones).
Los cuatro setups IRI se funden así: *IRI Apertura Alcista* y *IRI Continuación Alcista* →
**Continuación Alcista**; lo mismo en bajista. Los reingresos no cambian.

**Motivo.** Petición de Kris: simplificar. Apertura y continuación **compartían las cuatro
reglas de Fase 2**; lo único que las separaba era el momento de la sesión, que no cambiaba
ni la lectura ni la ejecución. Dos etiquetas para la misma operativa solo repartían el
histórico en dos montones más pequeños y hacían más difícil ver un patrón.

**Alcance.** Migración `2026-09-18-setups-continuacion-reingreso`: renombra la familia
`iri` → `continuacion` y sus dos variantes de continuación (las claves foráneas son
`ON UPDATE CASCADE`), mueve las 23 filas de apertura (19 sesiones + 4 operativas de
Chaumer), borra las dos variantes de apertura y pasa las 4 reglas de Fase 2 a la familia
nueva. Respaldos en `_bak_20260918_*`. En código: el fallback por prefijo de `db.js`, la
lista de respaldo del bot de Telegram y la del AddOn `ChecklistChaumer` de NT8.

**Coste asumido.** En el histórico ya **no se puede separar** una apertura de una
continuación: 19 sesiones y 4 operativas de Chaumer quedaron fundidas. Kris lo aceptó
sabiéndolo; la vuelta atrás solo es posible desde los respaldos.

**Lo que NO se tocó.** Los textos de las reglas siguen diciendo *IRI* y *estructura I-R-I*:
describen la mecánica Impulso-Retroceso-Impulso, no el nombre del setup. Tampoco
`diagnosticos_diarios.setups_json`, que es la prosa que el Coach escribió cada día.
*(18 sep 2026)*

---

## D-017 — Las horas del comparador de Chaumer van en hora Colombia, no en ET

**Decisión.** Desde el 17 de septiembre de 2026, `chaumer_operativas.hora_entrada` se guarda
y se muestra en **hora de Colombia**, igual que `trades.entry_time`, y las dos se restan
sin convertir. **Sustituye** la parte de horas del diseño del comparador (§1.3), que las
llevaba a ET con `horaEt()`.

**Motivo.** Kris registra su operativa en hora Colombia y la de Chaumer la veía
«adelantada». Al revisar las 22 filas estaban **mezcladas**: 5 en ET, 5 en hora Colombia y 5
que podían ser cualquiera de las dos. Pedirle que convierta cada vez a ET es justo lo que
falló; escribir la hora que ve en su reloj no falla.

**Alternativa descartada.** Mantener ET y convertir la hora de Kris al mostrarla. Es lo que
había, y es lo que produjo los datos mezclados: el formulario decía «(ET)» y aun así la
mitad de las filas llegaron en hora local.

**Coste asumido.** 5 filas dudosas se quedan como hora Colombia sin poder confirmarlo
(decisión de Kris), y la del 28 ago (21:52) es errónea en cualquiera de las dos zonas. Las 5
seguras se corrigieron con la migración `2026-09-17-chaumer-hora-colombia` (respaldo en
`_bak_20260917_chaumer_horas`). *(17 sep 2026)*

---

## D-016 — La cuenta principal pasa a ser Sim101; las Apex solo alimentan el Tracker

**Decisión.** Desde el 2 de septiembre de 2026, `objetivos.cuenta_principal = 'Sim101'`. El
Journal —P&L, Análisis, Coach y las notificaciones de Telegram— se alimenta de la operativa
en simulador. Las cuentas de evaluación Apex que no sean la principal van solo a
`apex_trades` y se ven en el Apex Tracker, con su balance y su drawdown. Se opera **en
espejo**: el mismo trade se ejecuta en las dos cuentas.

**Motivo.** Kris va a operar unos **3 meses en Sim101** mientras abre una cuenta real. Sigue
operando Apex en paralelo, pero lo que quiere medir como proceso —disciplina, setups,
diagnóstico del Coach— es la operativa completa, y la evaluación Apex ya tiene su propio
tablero donde lo que importa es el drawdown consumido.

**Consecuencia asumida.** El P&L del Journal pasa a ser **dinero simulado**. Mientras el
tamaño de las dos cuentas coincida las cifras son equivalentes, pero si divergen, el número
que se ve al abrir el dashboard deja de ser el dinero real; el real solo estará en el
Tracker. El filtro de cuentas permite separarlos, pero el valor por defecto y el Coach ya no
distinguen.

**Alternativa descartada.** Dejar la Apex como principal y registrar los días de Sim a mano,
como se hizo el 1 de septiembre. Funciona pero depende de acordarse cada día, y el Coach
seguiría analizando una cuenta que ya no es donde se está trabajando el proceso.

**Nota operativa — no basta con cambiar la cuenta principal.** El indicador
`SupabaseAutoExport` excluye las cuentas de simulación cuando **"Registrar todas las cuentas
conectadas" está ON** (`if (RegistrarTodas && EsCuentaSimulada(acc)) continue;`), y esa
decisión se toma **al suscribirse a las cuentas**, antes incluso de haber leído cuál es la
principal —esa lectura es asíncrona—. Para que Sim101 se registre hay que dejar esa casilla
**OFF** y ponerla en un slot `Cuenta N`: ahí la intención es explícita y el indicador sí la
monitoriza. Cambiar la casilla **no requiere recompilar**: NinjaTrader recarga el indicador
al tocar una propiedad.

**Revisar** cuando se abra la cuenta real: probablemente esta decisión se sustituya por otra
que devuelva la principal a una cuenta con dinero.

**Fecha.** 2026-09-02.

---

## D-015 — Las zonas naranjas se capturan en el AddOn, y el bot deja de mandarlas

**Decisión.** Los soportes y resistencias naranjas se escriben en el AddOn
`ChecklistChaumer`, en premercado. El bot de Telegram deja de preguntarlos **y deja de
enviar `soportes_naranja` / `resistencias_naranja` en su payload**. La web los conserva.

**Motivo.** Las zonas se marcan en el gráfico antes de la apertura; escribirlas ahí mismo,
con el gráfico delante, es más fiable que reconstruirlas de memoria por la noche. Y llegan
mejores al Coach IA, que las cruza con PDH/PDL y el premercado.

Lo segundo no es cosmético: el bot enviaba `data.soportes_naranja ?? []` en **cada**
guardado. Quitarle las preguntas sin quitarle las claves habría convertido el registro
nocturno en un borrado silencioso de lo escrito por la mañana. Es el mismo motivo por el
que el bot ya no manda los niveles de precio, y por el que la web sí puede seguir
mandándolos: la web **carga** la sesión antes de guardar (`form.js`), así que hace ida y
vuelta; el bot construye el payload desde cero.

**Alternativa descartada.** Dejar las dos vías abiertas "por si acaso". Garantiza el
borrado silencioso: el dato correcto existe, se guarda por otra vía, y desaparece sin
ningún error.

**Fecha.** 2026-08-31.

---

## D-014 — RR es un clon de la herramienta de NinjaTrader, no una modificación

**Decisión.** La herramienta que mide el riesgo en puntos es un archivo **nuevo**
(`NinjaTrader/RR.cs`) con su propia clase, su propio enum y sus propios métodos `Draw`.
`@RiskReward.cs` no se toca ni una línea.

**Motivo.** Dos razones independientes, cada una suficiente:

1. NinjaTrader **sobrescribe** los archivos que empiezan por `@` en cada actualización. Un
   cambio ahí no es que sea arriesgado: es que se pierde solo.
2. La propiedad de unidades es de tipo `ValueUnit`, un enum **compilado dentro de las DLL de
   NinjaTrader** (Price · Percent · Ticks · Currency · Pips). No admite un valor nuevo, así
   que "añadir Points" no era una opción ni tocando el original. `RR` declara `RRUnit`, con
   solo las dos unidades que se usan.

**Alternativas descartadas.** Modificar el original (se pierde en la siguiente
actualización). Usar `Cbi.PerformanceUnit`, que sí incluye `Points`: obligaría a mostrar
también Percent, Pips y Ticks en el desplegable, justo lo que se quería quitar. Y el
`AdvancedRiskRewardBrunoMezaV3` que ya estaba instalado: se distribuye solo compilado, con
licencia, y no mide en puntos (0 apariciones de "puntos" en el DLL).

**Fecha.** 2026-08-25. Sombreado de las zonas de stop y target: 2026-08-31.

---

## D-013 — La sesión nace con el checklist vacío: sin fila = N/A

**Decisión.** Se eliminan los dos triggers que materializaban el checklist
(`trg_materializar_checklist` y `trg_backfill_regla`). Una sesión nueva no crea ninguna
fila en `sesion_checklist`: las filas aparecen cuando el trader marca. Una casilla que no
se marca **no se da por cumplida**. El histórico ya escrito no se toca.

**Motivo.** El diseño "todo `true` por defecto" (jul 2026) tenía un efecto que no se vio
venir: `SupabaseDailyLevels` crea la fila de `sesiones` al abrir el RTH, el trigger
materializaba las 18 reglas en `true`, y el AddOn —que hace poll cada 5 s— **aparecía con
todo marcado al abrir el mercado** y luego lo persistía como si lo hubiera marcado el
trader. La disciplina de esos días salía al 100 % sin que nadie tocara una casilla.

"Sin fila = N/A" no es un invento nuevo: es como ya leían el checklist
`calcDisciplinaStats` y `_checklistDia`. Los triggers estaban peleados con el resto del
sistema.

**Alternativas descartadas.** Parchear solo el AddOn para que "reclamase" la sesión antes de
que llegara el indicador: deja la causa viva para cualquier otro escritor (bot, web) y
depende de quién gane la carrera. Cambiar el default del trigger a `false`: convertiría en
incumplido un día que simplemente no se registró, que es la otra forma de mentir.

**Nota.** No contradice la decisión del 24 de julio sobre feb–may: aquella habla de filas de
relleno **ya escritas**, que siguen intactas. Esta habla de las que se crean a partir de
ahora.

**Fecha.** 2026-08-16.

---

## D-012 — El comparador de Chaumer mide en PUNTOS, no en dinero

**Decisión.** El eje de comparación entre las operativas de Chaumer y las de Kris son los
**puntos**. El dinero aparece solo del lado de Kris y como dato secundario; nunca se
comparan importes.

**Motivo.** No operan el mismo tamaño ni la misma cuenta. «Él hizo $600 y tú $77» no dice
si Kris lo hizo bien: dice que llevaba menos contratos. La misma operativa da importes
distintos según el número de contratos y el multiplicador, mientras que los puntos son la
misma unidad para los dos. El proyecto ya tenía este criterio para el riesgo (el stop se
mide en puntos, invariante del `CLAUDE.md`); esto lo extiende al resultado.

Los puntos de un trade se calculan en `puntosTrade()` (`db.js`) desde `entry_price` /
`exit_price` según la dirección. Comprobado contra el trade 107: 20 puntos × 2 contratos
MNQ × $2 − $2,04 de comisión = $77,96, exactamente el `profit` neto guardado.

**Alternativa descartada.** Normalizar el dinero a «por contrato». Sigue dependiendo del
multiplicador de cada cuenta y añade una división que hay que explicar cada vez.

**Fecha.** 2026-08-19.

---

## D-011 — Del comparador solo se guarda el lado de Chaumer; el veredicto se calcula

**Decisión.** `chaumer_operativas` guarda **únicamente** las operativas de Chaumer. El lado
de Kris se lee de `sesiones` + `trades`. Y el veredicto de cada día
(Igual / Ejecución / Otra lectura / Fuga / De más / Ambos fuera / Sin cargar) **no se
persiste**: se recalcula al pintar. El «por qué no entré» se escribe en
`sesiones.motivo_no_entrada`, el campo que ya rellena el Diario.

**Motivo.** Duplicar la operativa de Kris habría creado dos copias del mismo hecho que se
desincronizan — el problema que este proyecto ya sufrió con el criterio de disciplina
replicado en cuatro sitios. Y un veredicto guardado se queda obsoleto en cuanto cambia
cualquiera de sus tres fuentes, sin dar ningún error: seguiría diciendo «Igual» sobre un
día que ya no lo es.

**Alternativas descartadas.**
- *Guardar el veredicto* para ahorrar cálculo. El cálculo es trivial y el coste de un
  número silenciosamente falso es alto.
- *Un campo propio para el motivo de no entrada*. Habría partido en dos el mismo dato y
  dejado al Coach y a Disciplina leyendo solo la mitad.

**Fecha.** 2026-08-19.

---

## D-010 — El tema claro se aplaza; en Ajustes solo queda la fila, marcada "Pendiente"

**Decisión.** No se construye el tema claro. La fila **Tema** existe en Otros › Ajustes
pero es **inerte**: sin interruptor, sin `[data-theme]`, sin `localStorage`, y `styles.css`
no gana ni una regla de tema. Es un recordatorio visible, no una función a medias.

**Motivo.** Se midió el CSS antes de decidir, y el sistema de color no gobierna lo
suficiente como para soportar un segundo tema:

| Fuera del `:root` | Cuántos | Qué pasaría en claro |
|---|---|---|
| `rgba(255,255,255,…)` | **82** | Bordes, hovers y separadores blancos **sobre fondo blanco: invisibles** |
| Colores hex a mano | **44** | Pensados para fondo oscuro: chillones o lavados |
| Estilos incrustados en el HTML | **66** | No responden a tokens en absoluto |
| Colores de gráficas | 5 en `charts.js` + 4 en `disciplina.js` | Chart.js pintaría igual que hoy |

Calendario, Disciplina, Análisis y el Coach se verían a trozos. Y **media pantalla migrada
se ve peor que ninguna**: parece un error, no una transición.

**Alternativas descartadas.** *Poner el interruptor igualmente* — Kris lo pidió así al
principio y se implementó como fila inerte tras ver los números; un tema roto a trozos
habría parecido un bug, no un trabajo en curso. *No poner nada* — se pierde la señal de que
está pedido y pendiente.

**Para retomarlo:** primero consolidar esos 82 blancos y 44 hex en tokens, después migrar
**pantalla completa por pantalla completa**, y solo al final encender el interruptor. Orden
en `.claude/rules/estilos.md`; números vivos en `tasks/backlog.md`.

**Fecha.** 2026-08-16 · Detalle: `docs/disenos/2026-08-16-navegacion-6-botones.md` §7

---

## D-009 — Los skills son genéricos y de usuario, no duplicados por proyecto

**Decisión.** Los skills de proceso (`flujo-desarrollo`, `lenguaje-visual`,
`base-de-datos`, `documentacion`) viven en `~/.claude/skills/` y sirven en cualquier
proyecto. Cuando necesitan un dato del proyecto, lo leen del `CLAUDE.md` vía un contrato
de 5 secciones con nombre estable.

**Motivo.** Kris tiene tres proyectos. Cuatro skills × tres proyectos = doce archivos a
sincronizar, que es el mismo problema de verdad duplicada que la reestructuración vino a
eliminar. Y un dato del proyecto guardado en `~/.claude/` queda fuera del repo: la paleta
se desincroniza del CSS que describe en cuanto cambia un color, sin que nada avise.

**Alternativas descartadas.** Duplicar los skills por proyecto (descartada explícitamente).
Meter los datos del proyecto dentro del skill (mismo problema de desincronización).

**La costura:** si el contenido cambia al cambiar de proyecto, es un DATO y va al repo. Si
no cambia, es PROCESO y va al skill.

**Fecha.** 2026-08-16 · Detalle: `docs/disenos/2026-08-16-reestructuracion.md`

---

## D-008 — El checklist nace limpio, no marcado en `true`

**Decisión.** Eliminados los triggers `trg_materializar_checklist` y `trg_backfill_regla`.
Una sesión nueva no crea filas en `sesion_checklist`, y una regla nueva no se autorrellena
en el histórico. **Sin fila = N/A**: `calcDisciplinaStats` ignora los ítems no registrados.

**Motivo.** El trigger metía las 18 reglas en `true` al nacer la fila de `sesiones`. Como
`SupabaseDailyLevels` crea esa fila al abrir el RTH, **el AddOn se auto-marcaba solo en la
apertura** (poll de 5 s) y luego persistía esos `true`. La disciplina medía un checklist
que nadie había respondido.

**Alternativas descartadas.** Materializar en `false` — habría contado como incumplidas
reglas que simplemente no se registraron.

**Fecha.** 2026-08-16 · Migración: `docs/migrations/2026-08-16-checklist-sin-materializar-en-true.sql`

---

## D-007 — Las 6 reglas de feb–may se quedan como están

**Decisión.** `rei_zona`, `chk_contexto`, `chk_no_mover`, `rr_1a1`, `stop_max_puntos` y
`target_sin_zonas` nacieron con el rulebook de junio, así que sus filas de **feb–may son
relleno en `true`** (288 ítems). **No se limpian.**

**Motivo.** Limpiarlas bajaría la disciplina global de **81,5% a 75,1%** y rompería la
comparabilidad con el histórico que Kris ya venía mirando. La disciplina de feb–may está
inflada **por diseño aceptado**; se lee con esa salvedad.

**Alternativas descartadas.** Borrar las filas (rompe la serie). Marcarlas `false` (miente
en el otro sentido).

**Fecha.** 2026-07-24 · **CERRADO — no volver a proponerlo.**

---

## D-006 — La cuenta principal es configurable, no está fija en el código

**Decisión.** `objetivos.cuenta_principal` guarda la cuenta que alimenta P&L, Análisis,
Disciplina y Coach. Se elige en Datos. El indicador `SupabaseAutoExport` la lee de Supabase
al arrancar y rutea hacia `trades` tanto las cuentas `PA-*` como esa, aunque sea una
evaluación sin prefijo.

**Motivo.** Estaba hardcodeada como `PA-APEX-232411-03` en `coach.js`. Kris quemó esa
cuenta y compró otra: las cuentas de fondeo **rotan**, y cada rotación exigía tocar código.
Ahora basta elegirla en Datos y reiniciar NinjaTrader — sin recompilar.

**Consecuencia importante:** por eso **NO se filtra por cuenta principal al mostrar los
trades de un día**. Filtrar por la de hoy vaciaría todo el histórico anterior.

**Fecha.** 2026-07-21 · Migración: `docs/migrations/2026-07-21-objetivos-cuenta-principal.sql`

---

## D-005 — El riesgo se mide en PUNTOS, no en dólares

**Decisión.** El límite de stop es `objetivos.stop_max_puntos` (80). `limite_perdida_dia`
($150) queda **obsoleto** como regla de proceso: es control de capital de Apex.

**Motivo.** Con varios contratos el dólar escala y el mismo error de proceso da una cifra
distinta. El punto es invariante. Además **$ por punto depende del contrato: MNQ = $2,
NQ = $20** — normalizar mal el MAE lo infla ×10 en NQ, y ya llevó a una conclusión falsa.

**Fecha.** Jun 2026 (el stop pasó de 60 pts/$120 a 80 pts)

---

## D-004 — La disciplina se calcula en un solo sitio: `js/db.js`

**Decisión.** Todo el criterio (`discContexto`, `esDiaHabil`, `sesionOpero`,
`discFactorAplica`, `reglaAutoResultado`, `maeEnPuntos`, `reglaCumplida`,
`calcDisciplinaStats`…) vive en `db.js`. `metrics`, `charts`, `calendar`, `disciplina`,
`app` y `coach` **delegan**.

**Motivo.** Estuvo duplicado en 4 sitios y se desincronizó: la misma métrica daba números
distintos según la pantalla desde la que la miraras.

**Fecha.** Ago 2026 · Detalle: `.claude/rules/disciplina.md` · `docs/Disciplina.md`

---

## D-003 — RLS activo + `service_role` para bot, Worker e indicadores

**Decisión.** RLS activado en todas las tablas de `public`, con una política única
`auth_all` para el rol `authenticated`. `anon` sin políticas → la clave pública que viaja
en el JS no lee ni escribe nada. Bot, Worker `/api/session` e indicadores NT8 usan
`service_role`.

**Motivo.** La `anon key` viaja en el JavaScript público de GitHub Pages. Sin RLS,
cualquiera con esa clave podía leer y escribir toda la base de datos.

**Alternativas descartadas.** Dejarlo abierto por ser un proyecto personal — el repo es
privado, pero la clave publicada no.

**Fecha.** 2026-06-24 · Plan: `docs/archivo/plan-seguridad-rls.md`

---

## D-002 — `profit` es NETO y `commission` es el round-trip

**Decisión.** `trades.profit` lleva la comisión round-trip **ya descontada**.
`trades.commission` guarda ese round-trip completo.

**Motivo.** Convivían las dos convenciones según el origen del dato, y los totales no
cuadraban entre pantallas.

**Fecha.** Jun 2026

---

## D-001 — Supabase + JS vanilla + GitHub Pages, sin frameworks

**Decisión.** Frontend HTML/JS vanilla servido por GitHub Pages, Supabase como base de
datos, Cloudflare Workers para lo que necesita servidor. **Sin frameworks ni bundler.**

**Motivo.** Arquitectura 100% serverless por ~$0,40/mes, deploy con un `git push` y sin
paso de build que pueda romperse. Compatibilidad directa con GitHub Pages.

**Alternativas descartadas.** React/Vue + bundler (añade build, dependencias y
mantenimiento a un proyecto de un solo desarrollador). Backend propio (coste y servidor
que mantener).

**Coste asumido:** sin módulos, el acoplamiento va por ids del DOM y los archivos crecen
(`coach.js` 2.136 líneas). Es el precio conocido de la decisión, no un descuido.

**Fecha.** Mayo 2026
