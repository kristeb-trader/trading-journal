#region Using declarations
using System;
using System.Collections.Generic;
using System.ComponentModel;
using System.ComponentModel.DataAnnotations;
using System.IO;
using System.Net.Http;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using NinjaTrader.Cbi;
using NinjaTrader.NinjaScript;
using NinjaTrader.NinjaScript.Indicators;
#endregion

/*
 * SupabaseAutoExport — Indicador NinjaTrader 8
 *
 * Instalación:
 *   1. Copiar a: Documentos\NinjaTrader 8\bin\Custom\Indicators\
 *   2. NinjaScript Editor → compilar (F5)
 *   3. Agregar al gráfico de NQ/MNQ
 *   4. Una sola instancia en el gráfico de MNQ captura TODAS las cuentas
 *      seleccionadas (no hace falta una instancia por cuenta).
 *
 * Multi-cuenta + selección (v3.0 — 2026-06-17):
 *   - Una sola instancia monitorea varias cuentas a la vez, cada una con su
 *     propio estado de trade (no se mezclan trades simultáneos).
 *   - "Registrar todas las cuentas conectadas" (ON por defecto): registra todas.
 *     Si se apaga, registra solo las cuentas elegidas en los slots Cuenta 1..6.
 *   - Sigue filtrando por el instrumento del gráfico (una instancia por
 *     instrumento si se opera más de uno).
 *
 * Routing automático por nombre de cuenta:
 *   - Cuenta PA real (prefijo "PA-") y la CUENTA PRINCIPAL configurada en Datos:
 *     trades → tabla `trades` + notificación Telegram. La app deriva sus días de ahí.
 *     `objetivos.cuenta_principal` se lee al iniciar Y SE REFRESCA CADA 5 MIN, así que
 *     cambiarla en Datos surte efecto sin reiniciar NinjaTrader (antes había que
 *     reiniciar: el 14-ago los trades de la cuenta nueva acabaron en `apex_trades`).
 *   - Cualquier otra cuenta (evaluación): trades → tabla `apex_trades`, SIN
 *     Telegram. La app deriva días/balance/threshold desde estos trades.
 *
 * Comisiones (v2.4 — 2026-06-13):
 *   - "Comisión por lado": si NinjaTrader reporta comisión $0, configurar este
 *     valor por gráfico (NQ: 1.99, MNQ: 0.51). El indicador la calcula como
 *     qty × valor en cada fill y la descuenta del profit (NETO). Si es 0, usa
 *     la comisión que reporte NT (comportamiento previo).
 *
 * Fusión de contratos ATM:
 *   Cuando el ATM opera 2+ contratos por separado, cada contrato genera
 *   un ExecutionUpdate independiente. El indicador espera 3 segundos antes
 *   de publicar, acumulando todos los cierres del mismo instrumento y
 *   dirección en un único trade consolidado.
 *
 * P&L y comisiones (v2.2 — 2026-06-02):
 *   - commission = round-trip: suma la comisión de TODAS las patas del trade
 *     (entrada + salida + scaling). Antes solo capturaba la pata de salida.
 *   - profit = NETO: bruto en puntos menos la comisión round-trip, para
 *     alinear con la convención de los datos históricos importados por CSV.
 */

namespace NinjaTrader.NinjaScript.Indicators
{
    public class AccountNameConverter : TypeConverter
    {
        public override bool GetStandardValuesSupported(ITypeDescriptorContext context) => true;
        public override bool GetStandardValuesExclusive(ITypeDescriptorContext context) => true;

        public override StandardValuesCollection GetStandardValues(ITypeDescriptorContext context)
        {
            // Primer valor en blanco: permite dejar un slot "Cuenta N" sin usar.
            // Luego solo cuentas activas (conexión conectada).
            var names = new List<string> { string.Empty };
            lock (Account.All)
            {
                foreach (Account acc in Account.All)
                {
                    try
                    {
                        if (acc.Connection != null && acc.Connection.Status == ConnectionStatus.Connected)
                            names.Add(acc.Name);
                    }
                    catch { }
                }
            }
            // Fallback: si no hay ninguna conectada (p. ej. en diseño), mostrar todas
            if (names.Count == 1)
            {
                lock (Account.All)
                {
                    foreach (Account acc in Account.All)
                        names.Add(acc.Name);
                }
            }
            return new StandardValuesCollection(names);
        }
    }

    public class SupabaseAutoExport : Indicator
    {
        private const string SUPABASE_ENDPOINT =
            "https://jothoslozctflfrnysrx.supabase.co/rest/v1/trades";

        // Cuentas de evaluación de fondeo: tabla separada, sin notificación Telegram
        private const string APEX_ENDPOINT =
            "https://jothoslozctflfrnysrx.supabase.co/rest/v1/apex_trades";

        // Config global: la cuenta principal del journal (se elige en Datos → Cuenta
        // principal). Sus trades van a `trades` aunque no tenga prefijo "PA-".
        private const string OBJETIVOS_ENDPOINT =
            "https://jothoslozctflfrnysrx.supabase.co/rest/v1/objetivos?id=eq.1&select=cuenta_principal";

        private const string NOTIFY_ENDPOINT =
            "https://trading-journal-bot.kristerock.workers.dev/notify";

