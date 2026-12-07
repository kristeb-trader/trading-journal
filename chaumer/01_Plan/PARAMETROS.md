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
