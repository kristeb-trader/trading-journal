// ═══════════════════════════════════════════════════════════════════════════
//  MotorChaumer — el motor del plan de Chaumer, en C#
//  Diseño: docs/disenos/2026-10-06-bot-chaumer.md §6.1 · D-038
//
//  Traducción LITERAL de chaumer/05_Backtesting/claude/motor/lector.py, que es la referencia:
//  los mismos pasos en el mismo orden, los mismos nombres en lo posible y el MISMO TEXTO en cada
//  evento, para poder comparar los dos motores línea a línea. Si cambia lector.py, se cambia aquí
//  lo mismo y en el mismo commit; `python scripts/bot/sincronia.py --sellar` corre los dos motores
//  con el día entero y vela a vela en todos los días con datos y, con 0 diferencias, escribe el
//  SELLO. Con el sello viejo el hook de git rechaza el commit y el bot no opera.
//
//  Los números del plan NO viven aquí: se leen de chaumer/01_Plan/reglas.json (`parametros`), la
//  misma fuente que lee lector.py.
//
//  Sin dependencias de NinjaTrader y en C# 5 (sin ?., sin $"", sin =>-miembros), para que lo
//  compile el csc del sistema fuera de NinjaTrader. Lo usa BotChaumer (opera). MarcacionChaumer NO:
//  es el indicador del gráfico operativo de Kris y queda independiente del bot con su propio zigzag
//  (07/10/2026), que scripts/bot/sincronia.py compara con este motor sin tocarlo.
//
//  Instalar: copiar a Documentos\NinjaTrader 8\bin\Custom\AddOns\ y compilar (F5).
// ═══════════════════════════════════════════════════════════════════════════

using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;

namespace NinjaTrader.NinjaScript
{
    public class MotorChaumer
    {
        // Huella de lector.py (L) y de este archivo sin esta línea (C) con la que pasó la sincronía.
        // La escribe SOLO `python scripts/bot/sincronia.py --sellar`, y solo con 0 diferencias.
        public const string SELLO = "L:1782c3b8f4513b3f C:206a36be6c985b80";

        // ─────────────────────────────────────────────────────────── tipos
        public class Vela { public string D; public string T; public double O, H, L, C; public long V; }

        public class Parametros
        {
            public double Tick, StopMax, RiesgoMax;
            public int Plazo, VentanaNoticia;
            public int VueltaEnVelaDesde;    // AAAAMMDD: desde ese dia una vela puede dar dos vueltas (R-05, plan 3.49)
            public int BloqueDesde;          // AAAAMMDD: desde ese dia, zona aparte tras el traspaso y bloque (R-11/R-13, plan 3.50)
            public long UmbralVol;
            public int CierrePorHoraEt;      // HHMM de Nueva York: lo abierto se cierra a mercado (R-33, plan 3.46)

            /// <summary>Los números del plan, de la clave `parametros` de reglas.json. Si falta uno, falla:
            /// no se inventa. Es lo mismo que parametros_del_plan() de lector.py.</summary>
            public static Parametros Leer(string rutaReglasJson)
            {
                string txt = File.ReadAllText(rutaReglasJson, Encoding.UTF8);
                int ini = txt.IndexOf("\"parametros\"", StringComparison.Ordinal);
                if (ini < 0) throw new InvalidDataException("reglas.json sin `parametros`: node scripts/plan/leer-reglas.mjs --escribir");
                string bloque = txt.Substring(ini);
                var p = new Parametros();
                p.Tick           = Numero(bloque, "TICK");
                p.StopMax        = Numero(bloque, "STOP_MAX");
                p.RiesgoMax      = Numero(bloque, "RIESGO_MAX");
                p.Plazo          = (int)Numero(bloque, "PLAZO_CONSECUCION");
                p.UmbralVol      = (long)Numero(bloque, "UMBRAL_VOL");
                p.VentanaNoticia = (int)Numero(bloque, "VENTANA_NOTICIA");
                p.VueltaEnVelaDesde = (int)Numero(bloque, "VUELTA_EN_VELA_DESDE");
                p.BloqueDesde = (int)Numero(bloque, "BLOQUE_DESDE");
                // CIERRE_POR_HORA es una hora ("16:50 ET"), no un número: se lee del texto
                var h = Regex.Match(bloque, "\"CIERRE_POR_HORA\"\\s*:\\s*\\{\\s*\"texto\"\\s*:\\s*\"\\s*(\\d{1,2}):(\\d{2})\\s*ET");
                if (!h.Success) throw new InvalidDataException("CIERRE_POR_HORA no es una hora \"HH:MM ET\" en reglas.json");
                p.CierrePorHoraEt = int.Parse(h.Groups[1].Value, CultureInfo.InvariantCulture) * 100 + int.Parse(h.Groups[2].Value, CultureInfo.InvariantCulture);
                return p;
            }

            private static double Numero(string bloque, string nombre)
            {
                var m = Regex.Match(bloque, "\"" + nombre + "\"\\s*:\\s*\\{\\s*\"texto\"\\s*:\\s*\"(?:[^\"\\\\]|\\\\.)*\"\\s*,\\s*\"numero\"\\s*:\\s*(null|-?\\d+(?:\\.\\d+)?)");
                if (!m.Success || m.Groups[1].Value == "null")
                    throw new InvalidDataException(nombre + " no tiene número en reglas.json");
                return double.Parse(m.Groups[1].Value, CultureInfo.InvariantCulture);
            }
        }

        public class Pend { public string Dir; public int I; public double Ex; public bool Hecho; }
        public class Roto { public string Dir; public int I; public double Ex; }
        public class Hist { public int J; public double Lo, Hi; }

        public class Zona
        {
            public double Lo, Hi; public string Tipo;     // 'R', 'S' o 'P'
            public int I;                                  // vela en que se dibuja
            public string Origen;                          // etiqueta de la vela que la sostiene
            public int IOrg;                               // índice de esa vela
            public bool Arriba, Abajo;                     // traspasos CONFIRMADOS
            public Pend Pend;                              // rompimiento esperando consecución
            public int? ConsecEnI; public string ConsecEnDir;  // vela y sentido en que llegó esa consecución
            public int? Fin;                               // vela en que queda inactiva
            public Roto Roto;
            public bool Consec; public int? IConsec; public double? ConsecExt;
            public bool ReinOk;
            public bool Roto2;                             // plan 3.62: ya dio su reingreso (forma a o c)
            public double? Ref;                            // punto de referencia
            public bool DeCorrida, Pm;
            public int? IPapel;
            public Pend Pend2;                             // zona 'P': rompimiento del OTRO lado
            public int Dir;                                // +1 / -1
            public int? RIni, RFin;
            public List<Hist> Historia;
            public List<int> Cierres = new List<int>();   // velas en que se estiró y su rompimiento se cerró (R-10, plan 3.45)
            public Zona Madre;                             // BLOQUE (R-11, plan 3.50): la apéndice y su zona
            public List<Zona> Hijas = new List<Zona>();

            public Zona(double lo, double hi, string tipo, int i, string origen, int? iOrg)
            {
                Lo = lo; Hi = hi; Tipo = tipo; I = i; Origen = origen; IOrg = iOrg.HasValue ? iOrg.Value : i;
                Historia = new List<Hist> { new Hist { J = i, Lo = lo, Hi = hi } };
            }
            public double[] En(int i)
            {
                Hist g = null;
                foreach (var h in Historia) if (h.J <= i) g = h;
                return g != null ? new[] { g.Lo, g.Hi } : new[] { Lo, Hi };
            }
            public bool Activa { get { return !(Arriba && Abajo); } }
            public bool Toca(double lo, double hi) { return !(hi < Lo || lo > Hi); }
            public override string ToString() { return Tipo + " " + F2(Lo) + "-" + F2(Hi) + " (vela " + Origen + ")"; }
        }

        public class Vertice { public int I; public double Precio; public int Confirma; }   // Confirma -1: sin confirmar

        public class Orden
        {
            public string Tipo; public int Dir; public double E, S, T, R; public int I;
            public int? Pausa; public bool Cruzo;
            public Pendiente Retro;      // plan 3.64: la orden salió de un retroceso nuevo y su stop va con él
        }

        /// <summary>Plan 3.64: un rompimiento cuyo stop no cabía, a la espera de un retroceso nuevo dentro del plazo.</summary>
        public class Pendiente
        {
            public int I0, Nd; public double E; public string Clase; public int? Ini; public bool Fed, Perm; public string Ult;
        }

        public class Trade : Orden
        {
            public int IFill; public string Hora; public string Res; public double? Pts; public int IOut; public string HOut;
        }

        public class Reingreso { public int I; public double E, T; public int Nd; }
        public class Retro { public int I; public double Ref; }

        public class Banda { public double A, B; public Zona Zb, Za; }

        public class Resultado
        {
            public string Error;
            public List<Vela> D; public List<Zona> Z; public bool Alc; public List<string> Log;
            public int B, Fin, FinV;
            public List<Retro> Retros; public List<Vertice> Piv;
            public List<Reingreso> Reingresos = new List<Reingreso>();
            public List<string> Eventos = new List<string>();
            public Trade Trade;
            public Orden Orden;      // la orden que sigue puesta (o aplazada) al acabar los datos
        }

        // ─────────────────────────────────────────────────────────── el motor
        public readonly Parametros P;
        private readonly List<int> noticias;     // minutos del día, hora Colombia, de las noticias rojas
        private readonly bool fed;

        public MotorChaumer(Parametros p, IEnumerable<int> noticiasDelDia, bool diaFed)
        {
            P = p; noticias = noticiasDelDia == null ? new List<int>() : noticiasDelDia.ToList(); fed = diaFed;
        }

        // Lo que el motor sabe al CIERRE de la vela `hasta` (índice en V; null = la última): el motor entero
        // sobre las velas cerradas hasta ahí, como lo corre el bot en vivo. Es decidir() de lector.py.
        public Resultado Decidir(List<Vela> V, string dia, int? hasta)
        {
            var corte = hasta.HasValue ? V.Take(hasta.Value + 1).ToList() : V;
            var r = LeerSesion(corte, dia, 1);
            if (r == null || r.Error != null) return r;
            DetectarSetups(r, fed);
            return r;
        }

