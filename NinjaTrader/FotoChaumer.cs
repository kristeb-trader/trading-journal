// FotoChaumer — la foto de la operativa, sola y al Journal
//
// Sustituye a la captura que Kris hacía a mano al terminar, la recortaba y la subía en el Diario (16/11/2026).
//
//   Qué       la ventana del gráfico entera (barra de herramientas, velas, volumen y Chart Trader), como su captura
//             del 16/11. La hace NinjaTrader por dentro (Chart.GetScreenshot), no es una foto de la pantalla: sale
//             bien aunque otra ventana tape el gráfico. Minimizada no se puede: espera a que vuelva.
//   Tamaño    el gráfico TAL CUAL, píxel a píxel (25/11/2026). Desde el 14/12/2026, dos pantallas a elegir en «Pantalla»:
//             el monitor MSI (2503 × 1392) y el portátil (1536 × 816, su 1920 × 1020 a escala 125 %), cada una con sus
//             medidas y sus tamaños de placa. Si la ventana mide otra cosa, se encaja sin deformarse y se avisa en el Output.
//   Cuándo    · sola, «Minutos tras cerrar» (3) después de que la cuenta principal quede plana. Si vuelve a operar
//               antes, espera a la última salida. Solo en tiempo real y con las operaciones de hoy.
//             · sola, al final de la ventana (11:30 de Nueva York) si ese día no operó y aún no hay foto.
//             · con el botón de la cámara de la barra del gráfico («Foto del día»), cuando quiera.
//   Dónde     1) la carpeta de Kris en OneDrive (28/12/2026), Operativas\AAAA\Estadisticas AAAA\Graficas_Motor_Automatico_AAAA\
//             AAAA-MM-DD-grafico.png; si OneDrive no está, Documentos\NinjaTrader 8\fotos-chaumer  2) Cloudinary
//             3) sesiones.imagen_url de ese día, que leen el Diario, el Coach, el visor y el portal.
//   Placas    (25/11/2026) cuando el día está registrado (con su setup o su motivo), cada minuto se comprueba y se arma
//             la foto final con scripts/foto/componer.mjs: arriba el día y la entrada, abajo resultado, puntos,
//             contratos, P&L y setup (o el motivo). Va a AAAA-MM-DD.png, sustituye a la del Journal (con
//             sesiones.imagen_placas = true: el visor no repite sus placas) y llega a Telegram como archivo, una vez.
//             Si cambia un dato (el setup, el motivo), se vuelve a armar. Los días anteriores al 25/11 no se tocan.
//   Respeta   la automática NO pisa una imagen que Kris haya puesto en el Diario: solo escribe si el día no tiene
//             o si la que tiene la subió ella (la apunta en control\AAAA-MM-DD.url). El botón sí la reemplaza.
//   Marcas    .salida, .url, .placas y .telegram van en fotos-chaumer\control\ (03/12/2026), que sigue en Documentos.
//
// La fecha de la foto es la de la última vela del gráfico (en Market Replay, el día que se reproduce). Sábado y
// domingo, solo en el PC. La cuenta principal es objetivos.cuenta_principal, la misma de SupabaseAutoExport.
// Si falla la red, la foto queda en el PC y se dice en la ventana de salida (NinjaScript Output); el botón reintenta.
//
// En C# 5. Usa ChaumerNT (la clave de Supabase). Instalar: copiar a Documentos\NinjaTrader 8\bin\Custom\Indicators\,
// F5, y añadirlo al gráfico operativo.

#region Using declarations
using System;
using System.Collections.Generic;
using System.ComponentModel;
using System.ComponentModel.DataAnnotations;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Text;
using System.Threading.Tasks;
using System.Windows;
using System.Windows.Media;
using System.Windows.Media.Imaging;
using System.Windows.Threading;
using Newtonsoft.Json.Linq;
using NinjaTrader.Cbi;
using NinjaTrader.Gui.Chart;
using NinjaTrader.NinjaScript;
#endregion

namespace NinjaTrader.NinjaScript.Indicators
{
    // Las dos pantallas de Kris (14/12/2026): cada una con su ventana y sus tamaños de placa; se elige en «Pantalla».
    public enum FotoPantalla { MonitorMSI, Portatil }

    public class FotoChaumer : Indicator
    {
        private const string CLOUDINARY = "https://api.cloudinary.com/v1_1/dq4n7bjta/image/upload";
        private const string PRESET     = "trading-journal";   // el del Diario (js/config.js): sin firma, no es secreto
        private const string TELEGRAM_FOTO = "https://trading-journal-bot.kristerock.workers.dev/foto";
        private const string TELEGRAM_SETUP = "https://trading-journal-bot.kristerock.workers.dev/setup";
        private static readonly string DIR = Path.Combine(ChaumerNT.DIR_NT, "fotos-chaumer");   // las marcas, y las fotos si no hay OneDrive
        private const string OPERATIVAS = @"E:\OneDrive\Cerebro\01_Trading\Operativas";           // las fotos (Kris, 28/12/2026)

        private Chart ventana;
        private System.Windows.Controls.Button boton;
        private DispatcherTimer vigia;
        private volatile string cuentaPrincipal;
        private DateTime cuentaLeida = DateTime.MinValue;
        private volatile bool ocupado;
        private TimeZoneInfo nuevaYork;
        private DateTime placasMiradas = DateTime.MinValue;
        private volatile bool componiendo;
        private long setupEntrada;                // la entrada (sus ticks) cuyo setup del motor ya se pidió
        private volatile bool calculandoSetup;