        // El secreto de /notify (cabecera X-Notify-Token) vive en un archivo local, fuera
        // del repo (que es público), igual que la service_role:
        //   Documentos\NinjaTrader 8\telegram-notify-secret.txt
        // El mismo valor va en el Worker trading-journal-bot como secreto NOTIFY_SECRET.
        // Hasta el 10/11/2026 estaba escrito aquí: aquel valor está quemado.
        private const string NOTIFY_SECRET_FILE = "telegram-notify-secret.txt";
        private string notifySecret = string.Empty;

        // La service_role key vive en un archivo local (fuera del repo):
        //   Documentos\NinjaTrader 8\supabase-service-key.txt
        // Necesaria con RLS activado (Fase 2 del plan de seguridad). Ver SupabaseKeyFile.
        private string supabaseKey = string.Empty;

        // Nombre de la cuenta principal (leído de objetivos al iniciar). Su trade va
        // a `trades` + Telegram aunque no empiece con "PA-".
        private volatile string cuentaPrincipal = string.Empty;
        // Refresco periódico de la cuenta principal: sin él, cambiarla en Datos no tenía
        // efecto hasta reiniciar NinjaTrader (el indicador la cachea al arrancar).
        private System.Threading.Timer cuentaPrincipalTimer;
        private static readonly TimeSpan CUENTA_PRINCIPAL_REFRESCO = TimeSpan.FromMinutes(5);
        private volatile bool primeraLecturaCuenta = true;   // para informar solo al inicio y en cada cambio

        private static string ReadServiceKey()
        {
            return ReadLocalSecret("supabase-service-key.txt");
        }

        // Lee un secreto de Documentos\NinjaTrader 8\<archivo>. Vacío si no está.
        private static string ReadLocalSecret(string fileName)
        {
            try
            {
                string path = Path.Combine(
                    Environment.GetFolderPath(Environment.SpecialFolder.MyDocuments),
                    "NinjaTrader 8", fileName);
                if (File.Exists(path))
                    return File.ReadAllText(path).Trim().TrimStart('﻿').Trim();
            }
            catch { }
            return string.Empty;
        }

        // ── Estado de posición POR CUENTA ─────────────────────────────────────
        // Cada cuenta monitoreada lleva su propio trade abierto, para que operar
        // varias cuentas a la vez (mismo instrumento) no mezcle datos.
        private readonly object syncLock = new object();

        // ── Anti-replay de ejecuciones (18 ago 2026) ──────────────────────────
        // Al resuscribirse (recompilar, reconectar, recargar el gráfico) NinjaTrader
        // vuelve a entregar las ejecuciones de la sesión, y las entrega de la MÁS
        // RECIENTE a la más antigua. Con `states` recién reiniciado, el fill de salida
        // se leía como apertura y el de entrada como cierre: nacía un trade espejo
        // (Long en vez de Short, exit_time < entry_time, MAE/MFE = 0, exit_name con el
        // nombre de la orden de entrada). Pasó el 18-ago con el trade de las 09:58, que
        // duplicó el P&L del día. Tres candados:
        //   1. solo Operation.Add (Update/Remove re-notifican un fill ya visto),
        //   2. cada ExecutionId se procesa UNA sola vez,
        //   3. se ignoran los fills anteriores a la suscripción (30 s de holgura).
        private readonly HashSet<string> seenExecutions =
            new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        private DateTime subscribedAt = DateTime.MaxValue;
        private static readonly TimeSpan REPLAY_HOLGURA = TimeSpan.FromSeconds(30);

        private class AcctState
        {
            public int      NetQty;
            public bool     InTrade;
            public bool     IsLong;
            public double   EntryPrice;
            public DateTime EntryTime;
            public int      TradeQty;
            public double   MaeExtreme;
            public double   MfeExtreme;
            public double   Commission;   // acumulado de todas las patas del trade abierto
        }
        private readonly Dictionary<string, AcctState> states =
            new Dictionary<string, AcctState>(StringComparer.OrdinalIgnoreCase);

        // ── El stop y el objetivo con que entraste (02/12/2026) ──────────────
        // La disciplina los deducía de la salida con el 1:1 del plan, y una salida a mano no dejaba
        // deducir ninguno. Se apuntan las órdenes de protección que NinjaTrader acepta (OrderUpdate:
        // StopMarket / StopLimit = stop, Limit = objetivo) y al cerrar el trade se cogen las PRIMERAS
        // en sentido contrario a la entrada desde un poco antes de entrar: si luego mueves el stop
        // (a BE, por ejemplo), queda el inicial. Una entrada con orden stop va en el MISMO sentido que
        // la entrada, así que no se confunde con el stop.
        private class OrdenVista { public DateTime Hora; public bool EsStop; public bool Compra; public double Precio; }
        private readonly Dictionary<string, List<OrdenVista>> ordenesVistas =
            new Dictionary<string, List<OrdenVista>>(StringComparer.OrdinalIgnoreCase);
        private static readonly TimeSpan ORDEN_ANTES = TimeSpan.FromSeconds(5);

        // ── Ventana de fusión ATM (3 segundos), un buffer por cuenta ──────────
        private readonly object mergeLock = new object();