        // ── utilidades ──
        public static string F2(double x) { return x.ToString("F2", CultureInfo.InvariantCulture); }
        public static string F3(double x) { return x.ToString("F3", CultureInfo.InvariantCulture); }
        public static int FloorDiv(int a, int b) { int q = a / b; if ((a % b != 0) && ((a < 0) != (b < 0))) q--; return q; }
        public static int FloorMod(int a, int b) { return a - FloorDiv(a, b) * b; }
        public static int Hm(Vela k) { return int.Parse(k.T.Substring(0, 4)); }          // HHMM en UTC
        public static int Col(Vela k) { return Hm(k) - 500; }                             // HHMM en hora Colombia
        public static string Hh(Vela k) { return FloorDiv(Col(k), 100) + ":" + k.T.Substring(2, 2); }
        private static int Minutos(Vela k) { int c = Col(k); return FloorDiv(c, 100) * 60 + FloorMod(c, 100); }
        private static string HhMm(int m) { return FloorDiv(m, 60) + ":" + FloorMod(m, 60).ToString("00"); }

        private int? Noticia(int t, int margenIni)
        {
            foreach (int T in noticias)
                if (T - margenIni <= t && t <= T + P.VentanaNoticia) return T;
            return null;
        }

        private static DateTime Domingo(int y, int m, int n)
        {
            var d = new DateTime(y, m, 1);
            d = d.AddDays((7 - (int)d.DayOfWeek) % 7);          // primer domingo del mes
            return d.AddDays(7 * (n - 1));
        }

        /// <summary>HHMM UTC de la vela base de la jornada `dia` (yyyyMMdd): 1331 en verano de EE. UU., 1431 en invierno.</summary>
        public static int AperturaUtc(string dia)
        {
            var f = new DateTime(int.Parse(dia.Substring(0, 4)), int.Parse(dia.Substring(4, 2)), int.Parse(dia.Substring(6, 2)));
            bool verano = Domingo(f.Year, 3, 2) <= f && f < Domingo(f.Year, 11, 1);
            return verano ? 1331 : 1431;
        }
        public static int CierreUtc(string dia) { return AperturaUtc(dia) + 199; }
        /// <summary>HHMM UTC de una hora de Nueva York (HHMM) en la jornada `dia`: +4 h en verano de EE. UU., +5 en invierno.</summary>
        public static int HoraUtc(string dia, int hhmmEt) { return hhmmEt + (AperturaUtc(dia) - 931); }

        private static double[] ZRes(Vela k) { return new[] { Math.Max(k.O, k.C), k.H }; }
        private static double[] ZSop(Vela k) { return new[] { k.L, Math.Min(k.O, k.C) }; }

        public static List<Vela> Cargar(string path)
        {
            var V = new List<Vela>();
            foreach (var ln in File.ReadAllLines(path, Encoding.UTF8))
            {
                var p = ln.Trim().Split(';');
                if (p.Length < 6) continue;
                var dt = p[0].Split(' ');
                V.Add(new Vela
                {
                    D = dt[0], T = dt[1],
                    O = double.Parse(p[1], CultureInfo.InvariantCulture), H = double.Parse(p[2], CultureInfo.InvariantCulture),
                    L = double.Parse(p[3], CultureInfo.InvariantCulture), C = double.Parse(p[4], CultureInfo.InvariantCulture),
                    V = long.Parse(p[5], CultureInfo.InvariantCulture)
                });
            }
            return V;
        }

        // ─────────────────────────────────────────────────────────── premercado
        private List<Zona> ZonasPremercado(List<Vela> V)
        {
            var Z = new List<Zona>();
            int ini = V.Count > 0 ? AperturaUtc(V[0].D) : 1331;
            double? ap = null;
            foreach (var k in V) if (Hm(k) >= ini) { ap = k.O; break; }
            for (int i = 0; i < V.Count; i++)
            {
                var k = V[i];
                if (Hm(k) >= ini) break;
                if (k.V <= P.UmbralVol) continue;
                var lh = k.C >= k.O ? ZRes(k) : ZSop(k);
                double lo = lh[0], hi = lh[1];
                string tipo;
                if (ap == null) tipo = k.C >= k.O ? "R" : "S";
                else tipo = hi < ap.Value ? "S" : (lo > ap.Value ? "R" : "P");
                // R-13 también en el premercado (14/10/2026): la que toca una del mismo tipo la estira; dentro, sin cambios
                Zona ya = null;
                foreach (var zz in Z) if (zz.Tipo == tipo && zz.Toca(lo, hi)) { ya = zz; break; }
                if (ya != null)
                {
                    if (lo < ya.Lo || hi > ya.Hi)
                    {
                        ya.Lo = Math.Min(ya.Lo, lo); ya.Hi = Math.Max(ya.Hi, hi); ya.Historia.Add(new Hist { J = i, Lo = ya.Lo, Hi = ya.Hi });
                    }
                    continue;
                }
                var z = new Zona(lo, hi, tipo, i, FloorDiv(Col(k), 100) + ":" + k.T.Substring(2, 2) + " pm", null);
                z.Pm = true;
                Z.Add(z);
            }
            return Z;
        }

        // ─────────────────────────────────────────────────── filtro zonas entre zonas
        private static bool Bloqueada(List<Zona> Z, double lo, double hi, double extremo, string tipo, out double? mid, out Banda banda)
        {
            mid = null; banda = null;
            var act = Z.Where(z => z.Activa).ToList();
            var arr = act.Where(z => z.Lo > hi).ToList();
            var aba = act.Where(z => z.Hi < lo).ToList();
            if (arr.Count == 0 || aba.Count == 0) return false;
            Zona za = arr[0]; foreach (var z in arr) if (z.Lo < za.Lo) za = z;      // zona de arriba
            Zona zb = aba[0]; foreach (var z in aba) if (z.Hi > zb.Hi) zb = z;      // zona de abajo
            banda = new Banda { A = zb.Hi, B = za.Lo, Zb = zb, Za = za };
            double m = (zb.Hi + za.Lo) / 2.0; mid = m;
            return tipo == "R" ? extremo > m : extremo < m;
        }

        private static bool EnBandaUsada(List<Banda> rangos, double lo, double hi)
        {
            if (rangos.Count == 0) return false;
            foreach (var r in rangos)
                if (hi > r.A + 1e-9 && lo < r.B - 1e-9) return true;
            return false;
        }

        private static bool BandaOcupada(List<Zona> Z, double lo, double hi)
        {
            var arr = Z.Where(z => z.Lo > hi + 1e-9).ToList();
            var aba = Z.Where(z => z.Hi < lo - 1e-9).ToList();
            if (arr.Count == 0 || aba.Count == 0) return false;
            Zona za = arr[0]; foreach (var z in arr) if (z.Lo < za.Lo) za = z;
            Zona zb = aba[0]; foreach (var z in aba) if (z.Hi > zb.Hi) zb = z;
            return Z.Any(z => z.Hi > zb.Hi + 1e-9 && z.Lo < za.Lo - 1e-9);
        }

        // ─────────────────────────────────────────────── el bloque (plan 3.50, 22/10/2026)
        // La apéndice (rompimiento con cuerpo sin consecución, R-11) es hija de la zona que se rompió y forman un
        // BLOQUE: se dibujan aparte, pero la vigencia se lleva con los bordes exteriores del bloque (rompimiento +
        // consecución por un borde y después por el otro, y mueren todas a la vez), y para entrar hay que romper el
        // borde exterior. La vigencia la lleva la zona raíz; las hijas copian su estado al final de cada vela.
        public static Zona Raiz(Zona z) { while (z.Madre != null) z = z.Madre; return z; }

        public static double[] Borde(Zona z)
        {
            var r = Raiz(z); double lo = r.Lo, hi = r.Hi;
            foreach (var m in r.Hijas) { if (m.Lo < lo) lo = m.Lo; if (m.Hi > hi) hi = m.Hi; }
            return new[] { lo, hi };
        }

        /// <summary>Los bordes exteriores del bloque en la vela i: solo las zonas ya nacidas y su geometría de entonces
        /// (la búsqueda de setups recorre el día entero DESPUÉS de la vigencia: sin esto miraría al futuro).</summary>
        public static double[] Borde(Zona z, int i)
        {
            var r = Raiz(z); double lo = double.MaxValue, hi = double.MinValue;
            var ms = new List<Zona> { r }; ms.AddRange(r.Hijas);
            foreach (var m in ms)
            {
                if (m.I > i) continue;
                var e = m.En(i); if (e[0] < lo) lo = e[0]; if (e[1] > hi) hi = e[1];
            }
            return new[] { lo, hi };
        }

        public static bool ConHijas(Zona z, int i) { return Raiz(z).Hijas.Any(h => h.I <= i); }

        private class EstadoBloque { public double Lo0, Hi0, ELo, EHi; public int NH; }

        /// <summary>Antes de la vigencia de la raíz de un bloque: sus bordes pasan a ser los del bloque.</summary>
        private static EstadoBloque BloqueEntrar(Zona z)
        {
            if (z.Hijas.Count == 0) return null;
            var st = new EstadoBloque { Lo0 = z.Lo, Hi0 = z.Hi, NH = z.Historia.Count };
            var bb = Borde(z); z.Lo = bb[0]; z.Hi = bb[1]; st.ELo = z.Lo; st.EHi = z.Hi;
            return st;
        }

        /// <summary>Después: la raíz recupera su geometría; si el bloque se estiró (R-10), se estira la zona del borde
        /// que se movió; y las hijas copian el estado del bloque.</summary>
        private static void BloqueSalir(Zona z, EstadoBloque st, int i)
        {
            if (st != null)
            {
                double nlo = z.Lo, nhi = z.Hi;
                z.Historia.RemoveRange(st.NH, z.Historia.Count - st.NH);
                z.Lo = st.Lo0; z.Hi = st.Hi0;
                var ms = new List<Zona> { z }; ms.AddRange(z.Hijas);
                if (nlo < st.ELo - 1e-9)
                {
                    Zona m = ms[0]; foreach (var x in ms) if (x.Lo < m.Lo) m = x;
                    m.Lo = nlo; m.Historia.Add(new Hist { J = i, Lo = m.Lo, Hi = m.Hi });
                }
                if (nhi > st.EHi + 1e-9)
                {
                    Zona m = ms[0]; foreach (var x in ms) if (x.Hi > m.Hi) m = x;
                    m.Hi = nhi; m.Historia.Add(new Hist { J = i, Lo = m.Lo, Hi = m.Hi });
                }
            }
            foreach (var h in z.Hijas) { h.Arriba = z.Arriba; h.Abajo = z.Abajo; h.Fin = z.Fin; }
        }