        protected override void OnStateChange()
        {
            if (State == State.SetDefaults)
            {
                Name                     = "Foto Chaumer";
                Description              = "La foto de la operativa: sola tras cerrar la operación, y al Journal.";
                Calculate                = Calculate.OnBarClose;
                IsOverlay                = true;
                DisplayInDataBox         = false;
                PaintPriceMarkers        = false;
                IsSuspendedWhileInactive = false;
                Pantalla                 = FotoPantalla.MonitorMSI;
                // El monitor MSI: la ventana del gráfico de 1 minuto de Kris (2503 × 1392 desde el 01/12/2026).
                MsiAncho                 = 2503;
                MsiAlto                  = 1392;
                MsiTamFecha              = 32;
                MsiTamEntry              = 36;
                MsiTamCifras             = 30;
                MsiTamEtiquetas          = 15;
                // El portátil (14/12/2026): 1920 × 1020 en pantalla, que con la escala de Windows al 125 % son 1536 × 816
                // para NinjaTrader. La foto sale más pequeña, así que la fecha y la entry, más chicas.
                PortAncho                = 1536;
                PortAlto                 = 816;
                PortTamFecha             = 24;      // 14/12/2026: 26 / 30 quedaban grandes; Kris eligió 24 / 26
                PortTamEntry             = 26;
                PortTamCifras            = 30;
                PortTamEtiquetas         = 15;
                ConPlacas                = true;
                PlacaFuente              = "Manrope";
                PlacaEsquinas            = 0;
                MinutosTrasCerrar        = 3;
                FotoSinOperacion         = true;
                SubirAlJournal           = true;
            }
            else if (State == State.DataLoaded)
            {
                try   { nuevaYork = TimeZoneInfo.FindSystemTimeZoneById("Eastern Standard Time"); }
                catch { nuevaYork = null; }
                OrdenarMarcas();
                OrdenarFotos();
            }
            else if (State == State.Historical)
            {
                if (ChartControl != null)
                    ChartControl.Dispatcher.InvokeAsync(Enganchar);
            }
            else if (State == State.Terminated)
            {
                if (ChartControl != null)
                    ChartControl.Dispatcher.InvokeAsync(Soltar);
            }
        }

        protected override void OnBarUpdate() { }

        // Sin la etiqueta «Foto Chaumer(MNQ 12-26 (1 Minute))» arriba a la izquierda del gráfico: salía en la foto.
        // En la ventana de Indicadores (las copias que edita están en SetDefaults o Configure) sí lleva el nombre: vacío, la
        // lista «Configured» salía en blanco (17/11/2026).
        public override string DisplayName { get { return State == State.SetDefaults || State == State.Configure ? Name : string.Empty; } }

        // ── El botón y el vigía (en el hilo del gráfico) ─────────────────────
        private void Enganchar()
        {
            if (ventana != null || ChartControl == null) return;
            ventana = Window.GetWindow(ChartControl.Parent) as Chart;
            if (ventana == null) return;

            // El vigía primero: si el botón falla, la foto automática sigue funcionando.
            vigia = new DispatcherTimer(DispatcherPriority.Background, ChartControl.Dispatcher);
            vigia.Interval = TimeSpan.FromSeconds(5);
            vigia.Tick += delegate { Vigilar(); };
            vigia.Start();

            try { PonerBoton(); }
            catch (Exception ex) { Print("[FotoChaumer] no se pudo poner el botón de la cámara: " + Mensaje(ex)); }
        }

        // Un icono de cámara, como los de la barra de NinjaTrader (17/11/2026; antes, el texto «Foto del día»). Su fuente de
        // iconos (IconsFamily) no trae cámara: va la de Windows (Segoe Fluent Icons; en Windows 10, MDL2), de línea y de un
        // color como los suyos. Plantilla propia, plana, con un sombreado al pasar el ratón: copiar el estilo de un botón de
        // la barra dejaba el botón sin poner (17/11/2026, dos intentos), y lo que hay dentro de NinjaTrader no se ve desde aquí.
        private void PonerBoton()
        {
            var fondo = new FrameworkElementFactory(typeof(System.Windows.Controls.Border));
            fondo.Name = "fondo";
            fondo.SetValue(System.Windows.Controls.Border.BackgroundProperty, Brushes.Transparent);
            fondo.SetValue(System.Windows.Controls.Border.CornerRadiusProperty, new CornerRadius(2));
            fondo.SetValue(System.Windows.Controls.Border.PaddingProperty, new Thickness(5, 1, 5, 1));
            var contenido = new FrameworkElementFactory(typeof(System.Windows.Controls.ContentPresenter));
            contenido.SetValue(FrameworkElement.VerticalAlignmentProperty, VerticalAlignment.Center);
            fondo.AppendChild(contenido);

            var plantilla = new System.Windows.Controls.ControlTemplate(typeof(System.Windows.Controls.Button)) { VisualTree = fondo };
            var encima = new Trigger { Property = UIElement.IsMouseOverProperty, Value = true };
            var sombra = new SolidColorBrush(Color.FromArgb(0x40, 0xFF, 0xFF, 0xFF));
            sombra.Freeze();
            encima.Setters.Add(new Setter(System.Windows.Controls.Border.BackgroundProperty, sombra, "fondo"));
            plantilla.Triggers.Add(encima);

            var color = Application.Current.TryFindResource("FontActionBrush") as Brush;
            boton = new System.Windows.Controls.Button
            {
                Template          = plantilla,
                Content           = new System.Windows.Controls.TextBlock
                {
                    Text       = "\uE722",       // Camera
                    FontFamily = new FontFamily("Segoe Fluent Icons, Segoe MDL2 Assets"),
                    FontSize   = 15,
                    Foreground = color ?? Brushes.Gainsboro,
                },
                ToolTip           = "Foto del día: la ventana, en tu PC y en el Journal (reemplaza la del día)",
                Margin            = new Thickness(4, 0, 4, 0),
                VerticalAlignment = VerticalAlignment.Center,
                Cursor            = System.Windows.Input.Cursors.Hand,
            };
            boton.Click += delegate { Foto(true); };
            ventana.MainMenu.Add(boton);
            Print("[FotoChaumer] botón de la cámara puesto en la barra");
        }