        private class PendingTrade
        {
            public string   Instrument, Account, MarketPos, ExitName, TradeDate, Resultado;
            public int      Qty, Bars;
            public double   EntryPrice, ExitPrice, Profit, Commission, Mae, Mfe;
            public double   StopInicial = double.NaN, ObjetivoInicial = double.NaN;   // NaN = no se vio
            public DateTime EntryTime, ExitTime;
            public Timer    Timer;
        }
        private readonly Dictionary<string, PendingTrade> pendingByAccount =
            new Dictionary<string, PendingTrade>(StringComparer.OrdinalIgnoreCase);

        private readonly List<Account> monitoredAccounts = new List<Account>();
        private HttpClient httpClient;

        [NinjaScriptProperty]
        [Display(Name = "Registrar todas las cuentas conectadas", Order = 1, GroupName = "Supabase Export",
                 Description = "ON: registra los trades de TODAS las cuentas conectadas. OFF: registra solo las cuentas elegidas abajo (Cuenta 1..6).")]
        public bool RegistrarTodas { get; set; }

        [NinjaScriptProperty]
        [Display(Name = "Comisión por lado", Order = 2, GroupName = "Supabase Export",
                 Description = "Comisión por contrato por lado. NQ: 1.99, MNQ: 0.51. Si es 0 usa la comisión que reporta NinjaTrader.")]
        public double CommissionPerSide { get; set; }

        [NinjaScriptProperty]
        [TypeConverter(typeof(AccountNameConverter))]
        [Display(Name = "Cuenta 1", Order = 1, GroupName = "Cuentas a registrar (si 'todas' está OFF)",
                 Description = "Cuenta a registrar. Dejar en blanco si no se usa.")]
        public string Cuenta1 { get; set; }

        [NinjaScriptProperty]
        [TypeConverter(typeof(AccountNameConverter))]
        [Display(Name = "Cuenta 2", Order = 2, GroupName = "Cuentas a registrar (si 'todas' está OFF)",
                 Description = "Opcional. Dejar en blanco si no se usa.")]
        public string Cuenta2 { get; set; }

        [NinjaScriptProperty]
        [TypeConverter(typeof(AccountNameConverter))]
        [Display(Name = "Cuenta 3", Order = 3, GroupName = "Cuentas a registrar (si 'todas' está OFF)",
                 Description = "Opcional. Dejar en blanco si no se usa.")]
        public string Cuenta3 { get; set; }

        [NinjaScriptProperty]
        [TypeConverter(typeof(AccountNameConverter))]
        [Display(Name = "Cuenta 4", Order = 4, GroupName = "Cuentas a registrar (si 'todas' está OFF)",
                 Description = "Opcional. Dejar en blanco si no se usa.")]
        public string Cuenta4 { get; set; }

        [NinjaScriptProperty]
        [TypeConverter(typeof(AccountNameConverter))]
        [Display(Name = "Cuenta 5", Order = 5, GroupName = "Cuentas a registrar (si 'todas' está OFF)",
                 Description = "Opcional. Dejar en blanco si no se usa.")]
        public string Cuenta5 { get; set; }

        [NinjaScriptProperty]
        [TypeConverter(typeof(AccountNameConverter))]
        [Display(Name = "Cuenta 6", Order = 6, GroupName = "Cuentas a registrar (si 'todas' está OFF)",
                 Description = "Opcional. Dejar en blanco si no se usa.")]
        public string Cuenta6 { get; set; }

        // Simulación y playback no son operativa real. Con "Registrar todas" en ON,
        // Sim101 se registraba como una cuenta más: sus trades iban a `apex_trades` y el
        // Apex Tracker la mostraba como si fuera una evaluación, con balance y drawdown
        // propios (18 ago 2026). Si se elige a mano en un slot Cuenta N sí se registra —
        // ahí la intención es explícita.
        private static bool EsCuentaSimulada(Account acc)
        {
            try
            {
                var prov = acc?.Connection?.Options?.Provider;
                if (prov == Cbi.Provider.Simulator || prov == Cbi.Provider.Playback) return true;
            }
            catch { }

            // Red de seguridad por nombre, por si la conexión aún no está resuelta
            string n = acc?.Name ?? string.Empty;
            return n.StartsWith("Sim",      StringComparison.OrdinalIgnoreCase)
                || n.StartsWith("Playback", StringComparison.OrdinalIgnoreCase);
        }

        // Routing automático por nombre: van al journal (trades) + Telegram la cuenta
        // PA real (prefijo "PA-") y la CUENTA PRINCIPAL configurada; el resto va a
        // apex_trades sin notificar.
        private bool EsCuentaEval(string account)
        {
            if (account == null) return true;
            if (account.StartsWith("PA-", StringComparison.OrdinalIgnoreCase)) return false;
            if (!string.IsNullOrEmpty(cuentaPrincipal) &&
                string.Equals(account, cuentaPrincipal, StringComparison.OrdinalIgnoreCase)) return false;
            return true;
        }