        private static Zona Anadir(List<Zona> Z, double lo, double hi, string tipo, int i, string origen, double extremo,
                                   int? iOrg, List<Banda> rangos, out string que, out double? mid, bool bloque, Vela vela)
        {
            Banda banda;
            bool blo = Bloqueada(Z, lo, hi, extremo, tipo, out mid, out banda);
            if (rangos != null)
            {
                foreach (var r in rangos)
                {
                    if (hi > r.A + 1e-9 && lo < r.B - 1e-9)
                    {
                        // salvo que ESTIRE la zona del borde de la banda, viva y sin traspasar (R-13; Kris, 27/10/2026)
                        bool estira = false;
                        foreach (var zz in new[] { r.Zb, r.Za })
                            if (zz != null && zz.Activa && zz.Tipo == tipo && zz.Toca(lo, hi) && !(Raiz(zz).Arriba || Raiz(zz).Abajo)) estira = true;
                        if (estira) continue;
                        que = "rango_usado"; return null;
                    }
                    if (hi <= r.A + 1e-9 && !r.Zb.Abajo) { que = "salida_sin_consecucion"; return null; }
                    if (lo >= r.B - 1e-9 && !r.Za.Arriba) { que = "salida_sin_consecucion"; return null; }
                }
                if (banda != null) rangos.Add(banda);
                else
                {
                    // el movimiento que cruza la banda y acaba estirando la zona del borde también gasta el turno,
                    // aunque su zona no quede dentro (Kris, 01/11/2026: el 8/10, la bajada de la 8:35 a la 8:44)
                    Zona mZb = null, mZa = null;
                    foreach (var z in Z)
                    {
                        if (!z.Activa) continue;
                        if (tipo == "S")
                        {
                            if (z.Tipo == tipo && z.Toca(lo, hi) && (mZb == null || z.Hi > mZb.Hi)) mZb = z;
                            if (z.Lo > hi && (mZa == null || z.Lo < mZa.Lo)) mZa = z;
                        }
                        else
                        {
                            if (z.Tipo == tipo && z.Toca(lo, hi) && (mZa == null || z.Lo < mZa.Lo)) mZa = z;
                            if (z.Hi < lo && (mZb == null || z.Hi > mZb.Hi)) mZb = z;
                        }
                    }
                    if (mZb != null && mZa != null && mZb.Hi < mZa.Lo)
                        rangos.Add(new Banda { A = mZb.Hi, B = mZa.Lo, Zb = mZb, Za = mZa });
                }
                if (BandaOcupada(Z, lo, hi)) { que = "banda_gastada"; return null; }
            }
            foreach (var z in Z)
            {
                if (z.Fin != null || z.Pend == null || z.I > i) continue;
                if (z.Pend.Dir == "abajo" && extremo < z.Lo - 1e-9) { que = "sin_consecucion"; mid = null; return null; }
                if (z.Pend.Dir == "arriba" && extremo > z.Hi + 1e-9) { que = "sin_consecucion"; mid = null; return null; }
            }
            // la consecución que llega en ESTA vela pero después de la vuelta todavía no ha llegado: blanca = primero
            // el máximo, azul = primero el mínimo (Kris, 02/11/2026: el 12/10, no hay soporte en la 9:06)
            if (vela != null)
                foreach (var z in Z)
                {
                    if (z.ConsecEnI == null || z.ConsecEnI.Value != i) continue;
                    if (z.ConsecEnDir == "abajo" && tipo == "S" && vela.C < vela.O && extremo < z.Lo - 1e-9) { que = "sin_consecucion"; mid = null; return null; }
                    if (z.ConsecEnDir == "arriba" && tipo == "R" && vela.C >= vela.O && extremo > z.Hi + 1e-9) { que = "sin_consecucion"; mid = null; return null; }
                }
            if (blo) { que = "bloqueada50"; return null; }
            // una zona viva ocupa su franja: la candidata nace recortada en su borde; si queda entera dentro,
            // no se marca (Kris, 01/11/2026)
            foreach (var z in Z)
                if (z.Activa && z.Tipo != tipo && z.Toca(lo, hi))
                {
                    if (tipo == "R") lo = Math.Max(lo, z.Hi);
                    else hi = Math.Min(hi, z.Lo);
                    if (hi - lo < 1e-9) { que = "solapa"; mid = null; return null; }
                }
            if (bloque)
            {
                // si toca varias: primero se recorta contra las traspasadas y después, si toca una viva sin
                // traspasar, se estira esa; dos zonas nunca se montan (Kris, 27/10/2026)
                foreach (var z in Z)
                    if (z.Activa && z.Tipo == tipo && z.Toca(lo, hi) && (Raiz(z).Arriba || Raiz(z).Abajo))
                    {
                        var bb = Borde(z);
                        if (tipo == "R") lo = Math.Max(lo, bb[1]);
                        else hi = Math.Min(hi, bb[0]);
                        if (hi - lo < 1e-9) { que = "dentro"; mid = null; return null; }
                    }
                foreach (var z in Z)
                    if (z.Activa && z.Tipo == tipo && z.Toca(lo, hi) && !(Raiz(z).Arriba || Raiz(z).Abajo))
                    {
                        if (tipo == "R") z.Hi = Math.Max(z.Hi, hi);
                        else z.Lo = Math.Min(z.Lo, lo);
                        z.Historia.Add(new Hist { J = i, Lo = z.Lo, Hi = z.Hi });
                        que = "estirada"; mid = null; return z;
                    }
            }
            foreach (var z in Z)
                if (z.Activa && z.Tipo == tipo && z.Toca(lo, hi))
                {
                    if (bloque && (Raiz(z).Arriba || Raiz(z).Abajo))
                    {
                        // Plan 3.50 (22/10/2026, R-13): la zona que toca ya fue traspasada: la nueva es una zona NORMAL e
                        // independiente. No la estira: nace aparte, recortada en su borde. Si queda dentro, nada.
                        var bb = Borde(z);
                        if (tipo == "R") lo = Math.Max(lo, bb[1]);
                        else hi = Math.Min(hi, bb[0]);
                        if (hi - lo < 1e-9) { que = "dentro"; mid = null; return null; }
                        var na = new Zona(lo, hi, tipo, i, origen, iOrg); Z.Add(na);
                        que = "aparte"; mid = null; return na;
                    }
                    if (tipo == "R") z.Hi = Math.Max(z.Hi, hi);
                    else z.Lo = Math.Min(z.Lo, lo);
                    z.Historia.Add(new Hist { J = i, Lo = z.Lo, Hi = z.Hi });
                    que = "estirada"; mid = null; return z;
                }
            var nz = new Zona(lo, hi, tipo, i, origen, iOrg); Z.Add(nz);
            que = "nueva"; mid = null; return nz;
        }