        private void Soltar()
        {
            if (vigia != null) { vigia.Stop(); vigia = null; }
            if (ventana != null && boton != null) ventana.MainMenu.Remove(boton);
            boton = null; ventana = null;
        }

        // Cada 5 segundos: ¿toca la foto automática?
        private void Vigilar()
        {
            if (State != State.Realtime || ventana == null || ocupado) return;
            DateTime ahora = NinjaTrader.Core.Globals.Now;
            if (ConPlacas && SubirAlJournal && !componiendo && (DateTime.Now - placasMiradas).TotalSeconds >= 60)
            {
                placasMiradas = DateTime.Now;
                componiendo = true;
                Task.Run(() => { try { MirarPlacas(); } finally { componiendo = false; } });
            }
            if (ahora.DayOfWeek == DayOfWeek.Saturday || ahora.DayOfWeek == DayOfWeek.Sunday) return;
            LeerCuentaPrincipal(ahora);
            string nombre = cuentaPrincipal;
            if (string.IsNullOrEmpty(nombre)) return;

            Account acc = null;
            lock (Account.All)
                acc = Account.All.FirstOrDefault(a => string.Equals(a.Name, nombre, StringComparison.OrdinalIgnoreCase));
            if (acc == null) return;

            MirarSetupDelMotor(acc, ahora);

            bool opero;
            DateTime? salida = UltimaSalida(acc, ahora.Date, out opero);
            string marca = Ruta(ahora.Date, ".salida");

            if (salida.HasValue)
            {
                if (ahora < salida.Value.AddMinutes(MinutosTrasCerrar)) return;
                string clave = salida.Value.Ticks.ToString(CultureInfo.InvariantCulture);
                if (Leer(marca) == clave) return;                       // esa salida ya tiene su foto
                if (Foto(false)) Escribir(marca, clave);
            }
            else if (!opero && FotoSinOperacion && ahora >= FinVentana(ahora.Date)
                     && !File.Exists(Ruta(ahora.Date, "-grafico.png")))
            {
                if (Foto(false)) Escribir(marca, "sin operación");
            }
        }

        /// <summary>La hora de la última vez que la cuenta quedó plana hoy, o null si ahora mismo está dentro (o no operó).
        /// Se reconstruye desde las ejecuciones del día, así que sirve también tras recompilar o reabrir el gráfico.</summary>
        private static DateTime? UltimaSalida(Account acc, DateTime hoy, out bool opero)
        {
            List<Execution> ejecs;
            lock (acc.Executions)
                ejecs = acc.Executions.Where(e => e.Time.Date == hoy).OrderBy(e => e.Time).ToList();
            opero = ejecs.Count > 0;

            var pos = new Dictionary<string, int>();
            DateTime? salida = null;
            foreach (var e in ejecs)
            {
                string ins = e.Instrument != null ? e.Instrument.FullName : "";
                int p;
                pos.TryGetValue(ins, out p);
                pos[ins] = p + (e.MarketPosition == MarketPosition.Long ? e.Quantity : -e.Quantity);
                salida = pos.Values.All(v => v == 0) ? (DateTime?)e.Time : null;
            }
            return salida;
        }

        // ── El setup del motor, con el trade abierto (17/12/2026, Kris: «que llegue de una la sugerencia») ──
        // En cuanto cierra la vela de la entrada (y 5 s más, para que esté en las velas), pide al motor qué setup veía ahí y
        // lo manda al bot (`/setup`). Así, al cerrar el trade, la pregunta de Telegram ya lo propone. Una vez por entrada.
        private void MirarSetupDelMotor(Account acc, DateTime ahora)
        {
            if (calculandoSetup) return;
            DateTime t; double px; string lado;
            if (!EntradaAbierta(acc, ahora.Date, out t, out px, out lado)) return;
            if (t.Ticks == setupEntrada) return;
            DateTime cierreVela = new DateTime(t.Year, t.Month, t.Day, t.Hour, t.Minute, 0).AddMinutes(1).AddSeconds(5);
            if (ahora < cierreVela) return;
            setupEntrada = t.Ticks;
            calculandoSetup = true;
            string entrada = t.ToString("HH:mm:ss", CultureInfo.InvariantCulture) + " "
                           + px.ToString(CultureInfo.InvariantCulture) + " " + lado + " \"" + acc.Name.Replace("\"", "") + "\"";
            DateTime dia = ahora.Date;
            Task.Run(() => { try { MandarSetupDelMotor(dia, entrada); } finally { calculandoSetup = false; } });
        }

        /// <summary>true si la cuenta está dentro ahora mismo; la hora, el precio y el lado de la ejecución que abrió la
        /// posición (de plana a dentro), reconstruido desde las ejecuciones del día como UltimaSalida.</summary>
        private static bool EntradaAbierta(Account acc, DateTime hoy, out DateTime t, out double px, out string lado)
        {
            t = DateTime.MinValue; px = 0; lado = null;
            List<Execution> ejecs;
            lock (acc.Executions)
                ejecs = acc.Executions.Where(e => e.Time.Date == hoy).OrderBy(e => e.Time).ToList();
            int pos = 0;
            foreach (var e in ejecs)
            {
                int antes = pos;
                pos += e.MarketPosition == MarketPosition.Long ? e.Quantity : -e.Quantity;
                if (antes == 0 && pos != 0)
                {
                    t = e.Time; px = e.Price; lado = pos > 0 ? "Long" : "Short";
                }
            }
            return pos != 0 && lado != null;
        }