        // Lee objetivos.cuenta_principal de Supabase para saber qué cuenta (sin
        // prefijo PA-) debe enrutarse al journal (trades). Se llama una vez al iniciar.
        private async Task LoadCuentaPrincipalAsync()
        {
            try
            {
                HttpClient client = httpClient;
                if (client == null) return;
                string resp = await client.GetStringAsync(OBJETIVOS_ENDPOINT);
                var m = System.Text.RegularExpressions.Regex.Match(
                    resp ?? "", "\"cuenta_principal\"\\s*:\\s*\"([^\"]+)\"");
                // Se informa en la primera lectura y luego SOLO cuando cambia: esto
                // corre cada 5 minutos y si no llenaría el log de líneas repetidas.
                string anterior = cuentaPrincipal;
                cuentaPrincipal = m.Success ? m.Groups[1].Value : string.Empty;
                bool cambio = !string.Equals(anterior, cuentaPrincipal, StringComparison.OrdinalIgnoreCase);

                if (primeraLecturaCuenta || cambio)
                {
                    primeraLecturaCuenta = false;
                    if (!string.IsNullOrEmpty(cuentaPrincipal))
                        Print("[SupabaseAutoExport] Cuenta principal (→ trades + Telegram): " + cuentaPrincipal
                              + (string.IsNullOrEmpty(anterior) ? "" : "  (antes: " + anterior + ")"));
                    else
                        Print("[SupabaseAutoExport] Sin cuenta principal configurada; solo las PA-* van a trades.");
                }
            }
            catch (Exception ex)
            {
                Print("[SupabaseAutoExport] No se pudo leer la cuenta principal: " + ex.Message);
            }
        }

        // Cuentas elegidas en los slots (no vacías)
        private IEnumerable<string> CuentasSeleccionadas()
        {
            foreach (var c in new[] { Cuenta1, Cuenta2, Cuenta3, Cuenta4, Cuenta5, Cuenta6 })
                if (!string.IsNullOrWhiteSpace(c)) yield return c;
        }

        // ¿Debe monitorear esta cuenta? Todas (si el toggle está ON) o las elegidas.
        private bool DebeMonitorear(string name)
        {
            if (RegistrarTodas) return true;
            foreach (var c in CuentasSeleccionadas())
                if (string.Equals(c, name, StringComparison.OrdinalIgnoreCase)) return true;
            return false;
        }

        // Comisión de un fill: calculada por lado si se configuró, si no la de NT
        private double FillCommission(Execution ex) =>
            CommissionPerSide > 0 ? ex.Quantity * CommissionPerSide : ex.Commission;

        protected override void OnStateChange()
        {
            if (State == State.SetDefaults)
            {
                Description  = "Exporta trades cerrados automáticamente a Supabase Trading Journal";
                Name         = "SupabaseAutoExport";
                Calculate    = Calculate.OnBarClose;
                IsOverlay    = true;
                DisplayInDataBox         = false;
                DrawOnPricePanel         = false;
                IsSuspendedWhileInactive = false;
                RegistrarTodas    = true;
                Cuenta1 = Cuenta2 = Cuenta3 = Cuenta4 = Cuenta5 = Cuenta6 = string.Empty;
                CommissionPerSide = 0;
            }
            else if (State == State.Configure)
            {
                supabaseKey = ReadServiceKey();
                if (string.IsNullOrEmpty(supabaseKey))
                    Print("[SupabaseAutoExport] ⚠️ Falta la service_role key. Crea el archivo " +
                          "Documentos\\NinjaTrader 8\\supabase-service-key.txt con la key. " +
                          "Sin ella no se exportarán trades con RLS activado.");
                else
                    Print("[SupabaseAutoExport] service_role cargada (" + supabaseKey.Length +
                          " chars, termina en ..." +
                          supabaseKey.Substring(Math.Max(0, supabaseKey.Length - 4)) + ").");

                notifySecret = ReadLocalSecret(NOTIFY_SECRET_FILE);
                if (string.IsNullOrEmpty(notifySecret))
                    Print("[SupabaseAutoExport] ⚠️ Falta el secreto del aviso de Telegram. Crea el archivo " +
                          "Documentos\\NinjaTrader 8\\" + NOTIFY_SECRET_FILE + " con el mismo valor que el " +
                          "secreto NOTIFY_SECRET del Worker trading-journal-bot (Cloudflare). Los trades SÍ " +
                          "se exportan a Supabase; solo no llegará a Telegram el aviso «Trade cerrado».");
                else
                    Print("[SupabaseAutoExport] Secreto del aviso de Telegram cargado (" +
                          notifySecret.Length + " chars).");

                httpClient = new HttpClient();
                httpClient.DefaultRequestHeaders.Add("apikey",        supabaseKey);
                httpClient.DefaultRequestHeaders.Add("Authorization", "Bearer " + supabaseKey);
                httpClient.DefaultRequestHeaders.Add("Prefer",        "return=minimal");

                // Leer la cuenta principal de la BD (fire-and-forget).
                Task.Run(() => LoadCuentaPrincipalAsync());

                // …y REFRESCARLA cada 5 min. Antes solo se leía al arrancar, así que
                // cambiarla en Datos no surtía efecto hasta reiniciar NinjaTrader: el
                // 14-ago los trades de la cuenta nueva se fueron a `apex_trades` porque
                // el indicador seguía con la anterior en memoria.
                cuentaPrincipalTimer = new System.Threading.Timer(
                    _ => Task.Run(() => LoadCuentaPrincipalAsync()),
                    null, CUENTA_PRINCIPAL_REFRESCO, CUENTA_PRINCIPAL_REFRESCO);
            }
            else if (State == State.DataLoaded)
            {
                // Momento de la suscripción: cualquier fill anterior a esto es un replay
                // de NinjaTrader, no un trade nuevo. La holgura cubre el desfase entre
                // `ex.Time` (hora del fill) y `DateTime.Now`.
                subscribedAt = DateTime.Now - REPLAY_HOLGURA;
                lock (syncLock) { seenExecutions.Clear(); }

                lock (Account.All)
                {
                    foreach (Account acc in Account.All)
                    {
                        // "Todas las conectadas" nunca incluye simulación/playback
                        if (RegistrarTodas && EsCuentaSimulada(acc)) continue;

                        if (DebeMonitorear(acc.Name))
                        {
                            monitoredAccounts.Add(acc);
                            acc.ExecutionUpdate += OnAccountExecutionUpdate;
                            acc.OrderUpdate     += OnAccountOrderUpdate;
                        }
                    }
                }
            }
            else if (State == State.Terminated)
            {
                foreach (Account acc in monitoredAccounts)
                {
                    try { acc.ExecutionUpdate -= OnAccountExecutionUpdate; } catch { }
                    try { acc.OrderUpdate     -= OnAccountOrderUpdate; } catch { }
                }
                monitoredAccounts.Clear();

                subscribedAt = DateTime.MaxValue;   // ya no aceptar fills: se está cerrando
                lock (syncLock) { seenExecutions.Clear(); }

                // Publicar cualquier trade pendiente (de cualquier cuenta) antes de terminar
                List<string> cuentas;
                lock (mergeLock) { cuentas = new List<string>(pendingByAccount.Keys); }
                foreach (var c in cuentas) FlushAccount(c);

                cuentaPrincipalTimer?.Dispose();
                cuentaPrincipalTimer = null;

                httpClient?.Dispose();
                httpClient = null;
            }
        }

