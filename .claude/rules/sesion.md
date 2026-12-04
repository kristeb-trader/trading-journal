---
paths:
  - "js/form.js"
  - "js/app.js"
  - "index.html"
---

# Sesión Operativa — invariantes

Una pantalla (`section-register`, menú "Sesión") con **3 pestañas** y **una sola fecha**:
**Diario** (`form.js`) · **Coach IA** (`coach.js`) · **Días anteriores**
(`Coach.renderHistorial`). `SesionOperativa` en `app.js` controla pestañas y cabecera.

## Invariantes

- **`Nav.go('coach')` y `Nav.go('historial')` son alias** que abren esta sección y su
  pestaña (`Nav.TAB_ALIAS`). Siguen usándose desde la vista del día — no romperlos.
- **El markup del Coach vive dentro de la sección conservando todos sus ids**: por eso
  `coach.js` funciona sin cambios. Si se mueve, mantener los ids.
- **Nada interactivo dentro de `#sessionFieldset` funciona en modo lectura**: el fieldset se
  deshabilita entero y un control deshabilitado no recibe clics. Lo que deba responder en
  lectura va **fuera** del fieldset o como `role="button"` (así son los desplegables de fase
  del checklist).
- **NO filtrar por `objetivos.cuenta_principal` al mostrar los trades de un día.** La cuenta
  de Apex rota (la -14 pasó a la -15) y filtrar por la de hoy vacía todo el histórico
  anterior. `trades` ya contiene solo la operativa del journal.
- **En lectura no se dibujan los campos vacíos** (`marcarVacios` + `.vacio-en-lectura`). Al
  ocultar un grupo de botones sin opción elegida, comprobar que no arrastre listas: los T/S
  de errores y experimentos llegaron a ocultar sus propias listas.
- **Nunca se muestra sábado ni domingo.** El stepper ‹ › salta el fin de semana (viernes
  ▶ lunes), al abrir en finde se cae al viernes, elegir un finde en el `input type=date`
  lo corrige con aviso, y "Días anteriores" los filtra. No es cosmética: el AddOn de NT8
  crea la fila de `sesiones` con solo abrir la plataforma (la necesita por la FK de
  `sesion_checklist`), así que hay sesiones fantasma de finde, y hay trades de simulación
  en domingo. El criterio es `esDiaHabil` de `db.js` — **no reimplementarlo**: ya se
  perdió una vez, cuando las 3 pestañas se unificaron en una sola fecha y el
  `shiftWeekday` del Coach quedó huérfano sin que nadie lo notara.
- **El diseño aprobado manda.** Vive en `docs/disenos/`. Ya pasó que se implementara otra
  cosa y hubo que rehacerla.

## Al guardar

`upsertSesion` manda el payload al Worker `/api/session`, que lo escribe **TAL CUAL como
columnas de `sesiones`**. Cualquier clave que no sea una columna real revienta el guardado
entero (PGRST204). Las claves de tablas relacionales —hoy `checklist` y `noticiasRojas`—
hay que **sacarlas del destructuring** antes de enviarlo. Ya rompió el guardado una vez
(3 ago).

**`imagen_url` solo va si se tocó en el Diario** (`imagenTocada`: subir o quitar con la ✕; 16/11/2026). La imagen
del día la sube también NinjaTrader (`FotoChaumer`) mientras el Diario puede estar abierto: mandarla siempre, vacía,
la borraba al guardar. Y con la imagen manda `imagen_placas = false` (25/11/2026): la subida a mano no lleva las placas.

`collectFormData` manda además `registrada_at` y `diario_editado_at` (fase 7): son columnas reales. El
primer guardado abre el candado de la ficha del motor y un trigger lo congela; los siguientes solo mueven
`diario_editado_at`.

## Vista del día

El clic en un día abre el **visor del día** (`Visor`, `js/visor.js`, 03/11/2026): placa con la fecha, el
gráfico maximizado, el banner del resultado y el análisis (disciplina, Coach, errores) en una hoja que solo
se pide al abrirla. Sustituyó a la vista del día con gráfico fijo (`Modal.openDay`) y a la lupa: enseñaban
la imagen dos veces. Recorre la lista desde la que se entró: el calendario, **lo filtrado en Trades**,
Disciplina. Los días de cada fuente salen de `Calendarios.diaVisor` / `recorrido`.
**Desde el 01/12/2026 (Kris):** sin el panel de arriba cuando la foto trae sus placas (ni la cuenta «12 de 47», ni
botones ahí); el gráfico, pegado arriba; las 3 gráficas, en la fila de abajo junto a Días; cerrar, una X que flota en
la esquina (sticky); el análisis se abre **debajo** del gráfico y la pantalla baja hasta él (el visor hace scroll):
ya no sube por encima tapándolo.
La **tira de días** (12/11/2026) se abre con «Días» o D y recuerda su estado; sus bordes, de
`Calendarios.tonosMes`.
**En el celular** (`pointer: coarse`, 17/11/2026) el gráfico sigue al dedo y el del vecino entra a su
lado (`.ld-fantasma`), ya decodificado por `_precargar`. Solo se anima `transform`; nada de `void offsetWidth` ni
`backdrop-filter` a pantalla completa: eran lo que trababa el toque.
Desde el 01/12/2026 se **amplía con los dedos** (`_pzPoner`: pellizco hasta ×5, dos toques ×2,5; ampliado, un dedo
lo recorre y el marco `.pellizco` ocupa todo el ancho). Deslizar de día, solo a tamaño normal. El computador
(04/12/2026), con el mismo `_pzPoner`: un clic acerca ×2,5 ese punto y el gráfico **se queda quieto** (nada de seguir
al ratón: Kris, «se mueve muy feo»), se arrastra para recorrerlo, la rueda acerca o aleja hasta ×6 donde está el
ratón y otro clic sin arrastrar lo devuelve. Los gestos táctiles y los del ratón van por separado (`_tactil`).

**Pendiente:** un ítem del checklist tumbado por un error se ve igual que uno nunca marcado.
`_checklistDia` ya expone `roto` para distinguirlos ("marcado, pero el diagnóstico lo
desmiente") — falta el render. Ver `tasks/current.md`.
