# Índice de migraciones

> Una fila por archivo. **Ninguna se reaplica**: esta tabla es historial, no un script.
>
> **Convención desde el 16 ago 2026:** toda migración nueva se escribe aquí como
> `YYYY-MM-DD-descripcion.sql` **y** se aplica con `apply_migration` del MCP de Supabase,
> usando el nombre del archivo sin extensión como `name`. Así el registro de Supabase y
> esta carpeta coinciden 1:1. Con `execute_sql` los cambios no quedan registrados.
>
> Si una migración toca datos existentes, deja respaldo en `_bak_<fecha>_<qué>`.

## Cómo leer la columna "Registro"

| Valor | Significa |
|---|---|
| ✅ **MCP** | Aplicada con `apply_migration`. Consta en `supabase_migrations.schema_migrations` |
| ⚠️ **sin registro** | Aplicada con `execute_sql` o a mano. Funcionó, pero no dejó rastro |
| ✅ **previa al registro** | De antes de que existiera la práctica (jun – 15 jul 2026) |

**Estado a 2026-09-29:** 87 archivos = 27 con registro en Supabase + 4 aplicadas sin
registrar (ago) + 56 previas a la práctica.

## Migraciones

| Archivo | Registro | Qué hace |
|---|---|---|
| `2026-06-01-setup-reglas.sql` | ✅ previa al registro | setup reglas |
| `2026-06-02-normalizar-pnl-live.sql` | ✅ previa al registro | normalizar pnl live |
| `2026-06-03-premercado-sesiones.sql` | ✅ previa al registro | premercado sesiones |
| `2026-06-03-unificar-experimentos.sql` | ✅ previa al registro | unificar experimentos |
| `2026-06-12-apex-tracker.sql` | ✅ previa al registro | apex tracker |
| `2026-06-12-valor-experimentos.sql` | ✅ previa al registro | valor experimentos |
| `2026-06-13-apex-plan-config.sql` | ✅ previa al registro | apex plan config |
| `2026-06-13-apex-trades.sql` | ✅ previa al registro | apex trades |
| `2026-06-13-apex11-comisiones.sql` | ✅ previa al registro | apex11 comisiones |
| `2026-06-13-apex11-trades-reales.sql` | ✅ previa al registro | apex11 trades reales |
| `2026-06-13-apex12-comisiones.sql` | ✅ previa al registro | apex12 comisiones |
| `2026-06-13-apex12-trades-reales.sql` | ✅ previa al registro | apex12 trades reales |
| `2026-06-14-apex-pa-03.sql` | ✅ previa al registro | apex pa 03 |
| `2026-06-15-pa-trade-manual.sql` | ✅ previa al registro | pa trade manual |
| `2026-06-16-apex-pa-reconstruccion-oficial.sql` | ✅ previa al registro | apex pa reconstruccion oficial |
| `2026-06-16-mover-trade-pa-a-journal.sql` | ✅ previa al registro | mover trade pa a journal |
| `2026-06-17-fomc-dates-2026.sql` | ✅ previa al registro | fomc dates 2026 |
| `2026-06-17-fomc-dates-rls-fix.sql` | ✅ previa al registro | fomc dates rls fix |
| `2026-06-17-pa-trade-manual.sql` | ✅ previa al registro | pa trade manual |
| `2026-06-17-sesiones-apertura-ayer.sql` | ✅ previa al registro | sesiones apertura ayer |
| `2026-06-17-sesiones-max-min-ayer.sql` | ✅ previa al registro | sesiones max min ayer |
| `2026-06-17-sesiones-unique-date.sql` | ✅ previa al registro | sesiones unique date |
| `2026-06-19-errores-fase-regla.sql` | ✅ previa al registro | errores fase regla |
| `2026-06-19-sesiones-alerta-riesgo.sql` | ✅ previa al registro | sesiones alerta riesgo |
| `2026-06-19-sesiones-chk-cuenta-pa.sql` | ✅ previa al registro | sesiones chk cuenta pa |
| `2026-06-22-backfill-chk-cuenta-pa.sql` | ✅ previa al registro | backfill chk cuenta pa |
| `2026-06-22-backfill-fase-errores-registrados.sql` | ✅ previa al registro | backfill fase errores registrados |
| `2026-06-22-catalogo-errores-fase.sql` | ✅ previa al registro | catalogo errores fase |
| `2026-06-22-checklist-dinamico.sql` | ✅ previa al registro | checklist dinamico |
| `2026-06-22-sesiones-checklist-go-at.sql` | ✅ previa al registro | sesiones checklist go at |
| `2026-06-23-apex-unificar-tablas.sql` | ✅ previa al registro | apex unificar tablas |
| `2026-06-23-apex11-trade-manual-nq.sql` | ✅ previa al registro | apex11 trade manual nq |
| `2026-06-24-disable-rls-baseline.sql` | ✅ previa al registro | disable rls baseline |
| `2026-06-24-fase2-activar-rls.sql` | ✅ previa al registro | fase2 activar rls |
| `2026-06-24-fase2-rollback-rls.sql` | ✅ previa al registro | fase2 rollback rls |
| `2026-06-24-grants-authenticated.sql` | ✅ previa al registro | grants authenticated |
| `2026-06-25-grants-service-role.sql` | ✅ previa al registro | grants service role |
| `2026-06-25-pa-trade-manual-mnq.sql` | ✅ previa al registro | pa trade manual mnq |
| `2026-06-26-reglas-fase4-archivar.sql` | ✅ previa al registro | reglas fase4 archivar |
| `2026-06-26-reglas-modelo-final.sql` | ✅ previa al registro | reglas modelo final |
| `2026-06-26-reglas-unificacion-fase1.sql` | ✅ previa al registro | reglas unificacion fase1 |
| `2026-06-30-reglas-hora-noticia.sql` | ✅ previa al registro | reglas hora noticia |
| `2026-07-01-reglas-mover-fase-hora-sesion.sql` | ✅ previa al registro | reglas mover fase hora sesion |
| `2026-07-02-apex13-trade-29jun-manual.sql` | ✅ previa al registro | apex13 trade 29jun manual |
| `2026-07-02-drop-apex-registros.sql` | ✅ previa al registro | drop apex registros |
| `2026-07-02-drop-reglas-hora-noticia.sql` | ✅ previa al registro | drop reglas hora noticia |
| `2026-07-02-drop-tablas-archivadas.sql` | ✅ previa al registro | drop tablas archivadas |
| `2026-07-07-checklist-setup-orden.sql` | ✅ previa al registro | checklist setup orden |
| `2026-07-08-catalogo-fechas.sql` | ✅ previa al registro | catalogo fechas |
| `2026-07-08-drop-columnas-chk.sql` | ✅ previa al registro | drop columnas chk |
| `2026-07-08-drop-fomc-dates.sql` | ✅ previa al registro | drop fomc dates |
| `2026-07-08-drop-sesiones-checklist-jsonb.sql` | ✅ previa al registro | drop sesiones checklist jsonb |
| `2026-07-08-normalizar-checklist-catalogo-reglas.sql` | ✅ previa al registro | normalizar checklist catalogo reglas |
| `2026-07-21-objetivos-cuenta-principal.sql` | ✅ MCP | objetivos cuenta principal |
| `2026-07-24-backfill-reglas-nuevas-na.sql` | ✅ MCP | backfill reglas nuevas na |
| `2026-07-24-catalogo-setups.sql` | ✅ previa al registro | catalogo setups |
| `2026-07-24-sesiones-sync-setup-codigo.sql` | ✅ previa al registro | sesiones sync setup codigo |
| `2026-08-03-borrar-sesion-fin-de-semana.sql` | ✅ previa al registro | borrar sesion fin de semana |
| `2026-08-03-errores-regla-codigo.sql` | ✅ MCP | errores regla codigo |
| `2026-08-03-mapeo-errores-reglas.sql` | ⚠️ sin registro | mapeo errores reglas |
| `2026-08-03-rediseno-checklist-fase1.sql` | ✅ MCP | rediseno checklist fase1 |
| `2026-08-11-chat-messages-sin-imagenes.sql` | ⚠️ sin registro | chat messages sin imagenes |
| `2026-08-14-mover-trade-apex15-a-trades.sql` | ⚠️ sin registro | mover trade apex15 a trades |
| `2026-08-16-checklist-sin-materializar-en-true.sql` | ✅ MCP | checklist sin materializar en true |
| `2026-08-16-migrar-noticias-texto.sql` | ⚠️ sin registro | migrar noticias texto |
| `2026-08-19-chaumer-operativas.sql` | ✅ MCP | tabla `chaumer_operativas` para el comparador Chaumer vs yo (`20260819151243`) |
| `2026-09-14-apex15-renovada.sql` | ✅ MCP | tarjeta «Apex-15 · 2ª» en `apex_cuentas`: la Apex-15 renovada con el mismo número (`20260914152212`) |
| `2026-09-18-setups-continuacion-reingreso.sql` | ✅ MCP | Los setups pasan a 2 familias (`continuacion`, `reingreso`) y 4 variantes: las aperturas se funden en continuación. Respaldos en `_bak_20260918_*` |
| `2026-09-17-chaumer-hora-colombia.sql` | ✅ MCP | `chaumer_operativas.hora_entrada` pasa de ET a hora Colombia: −1 h en las 5 filas que estaban en ET; respaldo en `_bak_20260917_chaumer_horas` |
| `2026-09-18-cuenta-unica-en-trades.sql` | ✅ MCP | `trades` pasa a una sola cuenta (`Sim101`), la real queda en `cuenta_origen`; las 98 filas de cuentas Apex se copian a `apex_trades` |
| `2026-09-19-regularizar-trades-a-160.sql` | ✅ MCP | los 20 trades que pasaban de ±$160 por tamaño bajan de contratos hasta entrar en rango; respaldo en `_bak_20260919_trades_regularizacion` |
| `2026-09-19-nq-a-mnq-en-el-journal.sql` | ✅ MCP | el único trade en NQ del journal (24-jun) pasa a MNQ respetando los −32,5 puntos: −$653,80 → −$66,30. `apex_trades` no se toca |
| `2026-09-24-backtesting-tablas.sql` | ✅ MCP | tablas `bt_cabecera`, `bt_jornadas`, `bt_operaciones` (la bitácora de backtesting, antes en D1 del portal), rol `portal_lector` y vistas `portal_bt_*` que solo él lee |
| `2026-09-24-backtesting-datos-desde-d1.sql` | ✅ MCP | las 85 jornadas y 73 operaciones de D1, tal cual (P&L 1.233,04 sin recalcular); `imagen` apunta a Cloudinary |
| `2026-09-24-bt-guardar-jornada.sql` | ✅ MCP | función `bt_guardar_jornada(jsonb)`: guarda jornada + operaciones en una transacción y calcula el P&L; al corregir conserva los valores congelados. Solo `authenticated` y `service_role` |
| `2026-09-24-disciplina-etapas.sql` | ✅ MCP | tabla `disciplina_etapas` (etapa 1) y columnas `etapa`, `plan_reglas`, `origen`, `plan_tipo` en `catalogo_reglas`; las 17 casillas activas → etapa 1. La disciplina cuenta por etapa, no por `activa` |
| `2026-09-24-etapa-plan-chaumer.sql` | ✅ MCP | etapa 2 (Plan de Chaumer) desde el 24/09; `plan_bloque`; 40 reglas + 48 líneas + 2 automáticas de regla (SQL de `scripts/plan/sincronizar.mjs`); las 17 casillas de la etapa 1 a `activa = false` |
| `2026-09-24-plan-linea.sql` | ✅ MCP | `plan_linea`: la posición de cada línea en la checklist diaria del plan (48) |
| `2026-09-24-coach-plan.sql` | ✅ MCP | tablas `plan_documentos` (los 5 documentos del plan que lee el Coach; los escribe solo `scripts/plan/sincronizar.mjs`) y `coach_uso` (tokens y coste de cada llamada del Coach). Los documentos se cargaron con el SQL del sincronizador y se verificaron por huella sha256 |
| `2026-09-24-coach-uso-codigos.sql` | ✅ MCP | `coach_uso.codigos_quitados`: cuántos códigos del plan quitó el vigilante del Coach en esa respuesta |
| `2026-09-24-cerrar-bak-trades-regularizacion.sql` | ✅ MCP | `_bak_20260919_trades_regularizacion` nació sin RLS y con permisos de `anon`: se activa RLS (sin políticas, como los demás `_bak_*`) y se le quitan los permisos a `anon`. Las 109 filas, intactas |
| `2026-09-24-cadena-diaria.sql` | ✅ MCP | fase 7: `sesiones.registrada_at` (congelada por trigger) y `diario_editado_at`; tabla `motor_fichas` con el **candado** (`authenticated` solo lee días registrados; NO es `auth_all`, D-026); funciones `motor_dia_registrado`, `motor_estado`, `motor_marcar_vista` |
| `2026-09-24-registrada-at-relleno.sql` | ✅ MCP | `registrada_at` para los 163 días ya registrados (con lectura, o anteriores al 16/08); queda fuera el 07/09 (festivo) |
| `2026-09-24-fed-day1-a-otro.sql` | ✅ MCP | el 27/10 y el 8/12 ("FOMC Day 1") pasan de `fomc` a `otro`: Fechas Especiales = días con evento rojo de la Fed |
| `2026-09-25-plan-sin-cowork.sql` | ✅ MCP | el comentario de `plan_documentos` deja de decir que el plan lo edita Cowork (D-028). Solo el texto del comentario |
| `2026-09-28-fed-actas-y-day1.sql` | ✅ MCP | Fechas Especiales, completa hacia atrás con el calendario oficial de la Fed: los 10 "FOMC Day 1" anteriores al 24/09 pasan a `otro` y entran las 15 actas que faltaban (2025–2026). 34 días de Fed. Efecto aceptado: disciplina de abril, el 08/04 |
| `2026-09-29-motor-estados-rango.sql` | ✅ MCP | función `motor_estados(desde, hasta)`: el estado de la ficha del motor de un rango (`bloqueada` si el día no está registrado), para el calendario de Claude. Solo `(fecha, estado)`; la política `candado` no se toca. `authenticated` y `service_role` |
| `2026-10-06-bot-operaciones.sql` | ✅ MCP | tabla `bot_operaciones` (D-038): lo que hizo BotChaumer cada día y cuenta, también sin operación. RLS + `auth_all` + grants a `service_role` |
| `2026-10-09-bot-cierre-por-hora.sql` | ✅ MCP | `bot_operaciones.resultado` acepta 'CIERRE POR HORA' (plan 3.46). Solo amplía la lista |
| `2026-10-19-motor-fichas-origen-bot.sql` | ✅ MCP | `motor_fichas.origen_datos` acepta 'bot': la ficha hecha con las velas con las que decidió el bot (diseño 2026-10-19-velas-del-bot). Solo amplía la lista |
| `2026-10-20-portal-operativa.sql` | ✅ MCP | vista `portal_op_jornadas` (D-041): los trades de la cuenta principal desde el 21/10/2026, con la forma de `portal_bt_jornadas`. Solo `portal_lector` y `service_role` |
| `2026-10-20-portal-operativa-notas.sql` | ✅ MCP | `portal_op_jornadas`: las observaciones salen de las «Notas adicionales» (`resumen_ia`), no del análisis del día |
| `2026-10-20-portal-operativa-contratos.sql` | ✅ MCP | `portal_op_jornadas`: cada operación lleva `contratos` (`trades.qty`), para la ficha de la lupa |

