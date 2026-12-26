-- La comisión que falta en bot_operaciones desde el 13/10/2026 (28 operaciones, 34 contratos).
-- NinjaTrader dejó de dar la comisión de SimBot (execution.Commission = 0) y pnl_neto quedó en bruto.
-- Se pone la de las dos primeras operaciones: 1,30 USD por contrato, ida y vuelta. Con el sí de Kris.
create table public._bak_20261226_comision_bot as
  select id, fecha, cuenta, contratos, puntos, comision, pnl_neto
  from public.bot_operaciones
  where resultado in ('TARGET','STOP') and coalesce(comision, 0) = 0
    and fecha between '2026-10-13' and '2026-12-23';
alter table public._bak_20261226_comision_bot enable row level security;

do $$
declare n int;
begin
  update public.bot_operaciones b
     set comision = 1.30 * b.contratos,
         pnl_neto = b.pnl_neto - 1.30 * b.contratos
    from public._bak_20261226_comision_bot k
   where k.id = b.id;
  get diagnostics n = row_count;
  if n <> 28 then raise exception 'Se esperaban 28 filas y son %', n; end if;
end $$;