        // ─────────────────────────────────────────────────────────── recorrido
        public Resultado LeerSesion(List<Vela> V, string dia, int minimo)
        {
            var D = V.Where(k => k.D == dia).ToList();
            if (D.Count == 0) return null;
            var Z = ZonasPremercado(D);
            int ini0 = AperturaUtc(dia), finV = CierreUtc(dia);
            var S = new List<int>();
            for (int i = 0; i < D.Count; i++) if (ini0 <= Hm(D[i]) && Hm(D[i]) <= finV) S.Add(i);
            if (S.Count < minimo) return null;
            int b = S[0];
            var bse = D[b];
            bool bloque = int.Parse(dia, CultureInfo.InvariantCulture) >= P.BloqueDesde;   // plan 3.50 (22/10/2026)
            bool alc = bse.C > bse.O;
            int? decide = null;
            if (bse.C == bse.O)
            {
                foreach (int j in S.Skip(1))
                {
                    var kj = D[j]; bool up = kj.H > bse.H, dn = kj.L < bse.L;
                    if (!(up || dn)) continue;
                    if (up && dn)
                    {
                        if (kj.C == kj.O)
                            return new Resultado { Error = "vela base sin cuerpo y la que la supera por los dos lados tampoco tiene cuerpo" };
                        alc = kj.C < kj.O;
                    }
                    else alc = up;
                    decide = j; break;
                }
                if (decide == null)
                    return new Resultado { Error = "vela base sin cuerpo y ninguna vela de la ventana sale de su rango" };
            }

            Zona zPend = null;
            var rangos = new List<Banda>();
            var log = new List<string>();
            log.Add(FloorDiv(Col(bse), 100).ToString("00") + ":" + bse.T.Substring(2, 2) + " vela base " + (alc ? "ALCISTA" : "BAJISTA")
                    + " (abre " + F2(bse.O) + " cierra " + F2(bse.C) + ")"
                    + (decide != null ? " · sin cuerpo: decide la de " + FloorDiv(Col(D[decide.Value]), 100) + ":" + D[decide.Value].T.Substring(2, 2) : ""));

            string estado = "corrida";
            int ext = b;
            int rExt = -1;
            var retros = new List<Retro>();
            var piv = new List<Vertice> { new Vertice { I = b, Precio = alc ? D[b].L : D[b].H, Confirma = b } };

            int fin = S[S.Count - 1];
            for (int i = b; i <= fin; i++)
            {
                var k = D[i];
                // vigencia, en cada vela. Por índice: una zona apéndice que nace aquí se recorre en esta misma vela (como en Python)
                for (int zi = 0; zi < Z.Count; zi++)
                {
                    var z = Z[zi];
                    if (z.Fin != null || z.I > i) continue;
                    if (z.Madre != null) continue;          // zona de un bloque: su vigencia la lleva la raíz
                    var blq = BloqueEntrar(z);
                    bool resuelto = false;
                    if (z.Pend != null)
                    {
                        string d = z.Pend.Dir; int ir = z.Pend.I; double ex = z.Pend.Ex; bool hecho = z.Pend.Hecho;
                        if (d == "arriba" ? k.H > ex : k.L < ex)
                        {
                            if (d == "arriba") z.Arriba = true; else z.Abajo = true;
                            z.Pend = null; resuelto = true; z.ConsecEnI = i; z.ConsecEnDir = d;
                            if (z.Tipo == "P")
                            {
                                z.Tipo = d == "arriba" ? "S" : "R";
                                z.Arriba = d == "arriba"; z.Abajo = d == "abajo"; z.IPapel = i;   // plan 3.48: la salida es su primer traspaso
                                log.Add(Hh(k) + " la zona de premercado " + F2(z.Lo) + "-" + F2(z.Hi) + " sale " + d + ": queda como "
                                        + (z.Tipo == "S" ? "soporte" : "resistencia"));
                            }
                        }
                        else if (!hecho && i - ir >= P.Plazo)
                        {
                            var kr = D[ir];
                            bool estiraOk = (z.Tipo == "R" && d == "arriba") || (z.Tipo == "S" && d == "abajo");
                            bool estirada = false, apNacio = false;
                            if (d == "abajo")
                            {
                                bool cuerpo = kr.C < z.Lo;
                                double a = kr.L, bb = Math.Min(kr.O, kr.C);
                                if (cuerpo && !EnBandaUsada(rangos, a, bb) && !Ya(Z, "S", a, bb))
                                {
                                    var ap = new Zona(a, bb, "S", i, FloorDiv(Col(kr), 100) + ":" + kr.T.Substring(2, 2) + " ap", ir);
                                    Z.Add(ap);
                                    if (bloque) { ap.Madre = z; z.Hijas.Add(ap); apNacio = true; }   // plan 3.50: forman bloque
                                    log.Add(Hh(k) + " plazo vencido → ZONA APÉNDICE S " + F2(ap.Lo) + "-" + F2(ap.Hi) + " sobre " + Hh(kr));
                                }
                                else if (!cuerpo && estiraOk)
                                {
                                    z.Lo = Math.Min(z.Lo, kr.L); z.Historia.Add(new Hist { J = i, Lo = z.Lo, Hi = z.Hi }); estirada = true;
                                    log.Add(Hh(k) + " plazo vencido → se ESTIRA la zona a " + F2(z.Lo) + "-" + F2(z.Hi));
                                }
                            }
                            else
                            {
                                bool cuerpo = kr.C > z.Hi;
                                double a = Math.Max(kr.O, kr.C), bb = kr.H;
                                if (cuerpo && !EnBandaUsada(rangos, a, bb) && !Ya(Z, "R", a, bb))
                                {
                                    var ap = new Zona(a, bb, "R", i, FloorDiv(Col(kr), 100) + ":" + kr.T.Substring(2, 2) + " ap", ir);
                                    Z.Add(ap);
                                    if (bloque) { ap.Madre = z; z.Hijas.Add(ap); apNacio = true; }   // plan 3.50: forman bloque
                                    log.Add(Hh(k) + " plazo vencido → ZONA APÉNDICE R " + F2(ap.Lo) + "-" + F2(ap.Hi) + " sobre " + Hh(kr));
                                }
                                else if (!cuerpo && estiraOk)
                                {
                                    z.Hi = Math.Max(z.Hi, kr.H); z.Historia.Add(new Hist { J = i, Lo = z.Lo, Hi = z.Hi }); estirada = true;
                                    log.Add(Hh(k) + " plazo vencido → se ESTIRA la zona a " + F2(z.Lo) + "-" + F2(z.Hi));
                                }
                            }
                            // Con la apéndice el rompimiento sigue pendiente (R-20); si la zona se estira, se CIERRA:
                            // hace falta un rompimiento nuevo de su borde nuevo con su propia consecución (plan 3.45, R-10)
                            // Plan 3.50 (22/10/2026): con la apéndice en bloque también se CIERRA: para romper el bloque hace
                            // falta un rompimiento nuevo de su borde exterior, con su propia consecución.
                            z.Pend = (estirada || apNacio) ? null : new Pend { Dir = d, I = ir, Ex = ex, Hecho = true };
                            if (estirada || apNacio) z.Cierres.Add(i);   // el registro de setups también lo cierra (15/10/2026)
                        }
                    }
                    if (z.Tipo == "P" && z.Pend != null && !resuelto)
                    {
                        var p2 = z.Pend2;
                        if (p2 != null && p2.I < i && (p2.Dir == "arriba" ? k.H > p2.Ex : k.L < p2.Ex))
                        {
                            z.Tipo = p2.Dir == "arriba" ? "S" : "R";
                            z.Arriba = p2.Dir == "arriba"; z.Abajo = p2.Dir == "abajo"; z.IPapel = i; z.Pend2 = null;   // plan 3.48
                            log.Add(Hh(k) + " la zona de premercado " + F2(z.Lo) + "-" + F2(z.Hi) + " sale " + p2.Dir + ": queda como "
                                    + (z.Tipo == "S" ? "soporte" : "resistencia"));
                        }
                        else if (p2 == null)
                        {
                            if (z.Pend.Dir == "arriba" && k.L < z.Lo) z.Pend2 = new Pend { Dir = "abajo", I = i, Ex = k.L };
                            else if (z.Pend.Dir == "abajo" && k.H > z.Hi) z.Pend2 = new Pend { Dir = "arriba", I = i, Ex = k.H };
                        }
                    }
                    if (z.Pend == null && !resuelto)
                    {
                        if (z.Tipo == "P")
                        {
                            if (k.H > z.Hi) z.Pend = new Pend { Dir = "arriba", I = i, Ex = k.H };
                            else if (k.L < z.Lo) z.Pend = new Pend { Dir = "abajo", I = i, Ex = k.L };
                        }
                        else if (z.Tipo == "R")
                        {
                            if (!z.Arriba && k.H > z.Hi) z.Pend = new Pend { Dir = "arriba", I = i, Ex = k.H };
                            else if (z.Arriba && !z.Abajo && k.L < z.Lo) z.Pend = new Pend { Dir = "abajo", I = i, Ex = k.L };
                        }
                        else
                        {
                            if (!z.Abajo && k.L < z.Lo) z.Pend = new Pend { Dir = "abajo", I = i, Ex = k.L };
                            else if (z.Abajo && !z.Arriba && k.H > z.Hi) z.Pend = new Pend { Dir = "arriba", I = i, Ex = k.H };
                        }
                    }
                    if (z.Arriba && z.Abajo) z.Fin = i;
                    BloqueSalir(z, blq, i);
                }
                if (i == b) continue;                              // la vela base solo cuenta para la vigencia
                var p = D[i - 1];
                // Plan 3.49 (21/10/2026, R-05/R-06): una vela que pasa de los dos extremos de la anterior
                // puede cerrar un movimiento y abrir el siguiente. Tras la primera vuelta, si su color dice
                // que el otro extremo llego DESPUES, la misma vela se vuelve a leer en el estado nuevo (la
                // segunda vuelta). Azul (o sin cuerpo) = primero el minimo; blanca = primero el maximo.
                // Caso de origen: 21/10/2026, vela 8:40. Solo desde VUELTA_EN_VELA_DESDE.
                bool dosVueltas = int.Parse(dia, CultureInfo.InvariantCulture) >= P.VueltaEnVelaDesde && k.H > p.H && k.L < p.L;
                bool minPrimero = k.C >= k.O;
                bool segunda = false;
                var nacidas = new List<Zona>();               // zonas que nacen en la primera vuelta de esta vela
                while (true)
                {
                    if (estado == "corrida")
                    {
                        bool muere = alc ? k.L < p.L : k.H > p.H;
                        bool nuevoExt = alc ? k.H > D[ext].H : k.L < D[ext].L;
                        if (nuevoExt && !muere) ext = i;
                        else if (nuevoExt && muere)
                        {
                            bool extremoPrimero = alc ? k.C < k.O : k.C >= k.O;
                            if (extremoPrimero) ext = i;
                        }
                        if (!muere) break;
                        if (zPend != null)
                        {
                            zPend.Ref = alc ? D[ext].H : D[ext].L;
                            zPend.RFin = Math.Max(ext, i - 1);
                            zPend = null;
                        }
                        var kx = D[ext];
                        double[] lh; string tipo; double extremo;
                        if (alc) { lh = ZRes(kx); tipo = "R"; extremo = kx.H; }
                        else     { lh = ZSop(kx); tipo = "S"; extremo = kx.L; }
                        string que; double? mid;
                        var z = Anadir(Z, lh[0], lh[1], tipo, i, Hh(kx), extremo, ext, rangos, out que, out mid, bloque, k);
                        log.Add(Hh(k) + " muere corrida → zona " + tipo + " " + F2(lh[0]) + "-" + F2(lh[1]) + " sobre " + Hh(kx) + " [" + que
                                + (mid.HasValue ? " mitad " + F3(mid.Value) : "") + "]");
                        if (z != null && (que == "nueva" || que == "aparte") && z.Tipo == tipo)
                        {
                            z.DeCorrida = true; z.Dir = alc ? 1 : -1;
                            z.RIni = i; z.RFin = null;
                        }
                        else z = null;
                        if (z != null && !segunda) nacidas.Add(z);
                        zPend = z;
                        piv.Add(new Vertice { I = ext, Precio = alc ? D[ext].H : D[ext].L, Confirma = i });
                        estado = "retro"; rExt = i;
                        // segunda vuelta: el retroceso que acaba de nacer termina en esta misma vela si
                        // despues paso del otro extremo de la anterior (alcista: azul, primero el minimo)
                        if (dosVueltas && !segunda && minPrimero == alc) { segunda = true; continue; }
                        break;
                    }
                    else
                    {
                        bool confirma = alc ? k.H > p.H : k.L < p.L;
                        bool hunde = alc ? k.L < D[rExt].L : k.H > D[rExt].H;
                        if (hunde && !confirma) rExt = i;
                        else if (hunde && confirma)
                        {
                            bool extremoPrimero = alc ? k.C >= k.O : k.C < k.O;
                            if (extremoPrimero) rExt = i;
                        }
                        if (!confirma) break;
                        var kx = D[rExt];
                        double[] lh; string tipo; double extremo;
                        if (alc) { lh = ZSop(kx); tipo = "S"; extremo = kx.L; }
                        else     { lh = ZRes(kx); tipo = "R"; extremo = kx.H; }
                        string que; double? mid;
                        var z = Anadir(Z, lh[0], lh[1], tipo, i, Hh(kx), extremo, rExt, rangos, out que, out mid, bloque, k);
                        log.Add(Hh(k) + " confirma retroceso → zona " + tipo + " " + F2(lh[0]) + "-" + F2(lh[1]) + " sobre " + Hh(kx) + " [" + que
                                + (mid.HasValue ? " mitad " + F3(mid.Value) : "") + "]");
                        double refActual = alc ? kx.L : kx.H;
                        retros.Add(new Retro { I = i, Ref = refActual });
                        if (zPend != null) { zPend.Ref = refActual; zPend.RFin = Math.Max(rExt, i - 1); zPend = null; }
                        if (z != null && (que == "nueva" || que == "aparte") && z.Tipo == tipo)
                        {
                            z.DeCorrida = true; z.Dir = alc ? -1 : 1;
                            z.RIni = i; z.RFin = null;
                            zPend = z;
                            if (!segunda) nacidas.Add(z);
                        }
                        piv.Add(new Vertice { I = rExt, Precio = alc ? D[rExt].L : D[rExt].H, Confirma = i });
                        estado = "corrida"; ext = i;
                        // segunda vuelta: la corrida que acaba de nacer muere en esta misma vela si despues
                        // paso del otro extremo de la anterior (alcista: blanca, primero el maximo)
                        if (dosVueltas && !segunda && minPrimero != alc) { segunda = true; continue; }
                        break;
                    }
                }
                // una zona que nace en la primera vuelta puede quedar rota por el extremo que la vela hace DESPUÉS: la
                // vigencia de esta vela ya se miró antes de que existiera (Kris, 02/12/2026: el soporte de la 9:39)
                if (segunda)
                {
                    double x = minPrimero ? k.H : k.L;     // el extremo que llegó después de la primera vuelta
                    foreach (var z in nacidas)
                    {
                        if (z.Fin != null || z.Pend != null || z.Madre != null) continue;
                        if (minPrimero)
                        {
                            if (((z.Tipo == "R" && !z.Arriba) || (z.Tipo == "S" && z.Abajo && !z.Arriba)) && x > z.Hi)
                                z.Pend = new Pend { Dir = "arriba", I = i, Ex = x, Hecho = false };
                        }
                        else if (((z.Tipo == "S" && !z.Abajo) || (z.Tipo == "R" && z.Arriba && !z.Abajo)) && x < z.Lo)
                            z.Pend = new Pend { Dir = "abajo", I = i, Ex = x, Hecho = false };
                    }
                }
            }

            if (estado == "corrida") piv.Add(new Vertice { I = ext, Precio = alc ? D[ext].H : D[ext].L, Confirma = -1 });
            else piv.Add(new Vertice { I = rExt, Precio = alc ? D[rExt].L : D[rExt].H, Confirma = -1 });
            return new Resultado { D = D, Z = Z, Alc = alc, Log = log, B = b, Fin = fin, Retros = retros, Piv = piv, FinV = finV };
        }