        // ── MAE / MFE: con cada precio, no al cerrar la vela (23 oct 2026) ────
        // Antes se medían en OnBarUpdate, y con Calculate.OnBarClose eso es solo al
        // CERRAR cada vela de 1 minuto: un trade que abría y cerraba dentro del mismo
        // minuto nunca veía un cierre y quedaba con MAE = MFE = 0 (20/10 −$168, 10/09,
        // 05/08, 08/07). En los demás faltaba el tramo de la última vela hasta la salida
        // y sobraban los precios de la vela de entrada anteriores a entrar.
        // OnMarketData llega con cada operación del mercado, sea cual sea el Calculate.
        protected override void OnBarUpdate() { }

        // Nombres completos: el archivo no importa NinjaTrader.Data.
        protected override void OnMarketData(NinjaTrader.Data.MarketDataEventArgs e)
        {
            if (e.MarketDataType != NinjaTrader.Data.MarketDataType.Last) return;
            lock (syncLock)
            {
                foreach (var st in states.Values)
                    if (st.InTrade) Extremos(st, e.Price);
            }
        }

        // Lleva el peor (MAE) y el mejor (MFE) precio del trade abierto. Llamar con syncLock.
        private static void Extremos(AcctState st, double precio)
        {
            if (st.IsLong)
            {
                if (precio < st.MaeExtreme) st.MaeExtreme = precio;
                if (precio > st.MfeExtreme) st.MfeExtreme = precio;
            }
            else
            {
                if (precio > st.MaeExtreme) st.MaeExtreme = precio;
                if (precio < st.MfeExtreme) st.MfeExtreme = precio;
            }
        }

        // Las órdenes de protección que acepta NinjaTrader, por cuenta (ver ordenesVistas).
        private void OnAccountOrderUpdate(object sender, OrderEventArgs e)
        {
            try
            {
                Order o = e.Order;
                if (o == null || o.Instrument == null || o.Instrument.FullName != Instrument.FullName) return;
                if (e.OrderState != OrderState.Accepted && e.OrderState != OrderState.Working) return;
                bool esStop = o.OrderType == OrderType.StopMarket || o.OrderType == OrderType.StopLimit;
                if (!esStop && o.OrderType != OrderType.Limit) return;
                double precio = esStop ? e.StopPrice : e.LimitPrice;
                if (precio <= 0) precio = esStop ? o.StopPrice : o.LimitPrice;
                if (precio <= 0) return;
                string cuenta = o.Account != null ? o.Account.Name : (sender as Account) != null ? ((Account)sender).Name : null;
                if (string.IsNullOrEmpty(cuenta)) return;
                bool compra = o.OrderAction == OrderAction.Buy || o.OrderAction == OrderAction.BuyToCover;
                // La misma fuente de hora que los fills (ex.Time), para compararlas al cerrar el trade.
                DateTime ahora = e.Time != DateTime.MinValue ? e.Time : DateTime.Now;
                lock (syncLock)
                {
                    List<OrdenVista> l;
                    if (!ordenesVistas.TryGetValue(cuenta, out l)) { l = new List<OrdenVista>(); ordenesVistas[cuenta] = l; }
                    l.RemoveAll(x => (ahora - x.Hora).TotalHours > 12);
                    l.Add(new OrdenVista { Hora = ahora, EsStop = esStop, Compra = compra, Precio = precio });
                }
            }
            catch { }
        }

