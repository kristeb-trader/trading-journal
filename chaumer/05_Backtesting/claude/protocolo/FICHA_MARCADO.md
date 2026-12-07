# FICHA DE MARCADO — generada automáticamente

> ⚙️ **No editar a mano.** Generada desde `01_Plan/reglas.json` el 2026-12-07 con `generar_ficha.py`.
> Si algo aquí contradice a las reglas (`01_Plan/reglas/`), mandan las reglas — y se vuelve a generar la ficha.
> Los nombres en `MAYÚSCULAS_CON_GUION` son parámetros: su valor está al final, en `PARAMETROS.md`.

**34 reglas.** Aquí van sin el porqué ni los ejemplos: solo lo que hay que aplicar.

---

## Perímetro operativo  (4)

#### `R-01` · Instrumento, gráfico y timeframe

Analiza, marca zonas y ejecuta **todo sobre MNQ**. Un solo gráfico.

**Cómo se aplica**

- **Un solo gráfico:** MNQ en velas japonesas de **1 minuto**. Es el único timeframe que decide.
- **Todo sobre ese gráfico:** se marcan las zonas, se lee el volumen, se leen los niveles de entrada, stop y objetivo, y se envía la orden.
- **Los niveles salen del gráfico de MNQ:** se lee el máximo (largo) o el mínimo (corto) real de la vela y se le aplica el desplazamiento de un `TICK`.
- **Valores de MNQ:** $2,00 por punto · un `TICK` = $0,50.

#### `R-02` · Ventana operativa

Opera únicamente durante los 120 minutos siguientes a la apertura de la sesión americana.

**Cómo se aplica**

- **La ventana:** `VENTANA_OPERATIVA`, en hora de Nueva York. Fuera de ella no se coloca ninguna orden: ni antes del inicio ni después del fin.
- **En pantalla:** el gráfico de NinjaTrader está en **hora Colombia (UTC−5 fijo; `P-02`, opción B)**, así que la ventana se ve a las **08:30–10:30** en el horario de verano de Nueva York y a las **09:30–11:30** en el de invierno. Próximo cambio: **1 de noviembre de 2026**.
- **El ancla es la apertura americana**, nunca el número del reloj en pantalla.

#### Horarios de mercado en hora Colombia

Colombia es **UTC−5 fijo**: no aplica horario de verano. Todo lo demás se mueve alrededor.

| Época | Chicago (CT) | Nueva York (ET) |
|---|---|---|
| **Verano EE. UU.** *(mar–oct)* | = hora Colombia | Colombia **+1** |
| **Invierno EE. UU.** *(nov–mar)* | Colombia **−1** | = hora Colombia |

**Futuros CME Globex — NQ / MNQ**

| Evento | CT | Col — verano | Col — invierno |
|---|---|---|---|
| Apertura semanal (domingo) | 17:00 | 17:00 dom | 16:00 dom |
| Pausa diaria de mantenimiento | 16:00–17:00 | 16:00–17:00 | 15:00–16:00 |
| Cierre semanal (viernes) | 16:00 | 16:00 | 15:00 |

**Sesiones de efectivo**

| Mercado | Hora local | Col — verano | Col — invierno |
|---|---|---|---|
| Sídney (ASX) | 10:00–16:00 | 19:00–01:00 | 18:00–00:00 |
| **Tokio (TSE)** | 09:00–15:30 JST | **19:00–01:30** | **19:00–01:30** |
| Londres (LSE) | 08:00–16:30 | 02:00–10:30 | 03:00–11:30 |
| Fráncfort (Xetra) | 09:00–17:30 | 02:00–10:30 | 03:00–11:30 |
| NY — premercado acciones | 04:00 ET | 03:00 | 04:00 |
| **NY — apertura efectivo** | 09:30 ET | **08:30** | **09:30** |
| **Ventana operativa** | 09:30–11:30 ET | **08:30–10:30** | **09:30–11:30** |
| NY — cierre efectivo | 16:00 ET | 15:00 | 16:00 |

> 📌 **Tokio no se mueve nunca.** Japón no tiene horario de verano y Colombia tampoco: **19:00 Col es fijo las 52 semanas**. Por eso el inicio de la ventana de premercado (`R-15`) es el único ancla temporal del plan inmune al cambio de hora.

> ⚠️ **La semana de descuadre (`P-02`).** Europa cambia el **25 oct 2026**; EE. UU. el **1 nov 2026**. En esa semana Londres ya está en invierno y Nueva York todavía en verano: Londres abre a las 03:00 Col mientras NY sigue abriendo a las 08:30 Col. Es la única semana del año en que las dos columnas se mezclan.