        private static bool Ya(List<Zona> Z, string t, double a, double b)
        {
            return Z.Any(zz => zz.Fin == null && zz.Tipo == t && Math.Abs(zz.Lo - a) < 1e-9 && Math.Abs(zz.Hi - b) < 1e-9);
        }

        // ─────────────────────────────────────────────────────────── setups
        private static Zona Libre(List<Zona> Z, int i, double a, double b)
        {
            double lo = Math.Min(a, b), hi = Math.Max(a, b);
            foreach (var z in Z)
            {
                if (z.I > i) continue;
                if (z.Fin != null && z.Fin <= i) continue;
                var e = z.En(i);
                if (e[1] > lo && e[0] < hi) return z;
            }
            return null;
        }

        /// <summary>_evaluar de lector.py. Devuelve la orden o null; motivo, objetivo (null si la estructura
        /// es inválida antes de medirlo) y riesgo.</summary>
        private Orden Evaluar(List<Zona> Z, int i, string tipo, int nd, double e, double st, out string motivo, out double? t, out double r)
        {
            if (nd > 0 ? st >= e : st <= e)
            {
                motivo = "stop al lado equivocado de la entrada (estructura inválida)"; t = null; r = 0.0; return null;
            }
            r = Math.Abs(e - st); t = e + r * nd;
            if (r < P.Tick * 2) { motivo = "riesgo de " + F2(r) + " pts — estructura inválida"; return null; }
            var zb = Libre(Z, i, e, t.Value);
            var m = new List<string>();
            if (r > P.StopMax) m.Add("riesgo " + F2(r) + " pts (el máximo son " + P.StopMax.ToString("0.##", CultureInfo.InvariantCulture) + ")");
            if (zb != null) m.Add("el objetivo choca con " + zb);
            if (m.Count > 0) { motivo = string.Join(" · ", m); return null; }
            motivo = null;
            return new Orden { Tipo = tipo, Dir = nd, E = e, S = st, T = t.Value, R = r, I = i };
        }

        private const string SIN_ZONA = "no hay zona a la que ir: ninguna zona activa más allá del objetivo, camino libre (plan 3.47)";

        /// <summary>R-26 paso 6, plan 3.47: la zona activa entera más allá del objetivo, en la dirección del reingreso
        /// (la más cercana), o null: camino libre, no hay reingreso. _zona_a_testear de lector.py.</summary>
        private static Zona ZonaATestear(List<Zona> Z, int i, double t, int nd)
        {
            Zona mejor = null;
            foreach (var z in Z)
            {
                if (z.I > i) continue;
                if (z.Fin != null && z.Fin <= i) continue;
                if (z.Pm) continue;   // plan 3.52 (29/10/2026): solo zonas nacidas desde la apertura
                var g = z.En(i);
                if (nd < 0 ? g[1] <= t : g[0] >= t)
                    if (mejor == null || (nd < 0 ? g[1] > mejor.En(i)[1] : g[0] < mejor.En(i)[0])) mejor = z;
            }
            return mejor;
        }

        /// <summary>Plan 3.62 (16/11/2026, Kris, R-32): el stop de TODO reingreso (formas a, b y c) va en el extremo del
        /// último retroceso antes del rompimiento. nd&gt;0: el último mínimo de giro del zigzag ya confirmado en la vela i;
        /// nd&lt;0: el último máximo. El extremo desde ese giro hasta la vela i. null sin ningún giro confirmado.
        /// _ultimo_retroceso de lector.py.</summary>
        private static double? UltimoRetroceso(Resultado res, int i, int nd)
        {
            var D = res.D; var piv = res.Piv; int? jOk = null;
            for (int n = 0; n < piv.Count; n++)
            {
                int c = piv[n].Confirma, j = piv[n].I; double p = piv[n].Precio;
                if (c < 0 || c > i || j > i) continue;
                var vec = new List<double>();
                if (n - 1 >= 0) vec.Add(piv[n - 1].Precio);
                if (n + 1 < piv.Count) vec.Add(piv[n + 1].Precio);
                if (vec.Count == 0) continue;
                bool esMin = vec.All(v => p <= v);
                if (esMin == (nd > 0)) jOk = j;
            }
            if (jOk == null) return null;
            double st = nd > 0 ? double.MaxValue : double.MinValue;
            for (int x = jOk.Value; x <= i; x++) st = nd > 0 ? Math.Min(st, D[x].L) : Math.Max(st, D[x].H);
            return st;
        }

        /// <summary>R-41: el punto de referencia vivo que estorba el objetivo de un reingreso, o null.</summary>
        private static double? PuntoDeReferencia(Resultado res, int i, double e, double t, int nd)
        {
            var D = res.D; double? mejor = null;
            foreach (var v in res.Piv)
            {
                int j = v.I; double p = v.Precio;
                if (j >= i) continue;
                if (nd < 0)
                {
                    if (Math.Abs(p - D[j].L) > 1e-9) continue;
                    if (!(t < p && p < e)) continue;
                    bool roto = false; for (int m = j + 1; m <= i; m++) if (D[m].C < p) { roto = true; break; }
                    if (roto) continue;
                    mejor = mejor == null ? p : Math.Max(mejor.Value, p);
                }
                else
                {
                    if (Math.Abs(p - D[j].H) > 1e-9) continue;
                    if (!(e < p && p < t)) continue;
                    bool roto = false; for (int m = j + 1; m <= i; m++) if (D[m].C > p) { roto = true; break; }
                    if (roto) continue;
                    mejor = mejor == null ? p : Math.Min(mejor.Value, p);
                }
            }
            return mejor;
        }

        /// <summary>R-40 · Corrida fluida: la clase Fluidez de lector.py.</summary>
        private class Fluidez
        {
            private class Estado { public string Que; public double? Barrera; }
            private class Rota { public int I; public double Ext; public int Consec; }   // Consec: 0 False · 1 True · -1 None

            private readonly MotorChaumer m;
            private readonly List<Vela> D; private readonly List<Zona> Z; private readonly List<Vertice> piv;
            private Dictionary<int, Estado> estado;
            private readonly Dictionary<Zona, string> veto = new Dictionary<Zona, string>();
            private readonly Dictionary<Zona, Rota> rota = new Dictionary<Zona, Rota>();
            private Dictionary<int, double?> iri = new Dictionary<int, double?> { { 1, null }, { -1, null } };
            private readonly Dictionary<Zona, int> info = new Dictionary<Zona, int>();
            private Apertura apertura;
            private class Apertura { public int D; public double Ini, Ext; }

            private int? Pconf(int n) { var c = piv[n].Confirma; return c < 0 ? (int?)null : c; }

            public Fluidez(MotorChaumer motor, Resultado res)
            {
                m = motor; D = res.D; Z = res.Z; piv = res.Piv;
                int d0 = res.Alc ? 1 : -1;
                estado = new Dictionary<int, Estado> { { d0, new Estado { Que = "libre" } }, { -d0, new Estado { Que = "espera" } } };
                foreach (var z in Z)
                {
                    if (!z.DeCorrida) continue;
                    for (int n = 1; n < piv.Count; n++)
                    {
                        int j = piv[n].I; double p = piv[n].Precio;
                        bool sube = p > piv[n - 1].Precio;
                        if (j == z.IOrg && (sube ? 1 : -1) == z.Dir) { info[z] = n; break; }
                    }
                }
                apertura = null;
                if (piv.Count > 1 && !info.Values.Contains(1))
                    apertura = new Apertura { D = d0, Ini = piv[0].Precio, Ext = piv[1].Precio };
            }