        // La primera orden de protección (stop o objetivo) del trade, o NaN. Llamar con syncLock.
        private double PrimeraOrden(string cuenta, bool esStop, bool tradeLargo, DateTime entrada, DateTime salida)
        {
            List<OrdenVista> l;
            if (!ordenesVistas.TryGetValue(cuenta, out l)) return double.NaN;
            foreach (var x in l)
                if (x.EsStop == esStop && x.Compra == !tradeLargo && x.Hora >= entrada - ORDEN_ANTES && x.Hora <= salida)
                    return x.Precio;
            return double.NaN;
        }

        private void OnAccountExecutionUpdate(object sender, ExecutionEventArgs e)
        {
            try
            {
                Execution ex = e.Execution;

                // Candado 1 — solo fills nuevos. Update/Remove son re-notificaciones
                // del mismo fill (NT usa Add para el alta, como en @TradedContracts).
                if (e.Operation != Cbi.Operation.Add) return;

                if (ex.Instrument == null || ex.Instrument.FullName != Instrument.FullName)
                    return;

                if (ex.Order == null) return;

                // Candado 2 — replay: fills de antes de que existiera esta instancia.
                if (ex.Time < subscribedAt) return;

                // Candado 3 — un ExecutionId solo se procesa una vez, por si un replay
                // llegara como Add y con hora reciente.
                if (!string.IsNullOrEmpty(ex.ExecutionId))
                {
                    lock (syncLock)
                    {
                        if (!seenExecutions.Add(ex.ExecutionId)) return;
                    }
                }

                string acctName = ex.Account != null ? ex.Account.Name : (sender as Account)?.Name;
                if (string.IsNullOrEmpty(acctName)) return;

                int qtyDelta;
                switch (ex.Order.OrderAction)
                {
                    case OrderAction.Buy:
                    case OrderAction.BuyToCover:
                        qtyDelta = +ex.Quantity;
                        break;
                    case OrderAction.Sell:
                    case OrderAction.SellShort:
                        qtyDelta = -ex.Quantity;
                        break;
                    default:
                        return;
                }

                bool shouldPost = false;

                double   postEntryPrice = 0, postExitPrice = 0;
                double   postMae = 0, postMfe = 0;
                DateTime postEntryTime = DateTime.MinValue, postExitTime = DateTime.MinValue;
                string   postExitName = string.Empty;
                string   postInstrument = Instrument.FullName;
                string   postAccount    = acctName;
                string   postMarketPos  = string.Empty;
                int      postQty = 0;
                double   postProfit = 0;
                double   postCommission = 0;
                double   postStop = double.NaN, postObjetivo = double.NaN;

                lock (syncLock)
                {
                    AcctState st;
                    if (!states.TryGetValue(acctName, out st))
                    {
                        st = new AcctState();
                        states[acctName] = st;
                    }

                    int prevQty = st.NetQty;
                    st.NetQty += qtyDelta;

                    if (prevQty == 0 && st.NetQty != 0)
                    {
                        // Apertura de un nuevo trade
                        st.IsLong     = st.NetQty > 0;
                        st.EntryPrice = ex.Price;
                        st.EntryTime  = ex.Time;
                        st.TradeQty   = Math.Abs(st.NetQty);
                        st.MaeExtreme = ex.Price;
                        st.MfeExtreme = ex.Price;
                        st.InTrade    = true;
                        st.Commission = FillCommission(ex);   // comisión de la pata de entrada
                    }
                    else if (st.InTrade && Math.Sign(st.NetQty) == Math.Sign(prevQty) && Math.Abs(st.NetQty) > Math.Abs(prevQty))
                    {
                        // Scaling in — sumar comisión y actualizar qty al máximo alcanzado
                        st.Commission += FillCommission(ex);
                        st.TradeQty = Math.Abs(st.NetQty);
                    }
                    else if (prevQty != 0 && st.NetQty == 0)
                    {
                        // Cierre total del trade. El precio de salida también lo tocó el
                        // trade: en una salida por stop, el MAE es al menos hasta ahí.
                        Extremos(st, ex.Price);
                        st.InTrade = false;
                        st.Commission += FillCommission(ex);   // comisión de la pata de salida

                        postEntryPrice = st.EntryPrice;
                        postExitPrice  = ex.Price;
                        postEntryTime  = st.EntryTime;
                        postExitTime   = ex.Time;
                        postExitName   = ex.Name ?? ex.Order.Name ?? string.Empty;
                        postMarketPos  = st.IsLong ? "Long" : "Short";
                        postQty        = st.TradeQty;

                        double pointValue   = Instrument.MasterInstrument.PointValue;
                        double profitPoints = st.IsLong
                            ? postExitPrice - postEntryPrice
                            : postEntryPrice - postExitPrice;
                        double grossProfit  = profitPoints * pointValue * postQty;

                        // Comisión round-trip (todas las patas) y profit NETO,
                        // alineado con la convención de los datos históricos.
                        postCommission = Math.Round(st.Commission, 2);
                        postProfit     = Math.Round(grossProfit - postCommission, 2);

                        postMae = st.IsLong
                            ? Math.Max(0, postEntryPrice - st.MaeExtreme)
                            : Math.Max(0, st.MaeExtreme  - postEntryPrice);
                        postMfe = st.IsLong
                            ? Math.Max(0, st.MfeExtreme  - postEntryPrice)
                            : Math.Max(0, postEntryPrice - st.MfeExtreme);

                        postMae = Math.Round(postMae * pointValue * postQty, 2);
                        postMfe = Math.Round(postMfe * pointValue * postQty, 2);

                        // El stop y el objetivo con que entraste (02/12/2026)
                        postStop     = PrimeraOrden(acctName, true,  st.IsLong, st.EntryTime, ex.Time.AddSeconds(1));
                        postObjetivo = PrimeraOrden(acctName, false, st.IsLong, st.EntryTime, ex.Time.AddSeconds(1));

                        shouldPost = true;
                    }
                    else if (st.InTrade)
                    {
                        // Cierre parcial u otra ejecución dentro del trade — acumular comisión
                        st.Commission += FillCommission(ex);
                    }
                }

                if (shouldPost)
                {
                    int    bars      = (int)Math.Max(1, Math.Round((postExitTime - postEntryTime).TotalMinutes));
                    string tradeDate = postExitTime.ToString("yyyy-MM-dd");
                    string resultado =
                        postExitName.IndexOf("Target", StringComparison.OrdinalIgnoreCase) >= 0 ? "target" :
                        postExitName.IndexOf("Stop",   StringComparison.OrdinalIgnoreCase) >= 0 ? "stop"   :
                        "otro";

                    lock (mergeLock)
                    {
                        PendingTrade p;
                        pendingByAccount.TryGetValue(postAccount, out p);

                        bool merged = false;
                        if (p != null &&
                            p.MarketPos  == postMarketPos  &&
                            p.Instrument == postInstrument &&
                            (postEntryTime - p.EntryTime).TotalSeconds <= 30)
                        {
                            // Fusionar con el trade pendiente de esta cuenta
                            p.Timer?.Change(Timeout.Infinite, Timeout.Infinite);
                            int totalQty = p.Qty + postQty;
                            p.EntryPrice = (p.EntryPrice * p.Qty + postEntryPrice * postQty) / totalQty;
                            p.ExitPrice  = (p.ExitPrice  * p.Qty + postExitPrice  * postQty) / totalQty;
                            p.Qty        = totalQty;
                            p.Profit    += postProfit;
                            p.Commission += postCommission;
                            p.Mae       += postMae;
                            p.Mfe       += postMfe;
                            p.ExitTime   = postExitTime > p.ExitTime ? postExitTime : p.ExitTime;
                            p.Bars       = Math.Max(p.Bars, bars);
                            if (p.Resultado != resultado) p.Resultado = "otro";
                            // el stop y el objetivo: los del primer tramo; si no se vieron, los de este
                            if (double.IsNaN(p.StopInicial))     p.StopInicial     = postStop;
                            if (double.IsNaN(p.ObjetivoInicial)) p.ObjetivoInicial = postObjetivo;
                            merged = true;
                        }

                        if (!merged)
                        {
                            // Publicar el pendiente anterior de esta cuenta si existe
                            if (p != null)
                            {
                                p.Timer?.Change(Timeout.Infinite, Timeout.Infinite);
                                p.Timer?.Dispose();
                                PostPending(p);
                            }

                            // Guardar el nuevo trade como pendiente de esta cuenta
                            p = new PendingTrade
                            {
                                Instrument = postInstrument, Account = postAccount,
                                MarketPos  = postMarketPos,  Qty = postQty,
                                EntryPrice = postEntryPrice, ExitPrice = postExitPrice,
                                EntryTime  = postEntryTime,  ExitTime = postExitTime,
                                ExitName   = postExitName,   Profit = postProfit,
                                Commission = postCommission, Mae = postMae, Mfe = postMfe,
                                Bars = bars, TradeDate = tradeDate, Resultado = resultado,
                                StopInicial = postStop, ObjetivoInicial = postObjetivo
                            };
                            pendingByAccount[postAccount] = p;
                        }

                        // (Re)iniciar timer de 3 segundos de esta cuenta
                        if (p.Timer == null)
                            p.Timer = new Timer(OnMergeTimer, postAccount, 3000, Timeout.Infinite);
                        else
                            p.Timer.Change(3000, Timeout.Infinite);
                    }
                }
            }
            catch { }
        }