        private void MandarSetupDelMotor(DateTime dia, string entrada)
        {
            try
            {
                JObject sm = NinjaTrader.NinjaScript.AddOns.CadenaDiaria.SetupDelMotor(dia, entrada);
                Print("[FotoChaumer] setup del motor para la entrada " + entrada + ": " + (sm != null ? (string)sm["codigo"] : "ninguno"));
                if (sm == null) return;
                string secreto = Leer(Path.Combine(ChaumerNT.DIR_NT, "telegram-notify-secret.txt"));
                if (string.IsNullOrEmpty(secreto)) return;
                var cuerpo = new JObject { { "fecha", dia.ToString("yyyy-MM-dd") }, { "setup_motor", sm } };
                using (var http = new HttpClient { Timeout = TimeSpan.FromSeconds(30) })
                {
                    var req = new HttpRequestMessage(HttpMethod.Post, TELEGRAM_SETUP);
                    req.Headers.Add("X-Notify-Token", secreto);
                    req.Content = new StringContent(cuerpo.ToString(), Encoding.UTF8, "application/json");
                    HttpResponseMessage res = http.SendAsync(req).Result;
                    Print("[FotoChaumer] Telegram (setup): " + res.Content.ReadAsStringAsync().Result);
                }
            }
            catch (Exception ex) { Print("[FotoChaumer] el setup del motor no llegó a Telegram: " + Mensaje(ex)); }
        }

        private DateTime FinVentana(DateTime hoy)
        {
            DateTime ny = hoy.AddHours(11).AddMinutes(30);              // 11:30 de Nueva York
            if (nuevaYork == null) return ny;
            return TimeZoneInfo.ConvertTime(DateTime.SpecifyKind(ny, DateTimeKind.Unspecified), nuevaYork,
                                            NinjaTrader.Core.Globals.GeneralOptions.TimeZoneInfo);
        }

        private void LeerCuentaPrincipal(DateTime ahora)
        {
            if ((ahora - cuentaLeida).TotalMinutes < 10) return;
            cuentaLeida = ahora;
            Task.Run(() =>
            {
                try
                {
                    using (var http = ChaumerNT.Cliente())
                    {
                        if (http == null) { Print("[FotoChaumer] sin la clave de Supabase: no sé cuál es la cuenta principal"); return; }
                        JArray a = ChaumerNT.Get(http, "objetivos?id=eq.1&select=cuenta_principal");
                        if (a.Count > 0) cuentaPrincipal = (string)a[0]["cuenta_principal"];
                    }
                }
                catch (Exception ex) { Print("[FotoChaumer] no se pudo leer la cuenta principal: " + ex.Message); }
            });
        }

        // ── La foto ──────────────────────────────────────────────────────────
        /// <summary>Hace la foto (en el hilo del gráfico), la guarda y la sube en segundo plano. false si no se pudo hacer.</summary>
        private bool Foto(bool aMano)
        {
            if (ventana == null || ocupado || Bars == null || Bars.Count == 0) return false;
            if (ventana.WindowState == WindowState.Minimized)
            {
                if (aMano) Print("[FotoChaumer] la ventana está minimizada: no se puede fotografiar");
                return false;
            }
            DateTime dia = Bars.GetTime(Bars.Count - 1).Date;
            byte[] png;
            try
            {
                BitmapSource crudo = ventana.GetScreenshot(ShareScreenshotType.Window, null);
                // Tal cual si mide lo de siempre: cada letra en su píxel. Si no, encajada en esa medida (y se avisa).
                int ancho = Ancho, alto = Alto;
                if (crudo.PixelWidth == ancho && crudo.PixelHeight == alto) png = Png(SinMarco(crudo));
                else
                {
                    Print("[FotoChaumer] la ventana mide " + crudo.PixelWidth + " × " + crudo.PixelHeight + ", no " + ancho + " × "
                          + alto + " (" + Pantalla + "): se encaja (pierde nitidez). Revisa «Pantalla» o deja la ventana de "
                          + ancho + " × " + alto + ".");
                    png = Png(SinMarco(Encajar(crudo, ancho, alto)));
                }
                Directory.CreateDirectory(CarpetaFotos(dia));
                File.WriteAllBytes(Ruta(dia, "-grafico.png"), png);
                if (aMano) { try { File.Delete(Ruta(dia, ".placas")); } catch { } }   // con el gráfico nuevo, las placas otra vez
            }
            catch (Exception ex)
            {
                Print("[FotoChaumer] no se pudo hacer la foto: " + ex.Message);
                return false;
            }
            Print("[FotoChaumer] foto del " + dia.ToString("yyyy-MM-dd") + (aMano ? " (botón)" : " (automática)") + ": " + Ruta(dia, "-grafico.png"));

            bool finde = dia.DayOfWeek == DayOfWeek.Saturday || dia.DayOfWeek == DayOfWeek.Sunday;
            if (SubirAlJournal && !finde)
            {
                ocupado = true;
                Task.Run(() => { try { Subir(dia, png, aMano); } finally { ocupado = false; } });
            }
            // La automática va también a Telegram (25/11/2026): con ella llega la pregunta del setup.
            if (!aMano && !finde) Task.Run(() => AvisarTelegram(dia, png));
            return true;
        }