            private static double Lejano(Zona z, int i) { var e = z.En(i); return z.Dir > 0 ? e[1] : e[0]; }

            private void Segundo(int d, double barrera)
            {
                var e = estado[d];
                if (e.Que == "segundo" && e.Barrera != null)
                    barrera = d > 0 ? Math.Max(e.Barrera.Value, barrera) : Math.Min(e.Barrera.Value, barrera);
                estado[d] = new Estado { Que = "segundo", Barrera = barrera };
            }

            private static string Sentido(int d) { return d == 1 ? "alcista" : "bajista"; }

            /// <summary>Pone al día el estado con la vela i. Va ANTES de mirar rompimientos en esa vela.</summary>
            public void Vela_(int i, List<string> ev)
            {
                var k = D[i];
                var ap = apertura;
                if (ap != null)
                {
                    int? fin = piv.Count > 2 ? Pconf(2) : null;
                    if (fin != null && i > fin) apertura = null;
                    else if (ap.D > 0 ? k.L < ap.Ini : k.H > ap.Ini)
                    {
                        var dentro = Z.Where(z => z.I <= i && z.En(i)[0] - 1e-9 <= ap.Ext && ap.Ext <= z.En(i)[1] + 1e-9).ToList();
                        double barrera;
                        if (ap.D > 0) barrera = dentro.Select(z => z.En(i)[1]).Concat(new[] { ap.Ext }).Max();
                        else          barrera = dentro.Select(z => z.En(i)[0]).Concat(new[] { ap.Ext }).Min();
                        Segundo(ap.D, barrera); apertura = null;
                        ev.Add(Hh(k) + "  se pierde la fluidez " + Sentido(ap.D) + ": el retroceso se pasa de la corrida "
                               + "de la apertura; se espera un IRI entero más allá de " + F2(barrera) + " (R-40)");
                    }
                }
                foreach (var z in Z)
                {
                    int n;
                    if (!info.TryGetValue(z, out n) || z.I > i || (z.Fin != null && z.Fin < i)) continue;
                    int d = z.Dir; var lohi = z.En(i); double lo = lohi[0], hi = lohi[1];
                    Rota r; rota.TryGetValue(z, out r);
                    // A · el retroceso se pasa
                    if (!veto.ContainsKey(z) && r == null)
                    {
                        double ini = piv[n - 1].Precio;
                        if (d > 0 ? k.L < ini : k.H > ini)
                        {
                            veto[z] = "el retroceso se pasó de su corrida";
                            Segundo(d, Lejano(z, i));
                            ev.Add(Hh(k) + "  se pierde la fluidez " + Sentido(d) + ": el retroceso se pasa de la corrida de " + z + " (R-40)");
                            continue;
                        }
                    }
                    // rompimiento en su sentido (la mecha basta) y su consecución
                    if (r == null)
                    {
                        if (d > 0 ? k.H > hi + m.P.Tick / 2 : k.L < lo - m.P.Tick / 2)
                        {
                            rota[z] = new Rota { I = i, Ext = d > 0 ? k.H : k.L, Consec = 0 };
                            // Plan 3.53 (29/10/2026): si el movimiento contrario volvió a tocar el arranque de esa corrida,
                            // era su retroceso: romper su zona no es IRI y el primer IRI sigue pendiente
                            double ini0 = piv[n - 1].Precio; bool tocado = false;
                            for (int j = z.IOrg + 1; j < i; j++) if (d > 0 ? D[j].L <= ini0 : D[j].H >= ini0) { tocado = true; break; }
                            if (estado[d].Que == "espera" && tocado)
                            {
                                if (!veto.ContainsKey(z)) veto[z] = "era el retroceso del movimiento contrario: no cuenta como IRI";
                            }
                            else if (estado[d].Que == "espera")
                            {
                                if (!veto.ContainsKey(z))
                                    veto[z] = "es el primer IRI en este sentido tras un movimiento contrario: se espera un segundo IRI";
                                Segundo(d, Lejano(z, i));
                            }
                        }
                        else if (n + 2 < piv.Count && Pconf(n + 2) == i)
                        {
                            // B · la corrida siguiente termina sin romperla
                            if (!veto.ContainsKey(z))
                            {
                                veto[z] = "la corrida siguiente no la rompió";
                                Segundo(d, Lejano(z, i));
                                ev.Add(Hh(k) + "  se pierde la fluidez " + Sentido(d) + ": la corrida siguiente no rompe " + z + " (R-40)");
                            }
                        }
                        continue;
                    }
                    if (r.Consec != 0 || r.I >= i) continue;
                    if (d > 0 ? k.H > r.Ext : k.L < r.Ext)
                    {
                        r.Consec = 1;
                        string v;
                        if (!veto.TryGetValue(z, out v) || v.StartsWith("es el primer IRI", StringComparison.Ordinal))
                        {
                            iri[d] = piv[n - 1].Precio;
                            if (estado[-d].Que == "libre") estado[-d] = new Estado { Que = "espera" };
                        }
                    }
                    else if (i - r.I >= m.P.Plazo)
                    {
                        // B · la rompió sin consecución
                        r.Consec = -1;
                        veto[z] = "la rompió sin consecución y se devolvió";
                        Segundo(d, Lejano(z, i));
                        ev.Add(Hh(k) + "  se pierde la fluidez " + Sentido(d) + ": " + z + " rota sin consecución (R-40)");
                    }
                }
                // D · mercado mixto
                foreach (int d in new[] { 1, -1 })
                {
                    double? ini = iri[d];
                    if (ini == null || !(d > 0 ? k.L < ini.Value : k.H > ini.Value)) continue;
                    var vistas = Z.Where(z => z.I <= i).ToList();
                    if (vistas.Count == 0) continue;
                    iri = new Dictionary<int, double?> { { 1, null }, { -1, null } };
                    double arriba = vistas.Max(z => z.En(i)[1]), abajo = vistas.Min(z => z.En(i)[0]);
                    estado = new Dictionary<int, Estado> { { 1, new Estado { Que = "segundo", Barrera = arriba } },
                                                           { -1, new Estado { Que = "segundo", Barrera = abajo } } };
                    ev.Add(Hh(k) + "  mercado mixto: pasa del inicio del IRI " + Sentido(d) + " (" + F2(ini.Value) + "); "
                           + "se espera un IRI por fuera de " + F2(abajo) + " – " + F2(arriba) + " (R-40)");
                    break;
                }
            }

            /// <summary>null si el rompimiento de z en su sentido se opera; si no, el motivo.</summary>
            public string Permiso(Zona z, int i)
            {
                if (!info.ContainsKey(z)) return "la zona no sale de una corrida del zigzag";
                string v; if (veto.TryGetValue(z, out v)) return v;
                int d = z.Dir; var e = estado[d];
                if (e.Que == "segundo" && e.Barrera != null)
                {
                    var lohi = z.En(i);
                    if (!(d > 0 ? lohi[0] > e.Barrera.Value : lohi[1] < e.Barrera.Value))
                        return "rompimiento directo: la zona no queda entera más allá de " + F2(e.Barrera.Value);
                }
                estado[d] = new Estado { Que = "libre" };
                return null;
            }
        }

        private Orden Colocar(Orden o, string tag, List<string> ev, Vela k)
        {
            int? T = Noticia(Minutos(k), P.VentanaNoticia);
            if (T == null) ev.Add(tag + "  ✓ orden enviada");
            else
            {
                o.Pausa = T;
                ev.Add(tag + "  ✓ setup válido · la orden se aplaza: ventana de la noticia roja de las " + HhMm(T.Value) + " (R-35)");
            }
            return o;
        }

        /// <summary>Plan 3.64 (18/11/2026, Kris, R-32): el rompimiento cuyo stop no cabía, con el stop en el extremo del
        /// retroceso nuevo (de p.Ini a la vela i); la entrada no cambia. tipo null: no hay setup que mirar.
        /// _eval_retro de lector.py.</summary>
        private Orden EvalRetro(Resultado res, Pendiente p, int i, out string motivo, out double st, out double? t, out double r, out string tipo)
        {
            var D = res.D; var Z = res.Z; int nd = p.Nd; double e = p.E;
            st = nd > 0 ? double.MaxValue : double.MinValue;
            for (int x = p.Ini.Value; x <= i; x++) st = nd > 0 ? Math.Min(st, D[x].L) : Math.Max(st, D[x].H);
            tipo = "Reingreso"; motivo = null; t = null; r = 0;
            if (p.Clase == "romp" && ZonaATestear(Z, i, e + Math.Abs(e - st) * nd, nd) == null)
            {
                if (p.Fed || !p.Perm) { tipo = null; return null; }
                tipo = "Continuación";
            }
            var o = Evaluar(Z, i, tipo, nd, e, st, out motivo, out t, out r);
            if (o != null && tipo == "Reingreso")
            {
                var pr = PuntoDeReferencia(res, i, e, t.Value, nd);
                if (pr != null) { o = null; motivo = "el objetivo pasa del punto de referencia " + F2(pr.Value); }
                else if (ZonaATestear(Z, i, t.Value, nd) == null) { o = null; motivo = SIN_ZONA; }
            }
            return o;
        }

        /// <summary>Plan 3.64: la orden que salió de un retroceso nuevo no se cancela porque el precio pase su stop: el
        /// stop va con el retroceso. Se cancela solo si con el stop nuevo ya no cumple. _sigue_retro de lector.py.</summary>
        private bool SigueRetro(Resultado res, Orden o, int i, Vela k, List<string> ev)
        {
            string m2; double st2; double? t2; double r2; string tp2;
            var o2 = EvalRetro(res, o.Retro, i, out m2, out st2, out t2, out r2, out tp2);
            if (o2 == null)
            {
                ev.Add(Hh(k) + "  orden cancelada — el retroceso sigue hasta " + F2(st2) + " y ya no cumple: " + (m2 ?? "sin zona a la que ir"));
                return false;
            }
            o.S = st2; o.T = t2.Value; o.R = r2;
            ev.Add(Hh(k) + "  el retroceso sigue: el stop pasa a " + F2(st2) + " · objetivo " + F2(t2.Value) + " · riesgo " + F2(r2));
            return true;
        }