> La columna "Qué hace" se deriva del nombre del archivo. Para el detalle exacto de una
> migración histórica, abrir el `.sql` — son cortos.
| `2026-10-23-objetivos-capital-inicial.sql` | ✅ MCP | `objetivos.capital_inicial` (NULL = sin configurar): la base de la Rentabilidad % de Análisis pasa del localStorage a Supabase. Al abrir, si el navegador aún guarda el valor viejo, se sube una vez y se borra de allí |
| `2026-10-23-mae-trades-mismo-minuto.sql` | ✅ MCP | MAE/MFE de los 9 trades guardados en 0/0 por abrir y cerrar en el mismo minuto (4 en `trades`, 5 en `apex_trades`): por stop, el MAE exacto; por objetivo, el MFE exacto; lo que no se sabe, NULL. Respaldo `_bak_20261023_mae_trades` / `_bak_20261023_mae_apex` (RLS sin políticas) |
| `2026-10-23-mae-stop-en-ganancia.sql` | ✅ MCP | Corrige la anterior en el 23/06 (APEX-11): un stop movido a ganancia no da el MAE → NULL |
| `2026-10-27-bot-operaciones-13-10.sql` | ✅ MCP | `bot_operaciones` del 13/10 (SimBot): vuelve la operación que un reinicio del bot había pisado con «NO ARMADO» — STOP −47,5 pts, −$95, sacada de `registro.txt`. Respaldo `_bak_20261027_bot_13_10` (RLS sin políticas) |
| `2026-11-10-disciplina-discusiones.sql` | ✅ MCP | `disciplina_discusiones`: «no estoy de acuerdo» con el juicio del motor (D-052). Un día por fila; `abierta` y `plan` no cuentan en la disciplina, `motor` sí. RLS `auth_all` |
| `2026-11-10-sesiones-disciplina-avisada.sql` | ✅ MCP | `sesiones.disciplina_avisada_at`: el aviso «🎯 Disciplina» de Telegram, una vez por día (D-052). Ni la web ni el bot la mandan |
| `2026-11-17-parametros.sql` | ✅ MCP | Los parámetros con su historial y un perfil por cuenta (D-055): `parametros_claves`, `parametros_perfiles`, `parametros_cuentas`, `parametros_valores`; `parametros_vigentes(fecha, perfil)` y `parametros_de_cuenta(fecha, cuenta)`. Un valor nunca se pisa: fila nueva con su `desde`. RLS `auth_all` |
| `2026-11-17-parametros-valores.sql` | ✅ MCP | Los valores de partida: comunes y «Bot» = `PARAMETROS.md` (plan 3.62); «Mi operativa» 80 / $160 hasta el 30/09 y 100 / $200 desde el 01/10/2026. Cuentas Sim101 y APEX-232411-15 → operativa, SimBot → bot |
| `2026-11-17-parametros-search-path.sql` | ✅ MCP | Las tres funciones de los parámetros con `search_path` fijo (aviso del asesor de seguridad) |
| `2026-11-18-disciplina-correcciones.sql` | ✅ MCP | `disciplina_correcciones`: la causa de una regla rota corregida por Kris (fecha, regla, etiqueta, texto). El día cuenta igual; cambia lo que se ve y la regla de la fuga. RLS `auth_all` |
| `2026-11-18-disciplina-correcciones-noviembre.sql` | ✅ MCP | Las causas de noviembre revisadas con Kris: 05/11 «Sin consecución», 10/11 «Soporte mal creado», 17/11 «Entrada incorrecta» |
| `2026-11-25-imagen-placas.sql` | ✅ MCP | `sesiones.imagen_placas`: la imagen del día ya lleva las placas de FotoChaumer (fecha y entrada arriba; resultado, puntos, contratos, P&L y setup o motivo abajo) y el visor no las repite. Los días anteriores, `false`. El Diario la vuelve a `false` si se sube otra imagen a mano |
| `2026-11-30-imagen-limpia.sql` | ✅ MCP | `sesiones.imagen_limpia_url`: la captura limpia de FotoChaumer, sin placas. `portal_op_jornadas` publica `coalesce(imagen_limpia_url, imagen_url)`: el portal, el gráfico limpio; el Journal, el de las placas. El 25/11 y el 30/11, rellenados (el 30/11, vuelto a subir desde el PC) |

| `2026-12-02-stop-objetivo-iniciales.sql` | ✅ MCP | `trades` y `apex_trades`: `stop_inicial` y `objetivo_inicial`, el stop y el objetivo de la orden de Kris al entrar (los escribe `SupabaseAutoExport`). La disciplina los usa en vez de deducirlos con el 1:1; NULL = no capturado |
| `2026-12-26-comision-bot.sql` | ✅ MCP | `bot_operaciones`: la comisión que faltaba desde el 13/10 (28 operaciones, 34 contratos a $1,30) y su `pnl_neto`. Respaldo en `_bak_20261226_comision_bot` |