        /// <summary>Sin las franjas de negro puro de los lados (30/11/2026): el borde invisible de la ventana, que Windows deja
        /// para agarrarla y NinjaTrader pinta de negro al fotografiarla (15 px a cada lado en la de Kris). Como mucho 40 px por
        /// lado, y solo si toda la columna es negra (o casi: hasta 10 de 255).</summary>
        private static BitmapSource SinMarco(BitmapSource src)
        {
            var bgra = new FormatConvertedBitmap(src, PixelFormats.Bgra32, null, 0);
            int w = bgra.PixelWidth, h = bgra.PixelHeight, paso = w * 4;
            var px = new byte[paso * h];
            bgra.CopyPixels(px, paso, 0);
            Func<int, bool> negra = x =>
            {
                for (int y = 0; y < h; y += 7)
                {
                    int i = y * paso + x * 4;
                    if (px[i] > 10 || px[i + 1] > 10 || px[i + 2] > 10) return false;   // negro o casi (el último, 8,8,8)
                }
                return true;
            };
            int izq = 0, der = 0;
            while (izq < 40 && izq < w / 4 && negra(izq)) izq++;
            while (der < 40 && der < w / 4 && negra(w - 1 - der)) der++;
            if (izq == 0 && der == 0) return src;
            var recorte = new CroppedBitmap(bgra, new Int32Rect(izq, 0, w - izq - der, h));
            recorte.Freeze();
            return recorte;
        }

        private static BitmapSource Encajar(BitmapSource src, int w, int h)
        {
            double k = Math.Min((double)w / src.PixelWidth, (double)h / src.PixelHeight);
            double iw = src.PixelWidth * k, ih = src.PixelHeight * k;
            var dv = new DrawingVisual();
            RenderOptions.SetBitmapScalingMode(dv, BitmapScalingMode.HighQuality);
            using (DrawingContext dc = dv.RenderOpen())
            {
                dc.DrawRectangle(Brushes.Black, null, new Rect(0, 0, w, h));
                dc.DrawImage(src, new Rect((w - iw) / 2, (h - ih) / 2, iw, ih));
            }
            var rtb = new RenderTargetBitmap(w, h, 96, 96, PixelFormats.Pbgra32);
            rtb.Render(dv);
            return rtb;
        }

        private static byte[] Png(BitmapSource img)
        {
            var enc = new PngBitmapEncoder();
            enc.Frames.Add(BitmapFrame.Create(img));
            using (var ms = new MemoryStream()) { enc.Save(ms); return ms.ToArray(); }
        }

        // En segundo plano: primero si se puede (la automática no pisa la del Diario), luego Cloudinary y sesiones.imagen_url.
        private void Subir(DateTime dia, byte[] png, bool aMano, bool placas = false)
        {
            string fecha = dia.ToString("yyyy-MM-dd");
            if (!aMano)
            {
                try
                {
                    using (var http = ChaumerNT.Cliente())
                    {
                        if (http == null) { Print("[FotoChaumer] sin la clave de Supabase: la foto se queda en el PC"); return; }
                        JArray a = ChaumerNT.Get(http, "sesiones?sesion_date=eq." + fecha + "&select=imagen_url");
                        string actual = a.Count > 0 ? (string)a[0]["imagen_url"] : null;
                        if (!string.IsNullOrEmpty(actual) && actual != Leer(Ruta(dia, ".url")))
                        {
                            Print("[FotoChaumer] el " + fecha + " ya tiene una imagen tuya en el Diario: no se cambia (el botón la reemplaza)");
                            return;
                        }
                    }
                }
                catch (Exception ex) { Print("[FotoChaumer] no se pudo mirar la imagen del día (queda en el PC; el botón reintenta): " + Mensaje(ex)); return; }
            }

            string url;
            try
            {
                using (var http = new HttpClient { Timeout = TimeSpan.FromSeconds(60) })
                using (var form = new MultipartFormDataContent())
                {
                    var img = new ByteArrayContent(png);
                    img.Headers.ContentType = MediaTypeHeaderValue.Parse("image/png");
                    form.Add(img, "file", fecha + ".png");
                    form.Add(new StringContent(PRESET), "upload_preset");
                    HttpResponseMessage res = http.PostAsync(CLOUDINARY, form).Result;
                    string cuerpo = res.Content.ReadAsStringAsync().Result;
                    if (!res.IsSuccessStatusCode) throw new Exception("Cloudinary HTTP " + (int)res.StatusCode + ": " + Corto(cuerpo));
                    url = (string)JObject.Parse(cuerpo)["secure_url"];
                    if (string.IsNullOrEmpty(url)) throw new Exception("Cloudinary no devolvió la URL");
                }
            }
            catch (Exception ex) { Print("[FotoChaumer] no se subió (queda en el PC; el botón reintenta): " + Mensaje(ex)); return; }

            try
            {
                using (var http = ChaumerNT.Cliente())
                {
                    if (http == null) { Print("[FotoChaumer] subida a Cloudinary, pero sin la clave de Supabase no llega al Journal: " + url); return; }
                    var cuerpo = new JObject { { "sesion_date", fecha }, { "imagen_url", url }, { "imagen_placas", placas } };
                    // La captura limpia, también aparte (30/11/2026): la publica el portal; el Journal, la de las placas.
                    if (!placas) cuerpo["imagen_limpia_url"] = url;
                    var req = new HttpRequestMessage(HttpMethod.Post, ChaumerNT.URL + "sesiones?on_conflict=sesion_date");
                    req.Headers.Add("Prefer", "resolution=merge-duplicates,return=minimal");
                    req.Content = new StringContent(cuerpo.ToString(), Encoding.UTF8, "application/json");
                    HttpResponseMessage res = http.SendAsync(req).Result;
                    if (!res.IsSuccessStatusCode)
                        throw new Exception("Supabase HTTP " + (int)res.StatusCode + ": " + Corto(res.Content.ReadAsStringAsync().Result));
                }
                Escribir(Ruta(dia, ".url"), url);
                // Una captura limpia sustituye a la de las placas, también la automática: hay que volver a armarlas (28/12/2026:
                // la de las 9:46 pisó la final de las 9:44 y, con la marca puesta, el Journal se quedó sin ellas).
                if (!placas) { try { File.Delete(Ruta(dia, ".placas")); } catch { } }
                Print("[FotoChaumer] ✅ en el Journal" + (placas ? " con sus placas" : "") + ", el " + fecha + ": " + url);
            }
            catch (Exception ex) { Print("[FotoChaumer] subida a Cloudinary, pero no llegó al Journal: " + Mensaje(ex) + " · " + url); }
        }

