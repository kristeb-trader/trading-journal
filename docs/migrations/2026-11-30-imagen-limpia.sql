-- El portal, con la captura limpia; el Journal, con la de las placas (30/11/2026, Kris).
-- FotoChaumer sube primero el gráfico tal cual (la captura limpia) y, al registrar el día, la foto con sus placas, que
-- pasa a ser imagen_url. Esta columna guarda la limpia para que el portal de Alfredo siga viendo solo el gráfico.
-- Sin ella (días anteriores al 25/11, o una imagen subida a mano en el Diario, que la vacía) el portal usa imagen_url.
alter table public.sesiones
  add column if not exists imagen_limpia_url text;

comment on column public.sesiones.imagen_limpia_url is
  'La captura limpia del gráfico (FotoChaumer), sin placas: la que publica el portal. NULL = el portal usa imagen_url.';

create or replace view public.portal_op_jornadas as
 WITH principal AS (
         SELECT objetivos.cuenta_principal AS cuenta
           FROM objetivos
         LIMIT 1
        ), ops AS (
         SELECT t.trade_number, t.account, t.instrument, t.trade_date, t.entry_time, t.exit_time, t.entry_price,
            t.exit_price, t.strategy, t.qty, t.market_pos, t.exit_name, t.resultado, t.profit, t.cum_net_profit,
            t.commission, t.mae, t.mfe, t.etd, t.bars, t.cuenta_origen,
            row_number() OVER (PARTITION BY t.trade_date ORDER BY t.entry_time, t.trade_number) AS orden
           FROM (trades t
             JOIN principal p ON ((t.account = p.cuenta)))
          WHERE (t.trade_date >= '2026-10-21'::date)
        ), dias AS (
         SELECT DISTINCT ops.trade_date AS fecha
           FROM ops
        UNION
         SELECT sesiones.sesion_date
           FROM sesiones
          WHERE ((sesiones.no_opero IS TRUE) AND (sesiones.sesion_date >= '2026-10-21'::date))
        )
 SELECT d.fecha,
    COALESCE(s.imagen_limpia_url, s.imagen_url) AS imagen,
        CASE
            WHEN (s.no_opero IS TRUE) THEN s.motivo_no_opero
            ELSE NULL::text
        END AS notas,
    COALESCE(( SELECT jsonb_agg(jsonb_build_object('id', o.trade_number, 'orden', o.orden, 'hora', to_char((o.entry_time)::interval, 'HH24:MI'::text), 'direccion',
                CASE o.market_pos
                    WHEN 'Long'::text THEN 'largo'::text
                    WHEN 'Short'::text THEN 'corto'::text
                    ELSE NULL::text
                END, 'setup',
                CASE
                    WHEN (s.setup_codigo ~~ 'continuacion%'::text) THEN 'continuacion'::text
                    WHEN (s.setup_codigo ~~ 'reingreso%'::text) THEN 'reingreso'::text
                    ELSE NULL::text
                END, 'puntos', abs((o.exit_price - o.entry_price)), 'resultado', o.resultado, 'comision', o.commission, 'contratos', o.qty, 'pnl', o.profit, 'observaciones',
                CASE
                    WHEN (o.orden = 1) THEN s.resumen_ia
                    ELSE NULL::text
                END) ORDER BY o.orden) AS jsonb_agg
           FROM ops o
          WHERE (o.trade_date = d.fecha)), '[]'::jsonb) AS operaciones
   FROM (dias d
     LEFT JOIN sesiones s ON ((s.sesion_date = d.fecha)));

-- Los dos días que ya tenían la foto con placas: su captura limpia.
update public.sesiones set imagen_limpia_url = 'https://res.cloudinary.com/dq4n7bjta/image/upload/v1795626291/g0txhbkyt80kdtxylhvw.png'
 where sesion_date = '2026-11-25';
-- El 30/11: su URL no se guardó; se volvió a subir desde fotos-chaumer\2026-11-30-grafico.png (2339 × 1392).
update public.sesiones set imagen_limpia_url = 'https://res.cloudinary.com/dq4n7bjta/image/upload/v1796084320/bcitq1mkw0hchyndksvm.png'
 where sesion_date = '2026-11-30';

notify pgrst, 'reload schema';
