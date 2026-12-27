# El portal — instrucciones para Claude Code

**Arranca siempre desde esta carpeta (`04_Web`), no desde la raíz.** Aquí está todo lo que necesitas. Las instrucciones generales del proyecto están en `..\CLAUDE.md` y se leen solas: no hace falta que abras nada más de fuera.

**Tu trabajo es el portal.** No tocas el plan. No decides metodología.

---

## 🔴 Lo primero, y lo que más tokens te ahorra

**`src\content\` se regenera sola.** `npm run sync` copia ahí `01_Plan\` entero. Es la copia que debes leer.

| Necesitas… | Abre |
|---|---|
| las reglas | primero `src\content\reglas_indice.md` — una línea por regla — y después **el archivo de grupo** de esa regla en `..\01_Plan\reglas\` (o esa regla en `src\content\reglas.json`, que se genera de ahí) |
| un número (stop, umbral, horario) | `src\content\plan\PARAMETROS.md` |
| una definición | `src\content\plan\GLOSARIO.md` |
| el porqué de una regla | su apartado **«Por qué»**, en la misma regla |
| cómo se ve el portal | el código (`src\pages\`, `src\estilos\tokens.css`) y las reglas de abajo. El diseño original (31/08) está archivado en `docs/archivo/chaumer/`: ya no describe el portal |
| el texto de un apartado del plan (Premercado, Zonas…) | **`src\contenido\plan\<paso>\<apartado>.astro`**: lo usan la página del paso y «Reglas» (`/plan`). El orden y el nombre corto, en `src\contenido\plan\indice.mjs`. Diseño: `docs/disenos/2026-10-20-reglas-plan-jornada.md` |
| la bitácora de backtesting | `docs/disenos/2026-09-09-bitacora-backtesting.md` (raíz del repo) — el diseño cerrado, y manda sobre el código. La tabla la comparte con la operativa diaria: `src\componentes\Bitacora.astro` |
| cómo se publica, los secretos, las observaciones en D1 | `DESPLIEGUE.md` |

> ⚠️ **El documento maestro (`TRADING_PLAN_CHAUMER.md`) ya no existe** (26/09/2026): cada regla trae su explicación. Su historia está en `..\01_Plan\HISTORIAL.md`, que el portal no enseña.
> ⚠️ **No edites nada de `src\content\`.** Se pisa en la siguiente compilación.
> ⚠️ **No edites nada de `..\01_Plan\` desde una sesión del portal.** El plan se cambia en una sesión del plan, con el sí del operador y en su propio commit `plan:` (`..\CLAUDE.md`, «Quién hace qué»).

---

## Si encuentras algo mal en el plan

**Díselo al operador en ese momento.** No lo corriges tú de paso, aunque sea evidente. Ya pasó una vez y se coló un cambio de metodología que nadie había aprobado. Si se deja para después, va a `tasks/current.md` (raíz del repo).

*(Hasta el 25/09/2026 esto se apuntaba en `PROPUESTAS_AL_PLAN.md`, y el portal tenía su buzón en `PENDIENTE_PORTAL.md`. Los dos están archivados en `docs/archivo/chaumer/`, D-028.)*

---

## Lo que queda abierto en el portal

Lo que está por hacer vive en `tasks/current.md` (raíz del repo). Dos cosas que siguen en pie desde `PENDIENTE_PORTAL.md`:

- **No toques `..\02_Assets\diagramas\` ni el manifiesto que asigna diagramas a reglas.** Los siete diagramas de reglas de agosto se van del portal cuando estén rehechos; hasta entonces, mover archivos es trabajo tirado.
- **Las fusiones de reglas ya están hechas** (F3, 26/09/2026: 40 → 35). Un código de una regla absorbida no se borra: su dirección redirige a la que la absorbió (`astro.config.mjs`, desde `fusionadas` de `reglas.json`) y los textos que lo citan enlazan allí.

---

## El stack, en cuatro líneas

Astro · sin framework de UI · CSS propio en `src\estilos\` (`tokens.css` manda) · Cloudflare Pages con Wrangler · las observaciones de Alfredo van a D1 (`d1\` y `functions\api\`), y se quedan ahí (D-027). **R2 ya no está conectado** (fase 8). La bitácora de backtesting **ya no**: desde el 24/09/2026 vive en Supabase (el Journal) y el portal solo la lee, desde `functions\api\backtesting\`, con la llave `SUPABASE_PORTAL_KEY`.

```
npm run dev          sync + diagramas + servidor local en el 4321
npm run build        lo mismo, compilado
npm run verificar    build + enlaces + maquetación + referencias + vista
```

**`npm run verificar` antes de dar nada por terminado.** Siempre.

---

## Estructura

```
src\pages\          una por vista
src\componentes\    Marco (la plantilla y el menú), Modulo, Bitacora (backtesting y operativa), Observaciones…
src\contenido\plan\ los 37 apartados del plan, uno por archivo — la única copia de su texto
src\lib\plan\       «Reglas» (/plan): disposición y orquestador; reutiliza la cámara y las pistas de src\lib\mapa\
src\lib\parsers.mjs   convierte los .md del plan en datos — el archivo delicado
src\estilos\        tokens.css (las variables) + base.css
src\content\        🚫 generado, no tocar
public\conceptos\   los diagramas didácticos (1760×880)
public\assets\      🚫 generado por el sync
scripts\            sync, diagramas, y los verificadores
```

---

## Reglas del portal que no se saltan

1. **Ningún número escrito a mano.** Todo sale de `PARAMETROS.md` o de `reglas.json`. Si ves un número en el HTML, es un error.
2. **Los cuatro huecos declarados NO van al portal** *(decisión del operador, 07/09/2026)*. Siguen abiertos en el plan y ahí quedan escritos; el portal no tiene que enseñarlos, ni a ellos ni a la cifra del backtesting. **Lo único que sigue en pie:** si algún día el portal llegara a mostrar los **−91,00 pts**, los cuatro motivos van en la misma pantalla. Hoy no los muestra, así que no aplica.
3. **Nada de `CONTEXTUALIZACION.md` se convierte en regla.** Son recordatorios de criterio, nunca condiciones automáticas.
4. **El portal no manda órdenes ni se conecta a la cuenta.**
5. **El texto de un apartado del plan se edita en su componente** (`src\contenido\plan\`), nunca en la página del paso ni en `/plan`: los dos lo leen de ahí (D-043). Copiarlo a otro sitio es la forma de que las dos vistas acaben diciendo cosas distintas.
6. **Un ítem del menú se oculta con `oculto: true`** en `Marco.astro` (D-042): solo lo ve el navegador marcado con `?todo`. Ocultar no es cerrar: la página sigue abierta para quien tenga la dirección.
7. **Nunca uses códigos de regla al hablarle al operador.** En la página sí; en el chat no.
8. **Cero claves en el paquete, nada de escritura directa desde el navegador.** Lo que lee datos lo hace una función de `functions\api\` con un secreto de Cloudflare (`DESPLIEGUE.md`).
9. **Una imagen se asocia solo por el nombre del archivo.** Un caso de una sesión lleva el gráfico de su fecha (`03_Bot\Graficas bot AAAA\AAAA-MM-DD.png`; si el día está también en `05_Backtesting\claude\`, gana ese); una regla o un ejemplo, su prefijo (`R-xx_…`, `G-xx_…`) en `02_Assets\`. El campo `**Archivo:**` del plan no se usa. Sin imagen, el caso sale igual: nada de suplentes.
10. **Los códigos del texto se enlazan solos** al renderizar (`markdownRico`, `src\lib\parsers.mjs`): no se escriben enlaces a mano.

---

## Los gráficos del método

**No los generas desde una sesión del portal.** Los diagramas de `public\conceptos\` se hacen en una sesión del plan, siguiendo el estándar visual de `..\CLAUDE.md`, y el operador los revisa mirándolos uno por uno antes de colocarlos. Desde el portal los colocas y los enlazas.

Si uno está mal o falta, díselo al operador con el nombre del archivo y qué le pasa, o apúntalo en `tasks/current.md`.

---

## Para gastar menos

- **`/clear` entre tareas.** Lo que más pesa es arrastrar la conversación anterior.
- **Una tarea por sesión.** Terminas, limpias, empiezas.
- Pide el archivo y la sección; no releas lo que acabas de escribir.
- No listes la carpeta entera: `node_modules\` y `dist\` son 900 entradas.

---

## Publicar

**Solo, al hacer push a `main`** (GitHub Actions). El portal es **de entrada libre** y el repositorio, **público**. El detalle —secretos, observaciones en D1, cerrar la puerta— en `DESPLIEGUE.md`.