        // A /foto del bot de Telegram, con el secreto de /notify (el de SupabaseAutoExport, fuera del repo). Desde el
        // 17/12/2026 la pregunta del setup sale con /notify al cerrar el trade: la captura solo arranca «Sin operación».
        private void AvisarTelegram(DateTime dia, byte[] png, bool final = false)
        {
            try
            {
                string secreto = Leer(Path.Combine(ChaumerNT.DIR_NT, "telegram-notify-secret.txt"));
                if (string.IsNullOrEmpty(secreto)) { Print("[FotoChaumer] sin telegram-notify-secret.txt: la foto no va a Telegram"); return; }
                var cuerpo = new JObject { { "fecha", dia.ToString("yyyy-MM-dd") }, { "png", Convert.ToBase64String(png) }, { "final", final } };
                using (var http = new HttpClient { Timeout = TimeSpan.FromSeconds(60) })
                {
                    var req = new HttpRequestMessage(HttpMethod.Post, TELEGRAM_FOTO);
                    req.Headers.Add("X-Notify-Token", secreto);
                    req.Content = new StringContent(cuerpo.ToString(), Encoding.UTF8, "application/json");
                    HttpResponseMessage res = http.SendAsync(req).Result;
                    string r = res.Content.ReadAsStringAsync().Result;
                    Print("[FotoChaumer] Telegram: " + (res.IsSuccessStatusCode ? r : "HTTP " + (int)res.StatusCode + " " + Corto(r)));
                }
            }
            catch (Exception ex) { Print("[FotoChaumer] no llegó a Telegram: " + Mensaje(ex)); }
        }

        // ── Las placas (25/11/2026) ──────────────────────────────────────────
        // En segundo plano, cada minuto: hoy siempre, y los 5 días anteriores que tengan gráfico y aún no sus placas.
        private void MirarPlacas()
        {
            DateTime hoy = DateTime.Today;
            for (int i = 0; i <= 5; i++)
            {
                DateTime dia = hoy.AddDays(-i);
                if (dia < PLACAS_DESDE || !File.Exists(Ruta(dia, "-grafico.png"))) continue;
                if (i > 0 && File.Exists(Ruta(dia, ".placas"))) continue;
                try { Componer(dia); }
                catch (Exception ex) { Print("[FotoChaumer] las placas del " + dia.ToString("yyyy-MM-dd") + ": " + Mensaje(ex)); }
            }
        }

        private static readonly DateTime PLACAS_DESDE = new DateTime(2026, 11, 25);   // «solo a partir de hoy» (Kris)

        private void Componer(DateTime dia)
        {
            string fecha = dia.ToString("yyyy-MM-dd");
            JObject f = Node("--fecha " + fecha + " --firma" + Estilo());
            if (f == null || !(bool)f["ok"] || !(bool)f["registrada"]) return;         // sin registrar: aún no hay setup ni motivo
            string firma = (string)f["firma"];
            string hecha = Leer(Ruta(dia, ".placas"));
            if (hecha == firma || hecha == "tuya:" + firma) return;                    // nada cambió

            // Como la automática: no se pisa una imagen que Kris haya subido a mano en el Diario.
            using (var http = ChaumerNT.Cliente())
            {
                if (http == null) return;
                JArray a = ChaumerNT.Get(http, "sesiones?sesion_date=eq." + fecha + "&select=imagen_url");
                string actual = a.Count > 0 ? (string)a[0]["imagen_url"] : null;
                if (!string.IsNullOrEmpty(actual) && actual != Leer(Ruta(dia, ".url")))
                {
                    Print("[FotoChaumer] el " + fecha + " tiene una imagen tuya en el Diario: las placas se quedan en el PC");
                    Escribir(Ruta(dia, ".placas"), "tuya:" + firma);
                    return;
                }
            }

            string salida = Ruta(dia, ".png");
            JObject c = Node("--fecha " + fecha + " --grafico \"" + Ruta(dia, "-grafico.png") + "\" --salida \"" + salida + "\"" + Estilo());
            if (c == null || !(bool)c["ok"]) { Print("[FotoChaumer] no se pudieron armar las placas del " + fecha + (c != null ? ": " + c["error"] : "")); return; }
            byte[] png = File.ReadAllBytes(salida);
            Subir(dia, png, true, true);
            if (Leer(Ruta(dia, ".url")) == null) return;
            Escribir(Ruta(dia, ".placas"), firma);
            Print("[FotoChaumer] placas del " + fecha + " (" + c["ancho"] + " × " + c["alto"] + "): " + salida);
            if (!File.Exists(Ruta(dia, ".telegram")))
            {
                AvisarTelegram(dia, png, true);
                Escribir(Ruta(dia, ".telegram"), DateTime.Now.ToString("s"));
            }
        }