**Fuentes:** [CME Group — Holiday and Trading Hours](https://www.cmegroup.com/trading-hours.html) · [CME Trading Hours 2026 (CrossTrade)](https://crosstrade.io/blog/cme-trading-hours-2026)

#### `R-03` · Plantilla de gráfico

Opera con un gráfico limpio: velas de 1 minuto y volumen, nada más.

**Cómo se aplica**

- **Único indicador:** **Volume Up Down** (NinjaTrader), sobre el gráfico de MNQ (`R-01`). El umbral de volumen del premercado se lee sobre esa barra, en la vela de 1 minuto.
- **Prohibido:** medias, osciladores, VWAP y perfil de volumen.
- **No se añade ninguna herramienta** al gráfico sin revisar antes este plan.

#### `R-04` · Tamaño de posición

El riesgo no pasa nunca de `RIESGO_MAX`. Se operan los contratos que caben: el riesgo de cada uno son los puntos del stop por $2, y el número se redondea hacia abajo. El número de contratos no importa.

**Cómo se aplica**

- **Contratos = `RIESGO_MAX` ÷ (puntos del stop × $2)**, redondeado **hacia abajo**: el riesgo nunca pasa de `RIESGO_MAX`. Los puntos del stop son los del stop estructural (`R-32`), medidos desde la entrada.
- **El riesgo se mide con los puntos del stop**, sin la comisión.
- **Si no cabe ni un contrato, no se opera:** es el caso de un stop por encima de `STOP_MAX` (`R-31`).
- **Lo decide solo el stop.** No cambia por capital, racha ni convicción.

Ejemplos, con el `RIESGO_MAX` de hoy:

| Stop (puntos) | Contratos | Riesgo |
|---|---|---|
| 100 | 1 | $200 |
| 50 | 2 | $200 |
| 25 | 4 | $200 |
| 10 | 10 | $200 |

---

## Estructura del precio  (3)

#### `R-05` · Corrida (= impulso)

Una corrida (= impulso) es la secuencia de velas que arranca cuando una vela supera el extremo de la anterior y termina en la primera vela que retrocede al menos 1 tick contra ella.

**Cómo se aplica**

- **Corrida alcista:**
  - **Nace:** `máximo[n] > máximo[n−1]`. La forman la vela `n−1` (**origen**) y la vela `n`.
  - **Tamaño mínimo:** **2 velas**. **Tamaño máximo:** **ninguno** — la sobreextensión no es un parámetro operativo, es contextualización (`C-01`).
  - **Vive mientras:** `mínimo[n] ≥ mínimo[n−1]`. El **color de la vela es irrelevante**.
  - **No se exige** que cada vela haga máximos más altos. Una **vela interior no corta**.
  - **Empate:** `mínimo[n] = mínimo[n−1]` → **no corta**.
  - **Muere:** `mínimo[n] ≤ mínimo[n−1] − 1 TICK`. Esa vela es ya **la primera del retroceso**.
- **🕯️ La misma vela puede matar el retroceso y ser corrida** *(desde `VUELTA_EN_VELA_DESDE`)*. Si una vela hace **primero** un mínimo por debajo del de la anterior —muere la corrida— y **después**, en el mismo minuto, un máximo por encima del de la anterior, esa vela es a la vez **el final del retroceso** (su mínimo) y **la corrida nueva** (su máximo). La corrida nueva nace en esa vela, que es su origen: es la excepción al tamaño mínimo de 2 velas. **Y al revés:** si una vela **primero** termina el retroceso y **después**, en el mismo minuto, hace mínimo por debajo del de la anterior, la corrida que acaba de nacer muere en esa misma vela: su máximo es el extremo de la corrida y su mínimo empieza el retroceso siguiente. **El orden lo dice el color**, como en `R-09`: vela azul, primero el mínimo; vela blanca, primero el máximo. Espejo en la bajista.
- **Corrida bajista (espejo):** nace con `mínimo[n] < mínimo[n−1]` · vive mientras `máximo[n] ≤ máximo[n−1]` · muere con `máximo[n] ≥ máximo[n−1] + 1 TICK`.
- **Primero la corrida:** se identifican su inicio y su fin antes de evaluar el retroceso.
- **En NinjaTrader:** a ojo sobre el gráfico de 1 minuto de MNQ, comparando extremos de velas consecutivas. Sin indicadores.
- **Terminología:** «corrida» e «impulso» son sinónimos. **El plan usa solo «corrida».**

#### `R-06` · Retroceso

El retroceso es la secuencia de velas que arranca en la vela que mata la corrida y termina cuando nace la siguiente corrida.

**Cómo se aplica**

- **Tras una corrida alcista:**
  - **Empieza:** primera vela con `mínimo[n] ≤ mínimo[n−1] − 1 TICK`. **Termina:** primera vela con `máximo[n] > máximo[n−1]`.
  - **🎯 Su nivel de referencia = el mínimo MÁS BAJO de todas las velas del retroceso.** No el de la primera, no el de la última.
  - **Color irrelevante:** una vela verde dentro del retroceso no lo termina si no hace máximo más alto.
- **Tras una corrida bajista (espejo):** empieza con `máximo[n] ≥ máximo[n−1] + 1 TICK` · termina con `mínimo[n] < mínimo[n−1]` · su nivel de referencia es el **máximo más alto**.
- **Un retroceso puede durar una sola vela y terminar en ella misma** *(desde `VUELTA_EN_VELA_DESDE`)*: es la vela que mata la corrida y, después, hace máximo por encima del de la anterior (`R-05`). Su nivel de referencia es el mínimo de esa vela.
- **Número de velas:** irrelevante, sin mínimo ni máximo. **Tamaño mínimo:** ninguno (`P-12`). **Tamaño máximo:** ≤ `STOP_MAX` (`R-31`).
- **El nivel de referencia define el retroceso, no el stop.** El stop se mide con `R-32`: el extremo alcanzado **desde que nació la zona** hasta la vela de rompimiento — no solo el extremo del retroceso que la originó.

#### `R-07` · La vela de apertura: origen sí, sesgo no

La primera vela de la ventana operativa —la **08:31** hora Colombia en el horario de verano de EE. UU., la **09:31** en el de invierno— **declara la dirección inicial de la sesión con su propio cuerpo**, y es la vela origen. Cierre por encima de su apertura → el mercado **inicia alcista**. Cierre por debajo → **inicia bajista**. Esa dirección dice por dónde empieza el día, pero **no obliga a operar en ese sentido durante toda la sesión**.

**Cómo se aplica**

- **Las velas anteriores a la ventana son premercado** —la 08:30 y anteriores en verano; la 09:30 y anteriores en invierno—. No sirven como `n−1` para `R-05` ni para `R-06`, ni para nada.
- **La dirección NO la declara la vela siguiente.** La declara la propia vela de apertura, por la posición de su cierre respecto de su apertura — salvo si la vela de apertura no tiene cuerpo:
- **Vela de apertura sin cuerpo** (cierra donde abrió): no declara dirección. La declara **la primera vela siguiente que pase de su máximo o de su mínimo**: si pasa del **máximo**, el día inicia **alcista**; si pasa del **mínimo**, **bajista**. Las velas que se quedan dentro de su rango no dicen nada.
- **Si esa vela pasa de los dos**, manda lo que hizo **primero**, según su color, igual que en el resto del plan: vela **azul**, primero el mínimo → **bajista**; vela **blanca**, primero el máximo → **alcista**.
- **La vela de apertura sigue siendo la vela origen** también sin cuerpo: la corrida se mide desde su **máximo** si el día inicia bajista, o desde su **mínimo** si inicia alcista.
- **Es la vela origen.** La corrida se mide desde su **mínimo** si es alcista, desde su **máximo** si es bajista.
- Desde la vela siguiente en adelante manda `R-05` con normalidad, comparando **siempre contra la vela inmediatamente anterior**.
- **Puede sostener zona** como cualquier otra vela.
- **No sesga la jornada: se buscan entradas de continuación en los dos sentidos.** Cada tramo, suba o baje, deja su zona al terminar, y esa zona sirve para entrar **a favor de ese tramo**: una zona nacida al final de una subida se opera larga cuando se rompe hacia arriba; una nacida al final de una bajada, corta cuando se rompe hacia abajo.

---

## Zonas  (13)

### — marcado —

#### `R-09` · Marcar una zona

Marca la zona sobre la vela designada, desde el borde de su cuerpo hasta el extremo de su mecha, y extiéndela hacia la derecha.

**Cómo se aplica**

- **La vela designada:** la de **máximo más alto** (corrida alcista) o **mínimo más bajo** (corrida bajista), contando desde el origen de la corrida **hasta la vela que dispara el retroceso, ambas incluidas**.
- **Cuándo:** al aparecer el retroceso (`R-06`), no antes.
- **Los límites:** del borde del cuerpo al extremo de la mecha. En una resistencia, el límite inferior es el borde superior del cuerpo —el cierre si la vela es verde, la apertura si es roja— y el superior, el máximo de la vela.
- **Vela sin mecha:** la zona es una línea en el extremo de la vela.
- **Vela sin cuerpo** (apertura = cierre): el cuerpo mide cero; la zona va de ese precio a la punta de la mecha.
- **El retroceso también marca zona:** el retroceso de una corrida alcista marca **soporte**, y el de una corrida bajista, **resistencia**. Sujeto a `R-12`: si el movimiento cruza el 50 % entre las zonas vecinas, no se marca.
- **Se extiende hacia la derecha** a lo largo del gráfico.
- **El rectángulo se dibuja desde la vela origen**, no desde la vela que confirma la zona.
- **Cuando una vela hace máximo mayor y mínimo menor, el orden de lo que hace por dentro decide qué vela sostiene la zona.** **Desde `VUELTA_EN_VELA_DESDE`, si la vela da las dos vueltas (`R-05`), sostiene las dos zonas**: la del retroceso, sobre su mínimo, y la de la corrida, sobre su máximo, cada una cuando se confirma.

#### `R-10` · Estirar la zona · rompimiento con mecha sin consecución

El precio rompe una zona **con mecha** —el cierre se queda dentro— y la consecución no llega. La zona se extiende hasta la punta de esa mecha: si es una **resistencia** se estira solo por arriba; si es un **soporte**, solo por abajo.

**Cómo se aplica**

El rompimiento con mecha sin consecución se acaba de dos maneras, y vale **la que llegue primero** — el disparador es el plazo **resuelto**, no el plazo vencido:

**Una ·** pasa el `PLAZO_CONSECUCION`, contado desde la vela siguiente a la del rompimiento, y la consecución no ha llegado.

**Otra ·** antes de que se cumpla ese plazo, el mercado arma una **estructura completa en sentido contrario**: una vela que no da la consecución y se va en contra, otra que hace retroceso, y una tercera que no sigue ese retroceso y vuelve en el sentido de la primera. **La zona se estira en esa tercera vela**, sin esperar más (`R-14`).

En cualquiera de los dos casos, la zona se extiende hasta la punta de la mecha que la rompió. **Qué borde se mueve lo decide el tipo de zona, no el lado del rompimiento:** una resistencia se estira solo por arriba; un soporte, solo por abajo. El otro borde no se mueve. Sigue habiendo **una sola zona**, más grande. No se crea ninguna zona nueva.

> 🔴 **Al estirarse, el rompimiento que la estiró se cierra** *(07/10/2026)*. La zona estirada vuelve a empezar en su borde nuevo: para traspasarla hace falta un **rompimiento nuevo** de ese borde y **su propia consecución**. Que el precio pase después de la punta de aquella mecha **no** es la consecución atrasada del rompimiento viejo: es, como mucho, un rompimiento nuevo.

> 🔴 **Un soporte nunca se estira hacia arriba, ni una resistencia hacia abajo.** Si el precio cruza la zona por el lado contrario —el cruce de vuelta, cuando ya la traspasó una vez—, **no hay nada que estirar**: ese cruce no la toca, solo la mata cuando llegue su consecución (`R-21`).

#### `R-11` · Zona apéndice · rompimiento con cuerpo sin consecución

El precio rompe una zona **con cuerpo** —el cierre queda fuera— y la consecución no llega. La zona original no se toca y nace una **segunda zona** sobre la mecha de la vela de rompimiento: un borde es el borde del cuerpo de esa vela, el otro es la punta de su mecha.

**Cómo se aplica**

El rompimiento con cuerpo sin consecución se acaba de dos maneras, y vale **la que llegue primero** — el disparador es el plazo **resuelto**, no el plazo vencido (`R-14`):

**Una ·** pasa el `PLAZO_CONSECUCION`, contado desde la vela siguiente a la del rompimiento, y la consecución no ha llegado.

**Otra ·** antes de que se cumpla ese plazo, el mercado arma una **estructura completa en sentido contrario**: una vela que no da la consecución y se va en contra, otra que hace retroceso, y una tercera que no sigue ese retroceso y vuelve en el sentido de la primera. **La apéndice nace en esa tercera vela**, sin esperar más.

En cualquiera de los dos casos **la zona original no se toca** y nace una **segunda zona** sobre la mecha de la vela de rompimiento: un borde es el **borde del cuerpo** de esa vela, el otro es la **punta de su mecha**. Quedan **dos zonas**, la original y su apéndice.

La apéndice se dibuja **desde la vela de rompimiento**, su vela origen, aunque no quede marcada hasta ese momento. Es del **mismo gris** que cualquier otra zona (`R-09`).

**🧱 La apéndice y su zona forman un BLOQUE** *(desde `BLOQUE_DESDE`)*:

- **Se dibujan por separado, pero se rompen y mueren juntas.** Si la apéndice tiene a su vez otra apéndice, todas son el mismo bloque.
- **Al nacer la apéndice, el rompimiento que la creó se cierra**, igual que cuando la zona se estira (`R-10`): para romper el bloque hace falta un rompimiento **nuevo** de su borde exterior, con su propia consecución.
- **Para entrar hay que romper el borde exterior del bloque**, la apéndice. Romper solo la zona original no da entrada: tendría la apéndice en contra.
- **El bloque queda inactivo cuando se supera en las dos direcciones por sus bordes exteriores** (`R-21`): rompimiento y consecución por la apéndice, y después por el otro lado de la zona original.
- **Solo es apéndice la zona que nace de un rompimiento SIN consecución.** La que deja una estructura nueva tras rompimiento **y** consecución es una zona normal e independiente, no forma bloque (`R-13`).

#### `R-12` · Zonas entre zonas — la regla del 50 %

Marca una zona entre dos zonas solo si el movimiento que la genera queda entero dentro de la mitad en la que empezó.

**Cómo se aplica**

- **Cuándo aplica:** hay una zona por arriba y otra por abajo.
- **La referencia del 50 %** (`UMBRAL_50`): el punto medio entre el borde interno de la zona superior y el borde interno de la inferior, **recalculado** contra la zona más cercana por arriba y la más cercana por abajo en ese momento.
- **Se mide el recorrido del precio —el movimiento—, NO el rectángulo de la zona.** Si el movimiento cruza el 50 % en algún punto, no se marca zona, aunque el rectángulo quede entero a un lado.
- **Quedar exactamente EN el 50 % sí marca;** hace falta superarlo por **≥1 tick** para anularla.
- **Una sola zona por banda y por jornada, y es la del primer retroceso** (`R-17`, Alfredo, 27/08/2026).
- Es una **prohibición con excepción rara** — el operador: *"pasa poco, pero sí pasa"*.

#### `R-13` · Superposición de zonas — se estira, no se duplica

Si la zona que ibas a marcar toca una existente, no marques una nueva: estira la existente.

**Cómo se aplica**

- **El disparador:** la zona candidata toca en cualquier punto una zona ya marcada **del mismo tipo**; el contacto de bordes cuenta.
- **Crear una zona nueva está prohibido** —salvo si la existente ya fue traspasada, punto siguiente—: se estira la existente hasta el extremo más lejano de la candidata. Queda **una** zona.
- **Si la existente ya fue traspasada** —tuvo rompimiento **y** consecución— *(desde `BLOQUE_DESDE`)*: **no se estira**. La candidata es una zona **normal e independiente**: nace aparte, **recortada en el borde** de la existente, porque dos zonas nunca se montan. Si queda entera dentro, no se marca nada. Cada una lleva su propia cuenta de traspasos (`R-21`). No es una apéndice ni forma bloque (`R-11`). Caso de origen: 21/10/2026, el soporte de la vela 8:40 bajo el de la 8:34, que la 8:38 rompió y la 8:40 traspasó: nace aparte (29.813,50 – 29.825,75) y el de la 8:34 muere solo a las 8:48.
- **Se estira SOLO hacia el nuevo extremo;** el otro borde no se mueve. No se engloba.
- **La zona estirada conserva su historial** de rompimientos y consecuciones (`R-21`).
- **Candidata dentro de la existente:** sin cambios; no hay nada que extender.
- **Si no se tocan, son dos zonas,** aunque las separe un tick. No hay distancia mínima que las junte.
- **No se solapan zonas de tipo distinto** mientras una esté vigente: una zona viva ocupa su franja de precio. Si la candidata toca una zona viva de tipo contrario, **nace recortada en el borde de esa zona**. Si queda entera dentro, no se marca nada.
- **Una resistencia superada cambia de papel a soporte** y sigue ocupando su franja.

#### `R-14` · El plazo de consecución es un tope, no una espera

El plazo de consecución (`PLAZO_CONSECUCION`) es un **tope, no una espera obligatoria**: si antes de que se cumpla el mercado **arma una estructura completa en sentido contrario al rompimiento**, la geometría se resuelve **en ese momento**, sin esperar a que se agote el plazo.

**Cómo se aplica**

**Qué cuenta como «estructura completa al contrario» — tres velas.** Tomando como ejemplo un **soporte roto hacia abajo** (al revés para una resistencia rota hacia arriba):

| Vela | Qué tiene que hacer | Condición medible |
|---|---|---|
| **1ª** | **no da la consecución y sube** | su mínimo **no pasa** del extremo de la vela de rompimiento |
| **2ª** | **hace retroceso** | su mínimo es **MENOR** que el de la vela anterior **y NO pasa** del extremo de la vela de rompimiento |
| **3ª** | **no sigue bajando: vuelve a subir** | aquí queda armada la estructura → **aquí se marca la zona** |

- **Si el retroceso de la segunda vela pasa del extremo** de la vela de rompimiento, **ya no es un retroceso: es la consecución**. No hay apéndice ni estiramiento; la zona queda traspasada.
- **Qué se marca:** exactamente lo mismo que al vencer el plazo — **solo cambia el momento**. Rompimiento con **mecha** → la zona original **se estira** hasta esa mecha (`R-10`). Rompimiento con **cuerpo** → nace la **zona apéndice**, del cuerpo de la vela de rompimiento hasta el final de su mecha (`R-11`). **Aplica igual a los dos caminos, sin excepción.**
- **Dibujo:** la apéndice es **del mismo gris que cualquier otra zona** y se dibuja **desde la vela de rompimiento**, que es su vela origen — aunque **no esté marcada** hasta el momento en que la estructura queda armada (`R-09`).
- **Simetría:** aplica igual hacia arriba. Resistencia rota **con cuerpo hacia arriba** + estructura **bajista** completa antes del plazo → la apéndice nace ahí mismo.
- **Si no hay estructura contraria:** se espera al `PLAZO_CONSECUCION` y se aplica `R-10` o `R-11`.
- **Si la zona nueva toca la existente,** `R-13` la convierte en extensión.

**⚠️ Excepciones**

- Si el precio simplemente se va en sentido contrario **sin hacer retroceso en el medio**, no hay estructura: se espera al plazo. **Caso real 20/07/2026 — el contraejemplo que la delimita:** la vela 8:40 rompe el soporte de la 8:37 con cuerpo. Después el precio sube **cuatro velas seguidas** (8:42, 8:43, 8:44, 8:45) **sin hacer retroceso en el medio**, así que nunca llega a armar la estructura contraria. La apéndice nace por plazo vencido, en la **8:45**. Subir no basta: hace falta la estructura completa.

#### `R-15` · Zona de premercado — la única que nace del volumen

En la ventana de premercado —desde las `PREMERCADO_INICIO` del día anterior hasta la apertura americana—, marca zona sobre **toda** vela cuyo volumen supere el umbral: `UMBRAL_VOL`. Fuera de esa ventana la regla no aplica.

**Cómo se aplica**

- **La ventana de escaneo:** desde `PREMERCADO_INICIO` (19:00 hora Colombia, 09:00 JST, la apertura de Tokio; fija todo el año) hasta la apertura del mercado americano, el inicio de `R-02`: 08:30 Col en verano de EE. UU., 09:30 Col en invierno. Son 13 h 30 en verano (~810 velas) y 14 h 30 en invierno (~870 velas).
- **No confundir con el sombreado gris** del indicador Premercado.1, que empieza a las 15:00 Col del día anterior y llega a las 08:30 Col: es **solo visual** y no define dónde se buscan zonas.
- **El umbral:** `UMBRAL_VOL`, sobre la barra del indicador Volume Up Down (`R-03`). Es un **parámetro ajustable**, no un número fijo del método: lo fija el operador y **no se cambia con la sesión empezada**.
- **Se marcan TODAS las velas que superen el umbral,** sin seleccionar. No solo el extremo del grupo; `R-13` fusiona las que se tocan.
- **El color decide dónde va la zona:** vela alcista → sobre la **mecha superior**; vela bajista → sobre la **mecha inferior**.
- **La apertura decide si es soporte o resistencia.** Con la apertura de la primera vela de la ventana (`R-07`): la zona que queda **por debajo** es **soporte**; la que queda **por encima**, **resistencia**. Si esa vela abre **dentro** de una zona, la zona no es ni una cosa ni la otra hasta que el precio salga de ella con **rompimiento y consecución** (`R-18`): si sale por arriba queda soporte, y si sale por abajo, resistencia. **Esa salida cuenta como su primer traspaso** (`R-21`): si después el precio la traspasa también en el otro sentido —rompimiento y consecución—, la zona queda superada en las dos direcciones y es **inválida**.
- **Todo se lee desde la primera vela de la ventana,** ella incluida. Lo que haga el precio con una zona de premercado **antes** de la apertura no cuenta: ni rompimientos ni consecuciones.
- **Los límites:** del borde del cuerpo al extremo de la mecha, igual que `R-09`.
- **Después se comporta como cualquier zona:** `R-21`, `R-10`, `R-11`, `R-12`, `R-13` y `R-14` aplican sin excepción. También hace de **borde de banda** para `R-17`.

**⚠️ Excepciones**

- **Tras la apertura del mercado americano la regla del volumen se APAGA:** dentro de la sesión solo se marcan zonas por estructura (`R-09`), sin importar el volumen de la vela.

#### `R-16` · Cuándo se dibuja cada zona

Las dos zonas que genera una estructura **no se dibujan en el mismo momento**. La zona de la corrida se marca al aparecer el retroceso. La zona del retroceso solo se dibuja cuando el retroceso queda **confirmado**; hasta entonces se marca una **línea provisional** de nivel.

**Cómo se aplica**

Tras una corrida **alcista**:

| | Cuándo | Qué se dibuja |
|---|---|---|
| **Zona de la corrida** (RESISTENCIA) | En la **primera vela del retroceso**, en vivo | **Zona** completa y ya definitiva (`R-09`, `R-14`) |
| **Zona del retroceso** (SOPORTE) | Mientras el retroceso sigue vivo | **Línea provisional** en el mínimo más bajo alcanzado hasta ese momento. Se **baja** con cada vela que hunda más el mínimo |
| | Al aparecer una vela con **máximo mayor** → retroceso confirmado | La línea se convierte en **zona** sobre la vela del mínimo más bajo, aplicando `R-09` |

- **Espejo bajista:** la corrida marca **soporte** en vivo; el retroceso lleva la línea provisional en el **máximo más alto** hasta que una vela hace **mínimo menor**.
- **La línea provisional no opera.** No es zona: no admite rompimiento, ni consecución, ni reingreso. Solo señala el nivel.
- **Sigue sujeta a `R-12`.** Al confirmarse, si el movimiento cruzó el 50 % entre bordes internos, la línea **no llega a ser zona** y se borra.
- **Consecuencia sobre `R-14`:** un retroceso nuevo **marca la zona de la corrida** en su **primera vela, al aparecer**; pero **su propia zona no existe hasta que termina**. Y un retroceso nuevo **NO mata la orden pendiente** (`R-29`).

#### `R-17` · Una sola zona entre zonas, por banda y por jornada

Dentro de una banda entre dos zonas se marca **como máximo una** zona en toda la jornada, y el turno es **del primer retroceso** que aparezca dentro.

**Cómo se aplica**

| # | Paso |
|---|---|
| 1 | La **banda** va del borde interno de la zona de abajo al borde interno de la de arriba |
| 2 | El **primer retroceso** que aparezca dentro de esa banda la resuelve. El primer retroceso es el movimiento entero. Si cruza la banda y acaba estirando la zona del borde, **ese retroceso gasta el turno**: la banda queda cerrada igual, aunque la zona que deja no quede dentro de ella |
| 3 | Si respeta el 50 % (`R-12`) **se marca**; si no lo respeta **no se marca** |
| 4 | **En los dos casos la banda queda cerrada** para el resto de la jornada operativa |
| 5 | La banda **no se vuelve a abrir** aunque se mueran las zonas que la formaron: ni la resistencia de arriba, ni el soporte de abajo, ni la propia zona de dentro devuelven el turno al quedar traspasadas por los dos lados |
| 6 | Solo se marcan zonas que **salgan fuera** de esa banda — y salir fuera es `R-18`, no geometría |
| 7 | Una **zona de premercado** (`R-15`) cuenta como **borde de banda** igual que cualquier otra zona viva |
| 8 | 🔴 **Una zona inválida sigue ocupando su sitio.** El turno se cuenta sobre **todas** las zonas —activas e inválidas— y también sobre las que se marcaron **antes de que la banda existiera**. Deja de valer como zona; **no deja de ocupar el sitio**. Lo que queda cerrado es **la banda entera**, no solo el rectángulo de la zona muerta |

#### `R-18` · Salir de una zona es rompimiento + consecución

Salir de una zona o de una banda es rompimiento más consecución, no geometría.

**Cómo se aplica**

- **No se marca ninguna zona al otro lado de una zona viva cuyo rompimiento esté todavía esperando su consecución.**
- **Decide el extremo del movimiento, no el rectángulo** de la zona candidata: si el extremo pasa el borde de esa zona, no se marca — aunque el rectángulo de la zona nueva se solape con el de la vieja.
- **La prohibición se levanta cuando llega la consecución:** entonces la zona nueva se marca sobre la vela del **nuevo extremo**, no sobre la que rompió.

### — vigencia —

#### `R-20` · Rompimiento y consecución

Rompimiento es superar el borde de la zona por al menos un tick; consecución es superar por un tick el extremo de la vela de rompimiento. La consecución que **traspasa** una zona no tiene plazo.

**Cómo se aplica**

- **Rompimiento:** un `TICK` más allá del borde de la zona. El cierre de la vela de rompimiento es irrelevante para que haya rompimiento — **la mecha basta**.
- **Con cuerpo o con mecha:** el rompimiento es **con cuerpo** si el cierre queda más allá del borde traspasado; **con mecha**, si no.
- **Consecución al alza:** máximo de la vela de rompimiento + 1 `TICK`. **A la baja:** mínimo de la vela de rompimiento − 1 `TICK`.
- **El traspaso de la zona NO tiene plazo:** el rompimiento queda pendiente indefinidamente y la consecución lo confirma cuando llegue, aunque sea muchas velas después — **salvo que la zona se estire** (`R-10`): el estiramiento cierra ese rompimiento, y para traspasar la zona estirada hace falta uno nuevo con su propia consecución *(07/10/2026)*.
- **El `PLAZO_CONSECUCION`**, contado desde la vela siguiente a la de rompimiento, gobierna solo **la geometría de la zona** (`R-10`, `R-11`, `R-14`) y **la vida de la orden** (`R-29`), no el traspaso. Cuando nace la **apéndice**, las dos cosas ocurren sobre el **mismo** rompimiento: primero nace la apéndice y más tarde el traspaso de la zona original se confirma igual. Cuando la zona **se estira**, no: el rompimiento se cierra ahí (`R-10`).

#### `R-21` · Vigencia e invalidación de una zona

Una zona deja de tener efecto cuando ha sido superada en las dos direcciones.

**Cómo se aplica**

- **Dos estados, sin grises.** **Activa** = cuenta para la operativa. **Inactiva** = superada en las dos direcciones.
- **Superada en una dirección** = rompimiento **y** consecución en ese sentido. Solo rompimiento, sin consecución → la zona sigue vigente.
- **🔄 Superada en una dirección, cambia de papel** *(plan 3.62, 16/11/2026)*: el soporte roto pasa a ser **resistencia**, y la resistencia rota pasa a ser **soporte**. Sigue activa y sirve para todo lo que sirve una zona: para entrar, para tapar o filtrar un objetivo, para ver si se cruza con otra zona y para saber cuándo queda inactiva. Su rompimiento en sentido contrario, con consecución, puede ser una entrada (`R-26`, forma c).
- **Una zona inválida no cuenta para nada como zona:** ni bloquea el objetivo, ni sirve para entrar, ni cuenta para medir el 50 % entre zonas. Se retira del cálculo de los filtros.
- **Pero sigue ocupando su sitio:** la banda que ya gastó su zona no se reabre porque la zona muera (`R-17`, punto 8). **Deja de valer como zona; no deja de ocupar el sitio.**
- **Se conserva dibujada** en tono muy tenue, solo como recuerdo visual.
- **Las zonas no envejecen** (`D-07`): una zona es activa o inactiva, sin grados.
- **Un bloque —una zona y sus apéndices (`R-11`)— se supera como una sola zona**, por sus bordes exteriores *(desde `BLOQUE_DESDE`)*, y queda inactivo entero: todas sus zonas a la vez.

#### `R-22` · La vela que confirma un traspaso no abre el rompimiento contrario

La vela que da la consecución de un traspaso **no cuenta a la vez** como rompimiento del lado contrario. El rompimiento contrario se busca **a partir de la vela siguiente**.

**Cómo se aplica**

- Tras la vela de consecución de un traspaso, el rompimiento del lado contrario se busca **desde la vela siguiente**, aunque la mecha de la propia vela de consecución toque el otro borde.

---

## Setup y entrada  (5)

#### `R-24` · Tipo de orden y momento de colocación

Entra siempre con orden stop en reposo colocada al cierre de la vela de rompimiento.

**Cómo se aplica**

- **Largo → Buy Stop Market** por encima del precio: máximo de la **vela de rompimiento** + 1 `TICK`.
- **Corto → Sell Stop Market** por debajo: mínimo de la vela de rompimiento − 1 `TICK`.
- **El nivel se lee en el gráfico de MNQ** y la orden va **al cierre de la vela de rompimiento**, en el Chart Trader de ese gráfico, tipo `Stop Market`. Si su stop no cabía y llega un retroceso nuevo, va al cierre de la vela de ese retroceso, al mismo nivel (`R-32`, plan 3.64).
- **Colocar y esperar. No se persigue el precio a mano.** Orden a mercado y orden límite: prohibidas.

#### `R-25` · Setup Continuación

Un IRI —corrida, retroceso, zona y rompimiento de esa zona— y su consecución, **hacia un espacio nuevo**: más allá del objetivo no hay ninguna zona activa nacida desde la apertura. La consecución es la entrada.

**Cómo se aplica**

| # | Paso | Regla |
|---|---|---|
| 1 | **Corrida** | `R-05` |
| 2 | **Retroceso** | `R-06` |
| 3 | Se marca la **zona** en la vela extrema de la corrida. Alcista → RESISTENCIA · Bajista → SOPORTE | `R-09` |
| 4 | **Rompimiento** de esa zona por **≥1 `TICK`**, en el sentido de la corrida — y solo si la corrida es fluida (`R-40`) | `R-20` |
| 5 | **Consecución** ≥1 `TICK` más allá del extremo de la vela de rompimiento ← **ENTRADA** | `R-20` + `R-24` |

- **Direcciones:** **Continuación alcista** (compra) · **Continuación bajista** (venta), espejo exacto.
- **Plazo de la consecución:** `PLAZO_CONSECUCION`, desde la vela siguiente a la de rompimiento. Lo habitual es que llegue en la 1ª o la 2ª (`C-09`).
- **Zona requerida:** sí — y la genera el propio impulso del paso 1. **No existe Continuación sin zona.**
- **Filtro de objetivo:** solo **zona vigente** (`R-21`). El punto de referencia **no** aplica a la Continuación (`R-41`).
- **La orden:** Stop Market al cierre de la vela de rompimiento, en el nivel de consecución (`R-24`).

**⚠️ Excepciones**

- Si se agota el `PLAZO_CONSECUCION` sin consecución, la **entrada** queda invalidada. El destino de la **zona** lo deciden `R-10` y `R-11`.

#### `R-26` · Setup Reingreso

Se opera hacia **una zona ya cotizada en el día**: una zona activa nacida desde la apertura de Nueva York, más allá del objetivo, a la que el precio puede ir a testear, con el camino libre hasta el objetivo. Nace de tres maneras: **(a)** un rompimiento con consecución que falla, y el precio atraviesa la zona entera en sentido contrario; **(b)** el mercado frena, cambia de tendencia y rompe con consecución la zona contraria hacia esa zona ya cotizada; o **(c)** una zona ya superada, que **cambió de papel**, se rompe con consecución en sentido contrario. **El stop de todo reingreso va en el extremo del último retroceso** (`R-32`).

**Cómo se aplica**

Los pasos, para la forma a:

| # | Paso |
|---|---|
| 1 | Sobre una zona hay **rompimiento + consecución** (`R-20`) |
| 2 | 🔴 **La consecución falla**: el precio no continúa en esa dirección y vuelve a la zona — **sin plazo de velas** mientras la zona esté viva, ver abajo |
| 3 | El precio **atraviesa la zona entera y SOBREPASA el borde contrario** → **vela de reingreso**. Alcista: supera el **borde superior** del soporte. Bajista: supera el **borde inferior** de la resistencia. **No basta con tocar la zona.** Esta vela hace de vela de rompimiento |
| 4 | **Consecución** ≥1 `TICK` más allá de la vela de reingreso ← **ENTRADA** (`R-24`) |
| 5 | 🔴 El **objetivo debe caber dentro del punto de referencia** (`R-41`) |
| 6 | 🔴 **Tiene que haber una zona a la que ir a testear:** una zona **activa** (`R-21`) en la dirección del reingreso, **entera más allá del objetivo**. Bajista: por debajo del objetivo. Alcista: por encima. **Cualquier zona activa nacida desde la apertura** de Nueva York, soporte o resistencia, **a cualquier distancia**; **una zona de premercado no cuenta** (plan 3.52): ir hacia ella es Continuación. El objetivo sigue siendo 1:1 (`R-32`): **no tiene que llegar a esa zona, basta con que exista.** Sin esa zona **no hay reingreso** |

- **🔴 El reingreso no tiene plazo de velas** *(plan 3.51, 22/10/2026)*. **Mientras la zona esté viva**, la vela de reingreso puede llegar en cualquier vela después de la consecución —también después de que el precio haya pasado del extremo de la vela de consecución—, **siempre que tenga espacio de recorrido**: el riesgo dentro de `STOP_MAX` (`R-31`), ninguna zona activa entre la entrada y el objetivo (`R-32`), ningún punto de referencia vivo en contra (`R-41`) y una zona a la que ir más allá del objetivo (paso 6). Hasta la 3.50 decía *«el reingreso es inmediato o no es»*: la ventana se cerraba en cuanto el precio pasaba del extremo de la vela de consecución (27/08/2026).
- **El `PLAZO_CONSECUCION` de `R-20` no limita cuándo llega la vela de reingreso:** su límite es la vida de la zona. Sí limita la vida de la orden (`R-29`), como en cualquier setup.
- **🔀 Forma b — el cambio de tendencia** *(plan 3.52, 29/10/2026)*. El mercado frena y deja una zona que no rompe; deja después la zona contraria, la rompe con consecución, y **más allá del objetivo hay una zona activa nacida desde la apertura** (ya cotizada). Ese rompimiento **no es una Continuación sino un Reingreso**: lo que busca es volver a esa zona. Se opera como la Continuación —entrada en la consecución, objetivo 1:1— pero con el stop del Reingreso, en el extremo del último retroceso (plan 3.62), y con los filtros del Reingreso: riesgo dentro de `STOP_MAX`, ninguna zona activa ni punto de referencia vivo entre la entrada y el objetivo. **No pide la fluidez de la Continuación** (`R-40`): pide un cambio de tendencia. Y como es Reingreso, **se opera también en día de Fed** (`R-36`).
- **🔄 Forma c — la zona que cambia de papel** *(plan 3.62, 16/11/2026)*. Una zona superada en un sentido —rompimiento **y** consecución— **cambia de papel** (`R-21`): el soporte roto pasa a ser resistencia, y la resistencia rota pasa a ser soporte. Si después el precio **la rompe en sentido contrario** (`R-20`: la vela pasa el borde, como en la Continuación) y llega la **consecución**, eso es una entrada, en la consecución. **Lo que decide el setup es a dónde va el objetivo**, como en la forma b: con una zona activa nacida desde la apertura más allá del objetivo (el precio ya cotizó ahí), **Reingreso**, con sus filtros. Con el camino libre sería Continuación, y **no se opera**: para una Continuación se espera a que se forme una zona nueva (`R-40`). No hace falta que una sola vela atraviese la zona entera. Ese segundo traspaso deja la zona inactiva (`R-21`), pero la entrada ya la dio. **Una sola vez por zona.**
- **🎯 El stop de todo reingreso —formas a, b y c— va en el extremo del último retroceso** antes del rompimiento (`R-32`, plan 3.62). Alcista: el mínimo del último retroceso; bajista: el máximo. Si el precio fue más allá después de ese retroceso, el stop va con él. Riesgo y objetivo, los mismos que en la Continuación: `STOP_MAX` y 1:1.
- **🔑 La misma vela puede cerrar el rompimiento fallido y abrir el reingreso.** Si la vela que da la **consecución** del rompimiento se da la vuelta dentro del mismo minuto, atraviesa la zona entera y sale por el borde contrario, **esa misma vela es a la vez consecución y vela de reingreso**. No se exige una vela posterior.
- **🕯️ Pero solo si la consecución llegó primero.** Solo se piensa en reingreso **después** de que llega la consecución. Cuando la consecución y la vuelta a través de la zona caen en la misma vela, el orden lo dice su color —el mismo criterio que para las zonas (`R-09`) y para la orden (`R-29`)—: **vela blanca, primero el máximo; vela azul, primero el mínimo**. Un reingreso **bajista** de una sola vela necesita vela **blanca** (primero la consecución arriba, después la vuelta abajo); uno **alcista**, vela **azul**. Si el color dice lo contrario, el precio atravesó la zona **antes** de la consecución: no es un rompimiento que falla, y **en esa vela no hay reingreso**.
- **Vela de consecución sin cuerpo** (apertura = cierre): la consecución **cuenta** —el precio pasó del extremo de la vela de rompimiento, sea cual sea el color—, pero sin color no se sabe qué llegó primero, así que **esa vela no es vela de reingreso**: se mira lo que hace el precio después.
- **🔴 Sin zona a la que ir, no hay reingreso.** Si en la dirección del reingreso no queda ninguna zona activa más allá del objetivo, el precio tiene **camino libre**, y el camino libre es terreno de la Continuación, no del Reingreso: ese rompimiento fallido no se opera. Se suma a los otros dos filtros del objetivo, no los sustituye: entre la entrada y el objetivo sigue sin poder haber ninguna zona activa (`R-32`) ni ningún punto de referencia vivo (`R-41`).
- **Cuándo se mira:** al poner la orden, con las zonas activas de ese momento, como los demás filtros; y otra vez si la orden se vuelve a poner tras una noticia roja (`R-35`). Con la orden puesta no hace falta vigilarla: la zona está más allá del objetivo y el objetivo más allá de la entrada, así que el precio no puede llegar a ella sin llenar antes la orden.
- **Dirección:** en la forma a, contraria al rompimiento fallido; en la forma b, la del rompimiento, hacia la zona ya cotizada; en la forma c, contraria al primer traspaso de la zona.
- **Filtro propio — el punto de referencia (`R-41`):** el objetivo tiene que quedar del lado de dentro del nivel de referencia de **cualquier retroceso vivo** que quede entre la entrada y el objetivo; ese nivel muere cuando una vela **cierra** más allá. Si el objetivo lo pasa, **el reingreso es inválido y no se opera**.
- **La orden:** Stop Market al cierre de la vela de reingreso, en el nivel de consecución. **Se comprueba el punto de referencia antes de enviarla.**

#### `R-40` · Corrida fluida

**Solo se entra en el rompimiento de la zona de una corrida FLUIDA.** Una corrida es fluida cuando la secuencia sale bien **tres veces seguidas**: la corrida deja su zona · el retroceso no se pasa · y la corrida siguiente rompe esa zona.

**Cómo se aplica**

**Cómo se emparejan corrida y retroceso.** La vela de apertura dice cómo **empieza el primer movimiento**, no la dirección del día (`R-07`). **Cada tramo se juzga en su propio sentido:** una corrida alcista con el retroceso que viene justo después de ella, y una corrida bajista con el suyo.

**Las tres condiciones**, sobre la zona que se va a romper, antes de colocar la orden:

| | Condición |
|---|---|
| **1** | la **corrida** deja su zona al terminar (`R-09`) |
| **2** | el **retroceso no se pasa**: mide menos que su corrida. Empate cuenta como que no se pasa |
| **3** | la **corrida siguiente rompe** esa zona. Vale aunque la rompa la misma vela que hace el retroceso: primero va en contra y después rompe |

Cumplidas las tres, ese rompimiento es la entrada — el cuarto paso de la Continuación (`R-25`). Los dos primeros se miden sobre el zigzag: la corrida, de su punto de arranque a su extremo; el retroceso, de ese mismo extremo a su nivel de referencia (`R-06`).

**Las cuatro formas de fallar**, y basta una:
- **A · El retroceso se pasa.** Mide más que su corrida: la zona de esa corrida ya no da entrada. **La zona que deja ese retroceso no cae con ella:** se juzga en su propio sentido, como primer o segundo IRI.
- **B · La corrida siguiente no rompe.** Llega a la zona y no la pasa, **o la rompe sin consecución y se devuelve**. Esa zona ya no da entrada, aunque el precio la vuelva a romper más tarde.
- **C · Es el primer IRI después de un movimiento contrario.** Aunque cumpla las tres condiciones, no es fluido. Se espera un **segundo IRI** en ese sentido, con su zona nueva **entera más allá** de la del primero, y se entra en la consecución del rompimiento de esa zona.
  - **Un retroceso del movimiento contrario no es un IRI** *(plan 3.53, 29/10/2026)*. Si después de una corrida el movimiento contrario **vuelve a tocar el punto donde arrancó esa corrida** —sin pasarlo—, esa corrida era el **retroceso del movimiento contrario**: romper su zona **no cuenta como primer IRI**, y el primer IRI en ese sentido **sigue pendiente**. Si el movimiento contrario lo **pasa**, manda la forma A, como siempre.
- **D · Mercado mixto.** Cuando un tramo llega más allá del **punto donde empezó** el IRI anterior, no se opera en ningún sentido hasta que se arme un IRI por fuera de **los extremos: la resistencia más alta y el soporte más bajo**. Después se espera el segundo IRI, como en C.

**El bloqueo es del sentido que perdió la fluidez**, no de esa zona ni del día. Perdida la fluidez, **no se opera ningún rompimiento en ese sentido**, sea cual sea la zona — incluidas las **zonas de premercado** (`R-15`), que no tienen corrida detrás y a las que por eso no se les puede mirar si su corrida fue limpia: el bloqueo las alcanza igual. **El otro sentido lleva su propia cuenta.**

**El rompimiento directo** (término del operador). Con el sentido bloqueado, el mercado acabará rompiendo la zona. **Ese rompimiento no se opera nunca:** por parámetros cumple, pero el mercado está lateral y por contexto pierde probabilidad. Sirve solo como primer paso de la recuperación.

**Cómo vuelven las entradas**, en este orden:
1. **Primero**, que la zona quede **rota con su consecución** — el rompimiento directo, que no se opera.
2. **Después**, que el mercado arme un **IRI nuevo entero más allá**: una corrida que deje su zona, un retroceso que la confirme, y el rompimiento de esa zona con su consecución. La zona nueva tiene que quedar **entera más allá** de la bloqueada —por encima si se busca largo, por debajo si se busca corto—; no basta con que la entrada la supere. **Se entra en ese rompimiento, no antes.**

**Se puede volver a perder.** Ese IRI nuevo **se juzga desde cero** con estas mismas tres condiciones. El desbloqueo no vale para toda la jornada: si el IRI siguiente tampoco es fluido, el sentido se vuelve a bloquear y hay que esperar otro.

> 🔑 **La zona bloqueada no se muere.** Sigue vigente: se dibuja, tapa objetivos (`R-32`), hace de borde de banda (`R-17`) y se rompe e invalida como cualquier otra (`R-20`, `R-21`). Lo único que se descarta es **entrar en su rompimiento**.

> 🔴 **No es un filtro de riesgo disfrazado.** Es independiente de `STOP_MAX`: una entrada puede caber de sobra en el tope y quedar fuera igual. Y solo afecta a las **continuaciones** (`R-25`); el Reingreso (`R-26`) no se toca.

#### `R-41` · Punto de referencia

**El objetivo de un reingreso no puede pasar del nivel de referencia de un retroceso anterior que siga vivo.** Solo aplica al reingreso.

**Cómo se aplica**

- **Qué es un punto de referencia:** el **nivel de referencia de un retroceso** (`R-06`) — el mínimo más bajo si el retroceso baja, el máximo más alto si sube. Es el mismo vértice que ya dibuja el zigzag de corridas y retrocesos; no es un nivel nuevo.
- **Cuántos hay:** **todos** los retrocesos dejan uno, se dibujen o no — el operador: *"normalmente todos los retrocesos serían puntos de control"*.
- **Cuál manda:** el punto de referencia **vivo más cercano a la entrada** que quede **entre la entrada y el objetivo**. Los de fuera de ese tramo no estorban. No se limita al retroceso que originó la zona: vale cualquiera — por eso **una zona de premercado también puede dar reingreso**.
- **Criterio de descarte:** si el objetivo **pasa** de ese nivel, el reingreso no se opera. Si cae **justo encima**, se opera: solo descarta pasarlo.
- **Cuándo se rompe:** cuando una vela **CIERRA** más allá del nivel. El pinchazo de mecha **no** lo rompe. Roto, deja de contar y no estorba ningún objetivo a partir de ahí.
- **Alcance:** **solo reingresos** (`R-26`). Las continuaciones (`R-25`) no lo miran.
- **Con los otros filtros:** va junto al de **zonas vigentes** (`R-21`). Los dos tienen que pasar.
- **Dibujo:** no se dibujan todos — el gráfico se llenaría. Se dibuja **solo cuando aparece un reingreso**, para comprobar si el objetivo está libre:

| | |
|---|---|
| Vivo | flecha punteada, **naranja oscuro `#FF9A3C`**, contraste bajo, extendida hacia la derecha |
| Roto | contraste más leve y **se corta una vela después** de la que lo rompió |

> 🔴 **Ojo: aquí el rompimiento se lee por el CIERRE.** Es la única cosa del plan que **no** se rompe por la mecha. Una zona se rompe con que la mecha la pase por un tick (`R-20`); un punto de referencia **necesita que una vela cierre más allá**. Si algún día esto se olvida, el filtro deja de funcionar: casi todos los puntos de referencia acaban pinchados por una mecha en algún momento.

---

## Riesgo, orden y gestión  (5)

#### `R-28` · Una operación, la primera que se llene, y ahí termina el día

Opera el **primer setup válido** cuya orden se llene, y solo ése: como máximo `OPS_POR_SESION`. Al llenarse la orden **termina el día**: la operativa y el análisis.

**Cómo se aplica**

- **El primero, sin comparar:** en orden cronológico, se opera el primer setup que cumpla todas las condiciones. **Prohibido** compararlo con setups posteriores o esperar uno mejor.
- **El cupo:** órdenes llenadas por sesión ≤ `OPS_POR_SESION`. Se consume **al llenarse** la orden, acabe en objetivo o en stop. **Una orden colocada y no llenada NO consume el cupo.**
- **Al llenarse:** se ajustan stop y objetivo (`R-31`) y se cierra el análisis. Solo queda esperar el resultado.
- **Prohibido después del llenado:** colocar otra orden —aunque aparezcan setups válidos—, marcar zonas nuevas y buscar setups. El resto de la sesión se ignora.
- **Al cerrar la operación:** bitácora, observaciones, pantallazo, y **cerrar NinjaTrader**.

**⚠️ Excepciones**

- Un setup válido cuya orden caduque sin llenarse (`R-29`) **no consume el cupo ni bloquea los siguientes**: se puede esperar otro setup dentro de la ventana.

#### `R-29` · Caducidad de la orden pendiente

Mantén la orden pendiente hasta que se llene, hasta que se agote el plazo de consecución, hasta que el precio vuelva al punto del stop, o hasta el fin de la ventana.

**Cómo se aplica**

- **Se cancela al ocurrir lo PRIMERO de estas tres causas:**
  1. **Pasa el `PLAZO_CONSECUCION` desde el rompimiento sin que llegue la consecución** — es decir, sin que el precio alcance el nivel de la orden.
  2. **El precio vuelve al punto del stop**, tal como lo define `R-32`: el extremo alcanzado **desde que nació la zona** hasta la vela de rompimiento — no solo el extremo del retroceso que la originó. **Salvo la orden que salió de un retroceso nuevo** (`R-32`, plan 3.64): si el precio pasa su stop, el retroceso sigue y el stop va con él; se cancela solo si con el stop nuevo ya no se cumplen las reglas.
  3. Es la hora de `CANCELACION_FINAL`.
- **NO cancela:** ⚠️ **la aparición de un retroceso nuevo.** Un retroceso nuevo deja la orden intacta. Si el stop del rompimiento ya cabía, el del retroceso nuevo también vale: el operador elige cuál toma (plan 3.64); el bot se queda con la orden que ya puso.
- **🔑 La caducidad se comprueba ANTES del llenado.** Pasado el plazo la orden ya no existe y no puede llenarse, aunque el precio toque el nivel en esa misma vela.
- **🕯️ Cuando una misma vela toca el nivel de la orden y el stop,** se aplica el orden de la vela —el mismo que decide qué vela sostiene la zona (`R-09`)—: **vela azul, primero el mínimo; vela blanca, primero el máximo**. **Si llega antes al nivel de la orden, se llena**, y el stop puede saltar en esa misma vela. **Si llega antes al stop, la orden se cancela** sin llenarse.
- **Al cancelar:** se descarta el setup. **El cupo de `R-28` no se consume**: se puede esperar un setup nuevo dentro de la ventana de `R-02`.

#### `R-31` · Configuración de ejecución (ATM `K1`)

Ejecuta con la ATM `K1` al valor de `ATM_DEFECTO` y ajusta stop y target a mano tras el llenado, en ese orden.

**Cómo se aplica**

- **La ATM:** **`K1`** · los contratos de `R-04` · Auto Breakeven **OFF** · Auto Trail **OFF** · stop y objetivo provisionales en `ATM_DEFECTO`, que depende de los contratos: **cantidad y stop provisional se ponen antes de enviar la orden**.
- **Filtro antes de enviar:** el stop estructural debe ser **≤ `STOP_MAX`**. La distancia se mide entre la **entrada** y el stop estructural de `R-32`: en la Continuación, el extremo alcanzado **desde que nació la zona** hasta la vela de rompimiento; en el Reingreso, el extremo del **último retroceso** antes del rompimiento (plan 3.62). Si lo supera **aunque sea por 1 tick, no se opera** — en esa vela: dentro del plazo de consecución puede llegar un **retroceso nuevo** con un stop que sí quepa (`R-32`, plan 3.64).
- **Tras el llenado:** 1º el stop a su referencia estructural · 2º el objetivo a 1:1 (`R-32`).
- **Una vez ajustados, stop y objetivo no se vuelven a mover** (`R-33`).

| | Qué es | Cuándo actúa |
|---|---|---|
| **`ATM_DEFECTO`** | stop provisional hasta el ajuste manual | **después** del llenado |
| **`STOP_MAX`** | filtro de entrada | **antes** de enviar |

#### `R-32` · Stop y target

Ancla la regla en el nivel de entrada, mide el stop hasta su referencia estructural y pon el target a esa misma distancia.

**Cómo se aplica**

| Paso | |
|---|---|
| **1** | La regla se ancla en el **nivel de entrada** (la consecución) |
| **2** | Se mide el stop hasta su referencia estructural |
| **3** | El objetivo recorre **esa misma distancia** al otro lado — `RATIO_TARGET` |

**Dónde va el stop** (`ORIGEN_DEL_STOP`):

| Setup | Alcista (compra) | Bajista (venta) |
|---|---|---|
| **Continuación** | punto **más bajo alcanzado desde que nació la zona hasta el rompimiento** | punto **más alto alcanzado desde que nació la zona hasta el rompimiento** |
| **Reingreso** (formas a, b y c) | **mínimo del último retroceso** antes del rompimiento | **máximo del último retroceso** antes del rompimiento |

> 🔄 **Reingreso, desde la 3.62 (16/11/2026):** *"el extremo del último retroceso, para todos los reingresos"*. Hasta la 3.61 iba en el extremo de la corrida fallida (forma a) o en el de la Continuación (forma b). Si el precio fue más allá después de ese retroceso, el stop va con él.

> 🔴 **No es solo el extremo del retroceso que originó la zona.** Cuenta **todo** lo que el precio haya hecho mientras la zona estuvo viva, hasta la vela de rompimiento. Si la zona aguanta muchas velas y el precio se aleja más que en su retroceso original, el stop se va con él.

**Los cuatro filtros que pueden anular la operación:**

| # | Comprobación | Aplica a |
|---|---|---|
| 1 | stop estructural ≤ `STOP_MAX` (`R-31`) | los dos setups |
| 2 | el objetivo 1:1 **libre de zonas vigentes** (`R-21`): camino de recorrido sin nada en contra | los dos setups |
| 3 | el objetivo 1:1 cabe dentro del **punto de referencia** (`R-41`) | solo Reingreso |
| 4 | hay una **zona activa más allá del objetivo**, en la dirección de la operación: una zona a la que ir a testear (`R-26`, plan 3.47) | solo Reingreso |

- Si **cualquiera** de los tres falla, **la entrada queda invalidada y no se opera**.

**🔁 El retroceso nuevo trae un stop nuevo** *(plan 3.64, 18/11/2026)*. Vale para la Continuación y para el Reingreso.

| Paso | |
|---|---|
| **1** | Hay rompimiento, pero el stop **pasa de `STOP_MAX`**: en esa vela no se opera |
| **2** | Dentro del `PLAZO_CONSECUCION`, contado desde la vela de rompimiento, una vela **no hace la consecución y hace un retroceso nuevo** (`R-06`): alcista, su mínimo baja del de la vela anterior; bajista, su máximo sube del de la anterior |
| **3** | El **extremo de ese retroceso es el stop nuevo**. La **entrada no cambia**: la consecución de la vela de rompimiento |
| **4** | Si con el stop nuevo se cumplen **todas las reglas del setup** —`STOP_MAX`, objetivo 1:1 libre de zonas y, en el Reingreso, punto de referencia y zona a la que ir—, la orden se pone al cierre de esa vela. Lo que decide el setup sigue siendo a dónde va el objetivo (`R-26`) |

- **El retroceso puede durar varias velas**: el stop va con él, a su extremo, mientras siga dentro del plazo y cumpla las reglas. Si la orden ya está puesta y el precio pasa su stop sin llenarla, el stop se mueve con el retroceso; si con el stop nuevo ya no cumple, se cancela (`R-29`).
- **Pasado el plazo, la entrada se invalida.** Y si la consecución llega antes de que el stop cumpla, ese rompimiento ya no da entrada.
- **Si el primer stop ya cabía**, el del retroceso nuevo también vale: el operador elige el que considere menos arriesgado. El bot se queda con la orden que ya puso.

Caso de origen, 18/11/2026: la resistencia de la 9:40 (27.104,75 – 27.129,00); la 9:55 la rompe hacia arriba (máx 27.148,25) y arriba queda la resistencia de la 9:32, ya cotizada: Reingreso alcista. Con el stop en el último retroceso (la 9:51, 26.951,75) el riesgo es de 196,75. La 9:56 hace un retroceso nuevo hasta 27.061,00; la 9:57 da la consecución: entrada 27.148,50, stop 27.061,00, riesgo 87,50, objetivo 27.236,00 → TARGET a las 9:59. Palabras del operador: *"si después de un rompimiento hace un nuevo retroceso que favorece mi riesgo yo puedo usar ese nuevo riesgo para el stop y la entrada sigue siendo la misma"*; sobre varias velas: *"no pasa nada, mientras esté dentro del rango de [`PLAZO_CONSECUCION`], porque de lo contrario la entrada ya se invalida"*; y si el primer stop ya cabía: *"cualquiera de los dos es válido"*. Medido en los 95 días con datos, revisado por el operador: con el tope de 80 cambian dos operaciones —12/11 (Continuación +27,75 → Reingreso bajista 10:07, −57,50) y 29/07 (Reingreso −46,75 → Reingreso 9:06, −39,25)—; con el de 100 de su operativa, además el 18/11 (+87,50), el 5/11 (+50,25 → +88,50) y el 31/07 (+61,25 → −89,75).

> 🔴 **El objetivo NUNCA se acorta para que quepa.** No existe media entrada ni ratio reducido.

#### `R-33` · Tres salidas: stop, objetivo o cierre por hora

Una vez ajustados stop y target, **no se gestiona la posición. Nunca.** Solo la cierran el stop o el objetivo, **aunque termine la ventana operativa**, y si a la hora de `CIERRE_POR_HORA` sigue abierta, el cierre por hora.

**Cómo se aplica**

| Queda prohibido, sin excepción | |
|---|---|
| Mover el **stop** | ❌ en cualquier dirección |
| Mover el **objetivo** | ❌ en cualquier dirección |
| **Breakeven** manual | ❌ |
| **Cerrar a mano** | ❌ también si el precio no se mueve o va en contra |
| **Cierre parcial** | ❌ aunque haya varios contratos (`R-04`): entran y salen todos juntos |
| **Añadir** contratos | ❌ |

- **El fin de la `VENTANA_OPERATIVA` prohíbe abrir; no obliga a cerrar.** Una operación abierta sigue hasta stop u objetivo aunque la ventana haya terminado.
- **Si a la hora de `CIERRE_POR_HORA` sigue abierta, se cierra a mercado al terminar esa vela** *(09/10/2026)*. Es la tercera salida y la única que no es un nivel: no la decide nadie, la decide el reloj. Se apunta como **CIERRE POR HORA**, con los puntos que haya —ganando o perdiendo—, medidos con el cierre de esa vela. Si el stop o el objetivo se tocan dentro de esa misma vela, mandan ellos.
- **Solo hay tres salidas: stop, objetivo o cierre por hora.** No hay una cuarta. Hasta esa hora, se deja que el mercado defina el resultado.

---

## Filtros de no-operar  (3)

#### `R-35` · Noticia roja

No operes en la ventana de `VENTANA_NOTICIA` alrededor de una noticia roja de Forex Factory.

**Cómo se aplica**

- **Fuente única: Forex Factory.** Investing y los «3 toros» no se usan.
- **Solo el impacto ROJO.** Naranja y amarillo no bloquean. El nivel lo da el icono de Forex Factory, no un criterio propio.
- **La ventana:** `VENTANA_NOTICIA` alrededor de la hora publicada — de T−5 a T+5, ambos inclusive: 11 minutos.
- **Dentro de la ventana no se coloca ninguna orden.** Si ya hay una pendiente sin llenar, **se cancela al entrar T−5**, y no consume el cupo de `R-28` (`R-29`).
- **Pasado T+5**, si el setup sigue vivo **y cumple todas las reglas** con las zonas de ese momento, se vuelve a colocar la orden. Si no, se espera otro setup. Si mientras estaba retirada el precio pasó del nivel de entrada, ya no se puede poner una orden stop (`R-24`), así que tampoco se entra.

#### `R-36` · Día de FOMC

En día de FOMC **no se opera Continuación. Solo se permite Reingreso.**

**Cómo se aplica**

| | |
|---|---|
| **Qué es un día de FOMC** | cualquier día en que **Forex Factory** marque en **rojo** un evento de la Fed — decisión de tipos, actas o discursos de Powell |
| **Fuente** | Forex Factory, **la misma única fuente de `R-35`** |
| **Alcance** | el **día entero**, no solo la hora del anuncio |
| **Continuación** (`R-25`) | ❌ **prohibida** |
| **Reingreso** (`R-26`) | ✅ **permitido**, con todas sus condiciones normales |

- Ese día solo se busca Reingreso. **Una Continuación válida se deja pasar aunque cumpla todo.**

#### `R-37` · Estado del operador

**No se opera estando enfermo o sin encontrarse bien mentalmente.**

**Cómo se aplica**

- **Criterio libre:** juicio del operador, sin condición medible. Decisión consciente del operador (24/08/2026).
- Si no está bien, **no se abre operativa ese día**. Se contesta antes de abrir la plataforma (`R-38`, bloque A).

---

## Proceso diario  (1)

#### `R-38` · Checklist diaria y registro

Ejecuta la sesión siguiendo la checklist diaria **en orden**, y registra **todas** las sesiones, incluidas aquellas en que no se operó.

**Cómo se aplica**

- **Se sigue `CHECKLIST_DIARIA.md` de arriba abajo, sin alterar el orden de sus bloques:**

| Bloque | Cuándo | Contiene |
|---|---|---|
| **A** | **antes de abrir NinjaTrader** | `R-37` estado · `R-36` FOMC · `R-35` noticias |
| **B** | premercado, desde `PREMERCADO_INICIO` | `R-03` · `R-15` · `R-09` · `R-12` · `R-13` |
| **C** | ventana operativa | `R-28` primer setup · `R-25`/`R-26` · `R-32` filtros · `R-24` envío · `R-29` cancelación |
| **D** | tras el llenado | `R-31` ajuste · `R-33` no tocar · `R-28` cupo |

- **El bloque A se contesta antes de abrir la plataforma.** Con el gráfico delante, `R-37` ya no es la misma pregunta.
- **Registro automático** (indicador de NinjaTrader): entrada · salida · niveles · hora · resultado.
- **Registro manual:** setup · imagen · errores · observaciones · **y el motivo los días en que no se operó**.
- **Se registran TODOS los días, se opere o no.** El journal se rellena al cierre de la sesión.

---

## Parámetros (copiados de `PARAMETROS.md`)

```
# PARÁMETROS DEL PLAN

> **Un solo sitio para los números que pueden cambiar.**
> Las reglas citan el **nombre** del parámetro, no el valor. Se cambia aquí y se propaga a todo el plan.

**Actualizado:** 2026-12-07

---

## Riesgo y ejecución

| Parámetro | Valor actual | Equivalencias | Dónde actúa | Desde |
|---|---|---|---|---|
| **`RIESGO_MAX`** | **$200** por operación | 100 puntos con 1 MNQ | **Tamaño de posición** (`R-04`): se operan los contratos que caben sin pasarlo, redondeando hacia abajo | 20/11/2026 *(antes, $160 desde el 05/10/2026)* |
| **`STOP_MAX`** | **100 puntos** | 400 ticks · **$200** en MNQ con 1 contrato | **Filtro de entrada** (`R-31`, `R-32`): si el stop estructural lo supera **aunque sea por 1 tick**, no cabe ni un contrato y no se opera | 20/11/2026 *(antes, 80 puntos desde el 24/08/2026)* |
| **`ATM_DEFECTO`** | **400 ticks** ÷ contratos | redondeado al tick de abajo · 100 puntos con 1 contrato · 50 con 2 · nunca más de $200 | Stop y target provisionales de la ATM `K1` hasta el ajuste manual (`R-31`) | 20/11/2026 *(antes, 320 ticks)* |
| **`RATIO_TARGET`** | **1:1** | — | El target recorre la misma distancia que el stop (`R-32`) | 21/08/2026 |
| **`OPS_POR_SESION`** | **1** llenada | — | `R-28` | 21/08/2026 |

> 🔴 **`STOP_MAX` es una línea dura, no una zona de aviso.** No hay margen de seguridad por debajo del tope: un stop de 99,75 pts se opera exactamente igual que uno de 30. No existe *"está muy cerca del límite, mejor la dejo"*. Confirmado por el operador el **01/09/2026** sobre el caso del 16/07 (75,50 pts = **94 %** del tope de entonces, 80 pts; operación tomada y ganada).

> 📈 **De 80 a 100 puntos y de $160 a $200** *(plan 3.65, con el sí del operador, 07/12/2026)*. Son los números de **Datos → Parámetros** del Journal, que es donde viven desde el 18/11/2026 (D-055): los usa el bot desde el **20/11/2026** y la operativa del operador desde el **01/10/2026** (*"holgura sobre los 80 del plan"*, 17/11/2026). Este documento es su copia escrita.

> 🔑 **`ATM_DEFECTO` = `STOP_MAX` ÷ contratos a propósito.** El stop provisional **nunca** debe ser más ajustado que el estructural —si lo fuera, el mercado podría sacarte de una operación todavía viva antes de que muevas el stop a mano— y **nunca** arriesga más de `RIESGO_MAX`. Si un día cambia `STOP_MAX`, **hay que cambiar `ATM_DEFECTO` con él**.

> 💵 **`RIESGO_MAX` manda sobre el número de contratos** (05/10/2026). Hasta ese día el plan operaba siempre 1 contrato (`CONTRATOS`, desde el 21/08/2026).

## Estructura

| Parámetro | Valor actual | Dónde actúa |
|---|---|---|
| **`TICK`** | 0,25 puntos | umbral de rompimiento y consecución (`R-20`) |
| **`PLAZO_CONSECUCION`** | **5 velas — es un TOPE, no una espera obligatoria** *(`R-14`, precisada 01/09/2026)* | `R-20`, `R-25`, `R-10`, `R-11` y **`R-29`** (vida de la orden). 🔴 **Gobierna la geometría de la zona y la vida de la orden, NO el traspaso de la zona:** la consecución que invalida una zona **no tiene plazo** *(27/08/2026)*. 🔵 **Y se resuelve antes si el mercado arma una estructura completa en sentido contrario** — `R-14` *(01/09/2026)* |
| **`VENTANA_REINGRESO`** | **mientras la zona esté viva** | `R-26`. Sin plazo de velas: el reingreso vale siempre que tenga espacio de recorrido *(plan 3.51, 22/10/2026)*. Hasta la 3.50, hasta que el precio superara el extremo de la vela de consecución (*«inmediato o no es»*, 27/08/2026) |
| **`UMBRAL_50`** | 50 % | zonas entre zonas (`R-12`) |
| **`VUELTA_EN_VELA_DESDE`** | **20261021** (21/10/2026) | `R-05` · `R-06`: desde ese día, una vela puede dar dos vueltas. Los días anteriores se leen con una sola, como se leyeron |
| **`BLOQUE_DESDE`** | **20000101** (todos los días) | `R-11` · `R-13` · `R-21`: la apéndice forma bloque con su zona y la zona que nace tras un traspaso no estira la vieja. Hasta la 3.51 valía solo desde el 22/10/2026; el 29/10/2026 el operador lo extendió a **todos los días** (caso del 8/09) |

## Volumen y sesión

> 🔵 **`UMBRAL_VOL` es el único parámetro que el operador cambia a mano durante la vida del plan.** El resto se fijaron una vez. Éste depende de la volatilidad del momento, y por eso vive aquí y no dentro de la regla. **`P-37` cerrado el 14/09/2026 sin criterio medible, a propósito:** *"dejemos que quede paramétrico"*. Lo fija el operador, igual que `R-37` es criterio libre. 🔴 **La condición que lo hace seguro: el umbral NUNCA se cambia con la sesión empezada**, y cada cambio se anota con su fecha en la fila de abajo. Sin eso, el umbral se podría mover *después* de ver el día.
>
> El cambio del **14/09/2026** salió de las sesiones de septiembre: el 10/09 la vela más fuerte del premercado hizo **7.799** contratos. Con el umbral en 6.000 nacían cuatro soportes que desviaban todo el marcado de la mañana; con 8.000 el premercado no deja ninguna zona y el día se lee limpio.

| Parámetro | Valor actual | Dónde actúa |
|---|---|---|
| **`UMBRAL_VOL`** | **> 8.000 contratos en MNQ** *(desde 14/09/2026)* | `R-15` — solo premercado. **Parámetro ajustable, no un número fijo del método.** Historial: >2.000 en NQ hasta el 06/09/2026 · >6.000 en MNQ del 06/09 al 14/09/2026 · **>8.000 en MNQ desde el 14/09/2026**. Lo fija el operador, sin criterio medible y a propósito — ver `P-37`. **No se cambia con la sesión empezada.** La equivalencia entre umbrales **no está verificada** — ver `P-32` |
| **`PREMERCADO_INICIO`** | 19:00 hora Colombia (apertura de Tokio) | `R-15` |
| **`VENTANA_OPERATIVA`** | 09:30–11:30 ET | `R-02` |
| **`CANCELACION_FINAL`** | 11:29 ET | `R-29` |
| **`CIERRE_POR_HORA`** | 16:50 ET | `R-33` — lo que siga abierto se cierra a mercado al terminar esa vela: 10 minutos antes del cierre de la sesión de futuros del CME (17:00 ET). En Colombia, 15:50 en verano y 16:50 en invierno *(09/10/2026)* |
| **`ORIGEN_DEL_STOP`** | desde que **nació la zona** hasta la vela de rompimiento | `R-32` — el stop es el extremo alcanzado en todo ese tramo, no solo el del retroceso que originó la zona *(27/08/2026)*. Es el de la **Continuación**: el del **Reingreso** va en el extremo del último retroceso *(plan 3.62, 16/11/2026)*. Si no cabe, un retroceso nuevo dentro del plazo trae un stop nuevo, en su extremo, con la misma entrada *(plan 3.64, 18/11/2026)* |
| **`VENTANA_NOTICIA`** | ±5 minutos | `R-35` |

---

## Consecuencias de riesgo de `RIESGO_MAX = $200`

Sobre la cuenta objetivo de **$3.000**:

| | |
|---|---|
| Riesgo por operación | **$200** |
| Porcentaje del capital | **6,7 %** |
| Pérdida máxima diaria (`R-28`: 1 operación) | **6,7 %** |
| Cuatro sesiones perdedoras seguidas | **−27 %** |

**Aceptado por el operador el 07/12/2026** (plan 3.65). Con los $160 de antes eran 5,3 % y −21 %, aceptados el 24/08/2026. Ver `P-08`.

> Con `RATIO_TARGET` = 1:1, el win rate de equilibrio depende del tamaño del stop, no de este tope. Ver `P-12`.
```
