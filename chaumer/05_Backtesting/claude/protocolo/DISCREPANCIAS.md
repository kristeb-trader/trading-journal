# DISCREPANCIAS — sesiones de validación

> Hasta el 28/09/2026 esto se llamaba «test ciego». Lo escrito antes conserva el nombre de entonces;
> los gráficos `Back_claude\…` que se citan están ahora en `03_Bot\Graficas bot 2026\`.

Una entrada por día en que Claude y el operador no marcaron igual.
Los días en que coincidieron **no se escriben aquí**: se anotan en el registro y ya.

Cada diferencia es una de tres:

- **Marcamos distinto** → uno de los dos aplicó mal una regla escrita. Se dice cuál y por qué.
- 🟡 **Las reglas no cubren el caso** → esto es lo valioso. Se describe el caso con hora y precio,
  y se abre un pendiente en `01_Plan\PENDIENTES.md`.
- **Fue el motor** → la lectura a mano y el motor discreparon. Se anota para arreglarlo.

> ⚠️ Desde aquí **no se cambia ninguna regla**. Se anota y se decide con el operador aparte.

---

## Jueves 10 de septiembre de 2026

**Noticias rojas:** precios al productor, general y subyacente, 7:30. Sin evento de la Fed.
**Resultado acordado:** largo, entrada 29.145,75 a las 8:40, stop 29.105,25,
objetivo 29.186,25, riesgo 40,50 → objetivo en 8:41. **+40,50 pts (+81,00 USD).**
Gráfico: `Back_claude\2026-09-10.png`.

### 1 · Umbral de volumen del premercado — **marcamos distinto**

Marqué con el umbral vigente ese día (más de 6.000 contratos en MNQ) y salieron cuatro
soportes de premercado, todos de la reacción al dato de las 7:30: 29.195,25–29.205,50 (7:31) ·
29.153,50–29.157,50 (7:33) · 29.120,25–29.127,75 (7:35) · 29.108,50–29.110,50 (7:37).
El operador no tenía ninguno.

Uno de ellos, el de 29.120,25–29.127,75, tapaba la resistencia que deja la vela de 8:32, y por
eso no la marqué: una zona viva ocupa su franja y no admite encima otra de tipo contrario.
Todo el marcado de la mañana se desvió a partir de ahí.

La vela más fuerte de la noche fue la de 7:35 con **7.799** contratos. Con el umbral por encima
de eso, el premercado no deja ninguna zona.

**Decidido el 14/09/2026:** el umbral pasa a ser **parámetro ajustable** y se fija en
**más de 8.000 contratos en MNQ**. Queda pendiente con qué criterio medible se cambia.

### 2 · 🟡 Entrada de 8:36 — **las reglas no cubren el caso**

Con el umbral en 8.000, la resistencia de 8:32 (29.118,00–29.123,50) sí se marca, la vela de
8:36 la rompe y la de 8:37 da la consecución. El plan escrito manda tomar esa entrada:
**29.133,00, stop 29.057,75, riesgo 75,25, objetivo 29.208,25** → habría llegado a objetivo
a las 9:25, +75,25.

El operador **no la toma**. Su motivo, en sus palabras: el mercado venía lateral y esa corrida
no era fluida — no hay estructura limpia de impulso, retroceso, impulso.

Traducido a número, y confirmado por él: la corrida de 8:31 a 8:32 sube **49,50** puntos
(de 29.074,00 a 29.123,50) y el retroceso que la sigue baja **65,75** (hasta 29.057,75).
El retroceso es mayor que la corrida — es lo mismo que decir que pasó por debajo de donde
arrancó la corrida, porque los dos se miden desde el mismo extremo.

La estructura siguiente sí cumple: corrida de 8:34 a 8:37, **79,75** puntos, contra un
retroceso de **32,25** hasta 29.105,25. Su resistencia (29.125,75–29.137,50) rompe en 8:39
y se entra en 8:40. Esa es la entrada del día.

**Regla acordada el 14/09/2026 — pendiente de escribir en `01_Plan\`:** una zona cuyo retroceso
fue mayor que la corrida que la creó **sigue activa**, pero **no se entra en ese rompimiento**.
El veto es solo para esa entrada, no para la zona ni para el resto de la jornada. Se espera a la
estructura siguiente y se entra en el rompimiento de su zona. Solo aplica a continuaciones;
el reingreso no se toca.

### 3 · Motor y lectura a mano — **coinciden**

Único rompimiento sin consecución de la jornada: el de 9:25 hacia arriba. La estructura
contraria se arma en la vela de 9:30, que es la misma en que vencían las cinco velas. Los dos
caminos dan lo mismo.

La secuencia de marcado también la conté a mano: entre 8:45 y 9:19 el precio se queda dentro
del mismo tramo y no se marca nada, que es lo correcto.

### 4 · Repaso de las once sesiones de julio con la regla nueva — **no cambia ninguna**

Hecho el 14/09/2026, con el umbral viejo (>2.000 en NQ) para no mezclar los dos cambios.

| | |
|---|---|
| Registrado en el plan | **−91,00 pts en 9 operaciones** |
| Motor con la regla nueva puesta | **−91,00 pts en 9 operaciones** |

**Las once salen idénticas, día a día.** La regla vetó cuatro rompimientos —uno el 7/07, uno el
13/07, uno el 20/07 y dos más el 7/07— pero **ninguno de ellos era la operación del día**: todos
habrían quedado descartados de todas formas por el tope de riesgo o por chocar el objetivo con
una zona. El historial del plan no se toca.

### 5 · 🟡 Lo que destapó el repaso — **las reglas no cubren el caso**

Al quitar la entrada de 8:36 del 10/09, el motor se quedó sin orden en ese minuto y afloró un
**reingreso corto en la vela de 8:37** sobre esa misma resistencia: orden en 29.109,00, stop en
29.137,50. El operador **no lo tomó** — él se esperó al largo de 8:40.

Hay dos motivos por los que ese reingreso no debería existir, y **ninguno de los dos está
resuelto en el plan**:

1. **La vela de 8:37 es la vela de la consecución.** El plan dice que la vela que confirma un
   traspaso no abre a la vez el movimiento contrario, y la vela de reingreso hace de vela de
   rompimiento del reingreso. Si eso se aplica, el reingreso no puede nacer ahí. ⚠️ Pero
   aplicarlo cambia el **6 de julio** de −58,75 a −20,50, y esa sesión está validada.

2. **El orden dentro de la vela de 8:38.** Esa vela toca el nivel de la orden (29.105,25) y el
   punto del stop (29.137,50) en el mismo minuto. Es blanca, y el plan ya tiene escrito para las
   zonas que en una vela blanca el máximo llega primero. Si eso vale también para la orden, el
   precio vuelve al punto del stop **antes** de llenar y la orden se cancela. Entonces el día es
   el largo de 8:40, que es justo lo que marcó el operador.

**Lo aplicado de forma provisional en `lector.py`, marcado como PROPUESTA SIN CONFIRMAR:** el
punto 2. Es el único que reproduce a la vez las once sesiones de julio (−91,00) y el marcado
acordado del 10/09 (+40,50). El punto 1 **no** se ha aplicado.

**El mismo caso aparece el 8 de julio**, en la vela de 8:48 —blanca, toca orden y stop en el
mismo minuto—, y ahí el punto 2 es lo que sostiene el **NO OPERA** ya validado.

🔴 **Pendiente de decidir con el operador.** Hasta entonces el motor lleva una regla que él no ha
confirmado.

> ⚠️ Además, encontrado y **no arreglado**: en día de FOMC el motor no registra los rompimientos,
> y como el reingreso nace de un rompimiento que falla, **el motor no puede ver ningún reingreso
> en día de FOMC** — que es justo el único setup permitido esos días. Arreglarlo hace aparecer
> una operación el 8 de julio, así que tampoco se toca sin decidirlo.

---

## Viernes 11 de septiembre de 2026

**Noticias rojas:** inflación al consumidor, general y subyacente, 7:30. Sin evento de la Fed.
Caen antes de que abra la ventana, así que no bloquean nada.
**Umbral de volumen usado:** > 8.000 en MNQ, el vigente ese día.
**Resultado acordado: NO OPERA.** Coinciden operador y marcado.
Gráfico: `Back_claude\2026-09-11.png`.

### 1 · El día se resuelve en la primera vela — **coincidimos**

El mercado abre dentro del tramo que deja el premercado: suelo en **29.317,00**, techo en
**29.443,00**, medio en **29.380,00**. El primer movimiento de la jornada —la bajada de la
apertura hasta 29.347,25 en la vela de 8:32— arranca por encima del medio y termina por debajo.
Lo cruza, y con eso el tramo queda cerrado para el resto del día.

**En toda la sesión no se marca ni una zona.** 26 candidatas, 26 descartadas. Sin zona no hay
entrada. Es el mismo mecanismo del 14/07/2026, pero llevado a la jornada entera.

Zonas de premercado con el umbral en 8.000: 29.285,75–29.317,00 (3:25) · 29.204,50–29.246,25
(7:31, la del dato, 12.518 contratos) · 29.296,50–29.309,00 (7:32) · 29.488,25–29.500,75 (8:01) ·
29.443,00–29.452,50 (8:29).

### 2 · Motor y lectura a mano — **coinciden**

Único rompimiento que tardó en resolverse: el de las 8:47, que rompió por arriba la resistencia
de 8:29 con la mecha. La estructura contraria se arma en la vela de **8:52**, que es la misma en
la que vencían las cinco velas. Los dos caminos dan lo mismo: la zona se estira hasta 29.472,50.

### 3 · 🟡 El reingreso de las 9:01 — **regla nueva `R-41`**

A mano encontré un reingreso corto sobre la zona de premercado de 8:29: la rompió por arriba,
consiguió continuación a las 9:00, y la vela de 9:01 se la comió entera de arriba abajo.
Entrada **29.440,25**, stop **29.475,00**, riesgo 34,75, objetivo **29.405,50** → habría llegado
a objetivo a las 9:05, **+34,75 pts**.

**El operador no lo tomó, y su motivo es el que faltaba en el plan:** *"había un punto de control
en contra"*. El nivel: el mínimo de la vela de **8:58**, en **29.423,00**, que queda entre la
entrada y el objetivo.

**Regla escrita el 14/09/2026 — `R-41`:** el nivel de referencia de un retroceso es un **punto de
control**; el objetivo de un **reingreso** no puede pasar del punto de control vivo más cercano
que quede entre la entrada y el objetivo. **Solo reingresos.** Se rompe cuando una vela **CIERRA**
más allá — lo único del plan que no se lee por la mecha. Se dibuja solo cuando aparece un
reingreso, en naranja punteado y contraste bajo.

**Regresión hecha antes de escribirla:** las 11 sesiones de julio siguen en **−91,00 pts en 9
operaciones**, y **dos de esas nueve son reingresos** (6 y 13 de julio), así que el filtro se probó
donde muerde. El 10/09 tampoco cambia.

### 4 · 🔧 Dos cosas que este día deja abiertas

**`P-34` · el motor no ve reingresos sobre zonas de premercado.** No anota sus rompimientos, y el
reingreso nace de un rompimiento que falla. El de las 9:01 lo encontré a mano; el motor no lo ve
—y por eso el gráfico del día no dibuja ningún punto de control, aunque la regla ya esté puesta.
Hermano del mismo fallo: en día de FOMC tampoco puede ver reingresos, que es el único setup
permitido esos días.

**`P-35` · el reingreso sobre zona de premercado no tiene punto de referencia.** Su filtro propio
dice que el objetivo debe caber dentro del extremo del retroceso que originó la zona, y una zona
de premercado no nace de ningún retroceso. Hoy no bloqueó porque `R-41` ya lo descartó, pero
volverá.

**`P-36` · el punto de referencia y el punto de control se solapan.** Los dos son el extremo de un
retroceso y los dos tapan el objetivo del reingreso. Nadie ha decidido si uno sobra.

---

## Lunes 14 de septiembre de 2026

**Sin noticias rojas. Sin Fed.** Premercado sin una sola zona: la vela más fuerte de la noche hizo
4.407 contratos, muy por debajo del umbral de 8.000.
**Resultado acordado: NO OPERA.** Coinciden operador y marcado.
Gráfico: `Back_claude\2026-09-14.png`.

### 1 · Lo que marqué primero, y por qué estaba mal

La apertura declara bajista: de 28.905,75 a 28.885,75. Marqué dos zonas —el soporte de 8:32 y la
resistencia de 8:34— y di por buena la entrada larga del rompimiento de la resistencia a las 8:45,
en 28.945,00, riesgo 64,50, objetivo alcanzado a las 8:49. **+64,50 pts.**

**El operador dijo que no**, y tenía razón: *"la vela al nacer bajista, uno esperaría un IRI
bajista, pero cuando el retroceso fue mayor que la corrida bajista, se genera zona de resistencia,
y no se debería ingresar en un rompimiento directo; se debe esperar otro IRI superando esa
resistencia."*

Mi error fue de **emparejamiento**, no de cálculo. La regla escrita comparaba cada corrida con el
movimiento que venía **después**. Para la resistencia de 8:34 eso daba **53,25 contra 53,25** — un
empate exacto al tick, y la entrada pasaba el filtro por un pelo. La lectura buena compara el
retroceso con **la corrida que viene justo antes**: **53,25 contra 43,50**. Se pasa, y esa
resistencia no se opera.

🔑 Sin ese empate al tick, el fallo de emparejamiento habría seguido escondido.

### 2 · 🔴 Obligó a corregir una sesión ya validada

Al arreglar el emparejamiento, **cinco de las once sesiones de julio cambian de marcado**, y una de
ellas estaba dada por buena desde el 01/09: el **16 de julio**, un corto que ganaba 75,50 puntos.

Se lo enseñé con el gráfico completo delante y lo revisó: *"efectivamente está mal esa entrada,
porque no fue un IRI bajista fluido; primero empezó alcista, y luego fue bajista. Esa primera
entrada fue arriesgada, se debe esperar que genere otro IRI bajista."*

| | Antes | Después |
|---|---|---|
| Julio, 11 sesiones | −91,00 pts en **9** operaciones | **−77,75 pts en 5** |

Se caen el 7, el 9, el 16 y el 20; el 17 cambia de operación. Quedan intactos el 6, el 10, el 13 y
el 15. La tabla vieja se conserva entera en `GALERIA.md`, debajo de la nueva.

> ⚠️ **El total mejora poco y de casualidad.** La regla quita dos perdedoras grandes, pero también
> las dos ganadoras más grandes de julio. Lo que hace de verdad es **operar casi la mitad de días**.

### 3 · La regla que salió: CORRIDA FLUIDA

Reescrita entera ese día, con el término que puso el operador. Una corrida es fluida cuando la
secuencia sale bien **tres veces seguidas**: la corrida deja su zona · el retroceso **no se pasa**
· y la corrida siguiente **rompe** esa zona. Dos formas de fallar —el retroceso se pasa, o la
siguiente no es capaz de romper— y una sola recuperación: **esperar otro IRI que deje una zona
nueva entera más allá de la bloqueada.**

Comprobado contra los cuatro días sobre los que el operador ha decidido —10, 11 y 14 de septiembre
y 16 de julio—: los cuatro salen solos, sin excepciones.

### 4 · Motor y lectura a mano — coinciden

Un único rompimiento hasta donde habría estado el llenado, el de 8:44, con continuación en la vela
siguiente. Nada que resolver por el plazo de las cinco velas.

---

# Martes 15 de septiembre de 2026 — coincidimos en la entrada · una zona de más

**Sin noticias rojas. No es día de reunión de la Fed.**

**Veredicto del día: IRI corto, −23,25 pts = −46,50 USD.** El operador y el marcado a ciegas dan
**la misma operación**, con los mismos cuatro números.

| | |
|---|---|
| Dirección de la vela de apertura | **bajista** (8:31, abre 29.421,00 · cierra 29.414,00) |
| Premercado | **sin zonas** — la vela más fuerte del barrido hizo 5.629, por debajo del umbral de 8.000 |
| Entrada | corto, orden colocada tras la vela de 9:14 · se llena en la de **9:15** en **29.340,00** |
| Stop | **29.363,25** — el máximo del último retroceso |
| Objetivo | **29.316,75** · riesgo **23,25 pts** |
| Resultado | **STOP a las 9:19** · −23,25 pts |

Antes de esa entrada el día descartó tres cosas, todas bien: una orden de corto a las 8:35 que se
canceló a las 8:37 sin llenarse, y **dos rompimientos de resistencia, a las 8:37 y a las 8:46, que
no se operaron** — el día nació bajista, así que esas resistencias vienen de retrocesos y no de una
corrida limpia.

> Estuvo a medio punto de salvarse: en la vela de 9:17 el máximo llegó a 29.362,75 y el stop estaba
> en 29.363,25.

---

## 🔧 La diferencia: FUE EL MOTOR

**La zona apéndice nunca pasaba por el filtro de la banda.**

El operador lo vio en el gráfico: *"porque se graficó la resistencia que deja la vela de las 9:09,
si una de las reglas es que entre zonas solo se puede generar una sola zona. Entre el soporte
estirado que dejó la vela de las 08:35 y la resistencia estirada de la vela de las 08:46 ya no
pueden graficarse zonas, porque entre esas dos zonas había una zona que pasó a ser inactiva."*

La banda es **29.379,25 ↔ 29.432,00** —del techo del soporte al piso de la resistencia— y su turno
ya estaba gastado por la resistencia que quedó inválida. La apéndice 29.384,75 – 29.388,00 cae
dentro. No se dibuja.

### El motor se contradecía a sí mismo

Lo que quedó en el registro de la jornada, sobre **el mismo rectángulo**:

```
9:10  confirma retroceso → zona R 29384.75-29388.00 sobre 9:09   [rango_usado]
9:14  plazo vencido      → ZONA APÉNDICE R 29384.75-29388.00 sobre 9:09
```

Rechazada como zona por banda gastada, y dibujada cuatro velas después como apéndice. La causa:
la apéndice se añadía **directamente**, saltándose la función que aplica el filtro de la banda.
Todas las demás zonas sí pasan por ahí.

### No era un caso aislado

La misma contradicción —mismo rectángulo rechazado y luego dibujado— aparece en **las tres jornadas
anteriores del test ciego**:

| Jornada | apéndices que dibujaba | que sobreviven al arreglo |
|---|---|---|
| 10 de septiembre | 2 | **0** |
| 14 de septiembre | 1 | **0** |
| 15 de septiembre | 2 | **1** |

La única que sobrevive es la del soporte de 9:13 roto hacia abajo: esa cae **fuera** de la banda,
que es el único sitio donde una apéndice puede nacer.

### Lo que se arregló

`lector.py` · la apéndice pasa ahora por el mismo filtro de banda que cualquier otra zona.

> ✅ **Regresión limpia. No cambia ningún resultado.** Julio sigue en **−77,75 pts en 5
> operaciones** y las cuatro jornadas de septiembre dan la misma entrada y el mismo desenlace.
> Solo desaparecen zonas del dibujo.

### Y cierra de paso una duda que estaba abierta

Quedaba sin decidir si un **cruce de vuelta** —el precio traspasa una zona, vuelve y la cruza por el
otro lado— puede hacer nacer una apéndice. Se habían encontrado seis casos. **Todos caían dentro de
bandas ya resueltas**, así que la regla de la banda los mata sin necesidad de decidir nada sobre el
cruce. La duda se queda sin objeto.

---

## Los otros dos agujeros conocidos, revisados a mano

**El plazo resuelto antes de tiempo.** El motor espera siempre a la quinta vela. El estiramiento del
soporte de 8:32 debió ocurrir en la vela de **8:39** y no en la de 8:40: el mercado ya había armado
la estructura al contrario —8:36 sube, 8:38 retrocede sin pasarse, 8:39 vuelve a subir—. **La zona
queda exactamente igual**, 29.371,75 – 29.379,25, así que no cambia nada del día. El agujero sigue
abierto.

**La secuencia de la jornada.** Comprobada a mano: la apertura deja la banda 29.379,25 ↔ 29.432,00
con una sola zona dentro; el techo se traspasa a las 8:40 con rompimiento y consecución, lo que abre
la banda de arriba; y de ahí sale el escalón bajista de la mañana. Con el arreglo de la apéndice, el
marcado del día respeta la secuencia entera.

---

# Miércoles 16 de septiembre de 2026 — coincidimos: NO OPERA · día de Fed

**Reunión de la Fed. Noticias a la 1:00 de la tarde** —tipos, proyecciones, comunicado y rueda de
prensa—, casi tres horas después de que cierre la ventana. **No tocan la sesión.**

**Veredicto: NO OPERA.** Coincidimos con el operador.

| | |
|---|---|
| Dirección de la vela de apertura | **alcista** (8:31, abre 29.386,75 · cierra 29.415,00) |
| Premercado | **sin zonas** — la vela más fuerte hizo 6.963 |
| Zonas | 7 · resistencias en 29.415,00–29.421,75 · 29.467,50–29.477,75 · 29.479,25–29.482,75 · 29.511,00–29.514,50 · 29.529,00–29.536,25 · soportes en 29.373,00–29.386,25 y 29.453,25–29.466,75 |

**Hubo tres reingresos, y los tres se descartan:**

| Hora | Entrada | Objetivo | Por qué se cae |
|---|---|---|---|
| 8:46 | 29.400,75 | 29.366,75 | el soporte 29.373,00–29.386,25 está en medio |
| 9:00 | 29.462,50 | 29.443,50 | el soporte 29.453,25–29.466,75 está en medio |
| 10:09 | 29.508,50 | 29.487,50 | el objetivo se pasa del punto de referencia 29.491,75 |

> 🔵 **La regla de la Fed se ganó el sueldo.** Sin ella, a las 8:56 salía un largo en 29.480,00 con
> stop en 29.453,25, se llenaba a las 9:00 y moría en stop a las 9:03: **−26,75 puntos**.

---

## 🔧 FUE EL MOTOR · el motor está ciego los días de Fed

**Corrido tal cual, el motor devuelve CERO setups.** No porque no los hubiera —había tres— sino
porque **no puede verlos**.

La causa: el motor solo anota un rompimiento cuando está evaluando entradas de continuación. En día
de Fed esas entradas están apagadas, así que **no anota ningún rompimiento**, y sin rompimiento
anotado no existe ningún reingreso que evaluar.

Los tres reingresos de la tabla salieron con una variante de auditoría que anota los rompimientos
pero nunca manda orden de continuación — que es exactamente lo que debería hacer el motor en día de
Fed.

> 🔴 **Es el agujero que ya estaba declarado, y ésta es la primera jornada que depende ENTERA de él.**
> Hasta hoy solo afectaba a las zonas de premercado. No se ha tocado: arreglarlo hace aparecer una
> operación en el **8 de julio**, una sesión validada como NO OPERA, así que hay que decidirlo aparte.

## 🟡 LAS REGLAS NO CUBREN EL CASO · el reingreso de una sola vela

**Los tres reingresos de hoy son "de una sola vela":** la consecución y la vuelta al interior de la
zona caen en la **misma** vela, y las tres son velas azules.

Con la convención intravela que el plan ya usa para las zonas —vela azul, mínimo primero—, en las
tres la vuelta ocurrió **antes** que la consecución. Si esa convención vale también aquí, los tres
se caen antes incluso de mirar el objetivo.

Hoy da lo mismo porque los tres estaban descartados por otro lado. **El día que uno de esos sea el
único setup de la jornada, hay que tener decidido si se opera o no.** Sin decidir.

→ **Pendiente abierto y cerrado el 28/09/2026** (`P-38`, plan 3.27): revisados los tres vela a vela, **ninguno es reingreso**. Las tres velas son azules: la vuelta bajo la zona llegó **antes** de la consecución. Operador: *"para pensar en un reingreso es solo después de que falla una consecución"*. Escrito en la regla del Reingreso; el motor, ajustado.

---

# Jueves 17 de septiembre de 2026 — coincidimos · el día entero cuelga de un tick

**Sin noticias rojas. No es día de Fed.**

**Veredicto: IRI corto, −33,75 pts = −67,50 USD.** Coincidimos con el operador, con los mismos
cuatro números.

| | |
|---|---|
| Dirección de la vela de apertura | **bajista** (8:31, abre 29.717,75 · cierra 29.717,50) |
| Premercado | **sin zonas** — la vela más fuerte hizo 6.459 |
| Zonas | soporte **29.641,00 – 29.641,50** (vela 8:35) · resistencia **29.654,75 – 29.667,50** (vela 8:37) |
| Entrada | corto · orden tras la vela de 8:37 · se llena en la de **8:38** en **29.633,75** |
| Stop | **29.667,50** · Objetivo **29.600,00** · riesgo **33,75 pts** |
| Resultado | **STOP a las 8:48** · −33,75 pts |

El mercado abre cayendo **96,75 puntos** hasta las 8:35 y rebota solo **26,50** — corrida limpia,
retroceso corto—, y la vela de 8:37 vuelve a romper el suelo. Entrada de continuación de manual.

> ⚠️ **Cruel por los dos lados.** En la vela de 8:39 el precio bajó a 29.605,75 y se quedó a **5,75
> puntos** del objetivo. Luego se dio la vuelta y a las 8:48 subió a 29.669,50, **2,00 puntos** por
> encima del stop.

---

## 🟡 LAS REGLAS NO CUBREN EL CASO · la jornada la decide un tick

**La vela de apertura tiene un cuerpo de UN TICK.** Abre en 29.717,75, cierra en 29.717,50, con
16.049 contratos. Eso es lo único que declara la jornada bajista — y de esa declaración sale todo
lo demás: con el día bajista, la caída de la apertura es una **corrida** y su rebote un
**retroceso**, la corrida sale limpia, y la entrada es válida.

Probado al revés, cambiando solo el cierre de esa vela:

| La vela de 8:31 cierra… | El día |
|---|---|
| **un tick por debajo** *(lo que pasó)* | **corto, −33,75 pts** |
| **exactamente igual** | el plan se detiene — vela base sin cuerpo |
| **un tick por encima** | **NO OPERA** |

Con el día alcista la caída de la apertura pasa a ser un retroceso, romper ese soporte pasa a ser un
rompimiento directo contra la estructura y el filtro de corrida fluida lo tumba. Los dos reingresos
que aparecen en su lugar se caen los dos por objetivo tapado.

**Tres ticks de diferencia en la vela de apertura separan tres jornadas distintas.** No es que la
regla esté mal: es que hoy cayó justo en el filo, y conviene saber si eso se acepta tal cual o si la
vela base necesita un cuerpo mínimo para declarar dirección. Sin decidir.

→ **Decidido el 28/09/2026 — no abre pendiente.** El operador: *"la vela de apertura fue bajista, entonces el
día inicia bajista"*. Un tick de cuerpo basta para declarar la dirección: no hay cuerpo mínimo. Sigue abierto solo el
empate exacto —apertura igual a cierre—, que ya era `P-23`. Frecuencia medida ese día sobre 53 jornadas (julio a
septiembre): 2 con un cuerpo de un punto o menos en la vela de apertura —el 17 y el 18/09— y ninguna con cuerpo cero.

---

## Tareas de mantenimiento despachadas el 17/09/2026

- **La fecha de la reunión de la Fed del 16/09 queda grabada** en el motor. Hasta hoy estaba puesta a
  mano solo para marcar: quien volviese a correr ese día habría visto el largo de las 9:00 con su
  pérdida.
- **Regenerados los gráficos del 10 y del 14** en `Back_claude`. Estaban dibujados con el motor viejo
  y mostraban zonas apéndice que el filtro de la banda ya no permite.
- ✅ Regresión tras las dos cosas: julio sigue en **−77,75 pts en 5 operaciones** y las jornadas de
  septiembre no se mueven.

---

# Viernes 18 de septiembre de 2026 — marcamos distinto, y de tres maneras

**Sin noticias rojas. No es día de Fed.**

**Veredicto final: IRI corto, +31,00 pts = +62,00 USD.** El operador y el auditor acaban en la misma
operación, pero el auditor llegó dando tres rodeos y hubo que deshacerlos uno a uno.

| | |
|---|---|
| Dirección de la vela de apertura | **bajista** (8:31, abre 29.814,75 · cierra 29.813,75) |
| Premercado | **una zona** — la vela de las **8:29** hizo **8.658** contratos → **29.796,75 – 29.808,75**. *(Decía «07:29» y «resistencia»: la hora era una errata, y desde el 28/09 el papel lo decide la apertura — la 8:31 abre por encima, así que es **soporte**.)* |
| Entrada | corto · rompe la vela de 8:55 · se llena en la de **8:56** en **29.774,75** |
| Stop | **29.805,75** · Objetivo **29.743,75** · riesgo **31,00 pts** |
| Resultado | **TARGET a las 9:03** · +31,00 pts |

---

## 1 · 🔧 FUE EL MOTOR · el rompimiento de la zona de premercado se vio 19 velas tarde

La zona de premercado se rompió **con cuerpo en la vela de 8:30** y tuvo su consecución en la de
**8:31**. Las dos ocurren **antes de que abra la ventana**.

El motor solo recorre velas desde las 8:31, así que no vio el rompimiento y lo situó en la vela de
**8:32**, con la consecución en la de **8:41** — diecinueve velas después de lo que pasó de verdad.
El auditor arrastró ese error a la conversación.

## 2 · Marcamos distinto · lo de las 8:49 no es reingreso ni continuación operable

Con la corrección de arriba, el auditor propuso un **reingreso corto** a las 8:50, entrada 29.793,50,
stop 29.845,25, riesgo 51,75 → objetivo alcanzado, +51,75 pts.

El operador lo corrigió en dos pasos:

**Primero, la etiqueta.** No es reingreso. La zona nació resistencia, quedó traspasada hacia arriba
antes de abrir, y **desde ahí trabaja como soporte** — que es lo que el glosario ya recoge con sus
propias palabras: *"se convierte en soporte al ser superada"*. Romperla hacia abajo es romper un
soporte. *(Los cuatro números salían iguales por los dos caminos: el stop del reingreso —techo del
rompimiento fallido— y el de la continuación —extremo alcanzado desde que nació la zona— son el mismo
punto, 29.845,25.)*

**Y después, lo de fondo: ese rompimiento no se opera.** Palabras del operador: *"operativamente por
regla cumple, sin embargo no es una corrida limpia porque el mercado está lateral; ese soporte ya se
había tratado de romper antes, pero no fue capaz. Hay que esperar que el mercado rompa esa zona, haga
otro IRI, y se ingresa en ese otro."*

### 🟡 El paso a paso que dio el operador — pendiente de redactar como regla

1. La vela de apertura declara el sentido. Se espera corrida, retroceso normal, y la corrida
   siguiente rompiendo la zona.
2. **El retroceso se pasa de la corrida → se pierde la fluidez y se acaban las entradas EN ESE
   SENTIDO.** No en esa zona: en el sentido. Aquí pasa en la vela de **8:32** — corrida de 29,00
   contra retroceso de 38,00.
3. Se espera a que la zona se rompa **con consecución**. Aquí, 8:49 y 8:50. **Ese rompimiento no se
   opera nunca** — es el *rompimiento directo*.
4. Desde ahí se cuenta un **IRI nuevo entero por debajo**: corrida que deja zona, retroceso que la
   confirma, rompimiento y consecución. **Se entra en ése** — la entrada de las 8:56.

> 🔵 **Dos respuestas más del operador, el 19/09:** la fluidez **se puede volver a perder** si el
> siguiente IRI tampoco es fluido —hay que esperar otro—, y el bloqueo es **solo del sentido del
> día**, no toca el contrario.

**Lo que falta:** la regla de la corrida fluida está escrita **zona por zona**, y hay que reescribirla
como bloqueo **de sentido**. Y hay que decir qué pasa con las zonas que **no tienen corrida detrás**
—las de premercado—, que hoy se quedan fuera del filtro y por eso se operaban. Texto pendiente de
redactar y confirmar.

> ⚠️ **El auditor se fue por el camino equivocado buscando un número que no hacía falta.** Propuso
> medir *cuántas veces* el precio visita el borde sin romperlo. Sobra: el bloqueo no empieza cuando el
> mercado ya lleva un rato lateral, empieza en la **segunda vela de la sesión**, y eso ya es medible
> con lo que hay escrito.

## 3 · 🔧 FUE EL MOTOR · la resistencia de 8:54, dentro de una banda ya gastada

El auditor marcó una resistencia de **29.804,75 – 29.805,75** sobre la vela de 8:54. No debía
marcarse: cae dentro de la banda que ya había gastado su turno con la zona de premercado.

`R-17` ya lo decía en su punto 5 desde el 27/08. Lo que fallaba era el motor —contaba el turno solo
sobre las zonas **vivas**— y la frase de `R-21`, *"inválida es inválida, no cuenta para NADA"*, que
empujaba en sentido contrario.

**Corregido el 19/09/2026:** punto 8 nuevo en `R-17` y `R-21` matizada — *deja de valer como zona; no
deja de ocupar el sitio*. Alcance confirmado por el operador con gráfico delante: **se cierra la
banda entera**, no solo el rectángulo de la zona muerta.

✅ **Regresión:** se caen **3 zonas** en las 18 sesiones marcadas —10/07 a las 8:56, 10/09 a las 9:07 y
18/09 a las 8:54— y **ningún resultado cambia**. Julio sigue en −77,75 pts en 5 operaciones.

---

## Lo que deja la jornada

- ✅ **Escrito:** la banda gastada no se reabre (`R-17` punto 8 · `R-21` matizada · motor ajustado).
- ✅ **Escrito el 21/09/2026:** la regla del **rompimiento directo** y la fluidez como bloqueo **de
  sentido**, con los cuatro pasos de arriba (`R-40` ampliada · término nuevo en el glosario).
- 🔴 **Sigue abierto** el agujero del premercado en el motor: no anota los rompimientos de esas zonas,
  y encima los que ve los sitúa mal porque no mira las velas anteriores a la apertura.

→ **Pendientes, 28/09/2026:** lo que no cubrían las reglas quedó escrito el 21/09, así que no abre pendiente.
Lo que sí queda abierto: `P-39`, si cuenta un rompimiento hecho en el premercado —el de la vela de 8:30—, y
la parte del motor, sumada a `P-34`. Los dos en `01_Plan\PENDIENTES.md`.

→ **Cerrado el 28/09/2026** (`P-39`, plan 3.28), revisando el día vela a vela: lo anterior a la 8:31 **no cuenta**. La zona de premercado es soporte porque la 8:31 abre por encima de ella, y desde las 8:50 pasa a ser resistencia. El marcado del día y su entrada no cambian. Operador: *"el recorrido se toma siempre con la vela de las 08:31, desde ahí se inicia la operativa, la marcación y todo lo que se debe hacer"*.


---

# Lunes 21 de septiembre de 2026 — la fluidez se pierde y se recupera dos veces

> 📝 **Escrita el 28/09/2026**, al poner este registro al día. Los números salen del motor, que los reproduce
> hoy igual que el plan los recoge como caso de la regla de la corrida fluida (versión 3.11, 21/09/2026).

**Sin noticias rojas. No es día de Fed.**

**Veredicto: Continuación alcista, +23,75 pts = +47,50 USD.**

| | |
|---|---|
| Dirección de la vela de apertura | **alcista** (8:31, abre 30.222,00 · cierra 30.253,25) |
| Premercado | **sin zonas** — la vela más fuerte hizo 4.444 (7:45) |
| Entrada | largo · orden tras la vela de 8:58 · se llena en la de **8:59** en **30.418,25** |
| Stop | **30.394,50** · Objetivo **30.442,00** · riesgo **23,75 pts** |
| Resultado | **TARGET a las 9:14** · +23,75 pts |

**La primera jornada que ejercita entero el bloqueo de sentido**, escrito ese mismo día a partir del 18/09:

1. Se pierde a las **8:34**: retroceso de 44,25 contra una corrida de 38,75.
2. **Rompimiento directo** a las **8:37**, sobre la resistencia de la apertura — no se opera.
3. Se recupera: largo a las **8:49**, que **se cancela antes de llenar** (el precio vuelve al punto del stop a las 8:51).
4. Se **vuelve a perder** a las **8:51**: 20,00 contra 16,25.
5. **Segundo rompimiento directo** a las **8:52**. Ahí mismo aparece un reingreso bajista que se cae porque el
   objetivo choca con el soporte de 8:48.
6. Se recupera con la entrada de las **8:59**.

---

# Martes 22 de septiembre de 2026 — coincidimos

> 📝 **Escrita el 28/09/2026**, al poner este registro al día. Solo se había guardado el marcado de Claude
> (`Back_claude\2026-09-22.png`); el operador confirma el 28/09 que marcó lo mismo.

**Sin noticias rojas. No es día de Fed.**

**Veredicto: Continuación alcista, +44,50 pts = +89,00 USD.**

| | |
|---|---|
| Dirección de la vela de apertura | **alcista** (8:31, abre 30.764,50 · cierra 30.813,50) |
| Premercado | **sin zonas** — la vela más fuerte hizo 7.238 (4:53), por debajo del umbral de 8.000 |
| Zonas | resistencia **30.859,25 – 30.868,25** (vela 8:34) · soporte **30.842,25 – 30.853,75** (vela 8:35) |
| Entrada | largo · orden tras la vela de 8:36 · se llena en la de **8:37** en **30.886,75** |
| Stop | **30.842,25** · Objetivo **30.931,25** · riesgo **44,50 pts** |
| Resultado | **TARGET a las 8:51** · +44,50 pts |

---

# Miércoles 23 de septiembre de 2026 — coincidimos · la orden se llena y salta el stop en la misma vela

> 📝 **Escrita el 28/09/2026**, al poner este registro al día. El caso y las palabras del operador están en el
> plan desde el 23/09 (versión 3.13).

**Sin noticias rojas. No es día de Fed.**

**Veredicto: Continuación bajista, −28,25 pts = −56,50 USD.**

| | |
|---|---|
| Dirección de la vela de apertura | **bajista** (8:31, abre 31.006,25 · cierra 30.965,25) |
| Premercado | **sin zonas** — la vela más fuerte hizo 3.990 (8:26) |
| Zonas | soporte **30.927,25 – 30.938,75** (vela 8:33) · resistencia **30.951,75 – 30.954,00** (vela 8:35) |
| Entrada | corto · orden tras la vela de 8:35 · se llena en la de **8:36** en **30.925,75** |
| Stop | **30.954,00** · Objetivo **30.897,50** · riesgo **28,25 pts** |
| Resultado | **STOP a las 8:36**, en la misma vela del llenado · −28,25 pts |

## 🟡 Las reglas no cubrían el caso — y se decidió ese mismo día

La vela de 8:36 es azul y toca en el mismo minuto el nivel de la orden y el stop: baja a 30.922,00 (llena el
corto) y sube a 30.957,00 (salta el stop). El motor aplicaba desde el 14/09, como **propuesta sin confirmar**,
el orden de la vela también a las órdenes: azul, primero el mínimo. **Es la primera jornada en que eso decide
el resultado**: leída al revés, la orden se cancela y el día da +47,50.

El operador la da por buena: *"fue un stop válido, la vela primero bajó, hizo consecución y la misma vela
después subió al stop"*. **Confirmado el 23/09/2026** y escrito en la regla de caducidad de la orden (versión
3.13). No abre pendiente.

---

# Martes 1 de septiembre de 2026 — el motor no ve la entrada · la fluidez, aclarada sobre el día

> 📝 **Marcada el 29/09/2026**, primera jornada del backtesting hacia atrás (velas de MNQ 09-26 exportadas ese día).
> Ciega: no se abrió nada del operador de ese día antes de entregar.

**Noticia roja: ISM Manufacturing PMI a las 9:00. No es día de Fed.**

**Veredicto (a mano, con el operador): Continuación alcista, +15,75 pts = +31,50 USD.** El motor dice NO OPERA.

| | |
|---|---|
| Dirección de la vela de apertura | **bajista** (8:31, abre 29.111,75 · cierra 29.097,75) |
| Premercado | **sin zonas** — la vela más fuerte hizo 7.610 (3:07), por debajo del umbral de 8.000 |
| Zona | resistencia **29.215,50 – 29.223,50** (vela 9:42), entera por encima de la de 9:36 ya traspasada |
| Entrada | largo · la vela de **9:43** rompe la zona · se llena en la de **9:44** en **29.224,50** |
| Stop | **29.208,75** · Objetivo **29.240,25** · riesgo **15,75 pts** |
| Resultado | **TARGET a las 9:47** · +15,75 pts |

## 🟡 Las reglas no cubrían el caso — el operador explicó la fluidez sobre este día

La regla de corrida fluida dice que la vela de apertura declara **el sentido del día**, y que perdida la fluidez
se bloquea ese sentido. El operador lo corrige: *"la dirección de la vela de apertura no declara la dirección
del día, declara cómo inicia el primer movimiento de la apertura"* — lo mismo que ya dice la regla de la vela de
apertura, que la regla de corrida fluida contradice. Su lectura, tramo a tramo (zigzag 8:31–8:51):

1. Corrida 1 bajista, retroceso 2, y la corrida 3 **no rompe** el soporte de 8:32 (se queda en 29.085,00):
   se pierde la fluidez bajista. Para un corto: que se rompa el soporte y se arme otro IRI.
2. **2-3-4 es un IRI alcista normal, pero el movimiento anterior (1) era bajista: eso le quita la fluidez.**
   El primer IRI en contra del movimiento anterior no se opera; se espera **un segundo IRI** en ese sentido,
   con su zona **nueva por encima** de la del primero, y se entra en la consecución de su rompimiento. Así cae el
   largo de las 8:35.
3. El 5 baja más allá de todo 2-3-4: **mercado mixto**. Se espera un IRI por fuera de **los extremos**, que son
   *"la resistencia más alta y el soporte más bajo"*.
4. 6-7-8 es un IRI alcista que apenas pasa el extremo (la resistencia de 8:36): se espera el segundo IRI arriba.

Y dos decisiones más, sobre las velas:

- **9:31 no es entrada.** La resistencia de 9:17 (la del segundo IRI) ya se rompió a las 9:23 con mecha, sin
  consecución, y se devolvió: *"la 9:23 ya falló"*. Una zona que falla así no da entrada al volver a romperse.
  Leído de otro modo, el día habría dado +52,50.
- **La ruptura de las 9:43 vale aunque la haga la misma vela que forma el retroceso** (primero baja y nace la
  zona, después sube y la rompe por 0,75). Confirmado por el operador: *"la entrada de las 09:44 es válida"*.

## 🔧 El motor

No ve la entrada por tres cosas: da la dirección del día a la vela de apertura y nunca opera la zona de una
subida en un día que abre bajista (variante `SOLO_ZONA_DE_CORRIDA`); cuenta el rompimiento de una zona una sola
vez; y el rompimiento de 8:35 lo anota a las 8:35 para buscar la entrada y a las 8:36 para dibujar la zona.
Además resuelve a las 9:45 el plazo del rompimiento de 9:40, que a mano se resuelve a las 9:44 por estructura
contraria (sin efecto).

---

# Julio, revalidado con el motor nuevo (30/09/2026)

Al pasar el motor a la corrida fluida 3.36 cambiaron cuatro días de julio validados como NO OPERA. Revisados uno a
uno con el operador, sobre el gráfico de cada día con los tramos numerados:

| Día | Queda | Lo que dijo el operador |
|---|---|---|
| 16/07 | Continuación bajista 8:46 · STOP 9:01 · −66,75 | el primer IRI se descarta por no ser fluido; el segundo cumple y se descarta por el stop (88,00); el tercero se ingresa y sale por stop, *"igual que mi operativa"* |
| 7/07 | Continuación bajista 9:43 · STOP 9:48 · −56,50 | *"es correcta la entrada de las 9:43"* |
| 9/07 | Continuación alcista 8:55 · STOP 9:07 · −29,75 | *"es correcta la entrada de las 8:55"* |
| 20/07 | Continuación bajista 8:58 · TARGET 9:02 · +54,50 | *"la ruptura de las 8:57 es entrada"* |

🟡 **Las reglas no cubrían el caso (20/07).** La regla decía que, cuando un retroceso se pasa, cae también la zona
que deja ese retroceso. No cae: se juzga en su propio sentido, como primer o segundo IRI (plan 3.38).

---

# Miércoles 2 de septiembre de 2026 — coincidimos

> 📝 **Marcada el 30/09/2026**, a ciegas. Primera jornada con el motor ya en la corrida fluida 3.38.

**Sin noticias rojas. No es día de Fed.**

**Veredicto: Continuación alcista, +29,00 pts = +58,00 USD.** El motor y la lectura a mano coinciden, y coincide con el operador.

| | |
|---|---|
| Primer movimiento | **bajista** (8:31, abre 29.098,25 · cierra 29.065,25) |
| Premercado | **sin zonas** — ninguna vela pasa de 8.000 |
| Zona | resistencia **29.160,50 – 29.168,00** (vela 9:21), entera por encima de la de 8:43, que había fallado |
| Entrada | largo · la vela de **9:22** rompe la zona · se llena en la de **9:23** en **29.177,50** |
| Stop | **29.148,50** · Objetivo **29.206,50** · riesgo **29,00 pts** |
| Resultado | **TARGET a las 9:36** · +29,00 pts |

Antes: un corto a las 8:38 (orden en 29.036,50) que se cancela a las 8:41 sin llenarse; el primer IRI alcista (8:41),
que no se opera; y el segundo (resistencia de 8:43), que falla porque la subida siguiente no la rompe.

---

# Jueves 3 de septiembre de 2026 — coincidimos

> 📝 **Marcada el 30/09/2026**, a ciegas.

**Sin noticias rojas. No es día de Fed.**

**Veredicto: Continuación alcista, +24,00 pts = +48,00 USD.** El motor y la lectura a mano coinciden, y coincide con el operador.

| | |
|---|---|
| Primer movimiento | **alcista** (8:31, abre 29.249,50 · cierra 29.282,75) |
| Premercado | **un soporte**, 29.199,25 – 29.242,50 — la vela de 7:31 hizo 10.047 contratos |
| Zona | resistencia **29.439,50 – 29.444,50** (vela 10:07), entera por encima de la de 8:51, que había fallado |
| Entrada | largo · la vela de **10:09** rompe la zona · se llena en la de **10:11** en **29.446,00** |
| Stop | **29.422,00** · Objetivo **29.470,00** · riesgo **24,00 pts** |
| Resultado | **TARGET a las 10:16** · +24,00 pts |

Antes: la apertura sube 45,00 y la bajada hace 62,25 (se pasa); la resistencia de 8:42 falla porque la subida
siguiente no la rompe; un reingreso bajista a las 8:52, descartado por el punto de referencia 29.333,50; y un largo a
las 8:53 (orden en 29.375,50) que se cancela a las 8:54 sin llenarse.

A mano, el rompimiento sin consecución de las 8:53 se resuelve a las 8:57 por estructura contraria, no a las 8:58
por plazo (sin efecto). El umbral de volumen es el de hoy, 8.000, también para los días anteriores al 14/09
(operador, 30/09: *"déjalo con 8.000"*).

---

# Viernes 4 de septiembre de 2026 — coincidimos · el motor no ve que la apertura pierde la fluidez

> 📝 **Marcada el 30/09/2026**, a ciegas.

**Noticia roja: Unemployment Rate a las 7:30, fuera de la ventana. No es día de Fed.**

**Veredicto: Continuación bajista, +16,75 pts = +33,50 USD.** Coincide con el operador (*"estamos igual"*).

| | |
|---|---|
| Primer movimiento | **bajista** (8:31, abre 29.588,25 · cierra 29.566,00) |
| Premercado | **un soporte**, 29.546,25 – 29.565,25 — la vela de 7:31, la de la noticia, hizo 12.230 contratos |
| Zona | soporte **29.530,00 – 29.533,50** (vela 9:45), entero por debajo del de premercado, roto con consecución a las 9:43–9:44 |
| Entrada | corto · la vela de **9:46** hace el retroceso y rompe la zona · se llena en la de **9:48** en **29.527,50** |
| Stop | **29.544,25** · Objetivo **29.510,75** · riesgo **16,75 pts** |
| Resultado | **TARGET a las 9:50** · +16,75 pts |

## 🔧 Fue el motor · sin efecto hoy

La bajada de la apertura (42,50) deja su zona dentro del soporte de premercado y se funde con él; la subida
siguiente hace 91,50 y se pasa. El motor solo mira si el retroceso se pasa en las zonas que nacen de una corrida, y
ésta no nace: se estira la de premercado. Por eso no bloquea los cortos y a las 8:42 da por válido el de la ruptura del
soporte de 8:37 (entrada 29.602,00), que descarta solo porque el objetivo choca con el soporte de premercado. A mano
ese corto no se plantea. Además, a mano el rompimiento de las 8:49 se resuelve a las 8:52 por estructura contraria y
la resistencia de 8:37 se estira a 29.650,00.

---

# Martes 8 de septiembre de 2026 — coincidimos · la zona de premercado que sale por los dos lados

> 📝 **Marcada el 30/09/2026**, a ciegas. El lunes 7 fue festivo.

**Sin noticias rojas. No es día de Fed.**

**Veredicto: NO OPERA.** Coincide con el operador (*"el 08 de septiembre está bien"*).

| | |
|---|---|
| Primer movimiento | **alcista** (8:31, abre 29.644,50 · cierra 29.659,75) |
| Premercado | **una zona**, 29.626,00 – 29.649,00 (vela 5:21, 8.713 contratos). La apertura cae dentro |
| Largos | bloqueados desde las 8:35: la apertura sube 48,25 y la bajada hace 115,00. El precio no vuelve a 29.686,75 |
| Cortos | primer IRI a las 8:36, no se opera · el soporte de 8:45 falla (la bajada siguiente no lo rompe) · mercado mixto a las 8:54 · el soporte de 9:12 falla (el retroceso se pasa) |
| Reingresos | 8:40 bajista, descartado por el punto de referencia 29.561,50, a un tick de la entrada (29.561,75) · 8:51 bajista, el objetivo choca con el soporte de 8:45 |

## 🔧 Fue el motor · sin efecto hoy

**La zona de premercado sale por los dos lados.** La vela de 8:31 la rompe por arriba sin consecución; la de 8:33 la
rompe por abajo y la de 8:34 da la consecución: a mano queda **resistencia** desde las 8:34. El motor anota el
rompimiento de arriba, lo deja pendiente para siempre y ya no mira el otro lado: la zona se queda sin papel todo el día
y el gráfico la rotula «soporte».

**El hueco del 4/09, otra vez.** La zona de la apertura no nace como zona de corrida (aquí es una apéndice) y el
motor no ve que el retroceso se pasa de la apertura.

---

# Miércoles 9 de septiembre de 2026 — coincidimos

> 📝 **Marcada el 30/09/2026**, a ciegas. Primera jornada con los dos arreglos del motor (`b032ed2`).

**Sin noticias rojas. No es día de Fed.**

**Veredicto: Continuación alcista, +67,25 pts = +134,50 USD.** El motor y la lectura a mano coinciden, sin diferencias, y coincide con el operador.

| | |
|---|---|
| Primer movimiento | **alcista** (8:31, abre 29.455,00 · cierra 29.462,25) |
| Premercado | **sin zonas** — la vela más fuerte hizo 7.291 contratos |
| Zona | resistencia **29.462,25 – 29.472,50** (vela 8:31): el primer IRI del día, en el sentido de la apertura |
| Entrada | largo · la vela de **8:35** rompe la zona · se llena en la de **8:38** en **29.499,25** |
| Stop | **29.432,00** · Objetivo **29.566,50** · riesgo **67,25 pts** |
| Resultado | **TARGET a las 9:00** · +67,25 pts, por dos ticks (máximo 29.567,00) |

La corrida (55,50) no la cortan las velas de 8:32 y 8:33; el retroceso es la de 8:34 (40,50). El stop es el mínimo
desde que nace la zona, 29.432,00: el de la vela de 8:32 (29.422,50) es anterior y no cuenta.

# Jueves 1 de octubre de 2026 — coincidimos · la orden que no se llena por 3 ticks

> 📝 **Marcada el 01/11/2026**, a ciegas, con el motor del plan 3.53.

**Sin noticias rojas. No es día de Fed.**

**Veredicto: NO OPERA.** El motor y la lectura a mano coinciden, y coincide con el operador.

| | |
|---|---|
| Primer movimiento | **bajista** (8:31, abre 30.797,00 · cierra 30.767,75) |
| Premercado | **sin zonas** — la vela más fuerte hizo 5.173 contratos |
| La orden | corto en **30.703,25** a las 8:50, stop 30.756,00 · **no se llena por 3 ticks** (mínimo 30.703,50) y a las 8:53 se cancela |
| Reingresos | 8:50 y 9:25, por el punto de referencia · 8:53, el objetivo choca · 9:40 y 9:41, riesgo de más de 160 |

# Viernes 2 de octubre de 2026 — coincidimos

> 📝 **Marcada el 01/11/2026, no del todo a ciegas:** el reingreso de las 9:11 ya se había hablado con el operador.

**Noticias: Non-Farm, desempleo y salarios a las 7:30, fuera de la ventana. No es día de Fed.**

**Veredicto: Continuación alcista, −26,50 pts = −53,00 USD.** El motor y la lectura a mano coinciden, y coincide con el operador.

| | |
|---|---|
| Primer movimiento | **bajista** (8:31, abre 31.148,50 · cierra 31.095,50) |
| Premercado | soporte **31.047,75 – 31.110,00** (vela de 11.327 contratos, 7:31) |
| Zona | resistencia **31.259,50 – 31.268,75** (vela 9:21), entera por encima de la de 9:06 |
| Entrada | largo · la vela de **9:24** rompe la zona · se llena en la de **9:25** en **31.270,25** |
| Stop | **31.243,75** · Objetivo **31.296,75** · riesgo **26,50 pts** |
| Resultado | **STOP a las 9:31** · el máximo se queda en 31.282,75 |

El reingreso de las 9:11 no existe: la bajada de 9:09 (31.210,00) pasa de la mitad de la banda (31.225,625) y no deja
zona. Y aunque la dejara, el objetivo cruzaría la resistencia de 9:06 y la vela de 9:12 cae sin llenar la orden.

# Lunes 5 de octubre de 2026 — coincidimos

> 📝 **Marcada el 01/11/2026**, a ciegas, con el motor del plan 3.53.

**Sin noticias rojas. No es día de Fed.**

**Veredicto: Continuación alcista, +27,50 pts = +55,00 USD.** El motor y la lectura a mano coinciden, y coincide con el operador.

| | |
|---|---|
| Primer movimiento | **alcista** (8:31, abre 31.055,00 · cierra 31.056,00) |
| Premercado | **sin zonas** — la vela más fuerte hizo 7.645 contratos |
| Zona | resistencia **31.162,75 – 31.163,75** (vela 8:37), de 1 punto |
| Entrada | largo · la vela de **8:38** rompe la zona · se llena en la de **8:39** en **31.169,25** |
| Stop | **31.141,75** · Objetivo **31.196,75** · riesgo **27,50 pts** |
| Resultado | **TARGET a las 8:42** · el mínimo tras entrar es 31.155,75 |

# Martes 6 de octubre de 2026 — coincidimos · la zona que pisa a otra nace recortada

> 📝 **Marcada el 01/11/2026, no a ciegas:** el resultado ya se conocía por el error del motor con la operación abierta.

**Sin noticias rojas. No es día de Fed.**

**Veredicto: Continuación alcista, −20,75 pts = −41,50 USD.** El motor y la lectura a mano coinciden, y coincide con el operador.

| | |
|---|---|
| Primer movimiento | **alcista** (8:31, abre 31.513,50 · cierra 31.553,50) |
| Premercado | **sin zonas** — la vela más fuerte hizo 7.908 contratos |
| Zona | resistencia **31.595,75 – 31.597,25** (vela 10:01), entera por encima de la de 9:57 |
| Entrada | largo · la vela de **10:06** rompe la zona · se llena en la de **10:07** en **31.601,00** |
| Stop | **31.580,25** · Objetivo **31.621,75** · riesgo **20,75 pts** |
| Resultado | **STOP a las 10:31**, ya fuera de la ventana · el máximo se queda en 31.616,50 |

El operador preguntó por la resistencia de la vela 8:36 (31.487,00 – 31.514,00): pisaba 4,25 el soporte de la 8:34 y el
plan la descartaba entera. Desde el plan 3.55 nace recortada, en 31.491,25 – 31.514,00. La operación no cambia.

# Miércoles 7 de octubre de 2026 — coincidimos: NO OPERA · día de Fed

> 📝 **Marcada el 01/11/2026**, a ciegas, con el motor del plan 3.56.

**Actas del FOMC a las 13:00, fuera de la ventana. Día de Fed: solo reingresos.**

**Veredicto: NO OPERA.** El motor y la lectura a mano coinciden, y coincide con el operador.

| | |
|---|---|
| Primer movimiento | **alcista** (8:31, abre 31.234,00 · cierra 31.243,25) |
| Premercado | **sin zonas** — la vela más fuerte hizo 5.165 contratos |
| Reingresos | 8:49, el objetivo pasa 2 puntos del de referencia · 9:28, punto de referencia · 9:32 y 9:33, el objetivo choca con la resistencia de 8:32 |

# Jueves 8 de octubre de 2026 — marcamos distinto: el motor no veía el primer retroceso

> 📝 **Marcada el 01/11/2026**, a ciegas. El motor del plan 3.57 daba Reingreso alcista 8:47, STOP, −19,75.

**Sin noticias rojas. No es día de Fed.**

**Veredicto: Continuación alcista, +30,25 pts = +60,50 USD**, con la lectura del operador y el motor corregido (plan 3.58).

| | |
|---|---|
| Primer movimiento | **bajista** (8:31, abre 31.234,25 · cierra 31.213,00) |
| Premercado | **sin zonas** — la vela más fuerte hizo 5.301 contratos |
| Banda | soporte de la apertura (techo 31.213,00) · resistencia de 8:35 (piso 31.269,00) · mitad 31.241,00 |
| Entrada | largo, se llena en la vela de **9:24** en **31.316,50** |
| Stop | **31.286,25** · Objetivo **31.346,75** · riesgo **30,25 pts** |
| Resultado | **TARGET a las 9:29** |

**La diferencia:** la bajada de la 8:35 a la 8:44 cruza la banda y estira el soporte de la apertura. Ese es el primer
retroceso y gasta el turno, pero el motor solo anotaba la banda si la zona quedaba dentro. Por eso marcaba la resistencia
de la 8:45 (31.214,75 – 31.223,75), que no debe existir, y el reingreso de las 8:46 salía de ella.

# Viernes 9 de octubre de 2026 — coincidimos

> 📝 **Marcada el 02/11/2026**, a ciegas, con el motor del plan 3.58.

**Sin noticias rojas. No es día de Fed.**

**Veredicto: Continuación bajista, −76,00 pts = −152,00 USD.** El motor y la lectura a mano coinciden, y coincide con el operador.

| | |
|---|---|
| Primer movimiento | **bajista** (8:31, abre 31.167,25 · cierra 31.139,50) |
| Premercado | **sin zonas** — la vela más fuerte hizo 4.162 contratos |
| Zona | soporte **31.069,00 – 31.094,75** (vela 8:39), entero por debajo del de 8:33 |
| Entrada | corto · la vela de **8:44** rompe la zona · se llena en la de **8:45** en **31.053,00** |
| Stop | **31.129,00** · Objetivo **30.977,00** · riesgo **76,00 pts** |
| Resultado | **STOP a las 13:25** · el mínimo se queda en 30.982,75 a las 9:12, a 5,75 del objetivo |

El retroceso de la 8:41 llega a 31.129,00 y pasa la mitad de la banda (31.126,50) por 2,50: no deja resistencia, y su
máximo es el stop.

# Lunes 12 de octubre de 2026 — coincidimos: NO OPERA · el motor marcaba un soporte que no existe

> 📝 **Marcada el 02/11/2026**, a ciegas, con el motor del plan 3.59.

**Sin noticias rojas. No es día de Fed.**

**Veredicto: NO OPERA.** Coincide con el operador.

| | |
|---|---|
| Primer movimiento | **bajista** (8:31, abre 31.045,25 · cierra 31.020,00) |
| Premercado | **sin zonas** — la vela más fuerte hizo 3.858 contratos |
| Fluidez bajista | se pierde a las 8:46: la bajada de 8:44 se queda en 30.953,75 y no rompe el soporte de 8:35 (30.936,25 – 30.952,25) |
| Fluidez alcista | se pierde a las 8:48: la resistencia de 8:40 tampoco se rompe |
| El otro IRI | el soporte de 9:11 (30.868,75 – 30.880,50), entero por debajo · falla a las 9:15 |
| Reingresos | 9:16 y 9:22, el objetivo choca · 9:28, punto de referencia |

**La diferencia:** el motor marcaba un soporte sobre la vela 9:06 (30.931,00 – 30.936,25), pegado al de 8:35, y con él
salía una duda de borde. El operador: *«a las 9:06 no hay ningún soporte, eso simplemente fue un rompimiento, y la
siguiente vela fue consecución»*. La vela 9:07 es blanca: primero sube y después da la consecución, y el motor leía la
consecución primero. Arreglado en los dos motores; el día sigue en NO OPERA.

# Martes 13 de octubre de 2026 — coincidimos

> 📝 **Marcada el 02/11/2026**, a ciegas, con el motor del plan 3.60.

**Sin noticias rojas. No es día de Fed.**

**Veredicto: Continuación alcista, −47,50 pts = −95,00 USD.** El motor y la lectura a mano coinciden, y coincide con el operador.

| | |
|---|---|
| Primer movimiento | **alcista** (8:31, abre 30.619,75 · cierra 30.649,00) |
| Premercado | resistencia **30.748,75 – 30.750,00** (vela de 9.415 contratos, 19:07 de la noche anterior): sin Continuación, solo Reingreso |
| Reingresos | 8:41 y 8:44, bajistas, cancelados: el precio vuelve al stop antes de llenar |
| Zona | resistencia **30.787,75 – 30.791,50** (vela 8:43), al final de la subida de 30.591,25 |
| Entrada | largo · la vela de **8:49** rompe la zona · se llena en la de **8:50** en **30.795,25** |
| Stop | **30.747,75** · Objetivo **30.842,75** · riesgo **47,50 pts** |
| Resultado | **STOP a las 8:53**, por un tick (mínimo 30.747,50) · el máximo se queda en 30.801,25 |