        // Las propiedades del grupo «Placas» (30/11/2026), para componer.mjs. Entran en su huella: cambiarlas vuelve a armar la
        // foto de hoy.
        private string Estilo()
        {
            string f = (PlacaFuente ?? "").Replace("\"", "").Replace(";", "").Replace("=", "").Trim();
            return string.Format(CultureInfo.InvariantCulture, " --estilo \"fuente={0};fecha={1};entry={2};cifras={3};etiquetas={4};esquinas={5}\"",
                                 f.Length > 0 ? f : "Manrope", TamFecha, TamEntry, TamCifras, TamEtiquetas, PlacaEsquinas);
        }

        // Las medidas de la pantalla elegida.
        private bool EsMsi        { get { return Pantalla == FotoPantalla.MonitorMSI; } }
        private int  Ancho        { get { return EsMsi ? MsiAncho        : PortAncho; } }
        private int  Alto         { get { return EsMsi ? MsiAlto         : PortAlto; } }
        private int  TamFecha     { get { return EsMsi ? MsiTamFecha     : PortTamFecha; } }
        private int  TamEntry     { get { return EsMsi ? MsiTamEntry     : PortTamEntry; } }
        private int  TamCifras    { get { return EsMsi ? MsiTamCifras    : PortTamCifras; } }
        private int  TamEtiquetas { get { return EsMsi ? MsiTamEtiquetas : PortTamEtiquetas; } }

        /// <summary>scripts/foto/componer.mjs con Node; su última línea es un JSON. null si no se pudo lanzar.</summary>
        private JObject Node(string args)
        {
            string repo = ChaumerNT.LeerConfig(null).Repo;
            string script = Path.Combine(repo, "scripts", "foto", "componer.mjs");
            if (!File.Exists(script)) { Print("[FotoChaumer] no encuentro " + script + " (la ruta del repositorio, en bot-chaumer.json)"); return null; }
            string node = File.Exists(@"C:\Program Files\nodejs\node.exe") ? @"C:\Program Files\nodejs\node.exe" : "node";
            var pi = new System.Diagnostics.ProcessStartInfo(node, "\"" + script + "\" " + args)
            {
                WorkingDirectory = repo, UseShellExecute = false, CreateNoWindow = true,
                RedirectStandardOutput = true, RedirectStandardError = true, StandardOutputEncoding = Encoding.UTF8,
            };
            using (var pr = System.Diagnostics.Process.Start(pi))
            {
                string salida = pr.StandardOutput.ReadToEnd();
                if (!pr.WaitForExit(180000)) { try { pr.Kill(); } catch { } Print("[FotoChaumer] componer.mjs tardó demasiado"); return null; }
                string linea = salida.Split('\n').Select(l => l.Trim()).LastOrDefault(l => l.StartsWith("{"));
                if (linea == null) { Print("[FotoChaumer] componer.mjs no respondió: " + Corto(pr.StandardError.ReadToEnd())); return null; }
                return JObject.Parse(linea);
            }
        }

        // ── Utilidades ───────────────────────────────────────────────────────
        // Las imágenes, en la carpeta; las marcas (.salida, .url, .placas, .telegram), en «control» (Kris, 03/12/2026).
        private static readonly string DIR_CONTROL = Path.Combine(DIR, "control");
        private static string Ruta(DateTime dia, string ext)
        {
            return Path.Combine(ext.EndsWith(".png") ? CarpetaFotos(dia) : DIR_CONTROL, dia.ToString("yyyy-MM-dd") + ext);
        }

        // Las fotos de un día: una carpeta por año en el OneDrive de Kris. subir_dia.py (carpeta_fotos) usa la misma.
        private static string CarpetaFotos(DateTime dia)
        {
            if (!Directory.Exists(OPERATIVAS)) return DIR;
            string a = dia.ToString("yyyy");
            return Path.Combine(OPERATIVAS, a, "Estadisticas " + a, "Graficas_Motor_Automatico_" + a);
        }

        // Una vez al cargar: las fotos que quedaron en fotos-chaumer, a su carpeta. Si allí ya hay una con ese nombre, no se toca ninguna.
        private static void OrdenarFotos()
        {
            try
            {
                if (!Directory.Exists(DIR) || !Directory.Exists(OPERATIVAS)) return;
                foreach (string f in Directory.GetFiles(DIR, "*.png"))
                {
                    string nombre = Path.GetFileName(f);
                    DateTime dia;
                    if (nombre.Length < 14 || !DateTime.TryParseExact(nombre.Substring(0, 10), "yyyy-MM-dd",
                            CultureInfo.InvariantCulture, DateTimeStyles.None, out dia)) continue;
                    string carpeta = CarpetaFotos(dia);
                    Directory.CreateDirectory(carpeta);
                    string destino = Path.Combine(carpeta, nombre);
                    if (!File.Exists(destino)) File.Move(f, destino);
                }
            }
            catch { }
        }

        // Una vez al cargar: las marcas que quedaron sueltas en la carpeta (hasta el 03/12/2026), a «control».
        // Si ya hay una con el mismo nombre en «control», manda esa y la suelta se borra.
        private static void OrdenarMarcas()
        {
            try
            {
                if (!Directory.Exists(DIR)) return;
                Directory.CreateDirectory(DIR_CONTROL);
                foreach (string f in Directory.GetFiles(DIR))
                {
                    string ext = Path.GetExtension(f).ToLowerInvariant();
                    if (ext != ".salida" && ext != ".url" && ext != ".placas" && ext != ".telegram") continue;
                    string destino = Path.Combine(DIR_CONTROL, Path.GetFileName(f));
                    if (File.Exists(destino)) File.Delete(f); else File.Move(f, destino);
                }
            }
            catch { }
        }