        public void DetectarSetups(Resultado res, bool soloReingresos)
        {
            var D = res.D; var Z = res.Z; int b = res.B, fin = res.Fin;
            var ev = res.Eventos; Orden orden = null; Trade trade = null;
            res.Reingresos = new List<Reingreso>();
            var flu = new Fluidez(this, res);
            // Plan 3.64 (18/11/2026): los rompimientos cuyo stop no cabe esperan, dentro del plazo, un retroceso nuevo
            var pend = new List<Pendiente>();

            for (int i = b; i <= fin; i++)
            {
                var k = D[i];

                // ---------- R-10, plan 3.45: al estirarse la zona, el rompimiento que la estiró se cierra ----------
                // también en el registro de los setups (15/10/2026): si no, el rompimiento nuevo no se anota
                foreach (var z in Z)
                    if (z.Cierres.Contains(i) && z.Roto != null && !z.Consec) { z.Roto = null; z.ReinOk = false; }

                // ---------- consecución de rompimientos previos ----------
                foreach (var z in Z)
                {
                    if (z.Roto != null && !z.Consec && z.Roto.I < i && i - z.Roto.I <= P.Plazo)
                    {
                        if ((z.Roto.Dir == "arriba" && k.H > z.Roto.Ex) || (z.Roto.Dir == "abajo" && k.L < z.Roto.Ex))
                        {
                            z.Consec = true; z.IConsec = i; z.ReinOk = true;
                            z.ConsecExt = z.Roto.Dir == "arriba" ? k.H : k.L;
                        }
                    }
                    // Plan 3.51 (22/10/2026, R-26): el reingreso no tiene plazo de velas. Pasar del extremo de la
                    // vela de consecución ya no cierra la ventana: sigue abierta mientras la zona esté viva.
                }

                // ---------- rompimiento de las zonas de premercado (R-15) ----------
                foreach (var z in Z)
                {
                    if (!z.Pm || z.Roto != null || (z.Fin != null && z.Fin < i)) continue;
                    if (z.Tipo == "P" || (z.IPapel != null && i <= z.IPapel)) continue;
                    var lohi = ConHijas(z, i) ? Borde(z, i) : z.En(i); double zlo = lohi[0], zhi = lohi[1];
                    if (z.Tipo == "R" && k.L <= zhi && k.H > zhi + P.Tick / 2) z.Roto = new Roto { Dir = "arriba", I = i, Ex = k.H };
                    else if (z.Tipo == "S" && k.H >= zlo && k.L < zlo - P.Tick / 2) z.Roto = new Roto { Dir = "abajo", I = i, Ex = k.L };
                    else continue;
                    ev.Add(Hh(k) + "  rompimiento de " + z + " — zona de premercado: sin Continuación, queda para el Reingreso");
                }
                if (i == b) continue;
                flu.Vela_(i, ev);

                // ---------- llenado / caducidad ----------
                int? tVela = (orden != null && trade == null) ? Noticia(Minutos(k), 4) : null;
                if (orden != null && trade == null && orden.Pausa != null && tVela == null)
                {
                    var o = orden; string motivo = null;
                    if (o.Cruzo) motivo = "el precio pasó de la entrada (" + F2(o.E) + ") mientras estaba retirada";
                    else
                    {
                        string m2; double? t2; double r2;
                        var o2 = Evaluar(Z, i, o.Tipo, o.Dir, o.E, o.S, out m2, out t2, out r2);
                        if (o2 == null) motivo = m2;
                        else if (o.Tipo == "Reingreso")
                        {
                            var pr = PuntoDeReferencia(res, i, o.E, t2.Value, o.Dir);
                            if (pr != null) motivo = "el objetivo pasa del punto de referencia " + F2(pr.Value);
                            else if (ZonaATestear(Z, i, t2.Value, o.Dir) == null) motivo = SIN_ZONA;
                        }
                    }
                    int T0 = o.Pausa.Value; o.Pausa = null;
                    if (!string.IsNullOrEmpty(motivo))
                    {
                        ev.Add(Hh(k) + "  orden no se recoloca tras la noticia de las " + HhMm(T0) + " — " + motivo); orden = null;
                    }
                    else ev.Add(Hh(k) + "  orden recolocada pasada la noticia de las " + HhMm(T0));
                }
                if (orden != null && trade == null)
                {
                    var o = orden;
                    if (i - o.I > P.Plazo)
                    {
                        ev.Add(Hh(k) + "  orden cancelada — 5 velas sin consecución"); orden = null;
                    }
                    else if (tVela != null || o.Pausa != null)
                    {
                        if (o.Pausa == null)
                        {
                            o.Pausa = tVela;
                            ev.Add(Hh(k) + "  orden retirada — ventana de la noticia roja de las " + HhMm(tVela.Value) + " (R-35)");
                        }
                        if (o.Dir > 0 ? k.H >= o.E : k.L <= o.E) o.Cruzo = true;
                    }
                    else if (o.Retro != null && (o.Dir > 0 ? k.L <= o.S : k.H >= o.S) && !SigueRetro(res, o, i, k, ev))
                    {
                        orden = null;
                    }
                    else if (o.Retro == null && (o.Dir > 0 ? (k.L <= o.S && k.C >= k.O) : (k.H >= o.S && k.C < k.O)))
                    {
                        ev.Add(Hh(k) + "  orden cancelada — el precio volvió al punto del stop (" + F2(o.S) + ") antes de llenar, por el orden dentro de la vela");
                        orden = null;
                    }
                    else if (o.Dir > 0 ? k.H >= o.E : k.L <= o.E)
                    {
                        trade = new Trade { Tipo = o.Tipo, Dir = o.Dir, E = o.E, S = o.S, T = o.T, R = o.R, I = o.I, Pausa = o.Pausa, Cruzo = o.Cruzo,
                                            IFill = i, Hora = Hh(k) };
                        ev.Add(Hh(k) + "  ►► SE LLENA el " + o.Tipo + " " + (o.Dir > 0 ? "alcista" : "bajista") + " en " + F2(o.E));
                        // R-33: hasta stop u objetivo aunque acabe la ventana, hasta la última vela que haya
                        // plan 3.46: si sigue abierta en la vela de CIERRE_POR_HORA, a mercado con el cierre de esa vela;
                        // stop u objetivo tocados en esa misma vela mandan (se miran antes)
                        int ult = D.Count - 1; bool cerrado = false;
                        int cierreH = HoraUtc(D[b].D, P.CierrePorHoraEt);
                        for (int j = i; j <= ult; j++)
                        {
                            var kk = D[j];
                            bool pier = trade.Dir > 0 ? kk.L <= trade.S : kk.H >= trade.S;
                            bool gana = trade.Dir > 0 ? kk.H >= trade.T : kk.L <= trade.T;
                            if (pier) { trade.Res = "STOP"; trade.Pts = -trade.R; trade.IOut = j; trade.HOut = Hh(kk); cerrado = true; break; }
                            if (gana) { trade.Res = "TARGET"; trade.Pts = trade.R; trade.IOut = j; trade.HOut = Hh(kk); cerrado = true; break; }
                            if (Hm(kk) >= cierreH)
                            {
                                trade.Res = "CIERRE POR HORA"; trade.Pts = (kk.C - trade.E) * trade.Dir; trade.IOut = j; trade.HOut = Hh(kk); cerrado = true;
                                ev.Add(Hh(kk) + "  cierre por hora: se cierra a mercado en " + F2(kk.C) + " (R-33)");
                                break;
                            }
                        }
                        if (!cerrado) { trade.Res = "ABIERTO"; trade.Pts = null; trade.IOut = ult; trade.HOut = Hh(D[ult]); }
                        break;
                    }
                    if (orden != null && o.Retro == null && (o.Dir > 0 ? k.L <= o.S : k.H >= o.S))
                    {
                        ev.Add(Hh(k) + "  orden cancelada — el precio volvió al punto del stop (" + F2(o.S) + ")"); orden = null;
                    }
                    else if (orden != null && Hm(k) >= res.FinV - 1)
                    {
                        ev.Add(Hh(k) + "  orden cancelada — fin de ventana"); orden = null;
                    }
                }
                if (orden != null) continue;

                var vivas = Z.Where(z => z.I <= i && (z.Fin == null || z.Fin >= i)).ToList();

                // ---------- EL RETROCESO NUEVO TRAE UN STOP NUEVO (plan 3.64, 18/11/2026, Kris, R-32) ----------
                // El rompimiento cuyo stop pasa de STOP_MAX espera, dentro del plazo, un retroceso nuevo (R-06); su extremo
                // es el stop nuevo y la entrada no cambia. Caso de origen: 18/11, rompimiento 9:55, retroceso 9:56.
                {
                    var vivos = new List<Pendiente>();
                    foreach (var p in pend)
                    {
                        if (i - p.I0 > P.Plazo) continue;
                        var a_ = D[i - 1];
                        if (p.Nd > 0 ? k.H >= p.E : k.L <= p.E) continue;
                        if (p.Ini == null && ((p.Nd > 0 && k.L <= a_.L - P.Tick) || (p.Nd < 0 && k.H >= a_.H + P.Tick)))
                            p.Ini = i;
                        vivos.Add(p);
                    }
                    pend = vivos;
                    foreach (var p in pend)
                    {
                        if (p.Ini == null) continue;
                        string motivo; double st; double? t; double r; string tipo;
                        var o = EvalRetro(res, p, i, out motivo, out st, out t, out r, out tipo);
                        if (tipo == null) continue;
                        int nd = p.Nd; double e = p.E;
                        if (tipo == "Reingreso" && t != null) res.Reingresos.Add(new Reingreso { I = i, E = e, T = t.Value, Nd = nd });
                        string tag = Hh(k) + "  " + tipo.ToUpper() + " " + (nd > 0 ? "alcista" : "bajista") + " con el stop del retroceso nuevo "
                                     + "(rompimiento de las " + Hh(D[p.I0]) + ", retroceso desde las " + Hh(D[p.Ini.Value]) + ") · entrada " + F2(e) + " · stop " + F2(st)
                                     + (t != null ? " · objetivo " + F2(t.Value) + " · riesgo " + F2(r) : "");
                        if (o != null)
                        {
                            o.I = p.I0; o.Retro = p;
                            orden = Colocar(o, tag, ev, k); pend = new List<Pendiente>(); break;
                        }
                        if (p.Ult != motivo)
                        {
                            ev.Add(tag + "  ✗ todavía no — " + motivo); p.Ult = motivo;
                        }
                    }
                }
                if (orden != null) continue;

                // ---------- REINGRESO ----------
                foreach (var z in vivas)
                {
                    if (!(z.Roto != null && z.Consec && z.ReinOk) || z.Roto.I >= i) continue;
                    string d = z.Roto.Dir;
                    var lohi = ConHijas(z, i) ? Borde(z, i) : z.En(i); double zlo = lohi[0], zhi = lohi[1];
                    int nd;
                    if (d == "arriba" && k.H >= zhi && k.L < zlo) nd = -1;
                    else if (d == "abajo" && k.L <= zlo && k.H > zhi) nd = 1;
                    else continue;
                    if (z.IConsec == i && !(nd < 0 ? k.C < k.O : k.C > k.O)) continue;
                    double? stA = UltimoRetroceso(res, i, nd);
                    z.Roto2 = true;
                    double e = nd < 0 ? k.L - P.Tick : k.H + P.Tick;
                    if (stA == null) continue;
                    double st = stA.Value;
                    string motivo; double? t; double r;
                    var o = Evaluar(Z, i, "Reingreso", nd, e, st, out motivo, out t, out r);
                    if (r > P.StopMax) pend.Add(new Pendiente { I0 = i, Nd = nd, E = e, Clase = "rein" });      // plan 3.64
                    if (t != null) res.Reingresos.Add(new Reingreso { I = i, E = e, T = t.Value, Nd = nd });
                    if (o != null)
                    {
                        var pr = PuntoDeReferencia(res, i, e, t.Value, nd);
                        if (pr != null) { o = null; motivo = "el objetivo pasa del punto de referencia " + F2(pr.Value); }
                        else if (ZonaATestear(Z, i, t.Value, nd) == null) { o = null; motivo = SIN_ZONA; }
                    }
                    string tag = Hh(k) + "  REINGRESO " + (nd < 0 ? "bajista" : "alcista") + " · entrada " + F2(e) + " · stop " + F2(st)
                                 + (t != null ? " · objetivo " + F2(t.Value) + " · riesgo " + F2(r) : "");
                    if (o != null) orden = Colocar(o, tag, ev, k);
                    else ev.Add(tag + "  ✗ descartado — " + motivo);
                    break;
                }
                if (orden != null) continue;

                // ---------- REINGRESO, FORMA C: LA ZONA QUE CAMBIA DE PAPEL (plan 3.62, 16/11/2026, Kris, R-21 y R-26) ----------
                // Una zona superada en un sentido cambia de papel; su rompimiento al revés, con consecución, es la entrada.
                // Una sola vez por zona (Roto2). Caso de origen: 16/11, el soporte de la 9:32, entrada a las 10:53.
                foreach (var z in vivas)
                {
                    if (!(z.Roto != null && z.Consec) || z.IConsec == null || z.IConsec >= i || z.Roto2) continue;
                    int nd = z.Roto.Dir == "abajo" ? 1 : -1;
                    var lohi = ConHijas(z, i) ? Borde(z, i) : z.En(i); double zlo = lohi[0], zhi = lohi[1];
                    double e0;
                    if (nd > 0 && k.L <= zhi && k.H > zhi + P.Tick / 2) e0 = k.H;
                    else if (nd < 0 && k.H >= zlo && k.L < zlo - P.Tick / 2) e0 = k.L;
                    else continue;
                    z.Roto2 = true;
                    double e = e0 + P.Tick * nd;
                    double? stC = UltimoRetroceso(res, i, nd);
                    if (stC == null) continue;
                    double st = stC.Value;
                    string motivo; double? t; double r;
                    var o = Evaluar(Z, i, "Reingreso", nd, e, st, out motivo, out t, out r);
                    if (r > P.StopMax) pend.Add(new Pendiente { I0 = i, Nd = nd, E = e, Clase = "rein" });      // plan 3.64
                    if (t != null) res.Reingresos.Add(new Reingreso { I = i, E = e, T = t.Value, Nd = nd });
                    if (o != null)
                    {
                        var pr = PuntoDeReferencia(res, i, e, t.Value, nd);
                        if (pr != null) { o = null; motivo = "el objetivo pasa del punto de referencia " + F2(pr.Value); }
                        else if (ZonaATestear(Z, i, t.Value, nd) == null) { o = null; motivo = SIN_ZONA; }
                    }
                    string tag = Hh(k) + "  REINGRESO " + (nd > 0 ? "alcista" : "bajista") + " (zona rota que cambia de papel: " + z + ") · entrada " + F2(e) + " · stop " + F2(st)
                                 + (t != null ? " · objetivo " + F2(t.Value) + " · riesgo " + F2(r) : "");
                    if (o != null) orden = Colocar(o, tag, ev, k);
                    else ev.Add(tag + "  ✗ descartado — " + motivo);
                    break;
                }
                if (orden != null) continue;

                // ---------- ROMPIMIENTO -> CONTINUACIÓN ----------
                foreach (var z in vivas)
                {
                    if (z.Roto != null || !z.DeCorrida || z.RIni == null) continue;
                    var lohi = ConHijas(z, i) ? Borde(z, i) : z.En(i); double zlo = lohi[0], zhi = lohi[1]; int nd = z.Dir;
                    string d; double e0;
                    if (nd > 0 && k.L <= zhi && k.H > zhi + P.Tick / 2) { d = "arriba"; e0 = k.H; }
                    else if (nd < 0 && k.H >= zlo && k.L < zlo - P.Tick / 2) { d = "abajo"; e0 = k.L; }
                    else continue;
                    z.Roto = new Roto { Dir = d, I = i, Ex = e0 };
                    Pendiente pb;
                    // Plan 3.52 (29/10/2026): hacia una zona activa nacida desde la apertura es un REINGRESO, no una
                    // Continuación: sin fluidez, también en día de Fed, con los filtros del reingreso.
                    {
                        double eb = e0 + P.Tick * nd;
                        double? stbN = UltimoRetroceso(res, i, nd);   // plan 3.62: el último retroceso
                        double stb = stbN.HasValue ? stbN.Value : 0;
                        // plan 3.64: si el stop no cabe, el rompimiento espera un retroceso nuevo (y entonces se decide el setup)
                        pb = new Pendiente { I0 = i, Nd = nd, E = eb, Clase = "romp", Fed = soloReingresos, Perm = false };
                        if (stbN == null || Math.Abs(eb - stb) > P.StopMax) pend.Add(pb);
                        if (stbN != null && ZonaATestear(Z, i, eb + Math.Abs(eb - stb) * nd, nd) != null)
                        {
                            string motivoB; double? tb; double rb;
                            var ob = Evaluar(Z, i, "Reingreso", nd, eb, stb, out motivoB, out tb, out rb);
                            if (tb != null) res.Reingresos.Add(new Reingreso { I = i, E = eb, T = tb.Value, Nd = nd });
                            if (ob != null)
                            {
                                var prb = PuntoDeReferencia(res, i, eb, tb.Value, nd);
                                if (prb != null) { ob = null; motivoB = "el objetivo pasa del punto de referencia " + F2(prb.Value); }
                            }
                            string tagB = Hh(k) + "  REINGRESO " + (nd > 0 ? "alcista" : "bajista") + " hacia una zona ya cotizada · entrada " + F2(eb) + " · stop " + F2(stb)
                                          + (tb != null ? " · objetivo " + F2(tb.Value) + " · riesgo " + F2(rb) : "");
                            if (ob != null) orden = Colocar(ob, tagB, ev, k);
                            else ev.Add(tagB + "  ✗ descartado — " + motivoB);
                            break;
                        }
                    }
                    if (soloReingresos)
                    {
                        ev.Add(Hh(k) + "  rompimiento de " + z + " — día de Fed: no se opera la continuación");
                        break;
                    }
                    string veto = flu.Permiso(z, i);
                    pb.Perm = veto == null;
                    if (veto != null)
                    {
                        ev.Add(Hh(k) + "  rompimiento de " + z + " ✗ no se opera — " + veto + " (R-40)");
                        break;
                    }
                    double st = nd > 0 ? double.MaxValue : double.MinValue;
                    for (int j = z.RIni.Value; j <= i; j++) st = nd > 0 ? Math.Min(st, D[j].L) : Math.Max(st, D[j].H);
                    double e = e0 + P.Tick * nd;
                    string motivo; double? t; double r;
                    var o = Evaluar(Z, i, "Continuación", nd, e, st, out motivo, out t, out r);
                    if (r > P.StopMax && !pend.Contains(pb)) pend.Add(pb);
                    string tag = Hh(k) + "  CONTINUACIÓN " + (nd > 0 ? "alcista" : "bajista") + " · entrada " + F2(e) + " · stop " + F2(st)
                                 + (t != null ? " · objetivo " + F2(t.Value) + " · riesgo " + F2(r) : "");
                    if (o != null) orden = Colocar(o, tag, ev, k);
                    else ev.Add(tag + "  ✗ descartado — " + motivo);
                    break;
                }
            }
            res.Trade = trade;
            res.Orden = trade != null ? null : orden;
        }

        // ─────────────────────────────────────────────────────────── el sello
        /// <summary>sha256 (16 primeros hex) del texto con los saltos de línea normalizados a \n. Igual en
        /// scripts/bot/sincronia.py, para que Windows (CRLF) y git (LF) den la misma huella.</summary>
        public static string Huella(string texto)
        {
            var t = texto.Replace("\r\n", "\n");
            if (t.Length > 0 && t[0] == '﻿') t = t.Substring(1);
            using (var sha = SHA256.Create())
            {
                var b = sha.ComputeHash(new UTF8Encoding(false).GetBytes(t));
                var sb = new StringBuilder();
                foreach (var x in b) sb.Append(x.ToString("x2"));
                return sb.ToString().Substring(0, 16);
            }
        }

        /// <summary>El sello que corresponde a estos dos textos: "L:huella(lector.py) C:huella(este archivo sin el valor del SELLO)".</summary>
        public static string SelloDe(string textoLector, string textoMotorCs)
        {
            return "L:" + Huella(textoLector) + " C:" + Huella(Regex.Replace(textoMotorCs, "SELLO = \"[^\"]*\"", "SELLO = \"\""));
        }
    }
}