        // Callback del timer de fusión: publica el pendiente de esa cuenta.
        private void OnMergeTimer(object state) => FlushAccount(state as string);

        // Saca el pendiente de una cuenta del buffer y lo publica.
        private void FlushAccount(string account)
        {
            if (account == null) return;
            PendingTrade p;
            lock (mergeLock)
            {
                if (!pendingByAccount.TryGetValue(account, out p) || p == null) return;
                pendingByAccount.Remove(account);
                p.Timer?.Change(Timeout.Infinite, Timeout.Infinite);
                p.Timer?.Dispose();
            }
            PostPending(p);
        }

        // Publica un trade: a `trades`+Telegram si es PA, o a `apex_trades` si no.
        private void PostPending(PendingTrade p)
        {
            if (p == null) return;

            Task.Run(() => PostTradeAsync(
                p.Instrument, p.Account, p.MarketPos, p.Qty,
                p.EntryPrice, p.ExitPrice, p.EntryTime, p.ExitTime, p.ExitName,
                p.Profit, p.Commission, p.Mae, p.Mfe, p.Bars, p.TradeDate, p.Resultado,
                p.StopInicial, p.ObjetivoInicial));

            // Las cuentas de evaluación no notifican por Telegram (solo la PA real)
            if (!EsCuentaEval(p.Account))
                Task.Run(() => SendNotificationAsync(
                    p.Instrument, p.MarketPos, p.Qty,
                    p.EntryPrice, p.ExitPrice, p.Profit, p.Commission, p.Mae, p.Mfe, p.Resultado));
        }

