-- 2026-12-02 · El stop y el objetivo de la orden de Kris, tal como los puso al entrar (punto 3 del juicio de tu entrada).
-- Hasta hoy la disciplina los deducía de la salida con el 1:1 del plan, y una salida a mano no dejaba deducir ninguno.
-- Los escribe SupabaseAutoExport: el primer stop (StopMarket / StopLimit) y el primer objetivo (Limit) que protegen la
-- posición, en el sentido contrario a la entrada. Si Kris los mueve después (p. ej. a BE), aquí queda el inicial.
-- NULL = no se capturó (trades anteriores, o una entrada sin órdenes de protección).
alter table public.trades      add column if not exists stop_inicial     numeric;
alter table public.trades      add column if not exists objetivo_inicial numeric;
alter table public.apex_trades add column if not exists stop_inicial     numeric;
alter table public.apex_trades add column if not exists objetivo_inicial numeric;

comment on column public.trades.stop_inicial     is 'Stop de la orden al entrar (SupabaseAutoExport, 02/12/2026). NULL = no capturado';
comment on column public.trades.objetivo_inicial is 'Objetivo de la orden al entrar (SupabaseAutoExport, 02/12/2026). NULL = no capturado';

notify pgrst, 'reload schema';