        private static string Leer(string ruta)
        {
            try { return File.Exists(ruta) ? File.ReadAllText(ruta).Trim() : null; } catch { return null; }
        }

        private static void Escribir(string ruta, string txt)
        {
            try { Directory.CreateDirectory(Path.GetDirectoryName(ruta)); File.WriteAllText(ruta, txt); } catch { }
        }

        private static string Corto(string s) { return s == null ? "" : (s.Length > 200 ? s.Substring(0, 200) : s); }

        private static string Mensaje(Exception ex)
        {
            while (ex.InnerException != null) ex = ex.InnerException;
            return ex.Message;
        }

        #region Propiedades
        // La pantalla (14/12/2026): cada una con su grupo de medidas. Nombres nuevos a propósito: los de antes (GraficoAncho,
        // PlacaTamFecha…) los guardaba el espacio de trabajo y habrían seguido mandando.
        [Display(Name = "Pantalla", Order = 0, GroupName = "Foto",
                 Description = "Dónde operas hoy: el monitor MSI o el portátil. Cada una usa las medidas de su grupo.")]
        public FotoPantalla Pantalla { get; set; }

        [Range(0, 60)]
        [Display(Name = "Minutos tras cerrar", Order = 3, GroupName = "Foto",
                 Description = "Cuánto espera, después de que la cuenta principal quede plana, para hacer la foto sola.")]
        public int MinutosTrasCerrar { get; set; }

        [Display(Name = "Foto los días sin operación", Order = 4, GroupName = "Foto",
                 Description = "A las 11:30 de Nueva York, si no operaste y aún no hay foto.")]
        public bool FotoSinOperacion { get; set; }

        [Display(Name = "Subir al Journal", Order = 5, GroupName = "Foto",
                 Description = "Apagado, la foto solo se guarda en el PC.")]
        public bool SubirAlJournal { get; set; }

        [Display(Name = "Con placas", Order = 6, GroupName = "Foto",
                 Description = "Al registrar el día, la foto final con la placa del día y la entrada arriba y la del resultado abajo.")]
        public bool ConPlacas { get; set; }

        // El estilo de las placas (30/11/2026): Kris lo cambia aquí, sin pedirlo. Al cambiarlo, la foto de hoy se vuelve a armar.
        [Display(Name = "Tipo de letra", Order = 1, GroupName = "Placas",
                 Description = "Una de Google Fonts (Manrope, Inter, Montserrat, Poppins…) o una instalada en Windows (Segoe UI, Calibri…).")]
        public string PlacaFuente { get; set; }

        [Range(0, 40)]
        [Display(Name = "Redondeo de las esquinas", Order = 6, GroupName = "Placas",
                 Description = "0 = rectas, a ras con los bordes del gráfico.")]
        public int PlacaEsquinas { get; set; }
        [Range(400, 8000)]
        [Display(Name = "Gráfico: ancho (px)", Order = 1, GroupName = "Monitor MSI",
                 Description = "El ancho de la ventana del gráfico para NinjaTrader. Si mide eso, la foto va tal cual, píxel a píxel.")]
        public int MsiAncho { get; set; }

        [Range(300, 8000)]
        [Display(Name = "Gráfico: alto (px)", Order = 2, GroupName = "Monitor MSI")]
        public int MsiAlto { get; set; }

        [Range(10, 120)]
        [Display(Name = "Tamaño de la fecha", Order = 3, GroupName = "Monitor MSI")]
        public int MsiTamFecha { get; set; }

        [Range(10, 120)]
        [Display(Name = "Tamaño de la hora de entrada", Order = 4, GroupName = "Monitor MSI")]
        public int MsiTamEntry { get; set; }

        [Range(10, 120)]
        [Display(Name = "Tamaño de las cifras", Order = 5, GroupName = "Monitor MSI",
                 Description = "Puntos, contratos, P&L y setup; el resultado (TARGET, STOP) va en proporción.")]
        public int MsiTamCifras { get; set; }

        [Range(8, 60)]
        [Display(Name = "Tamaño de las etiquetas", Order = 6, GroupName = "Monitor MSI",
                 Description = "RESULTADO, PUNTOS, ENTRY…")]
        public int MsiTamEtiquetas { get; set; }

        [Range(400, 8000)]
        [Display(Name = "Gráfico: ancho (px)", Order = 1, GroupName = "Portátil",
                 Description = "El ancho de la ventana del gráfico para NinjaTrader. Si mide eso, la foto va tal cual, píxel a píxel.")]
        public int PortAncho { get; set; }

        [Range(300, 8000)]
        [Display(Name = "Gráfico: alto (px)", Order = 2, GroupName = "Portátil")]
        public int PortAlto { get; set; }

        [Range(10, 120)]
        [Display(Name = "Tamaño de la fecha", Order = 3, GroupName = "Portátil")]
        public int PortTamFecha { get; set; }

        [Range(10, 120)]
        [Display(Name = "Tamaño de la hora de entrada", Order = 4, GroupName = "Portátil")]
        public int PortTamEntry { get; set; }

        [Range(10, 120)]
        [Display(Name = "Tamaño de las cifras", Order = 5, GroupName = "Portátil",
                 Description = "Puntos, contratos, P&L y setup; el resultado (TARGET, STOP) va en proporción.")]
        public int PortTamCifras { get; set; }

        [Range(8, 60)]
        [Display(Name = "Tamaño de las etiquetas", Order = 6, GroupName = "Portátil",
                 Description = "RESULTADO, PUNTOS, ENTRY…")]
        public int PortTamEtiquetas { get; set; }

        #endregion
    }
}