        private async Task PostTradeAsync(
            string instrument, string account, string marketPos, int qty,
            double entryPrice, double exitPrice,
            DateTime entryTime, DateTime exitTime,
            string exitName,
            double profit, double commission, double mae, double mfe,
            int bars, string tradeDate, string resultado,
            double stopInicial, double objetivoInicial)
        {
            try
            {
                HttpClient client = httpClient;
                if (client == null) return;

                double etd = Math.Round(mfe - profit, 2);
                // null si no se vio la orden: un número inventado mentiría al juicio de la disciplina
                string stopJson = double.IsNaN(stopInicial) ? "null"
                    : stopInicial.ToString(System.Globalization.CultureInfo.InvariantCulture);
                string objetivoJson = double.IsNaN(objetivoInicial) ? "null"
                    : objetivoInicial.ToString(System.Globalization.CultureInfo.InvariantCulture);
                string json = string.Format(
                    System.Globalization.CultureInfo.InvariantCulture,
                    "{{" +
                    "\"instrument\":\"{0}\"," +
                    "\"account\":\"{1}\","    +
                    "\"market_pos\":\"{2}\"," +
                    "\"qty\":{3},"            +
                    "\"entry_price\":{4},"    +
                    "\"exit_price\":{5},"     +
                    "\"entry_time\":\"{6}\"," +
                    "\"exit_time\":\"{7}\","  +
                    "\"exit_name\":\"{8}\","  +
                    "\"profit\":{9},"         +
                    "\"commission\":{16},"    +
                    "\"mae\":{10},"           +
                    "\"mfe\":{11},"           +
                    "\"etd\":{12},"           +
                    "\"bars\":{13},"          +
                    "\"trade_date\":\"{14}\"," +
                    "\"resultado\":\"{15}\"," +
                    "\"stop_inicial\":{17},"  +
                    "\"objetivo_inicial\":{18}" +
                    "}}",
                    Esc(instrument), Esc(account), marketPos, qty,
                    entryPrice, exitPrice,
                    entryTime.ToString("HH:mm:ss"),
                    exitTime.ToString("HH:mm:ss"),
                    Esc(exitName),
                    profit, mae, mfe,
                    etd, bars, tradeDate, resultado, commission,
                    stopJson, objetivoJson
                );

                var content = new StringContent(json, Encoding.UTF8, "application/json");
                string endpoint = EsCuentaEval(account) ? APEX_ENDPOINT : SUPABASE_ENDPOINT;
                var resp = await client.PostAsync(endpoint, content);
                if (!resp.IsSuccessStatusCode)
                {
                    string body = "";
                    try { body = await resp.Content.ReadAsStringAsync(); } catch { }
                    Print("[SupabaseAutoExport] ⚠️ Supabase rechazó el trade (HTTP " +
                          (int)resp.StatusCode + "): " + body);
                }
            }
            catch (Exception ex) { Print("[SupabaseAutoExport] ⚠️ Error al enviar trade: " + ex.Message); }
        }

        private async Task SendNotificationAsync(
            string instrument, string marketPos, int qty,
            double entryPrice, double exitPrice,
            double profit, double commission, double mae, double mfe,
            string resultado)
        {
            try
            {
                HttpClient client = httpClient;
                if (client == null) return;
                // Sin secreto, el Worker respondería 403: el aviso del Output ya lo dijo al arrancar.
                if (string.IsNullOrEmpty(notifySecret)) return;

                string json = string.Format(
                    System.Globalization.CultureInfo.InvariantCulture,
                    "{{" +
                    "\"instrument\":\"{0}\"," +
                    "\"market_pos\":\"{1}\"," +
                    "\"qty\":{2},"            +
                    "\"entry_price\":{3},"    +
                    "\"exit_price\":{4},"     +
                    "\"profit\":{5},"         +
                    "\"commission\":{6},"     +
                    "\"mae\":{7},"            +
                    "\"mfe\":{8},"            +
                    "\"resultado\":\"{9}\""   +
                    "}}",
                    Esc(instrument), marketPos, qty,
                    entryPrice, exitPrice,
                    profit, commission, mae, mfe,
                    resultado
                );

                var req = new HttpRequestMessage(HttpMethod.Post, NOTIFY_ENDPOINT);
                req.Headers.Add("X-Notify-Token", notifySecret);
                req.Content = new StringContent(json, Encoding.UTF8, "application/json");
                await client.SendAsync(req);
            }
            catch { }
        }

        private static string Esc(string s) =>
            s.Replace("\\", "\\\\").Replace("\"", "\\\"");
    }
}
