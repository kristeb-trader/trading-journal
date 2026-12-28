# -*- coding: utf-8 -*-
"""
EL PUENTE de la cadena diaria (fase 7 · docs/disenos/2026-09-24-cadena-diaria.md §4.3).

Corre el motor de Chaumer sobre el archivo de velas de un día, hace su gráfico, lo sube a
Cloudinary y guarda la FICHA en Supabase (motor_fichas). El motor se IMPORTA, no se copia:
chaumer/05_Backtesting/claude/motor/lector.py y dia.py son de auditoría: un cambio en ellos pasa por
scripts/cadena/prueba_motor.py (D-026, D-028).

    python scripts/cadena/subir_dia.py 2026-09-23 [2026-09-22 ...]    unos días
    python scripts/cadena/subir_dia.py --pendientes [--dias 10]        lo que falte o tenga velas nuevas
    python scripts/cadena/subir_dia.py --comparar                      fase 7e: AddOn contra exportación manual
    python scripts/cadena/subir_dia.py --publicar [--ensayo]           solo subir al portal lo de claude/ ya registrado
    python scripts/cadena/subir_dia.py --setup-motor AAAA-MM-DD velas [HH:MM:SS precio Long|Short cuenta]
                                       el setup que veía el motor en tu entrada (FotoChaumer); con la entrada, la de un
                                       trade aún abierto (17/12/2026), sin esperar a que esté en Supabase

Lo lanza el AddOn CadenaDiaria de NinjaTrader; a mano, el acceso directo "Subir el dia.bat".
Clave: la service_role de los indicadores (Documentos\\NinjaTrader 8\\supabase-service-key.txt).
Umbral: el de chaumer/01_Plan/PARAMETROS.md. Días de Fed: Fechas Especiales (tipo fomc).
El gráfico del día se queda en chaumer/03_Bot/Graficas bot AAAA/ con su .json, desde julio de 2026. Al
terminar, cada pasada los sube a GitHub —y así al portal— SOLO si el día ya está registrado (el candado del
motor, D-026): commit de esos archivos y push a main. Registro: %LOCALAPPDATA%\\TradingJournal\\cadena\\registro.txt
(ojo: desde la app de escritorio de Claude esa ruta se ve virtualizada y no enseña lo que escribe NinjaTrader; lo de
cada pasada del AddOn está también en Documentos\\NinjaTrader 8\\cadena-diaria\\registro.txt, con el prefijo «puente ·»).
"""
import os, re, sys, json, glob, hashlib, datetime, traceback, urllib.request, urllib.error, uuid

try: sys.stdout.reconfigure(encoding='utf-8')
except Exception: pass

RAIZ = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
SESIONES = os.path.join(RAIZ, 'chaumer', '05_Backtesting', 'claude')   # un gráfico por día: AAAA-MM-DD.png
BT = os.path.join(SESIONES, 'motor')
BOT = os.path.join(RAIZ, 'chaumer', '03_Bot')         # todo lo del bot (Kris, 01/11/2026)
BOT_DESDE = '2026-07-01'                              # desde aquí, los gráficos van a 03_Bot (julio–septiembre, desde el 26/12/2026)
PARAMETROS = os.path.join(RAIZ, 'chaumer', '01_Plan', 'PARAMETROS.md')
DIA_MANUAL = os.path.join(BT, 'datos', 'dia')         # la exportación de Kris (y del AddOn tras la 7e)
DIA_AUTO = os.path.join(BT, 'datos', 'dia_auto')      # la del AddOn mientras dura la verificación (7e)
OPERATIVAS = r'E:\OneDrive\Cerebro\01_Trading\Operativas'   # la carpeta de Kris: ahí va la copia de los gráficos del bot
DIA_BOT = os.path.join(BOT, 'Velas bot')              # la ventana como la vio el bot en vivo: manda (19/10/2026)
SALIDA = os.path.join(os.environ.get('LOCALAPPDATA', os.path.expanduser('~')), 'TradingJournal', 'cadena')   # el registro
CLAVE = os.path.join(os.path.expanduser('~'), 'Documents', 'NinjaTrader 8', 'supabase-service-key.txt')
SUPABASE = 'https://jothoslozctflfrnysrx.supabase.co'
CLOUDINARY = ('dq4n7bjta', 'trading-journal')         # los mismos que la app (js/config.js)

sys.path.insert(0, BT)
import lector, dia  # noqa: E402  (dia importa el mismo módulo lector)
import medir        # noqa: E402  (tu operación contra el motor, 02/10/2026)

os.makedirs(SALIDA, exist_ok=True)


def log(msg):
    linea = f"{datetime.datetime.now():%Y-%m-%d %H:%M:%S}  {msg}"
    print(linea)
    with open(os.path.join(SALIDA, 'registro.txt'), 'a', encoding='utf-8') as f:
        f.write(linea + '\n')


# ── Supabase (service_role, solo la librería estándar) ─────────────────────────
def _clave():
    if not os.path.exists(CLAVE):
        raise SystemExit(f'Falta la clave service_role en {CLAVE}')
    return open(CLAVE, encoding='utf-8-sig').read().strip()


def sb(metodo, ruta, cuerpo=None, prefer=None):
    k = _clave()
    h = {'apikey': k, 'Authorization': f'Bearer {k}', 'Content-Type': 'application/json'}
    if prefer: h['Prefer'] = prefer
    data = json.dumps(cuerpo).encode('utf-8') if cuerpo is not None else None
    req = urllib.request.Request(SUPABASE + '/rest/v1/' + ruta, data=data, headers=h, method=metodo)
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            txt = r.read().decode('utf-8')
            return json.loads(txt) if txt else None
    except urllib.error.HTTPError as e:
        raise RuntimeError(f'Supabase {e.code}: {e.read().decode("utf-8", "replace")}')


def subir_grafico(png, fecha):
    frontera = uuid.uuid4().hex
    partes = []
    for nombre, valor in (('upload_preset', CLOUDINARY[1]), ('folder', 'motor')):
        partes.append(f'--{frontera}\r\nContent-Disposition: form-data; name="{nombre}"\r\n\r\n{valor}\r\n'.encode())
    partes.append(f'--{frontera}\r\nContent-Disposition: form-data; name="file"; filename="{fecha}.png"\r\n'
                  f'Content-Type: image/png\r\n\r\n'.encode() + open(png, 'rb').read() + b'\r\n')
    partes.append(f'--{frontera}--\r\n'.encode())
    req = urllib.request.Request(f'https://api.cloudinary.com/v1_1/{CLOUDINARY[0]}/image/upload',
                                 data=b''.join(partes), method='POST',
                                 headers={'Content-Type': f'multipart/form-data; boundary={frontera}'})
    with urllib.request.urlopen(req, timeout=120) as r:
        return json.loads(r.read().decode('utf-8'))['secure_url']


# ── Lo que el motor necesita saber de fuera ────────────────────────────────────
def umbral_del_plan():
    """UMBRAL_VOL de PARAMETROS.md: (valor, fecha desde). Sin él no se inventa uno."""
    txt = open(PARAMETROS, encoding='utf-8').read()
    m = re.search(r'\|\s*\*\*`UMBRAL_VOL`\*\*\s*\|\s*\*\*>\s*([\d.]+)\s*contratos en MNQ\*\*\s*\*\(desde (\d{2})/(\d{2})/(\d{4})\)', txt)
    if not m: raise ValueError('no encuentro la fila UMBRAL_VOL en PARAMETROS.md')
    return int(m.group(1).replace('.', '')), datetime.date(int(m.group(4)), int(m.group(3)), int(m.group(2)))


DIAS_FED = os.path.join(BT, 'dias_fed.txt')


def dias_fed():
    """Los días de Fed de Fechas Especiales. De paso deja al día dias_fed.txt, la copia que lee
    lector.py cuando corre fuera de la cadena (regresión, gráficos, Sesiones): 28/09/2026."""
    filas = sb('GET', 'catalogo_fechas?tipo=eq.fomc&activa=eq.true&select=fecha,nombre&order=fecha')
    try:
        cab = [ln for ln in open(DIAS_FED, encoding='utf-8') if ln.startswith('#')]
        antes = [ln for ln in open(DIAS_FED, encoding='utf-8') if ln.strip() and not ln.startswith('#')]
    except FileNotFoundError:
        cab, antes = ['# Días de Fed (R-36): copia de Fechas Especiales. La reescribe scripts/cadena/subir_dia.py.\n'], []
    ahora = [f"{f['fecha']}  {f.get('nombre') or ''}".rstrip() + '\n' for f in filas]
    if ahora != antes:
        with open(DIAS_FED, 'w', encoding='utf-8', newline='\n') as fh: fh.writelines(cab + ahora)
        log(f'dias_fed.txt al día con Fechas Especiales ({len(ahora)} días)')
    return {f['fecha'].replace('-', '') for f in filas}


NOTICIAS_ROJAS = os.path.join(BT, 'noticias_rojas.txt')


def noticias_rojas():
    """Deja al día noticias_rojas.txt, la copia de sesion_noticias (hora Colombia) que lee
    lector.py para la regla de la noticia roja (R-35): 28/09/2026."""
    filas = sb('GET', 'sesion_noticias?select=sesion_date,hora,nombre&order=sesion_date,hora')
    try:
        cab = [ln for ln in open(NOTICIAS_ROJAS, encoding='utf-8') if ln.startswith('#')]
        antes = [ln for ln in open(NOTICIAS_ROJAS, encoding='utf-8') if ln.strip() and not ln.startswith('#')]
    except FileNotFoundError:
        cab, antes = ['# Noticias rojas (R-35), hora Colombia: copia de sesion_noticias. La reescribe scripts/cadena/subir_dia.py.\n'], []
    ahora = [f"{f['sesion_date']}  {str(f['hora'])[:5]}  {f.get('nombre') or ''}".rstrip() + '\n' for f in filas]
    if ahora != antes:
        with open(NOTICIAS_ROJAS, 'w', encoding='utf-8', newline='\n') as fh: fh.writelines(cab + ahora)
        log(f'noticias_rojas.txt al día con el Journal ({len(ahora)} noticias)')
        lector.NOTICIAS = lector.noticias_rojas()


def noticias_fed(fecha):
    filas = sb('GET', f'sesion_noticias?sesion_date=eq.{fecha}&select=hora,nombre')
    return [f"{str(n['hora'])[:5]} {n['nombre']}" for n in filas
            if re.search(r'fomc|\bfed\b|powell', n.get('nombre') or '', re.I)]


# ── La ficha ───────────────────────────────────────────────────────────────────
def hhmm(k): return f"{lector.col(k)//100}:{k['t'][2:4]}"
def minutos(h): a, b = h.split(':'); return int(a) * 60 + int(b)


def origen(z):
    return 'premercado' if z.origen.endswith(' pm') else 'apendice' if z.origen.endswith(' ap') else 'estructura'


def avisos_del_motor(r, corte_z):
    """El agujero conocido del motor que se puede detectar (claude/protocolo/LEEME.md): el plazo de un
    rompimiento sin consecución. El otro (la secuencia de marcado de la jornada) NO se calcula: hacerlo
    exigiría definir aquí la secuencia, y eso es metodología del plan. El Coach lo recuerda siempre."""
    D, av = r['D'], []
    tope = minutos(hhmm(D[corte_z]))
    for l in r['log']:
        if 'plazo vencido' in l and minutos(l.split()[0]) <= tope:
            av.append(f"rompimiento sin consecución ({l.split()[0]}): el motor espera siempre a la 5.ª vela; comprobar a mano si la estructura contraria lo resolvió antes")
    return av


def trades_del_dia(fecha):
    """Las operaciones de Kris ese día (la tabla `trades` = el journal de la cuenta principal)."""
    return sb('GET', f'trades?trade_date=eq.{fecha}&select=account,market_pos,entry_time,exit_time,qty,instrument,'
                     'entry_price,exit_price,resultado,stop_inicial,objetivo_inicial&order=entry_time')


# ── Los números del motor: el perfil «bot» en cada fecha (D-055, fase 5, 18/11/2026) ──
# Desde la fase 5 el bot lee sus números de Supabase al armarse (ChaumerNT.LeerParametros), no de reglas.json. La
# cadena dibuja la ficha de cada día con el motor del bot, así que tiene que usar los MISMOS: los del perfil `bot` en
# esa fecha (un cambio en Datos vale desde su `desde`). Se ponen en las globales de lector.py antes de cada pasada (las
# lee al llamar, ninguna va como argumento por defecto); lector.py no se toca. Sin Supabase, los de reglas.json —los
# que lector cargó al importarse— y queda en el registro.
_GLOBAL_DE = {'TICK': ('TICK', float), 'STOP_MAX': ('STOP_MAX', float), 'RIESGO_MAX': ('RIESGO_MAX', float),
              'PLAZO_CONSECUCION': ('PLAZO', int), 'UMBRAL_VOL': ('UMBRAL_VOL', int),
              'VENTANA_NOTICIA': ('VENTANA_NOTICIA', int), 'VUELTA_EN_VELA_DESDE': ('VUELTA_EN_VELA_DESDE', int),
              'BLOQUE_DESDE': ('BLOQUE_DESDE', int)}
_DEL_PLAN_JSON = {g: getattr(lector, g) for g, _ in _GLOBAL_DE.values()}
_DEL_PLAN_JSON['CIERRE_POR_HORA'] = lector.CIERRE_POR_HORA
_NUMEROS_BOT = {}


def numeros_del_bot(fecha):
    """Pone en lector.py los números del perfil `bot` en `fecha` ('AAAA-MM-DD') y los devuelve ({global: valor},
    con '_origen' = 'supabase' o 'reglas.json')."""
    if fecha not in _NUMEROS_BOT:
        try:
            p = sb('POST', 'rpc/parametros_vigentes', {'p_fecha': fecha, 'p_perfil': 'bot'}) or {}
            v = {}
            for clave, (glob, tipo) in _GLOBAL_DE.items():
                n = (p.get(clave) or {}).get('numero')
                if n is None: raise ValueError(f'{clave} sin número')
                v[glob] = tipo(n)
            m = re.match(r'\s*(\d{1,2}):(\d{2})\s*ET', (p.get('CIERRE_POR_HORA') or {}).get('texto') or '')
            if not m: raise ValueError('CIERRE_POR_HORA no es una hora «HH:MM ET»')
            v['CIERRE_POR_HORA'] = int(m[1]) * 100 + int(m[2])
            v['_origen'] = 'supabase'
        except Exception as e:
            # Antes del 05/10/2026 el perfil bot no tiene RIESGO_MAX (nació con el plan 3.44): esos días —las Sesiones
            # de julio a septiembre— se leen con los de reglas.json, como antes de la fase 5. Solo se anota si es otra cosa.
            if 'RIESGO_MAX' not in str(e) or fecha >= '2026-10-05':
                log(f'{fecha}  parámetros del bot: ❌ {e} — el motor usa los de reglas.json')
            v = dict(_DEL_PLAN_JSON, _origen='reglas.json')
        _NUMEROS_BOT[fecha] = v
    for g, n in _NUMEROS_BOT[fecha].items():
        if not g.startswith('_'): setattr(lector, g, n)
    return _NUMEROS_BOT[fecha]


def plan_desfasado():
    """El plan escrito (PARAMETROS.md → reglas.json) es una copia de lo que hay en Supabase (fase 5): si el perfil
    bot de hoy ya no dice lo mismo, lo anota. Lo pone al día Claude, en un commit `plan:`. Nunca tumba la cadena."""
    try:
        nb = numeros_del_bot(datetime.date.today().isoformat())
        if nb['_origen'] != 'supabase': return
        dif = [f'{g} {_DEL_PLAN_JSON[g]} → {v}' for g, v in nb.items()
               if not g.startswith('_') and _DEL_PLAN_JSON.get(g) != v]
        if dif: log('plan escrito desfasado: reglas.json no dice lo mismo que Datos → Parámetros (' + '; '.join(dif)
                    + '). El bot y la cadena ya usan lo de Datos; falta poner al día PARAMETROS.md')
    except Exception as e:
        log(f'plan_desfasado: ❌ {e}')


# ── Los límites de Kris: el perfil de su cuenta (D-055, 17/11/2026) ─────────────
# La disciplina juzga cada trade con el STOP_MAX y el RIESGO_MAX del perfil de SU cuenta en esa fecha
# (`parametros_cuentas` → `parametros_vigentes`), no con los del bot. Sin Supabase, los del bot: el juicio
# sale igual que antes de la fase 3 y la huella (que lleva los límites) obliga a rehacerlo en la siguiente pasada.
_CUENTAS = None


def limites_de(fecha, cuenta):
    global _CUENTAS
    try:
        if _CUENTAS is None:
            ctas = sb('GET', 'parametros_cuentas?select=cuenta,perfil') or []
            pred = sb('GET', 'parametros_perfiles?select=codigo&predeterminado=eq.true') or []
            _CUENTAS = ({c['cuenta']: c['perfil'] for c in ctas}, pred[0]['codigo'] if pred else None)
        perfil = _CUENTAS[0].get(cuenta) or _CUENTAS[1]
        p = sb('POST', 'rpc/parametros_vigentes', {'p_fecha': fecha, 'p_perfil': perfil}) or {}
        stop, riesgo = (p.get('STOP_MAX') or {}).get('numero'), (p.get('RIESGO_MAX') or {}).get('numero')
        if stop is None or riesgo is None: return None
        return {'perfil': perfil, 'STOP_MAX': float(stop), 'RIESGO_MAX': float(riesgo)}
    except Exception as e:
        log(f'parámetros: ❌ {e} — el juicio usa los límites del bot')
        return None


def eventos_con_stop(V, d, fed):
    """ev_de(stop) para medir.medir: (eventos, operación) de una pasada del motor EN MODO AUDITORÍA, en memoria, con ese
    STOP_MAX. Dos diferencias con la pasada del bot, y ninguna toca `lector.py` (el sello del bot): se cambian y se
    devuelven.
    - El STOP_MAX del perfil de Kris: el motor descarta los setups de más de su STOP_MAX (`_evaluar`) sin mirarles el
      resto de filtros; con el de Kris pasan por todos (D-055).
    - **Sin orden propia** (Kris, 18/11: «el bot es aparte, la disciplina debe medir mis entradas»): `_colocar` anota
      el setup («✓ orden enviada») pero no deja la orden puesta, así que el motor nunca llena y no deja de mirar el día.
      Con la orden puesta, tras llenar dejaba de buscar setups y un trade de Kris posterior salía «sin setup» aunque
      lo tuviera (02/11: el bot entró a las 9:34 y el trade de las 10:27 no se juzgaba). Cada setup se juzga solo.
    `detectar_setups` anota los rompimientos en las zonas, así que cada pasada lee la sesión de cero."""
    hechos = {}
    def ev_de(stop):
        if stop not in hechos:
            antes, colocar = lector.STOP_MAX, lector._colocar
            def _auditar(o, tag, ev, dia, k):
                colocar(o, tag, ev, dia, k)     # el evento, tal cual lo escribe el motor
                return None                     # sin orden: el motor sigue mirando el día
            try:
                lector.STOP_MAX, lector._colocar = float(stop), _auditar
                r2 = lector.leer_sesion(V, d, minimo_del_dia(f'{d[:4]}-{d[4:6]}-{d[6:]}'))
                hechos[stop] = lector.detectar_setups(r2, solo_reingresos=fed) if r2 and 'error' not in r2 else None
            finally:
                lector.STOP_MAX, lector._colocar = antes, colocar
        return hechos[stop]
    return ev_de


_CUENTA_PRINCIPAL = None


def cuenta_principal():
    global _CUENTA_PRINCIPAL
    if _CUENTA_PRINCIPAL is None:
        try: _CUENTA_PRINCIPAL = (sb('GET', 'objetivos?id=eq.1&select=cuenta_principal') or [{}])[0].get('cuenta_principal') or ''
        except Exception: _CUENTA_PRINCIPAL = ''
    return _CUENTA_PRINCIPAL


def operacion_con_limites(V, d, fed, stop):
    """La operación que el plan habría LLENADO ese día con el STOP_MAX de Kris (el motor normal, con su orden y su
    llenado), o None si no daba ninguna. Es la vara de los días sin trade (18/11/2026): un setup válido cuya orden no
    se llena no se podía tomar (el 29/10, el Reingreso de las 9:01: el precio no llegó a la entrada) y no cuenta."""
    antes = lector.STOP_MAX
    try:
        lector.STOP_MAX = float(stop)
        r2 = lector.leer_sesion(V, d, minimo_del_dia(f'{d[:4]}-{d[4:6]}-{d[6:]}'))
        if not r2 or 'error' in r2: return None
        _, t2 = lector.detectar_setups(r2, solo_reingresos=fed)
    finally:
        lector.STOP_MAX = antes
    if not t2: return None
    return {'setup': t2['tipo'], 'sentido': 'alcista' if t2['dir'] > 0 else 'bajista', 'hora': t2['hora'],
            'entrada': round(t2['e'], 2), 'stop': round(t2['s'], 2), 'riesgo': round(t2['r'], 2), 'resultado': t2.get('res')}


FOTOS = os.path.join(os.path.expanduser('~'), 'Documents', 'NinjaTrader 8', 'fotos-chaumer')   # solo si no está OneDrive


def carpeta_fotos(fecha):
    """Las fotos de un día, en el OneDrive de Kris (28/12/2026), una carpeta por año. La misma que FotoChaumer.cs (CarpetaFotos)."""
    a = fecha[:4]
    if not os.path.isdir(OPERATIVAS): return FOTOS
    return os.path.join(OPERATIVAS, a, f'Estadisticas {a}', f'Graficas_Motor_Automatico_{a}')


def grafico_tuyo(r, ops, trades, d, V):
    """«Tu gráfico del motor» (02/12/2026): lo que marcaba el motor hasta TU entrada y tu operación encima, con el
    juicio de la disciplina. Aparte de la gráfica del bot (que se corta en SU entrada) y fuera del Journal: va a la
    carpeta de las fotos (`carpeta_fotos`), `AAAA-MM-DD-motor.png` (Kris, 02/12/2026). → la ruta, o None si no se puede."""
    D = r['D']
    por_minuto = {lector._minutos(k): i for i, k in enumerate(D)}
    trs = [tr for tr in sorted(trades, key=lambda x: str(x.get('entry_time') or ''))
           if tr.get('entry_time') and tr.get('entry_price') is not None]
    dib = []
    for op, tr in zip(ops, trs):
        i_fill = por_minuto.get(medir._minutos_hhmm(tr['entry_time']) + 1)
        if i_fill is None: continue
        i_out = por_minuto.get(medir._minutos_hhmm(tr['exit_time']) + 1) if tr.get('exit_time') else None
        if i_out is None or i_out < i_fill: i_out = min(len(D) - 1, max(i_fill, r['fin']))
        nd = 1 if op['sentido'] == 'alcista' else -1
        e = op['entrada']; s = op['stop'] if op['stop'] is not None else e; o = op['objetivo'] if op['objetivo'] is not None else e
        pts = round((op['salida'] - e) * nd, 2) if op.get('salida') is not None else None
        visto = medir.setup_visto(op)
        dib.append(dict(tipo=(visto['codigo'].split('_')[0].replace('continuacion', 'Continuación').replace('reingreso', 'Reingreso')
                              if visto else 'Entrada'),
                        dir=nd, e=e, s=s, t=o, r=op['riesgo'] or 0, i=i_fill - 1, i_fill=i_fill, i_out=i_out,
                        res={'target': 'TARGET', 'stop': 'STOP'}.get(op.get('resultado'), 'SALIDA'), pts=pts if pts is not None else 0,
                        hora=op['hora'], h_out=str(tr.get('exit_time') or '')[:5], quien='Tu operación', juicio=op.get('juicio')))
    if not dib: return None
    f = f'{d[:4]}-{d[4:6]}-{d[6:]}'
    os.makedirs(carpeta_fotos(f), exist_ok=True)
    png = os.path.join(carpeta_fotos(f), f'{f}-motor.png')
    dia.dibujar(d, png, None, minimo_del_dia(f), operaciones=dib, V=V)
    return png


def huella_del_motor():
    return hashlib.sha256(open(os.path.join(BT, 'lector.py'), 'rb').read()).hexdigest()


def tu_operacion(r, ev, t, trades, d, V=None, fed=False):
    """La medición de las operaciones de Kris contra el motor (medir.py), con la huella de los trades y de los
    límites de su perfil: si cambian (un trade que llega tarde, uno corregido, un límite editado en Datos), la
    siguiente pasada la rehace."""
    f = f'{d[:4]}-{d[4:6]}-{d[6:]}'
    cache = {}
    def lim(tr):
        c = tr.get('account')
        if c not in cache: cache[c] = limites_de(f, c)
        return cache[c]
    ops = medir.medir(r, ev, t, trades, d, limites_de=lim, ev_de=eventos_con_stop(V, d, fed) if V else None)
    limites = next((o.get('limites') for o in ops if o.get('limites')), None)
    out = {'huella': medir.huella_trades(trades, limites), 'huella_motor': huella_del_motor(), 'operaciones': ops}
    if ops and V is not None:
        try: grafico_tuyo(r, ops, trades, d, V)
        except Exception as e: log(f'{f}  tu gráfico del motor: ❌ {e}')
    if not trades and V is not None:
        # Sin trade: ¿el plan, con los límites de su cuenta principal, daba una operación? Si no, no operar era lo
        # correcto (✓); si sí, es un setup válido no tomado (✗). Si Kris no se conectó, el Journal no lo cuenta.
        limites = lim({'account': cuenta_principal()}) or medir.limites_del_bot()
        out['sin_trade'] = {'operacion': operacion_con_limites(V, d, fed, limites['STOP_MAX']), 'limites': limites}
        out['huella'] = medir.huella_trades(trades, limites)
    return out


def minimo_del_dia(fecha):
    """Velas de ventana que exige el motor para leer el día. 30, salvo si la exportación es PARCIAL: la cadena la
    hizo 10 min después de la salida del bot, antes de acabar la ventana (`AAAA-MM-DD.parcial`, 04/11/2026), y con
    la que haya basta. Al acabar la ventana la cadena exporta el día entero y quita la marca."""
    return 1 if os.path.exists(os.path.join(DIA_MANUAL, f'{fecha}.parcial')) else 30


def ficha_del_dia(V, d, umbral, fed, trades=None):
    """Corre el motor y arma la ficha. Devuelve (estado, ficha, operacion). Con `trades`, la ficha
    lleva además `tu_operacion`: la de Kris medida con el mismo motor (02/10/2026)."""
    r = lector.leer_sesion(V, d, minimo_del_dia(f'{d[:4]}-{d[4:6]}-{d[6:]}'))
    if r is None:
        return 'sin_jornada', {'motivo': 'sin ventana completa (festivo o datos incompletos)'}, None
    if 'error' in r:
        return 'error', {'motivo': r['error']}, None
    ev, t = lector.detectar_setups(r, solo_reingresos=fed)
    D, Z, b = r['D'], r['Z'], r['b']
    fin = t['i_out'] if (t and t.get('i_out') is not None) else r['fin']
    corte_z = t['i_fill'] if (t and t.get('i_fill') is not None) else fin      # igual que dia.py
    ini = lector.apertura_utc(d)
    pm = [k for k in D if lector.hm(k) < ini]
    base = D[b]
    ficha = {
        'fecha': f'{d[:4]}-{d[4:6]}-{d[6:]}',
        'apertura': {'vela': hhmm(base), 'direccion': 'alcista' if r['alc'] else 'bajista',
                     'abre': base['o'], 'cierra': base['c']},
        'premercado': {'velas_sobre_umbral': sum(k['v'] > umbral for k in pm),
                       'maximo_volumen': max((k['v'] for k in pm), default=0)},
        'zonas': [{'tipo': 'resistencia' if z.tipo == 'R' else 'soporte',
                   'desde': round(z.en(corte_z)[0], 2), 'hasta': round(z.en(corte_z)[1], 2),
                   'vela': z.origen.split(' ')[0], 'origen': origen(z),
                   'vigente_al_final': z.fin is None or z.fin > corte_z}
                  for z in Z if z.i <= corte_z],
        'eventos': ev,
        'operacion': t and {'setup': t['tipo'], 'sentido': 'alcista' if t['dir'] > 0 else 'bajista',
                            'hora': t['hora'], 'entrada': t['e'], 'stop': t['s'], 'objetivo': t['t'],
                            'riesgo': round(t['r'], 2), 'resultado': t['res'],
                            'puntos': t['pts'], 'salida': t.get('h_out')},
        'avisos': avisos_del_motor(r, corte_z),
    }
    if trades is not None:
        ficha['tu_operacion'] = tu_operacion(r, ev, t, trades, d, V, fed)
    return 'ok', ficha, t


def velas_del_dia(path, d):
    """Las líneas del día en UTC, de las 00:00 al fin de ventana: lo que el motor lee para marcar."""
    fin = lector.cierre_utc(d)
    return ''.join(l for l in open(path, encoding='utf-8')
                   if l.startswith(d + ' ') and int(l[9:13]) <= fin)


def todas_del_dia(path, d):
    """Todas las líneas del día, también las de después de la ventana: con ellas se sabe cómo acaba una
    operación que sigue abierta (R-33). Su huella es la que dice si los datos cambiaron (06/10/2026)."""
    return ''.join(l for l in open(path, encoding='utf-8') if l.startswith(d + ' '))


def marca_abierta(fecha, abierta):
    """`AAAA-MM-DD.abierta` junto a las velas: el AddOn CadenaDiaria la ve y vuelve a exportar el día con
    más tiempo (hasta las 13:30 y, si sigue abierta, hasta las 16:00 de Nueva York). Se borra sola cuando la
    operación ya tiene resultado. Kris, 06/10/2026."""
    m = os.path.join(DIA_MANUAL, f'{fecha}.abierta')
    try:
        if abierta:
            with open(m, 'w', encoding='utf-8') as fh: fh.write('la operación del motor sigue abierta al acabar los datos\n')
        elif os.path.exists(m):
            os.remove(m)
    except OSError as e:
        log(f'{fecha}  no pude {"dejar" if abierta else "quitar"} la marca de operación abierta: {e}')


def comparar(manual, auto, d):
    a, b = velas_del_dia(manual, d).splitlines(), velas_del_dia(auto, d).splitlines()
    if a == b: return None
    sa, sb_ = set(a), set(b)
    solo_m, solo_a = sorted(sa - sb_), sorted(sb_ - sa)
    return (f"la exportación del AddOn difiere de la manual: {len(a)} vs {len(b)} velas; "
            f"primera distinta manual={solo_m[:1]} addon={solo_a[:1]}")


def huella(texto): return hashlib.sha256(texto.encode('utf-8')).hexdigest()


def veredicto(estado, ficha):
    """Lo que el portal pone en la tarjeta de la Sesión, con la forma de las tablas de GALERIA.md:
    «Continuación bajista 9:20» · STOP / TARGET / NO OPERA · «−67,25». None si no hay nada que enseñar."""
    if estado != 'ok': return None
    op = ficha.get('operacion')
    if not op:
        return {'setup': 'el motor no encontró operación en la ventana', 'resultado': 'NO OPERA', 'puntos': '—'}
    if op['puntos'] is None:      # ABIERTA: se llenó y los datos se acaban sin stop ni objetivo (06/10/2026)
        return {'setup': f"{op['setup']} {op['sentido']} {op['hora']}", 'resultado': 'ABIERTA', 'puntos': '—'}
    pts = f"{op['puntos']:+.2f}".replace('.', ',').replace('-', '−')
    return {'setup': f"{op['setup']} {op['sentido']} {op['hora']}", 'resultado': op['resultado'], 'puntos': pts}


def carpeta_dia(fecha):
    """Dónde quedan el gráfico y el .json de un día: una carpeta por año en 03_Bot desde BOT_DESDE."""
    if fecha < BOT_DESDE: return SESIONES
    carpeta = os.path.join(BOT, f'Graficas bot {fecha[:4]}')
    if not os.path.isdir(carpeta):
        os.makedirs(carpeta)
        try:        # oculta (Kris, 28/12/2026): él mira la copia de su OneDrive; esta es la que publica el portal
            import ctypes; ctypes.windll.kernel32.SetFileAttributesW(carpeta, 0x2)
        except Exception: pass
    return carpeta


def guardar_sesion(fecha, estado, ficha):
    """AAAA-MM-DD.json junto al gráfico: el veredicto del motor para el portal (28/09/2026).
    Si el plan tiene el día en su tabla, en el portal manda el plan."""
    v = veredicto(estado, ficha)
    if not v: return
    with open(os.path.join(carpeta_dia(fecha), f'{fecha}.json'), 'w', encoding='utf-8', newline='\n') as fh:
        json.dump({'fecha': fecha, **v, 'fuente': 'motor'}, fh, ensure_ascii=False, indent=2)
        fh.write('\n')


# ── Un día ──────────────────────────────────────────────────────────────────────
def archivos(fecha):
    m, a = os.path.join(DIA_MANUAL, f'{fecha}.txt'), os.path.join(DIA_AUTO, f'{fecha}.txt')
    return (m if os.path.exists(m) else None), (a if os.path.exists(a) else None)


def _ohlc(linea):
    p = linea.strip().split(';')
    return tuple(float(x) for x in p[1:5]) if len(p) >= 6 else None


def fuente(fecha, servidor=None):
    """(ruta, origen, diferencias) de las velas con las que se hace la ficha. Si el bot guardó la ventana tal como la
    vio en vivo (`datos/dia_bot/`), MANDAN sus velas: se escribe una mezcla —la exportación del servidor con las velas
    del bot encima— y se usa esa. Las diferencias con el servidor van a los avisos de la ficha. Diseño:
    docs/disenos/2026-10-19-velas-del-bot.md. (None, None, []) si no hay exportación del servidor."""
    if servidor: origen = 'foto'          # las velas que pidió FotoChaumer al cerrar el trade (setup_del_motor)
    else:
        manual, auto = archivos(fecha)
        servidor = manual or auto
        if not servidor: return None, None, []
        origen = 'manual' if manual else 'addon'
    bot = os.path.join(DIA_BOT, f'{fecha}.txt')
    if not os.path.exists(bot): return servidor, origen, []
    del_bot = {}
    for l in open(bot, encoding='utf-8'):
        if len(l) >= 15 and l[:15] not in del_bot: del_bot[l[:15]] = l.rstrip('\r\n')
    if not del_bot: return servidor, origen, []
    salida, dif, vistas = [], [], set()
    for l in open(servidor, encoding='utf-8'):
        l = l.rstrip('\r\n')
        if len(l) < 15: continue
        b = del_bot.get(l[:15])
        if b is not None:
            vistas.add(l[:15])
            so, sb_ = _ohlc(l), _ohlc(b)
            if so != sb_:
                hm = int(l[9:13]) - 500
                cuerpo = (lambda t: (t[3] > t[0]) - (t[3] < t[0]))
                marca = '  ← cambia el cuerpo' if cuerpo(so) != cuerpo(sb_) else ''
                f = lambda t: ' '.join(f'{x:.2f}' for x in t)
                dif.append(f'{(hm + 2400) % 2400 // 100}:{l[11:13]} · bot {f(sb_)} / servidor {f(so)}{marca}')
            l = b
        salida.append(l)
    salida += [b for k, b in sorted(del_bot.items()) if k not in vistas]      # lo que el bot vio después del servidor
    salida.sort(key=lambda x: x[:15])
    mezcla = os.path.join(DIA_BOT, f'{fecha}.mezcla{".foto" if origen == "foto" else ""}.txt')
    with open(mezcla, 'w', encoding='utf-8', newline='\n') as fh: fh.write('\n'.join(salida) + '\n')
    return mezcla, 'bot', dif


def instrumento(path):
    meta = path[:-4] + '.meta.json'       # lo deja el AddOn al lado del archivo
    try: return json.load(open(meta, encoding='utf-8')).get('instrumento') or 'MNQ'
    except Exception: return 'MNQ'


def procesar(fecha, umbral, desde, fed_set, huella_motor):
    manual, auto = archivos(fecha)
    path, origen, dif_bot = fuente(fecha)
    if not path:
        log(f'{fecha}  sin archivo de velas: nada que subir'); return False
    d = fecha.replace('-', '')
    fed = d in fed_set
    nb = numeros_del_bot(fecha)                 # los números del bot ese día (fase 5): el umbral, entre ellos
    del_perfil = nb['_origen'] == 'supabase'
    if del_perfil: umbral = nb['UMBRAL_VOL']
    else: lector.UMBRAL_VOL = umbral
    lector.FOMC = set(fed_set)
    V = lector.cargar(path)
    try:
        trades = trades_del_dia(fecha)
    except Exception as e:       # sin trades la ficha sale igual; la medición se rehace en la próxima pasada
        log(f'{fecha}  no se pudieron leer los trades ({e}): la ficha va sin tu operación')
        trades = None
    estado, ficha, t = ficha_del_dia(V, d, umbral, fed, trades)
    avisos = ficha.setdefault('avisos', []) if estado == 'ok' else []
    if not del_perfil and datetime.date.fromisoformat(fecha) < desde:
        avisos.append(f'umbral actual ({umbral}, desde {desde:%d/%m/%Y}) aplicado a un día anterior a ese cambio')
    if not fed and estado == 'ok':
        nf = noticias_fed(fecha)
        if nf: avisos.append(f"noticia roja de la Fed ({'; '.join(nf)}) y el día no está en Fechas Especiales como FOMC")
    if origen == 'bot':
        avisos.append('velas de la ventana: las del bot en vivo' + (f' · {len(dif_bot)} distintas del servidor' if dif_bot else ' · iguales al servidor'))
        avisos.extend(f'  {x}' for x in dif_bot[:12])
        if len(dif_bot) > 12: avisos.append(f'  … y {len(dif_bot) - 12} más')
        if dif_bot: log(f'{fecha}  velas del bot: {len(dif_bot)} distintas del servidor')
        try:        # una nota en el .meta.json del bot (p. ej. una vela reconstruida a mano, 19/10/2026) va a los avisos
            nota = json.load(open(os.path.join(DIA_BOT, f'{fecha}.meta.json'), encoding='utf-8')).get('nota')
            if nota: avisos.append(nota)
        except Exception: pass
    if manual and auto:
        dif = comparar(manual, auto, d)
        if dif: avisos.append(dif); log(f'{fecha}  ⚠️ {dif}')
        else: log(f'{fecha}  exportación del AddOn = manual, línea a línea')
    grafico = None
    if estado == 'ok':
        png = os.path.join(carpeta_dia(fecha), f'{fecha}.png')
        ev2, t2 = dia.dibujar(d, png, path, minimo_del_dia(fecha))
        if (t2 and {k: t2[k] for k in ('e', 's', 't', 'res')}) != (t and {k: t[k] for k in ('e', 's', 't', 'res')}):
            raise RuntimeError('el gráfico y la ficha no dan la misma operación')
        grafico = subir_grafico(png, fecha)
        guardar_sesion(fecha, estado, ficha)
        ficha['motor'] = {'umbral_vol': umbral, 'dia_fed': fed, 'huella': huella_motor}
    velas = velas_del_dia(path, d)
    fila = {'fecha': fecha, 'estado': estado, 'instrumento': instrumento(manual or auto), 'umbral_vol': umbral,
            'dia_fed': fed, 'ficha': ficha, 'velas': velas, 'grafico_url': grafico,
            'huella_motor': huella_motor, 'huella_datos': huella(todas_del_dia(path, d)),
            'origen_datos': origen,
            'generada_en': datetime.datetime.now(datetime.timezone.utc).isoformat()}
    sb('POST', 'motor_fichas?on_conflict=fecha', fila, 'resolution=merge-duplicates,return=minimal')
    op = ficha.get('operacion') if estado == 'ok' else None
    marca_abierta(fecha, bool(op) and op.get('puntos') is None)
    res = (f"{op['setup']} {op['sentido']} {op['hora']} → "
           + (f"{op['resultado']} {op['puntos']:+.2f}" if op['puntos'] is not None else 'ABIERTA al acabar los datos')
           if op
           else 'sin operación' if estado == 'ok' else ficha.get('motivo'))
    log(f"{fecha}  {estado} · {res} · {len(avisos)} aviso(s) · {'Fed · ' if fed else ''}{origen}")
    return True


def comparar_todo():
    """Fase 7e: cada día con las dos exportaciones (datos/dia y datos/dia_auto), ¿son idénticas entre
    las 00:00 UTC y el fin de ventana? --pendientes solo apunta las DIFERENCIAS (si la huella no cambia
    no reprocesa el día), así que el "son iguales" hay que pedirlo aquí. No sube nada."""
    fechas = sorted(os.path.basename(p)[:10] for p in glob.glob(os.path.join(DIA_AUTO, '????-??-??.txt')))
    if not fechas: log('comparar: el AddOn aún no ha escrito ningún día'); return 0
    iguales = distintas = 0
    for f in fechas:
        m, a = archivos(f)
        if not m: log(f'{f}  comparar: falta la exportación manual'); continue
        d = f.replace('-', '')
        dif = comparar(m, a, d)
        if dif: distintas += 1; log(f'{f}  comparar: ⚠️ {dif}')
        else:
            iguales += 1
            log(f"{f}  comparar: idénticas ({len(velas_del_dia(a, d).splitlines())} velas del día hasta el fin de ventana)")
    log(f'comparar: {iguales} día(s) idénticos, {distintas} con diferencias')
    return 1 if distintas else 0


def pendientes(n_dias):
    """Los días sin ficha o con velas nuevas. Un motor nuevo NO rehace los días pasados: las gráficas del bot
    se quedan como salieron (Kris, 01/11/2026); las revisadas a mano, en 05_Backtesting/claude/."""
    hoy = datetime.date.today()
    fechas = sorted({os.path.basename(p)[:10] for c in (DIA_MANUAL, DIA_AUTO)
                     for p in glob.glob(os.path.join(c, '????-??-??.txt'))
                     if (hoy - datetime.date.fromisoformat(os.path.basename(p)[:10])).days <= n_dias})
    if not fechas: return []
    hay = {f['fecha']: f for f in sb('GET', f"motor_fichas?fecha=gte.{fechas[0]}&select=fecha,huella_datos")}
    fuera = []
    for f in fechas:
        h = huella(todas_del_dia(fuente(f)[0], f.replace('-', '')))
        if f not in hay or hay[f]['huella_datos'] != h:
            fuera.append(f)
    return fuera


def medir_pendientes(n_dias, huella_motor, fed_set):
    """Pone al día `tu_operacion` en las fichas buenas de los últimos días SIN redibujar ni subir el
    gráfico: solo corre el motor en memoria y reescribe la ficha. Cubre lo que `pendientes` no ve —un
    trade que llega o se corrige después de la ficha— y rellena las fichas de antes del 02/10/2026.
    También cuando cambia el motor (02/12/2026): `procesar` ya no rehace los días pasados, para no tocar las gráficas
    del bot (01/11), y sin esto el juicio de Kris se quedaba con el motor viejo. La ficha conserva lo del bot; solo
    `tu_operacion` se mide con el motor de hoy (`huella_motor` dentro de ella). Nunca tumba la cadena."""
    try:
        desde = (datetime.date.today() - datetime.timedelta(days=n_dias)).isoformat()
        fichas = sb('GET', f'motor_fichas?fecha=gte.{desde}&estado=eq.ok&select=fecha,umbral_vol,dia_fed,ficha')
        if not fichas: return
        trades = sb('GET', f'trades?trade_date=gte.{desde}&select=trade_date,account,market_pos,entry_time,qty,instrument,'
                           'exit_time,entry_price,exit_price,resultado,stop_inicial,objetivo_inicial&order=entry_time')
        por_dia = {}
        for tr in trades: por_dia.setdefault(tr['trade_date'], []).append(tr)
        for fila in fichas:
            f = fila['fecha']; ficha = fila['ficha'] or {}
            del_dia = por_dia.get(f, [])
            lim = limites_de(f, del_dia[0].get('account') if del_dia else cuenta_principal())
            tu = ficha.get('tu_operacion') or {}
            if tu.get('huella') == medir.huella_trades(del_dia, lim) and tu.get('huella_motor') == huella_motor: continue
            path = fuente(f)[0]
            if not path: continue
            d = f.replace('-', '')
            numeros_del_bot(f)
            lector.UMBRAL_VOL = fila.get('umbral_vol') or lector.UMBRAL_VOL
            lector.FOMC = set(fed_set)
            V = lector.cargar(path)
            r = lector.leer_sesion(V, d, minimo_del_dia(f))
            if not r or 'error' in r: continue
            ev, t = lector.detectar_setups(r, solo_reingresos=bool(fila.get('dia_fed')))
            ficha['tu_operacion'] = tu_operacion(r, ev, t, del_dia, d, V, bool(fila.get('dia_fed')))
            sb('PATCH', f'motor_fichas?fecha=eq.{f}', {'ficha': ficha}, 'return=minimal')
            n = len(ficha['tu_operacion']['operaciones'])
            log(f"{f}  tu operación medida con el motor ({n} {'operación' if n == 1 else 'operaciones'})")
    except Exception as e:
        log(f'medir: ❌ {e}')


# ── El aviso de disciplina por Telegram (10/11/2026, D-052) ────────────────────
BOT_TELEGRAM = 'https://trading-journal-bot.kristerock.workers.dev/disciplina'


def avisar_disciplina(n_dias=5):
    """Pide al bot de Telegram «🎯 Disciplina» de los días registrados que aún no se avisaron. Es el
    camino de cuando Kris registró antes de que el motor midiera (el otro, al cerrar el registro, lo
    hace el bot solo). El bot decide: solo días registrados (el candado), con juicio y una vez. Se
    autentica con la service_role, que el bot ya tiene: ningún secreto más en el repositorio.
    Nunca tumba la cadena."""
    try:
        desde = (datetime.date.today() - datetime.timedelta(days=n_dias)).isoformat()
        filas = sb('GET', f'sesiones?select=sesion_date&sesion_date=gte.{desde}'
                          '&registrada_at=not.is.null&disciplina_avisada_at=is.null')
        fechas = sorted(f['sesion_date'] for f in filas or [])
        if not fechas: return
        req = urllib.request.Request(BOT_TELEGRAM, data=json.dumps({'fechas': fechas}).encode('utf-8'),
                                     # Con el User-Agent de Python, Cloudflare la corta antes de llegar al bot (error 1010).
                                     headers={'Content-Type': 'application/json', 'Authorization': f'Bearer {_clave()}',
                                              'User-Agent': 'TradingJournal-cadena/1.0'},
                                     method='POST')
        with urllib.request.urlopen(req, timeout=60) as r:
            res = json.loads(r.read().decode('utf-8') or '{}')
        enviados = [f for f, v in res.items() if v == 'enviado']
        if enviados: log(f"disciplina: aviso por Telegram de {', '.join(enviados)}")
    except Exception as e:
        log(f'disciplina: ❌ {e}')


# ── Publicar las Sesiones (29/09/2026) ─────────────────────────────────────────
def git(*args, timeout=120):
    """git en la raíz del repositorio, sin preguntar nada nunca (corre sin consola, lanzado por NT8)."""
    import subprocess
    env = dict(os.environ, GIT_TERMINAL_PROMPT='0', GCM_INTERACTIVE='never')
    r = subprocess.run(['git', '-C', RAIZ, *args], capture_output=True, text=True, encoding='utf-8',
                       env=env, timeout=timeout, creationflags=getattr(subprocess, 'CREATE_NO_WINDOW', 0))
    return r.returncode, (r.stdout + r.stderr).rstrip()   # rstrip: la 1.ª línea de status empieza por espacio


def publicar_sesiones(ensayo=False):
    """Sube a GitHub (y así al portal) los gráficos y veredictos de claude/ y 03_Bot/ que sean nuevos o hayan
    cambiado, SOLO de los días ya registrados (sesiones.registrada_at). Es el candado del motor (D-026):
    lo que marcó el motor no se ve antes de que Kris registre su lectura, tampoco en el portal.
    Commit solo de esos archivos; si la rama no es main o GitHub va por delante, no sube y lo apunta:
    se reintenta en la siguiente pasada. Nunca tumba la cadena."""
    try:
        rel = os.path.relpath(SESIONES, RAIZ).replace('\\', '/')
        rel_bot = os.path.relpath(BOT, RAIZ).replace('\\', '/')
        ok, rama = git('rev-parse', '--abbrev-ref', 'HEAD')
        if ok != 0: log(f'publicar: git no responde ({rama[:120]})'); return
        if rama != 'main': log(f'publicar: la rama es {rama}, no main: no se sube nada'); return
        _, st = git('status', '--porcelain', '--untracked-files=all', '--', rel, rel_bot)
        cambios = {}
        for ln in st.splitlines():
            ruta = ln[3:].strip().strip('"')          # git entrecomilla las rutas con espacios
            m = re.search(r'(\d{4}-\d{2}-\d{2})\.(png|json)$', ruta)
            carpeta = ruta.rsplit('/', 1)[0]
            if m and (carpeta == rel or re.fullmatch(re.escape(rel_bot) + r'/Graficas bot \d{4}', carpeta)):
                cambios.setdefault(m[1], []).append(ruta)
        if not cambios: return
        filas = sb('GET', 'sesiones?select=sesion_date,registrada_at&registrada_at=not.is.null'
                          f"&sesion_date=in.({','.join(sorted(cambios))})")
        registrados = {f['sesion_date'] for f in filas}
        fuera = sorted(set(cambios) - registrados)
        if fuera: log(f"publicar: {', '.join(fuera)} sin registrar: se quedan en disco hasta que lo estén")
        dias = sorted(set(cambios) & registrados)
        if not dias: return
        rutas = [p for d in dias for p in cambios[d]]
        if ensayo:
            log(f"publicar (ensayo): subiría {', '.join(dias)} · {len(rutas)} archivo(s)"); return
        git('fetch', '-q', 'origin', 'main', timeout=180)
        _, detras = git('rev-list', '--count', 'HEAD..origin/main')
        if detras.strip() not in ('', '0'):
            log(f'publicar: GitHub va {detras.strip()} commit(s) por delante: no se sube; queda para la siguiente pasada'); return
        # Commits locales sin subir: son trabajo de otra sesión, quizá retenido a propósito. El push los
        # publicaría de paso, así que no se sube nada hasta que esa sesión haga su push.
        _, delante = git('rev-list', '--count', 'origin/main..HEAD')
        if delante.strip() not in ('', '0'):
            log(f'publicar: hay {delante.strip()} commit(s) locales sin subir: no se publica para no subirlos de paso'); return
        git('add', '--', *rutas)
        dd = ', '.join(datetime.date.fromisoformat(d).strftime('%d/%m') for d in dias)
        c, out = git('commit', '-q', '-m', f'chore(sesiones): lo que marcó el motor el {dd}',
                     '-m', 'Automático (subir_dia.py): solo días ya registrados, por el candado del motor (D-026, D-029).',
                     '--', *rutas)
        if c != 0: log(f'publicar: el commit falló ({out[:200]})'); return
        c, out = git('push', '-q', 'origin', 'main', timeout=180)
        log(f"publicar: {dd} subido al portal" if c == 0 else f'publicar: commit hecho, pero el push falló ({out[:200]}): se sube con el siguiente push')
    except Exception as e:
        log(f'publicar: ❌ {e}')


def copiar_a_operativas():
    """La copia de los gráficos del bot en la carpeta de Kris (28/12/2026):
    Operativas/AAAA/Estadisticas AAAA/Graficas Bot AAAA. El original se queda en 03_Bot, de donde se publica el portal.
    Solo los que ya están en git y sin cambios, o sea, los de días registrados: el candado (D-026) también vale aquí.
    Añade y actualiza, nunca borra. Nunca tumba la cadena."""
    import shutil, filecmp
    try:
        if not os.path.isdir(OPERATIVAS): return
        rel_bot = os.path.relpath(BOT, RAIZ).replace('\\', '/')
        c1, lista = git('ls-files', '--', rel_bot)
        c2, st = git('status', '--porcelain', '--untracked-files=no', '--', rel_bot)
        if c1 or c2: log('copia a Operativas: git no responde'); return
        tocados = {ln[3:].strip().strip('"') for ln in st.splitlines()}
        nuevos = []
        for ruta in lista.splitlines():
            m = re.fullmatch(re.escape(rel_bot) + r'/Graficas bot (\d{4})/(\d{4}-\d{2}-\d{2}\.png)', ruta)
            origen_png = os.path.join(RAIZ, ruta)
            if not m or ruta in tocados or not os.path.exists(origen_png): continue
            carpeta = os.path.join(OPERATIVAS, m[1], f'Estadisticas {m[1]}', f'Graficas Bot {m[1]}')
            destino = os.path.join(carpeta, m[2])
            if os.path.exists(destino) and filecmp.cmp(origen_png, destino, shallow=True): continue
            os.makedirs(carpeta, exist_ok=True)
            shutil.copy2(origen_png, destino)
            nuevos.append(m[2][:-4])
        if nuevos: log(f"copia a Operativas: {', '.join(nuevos) if len(nuevos) < 6 else str(len(nuevos)) + ' gráficos'}")
    except Exception as e:
        log(f'copia a Operativas: ❌ {e}')


def setup_del_motor(fecha, velas, entrada=None):
    """`--setup-motor AAAA-MM-DD velas.txt` (02/12/2026, Kris: «el motor propone y yo confirmo»). Lo lanza FotoChaumer
    al cerrar el trade, con las velas del día hasta ese momento: el motor lee el día como en la ficha (las velas del
    bot mandan, los números del bot, los límites de la cuenta de Kris) y dice qué setup veía en la vela de su primera
    entrada (`medir.setup_visto`). Imprime una línea `SETUP_MOTOR {json}` ({} si no veía ninguno o no se pudo leer).
    No escribe nada en Supabase ni en motor_fichas: el candado no se toca, la ficha la sigue haciendo la cadena.
    `entrada` = (hora, precio, Long|Short, cuenta) de un trade AÚN ABIERTO (17/12/2026): FotoChaumer la manda en cuanto
    cierra la vela de la entrada, así la propuesta está lista al cerrar el trade. Sin ella, el primer trade de Supabase."""
    global minimo_del_dia
    out = {}
    try:
        d = fecha.replace('-', '')
        umbral, _ = umbral_del_plan()
        fed_set = dias_fed()
        noticias_rojas()
        path, _, _ = fuente(fecha, velas)
        nb = numeros_del_bot(fecha)
        lector.UMBRAL_VOL = nb['UMBRAL_VOL'] if nb['_origen'] == 'supabase' else umbral
        lector.FOMC = set(fed_set)
        if entrada:
            hora, px, lado, cuenta = entrada
            trades = [{'trade_date': fecha, 'entry_time': hora, 'entry_price': float(px), 'market_pos': lado,
                       'account': cuenta, 'qty': 1}]
        else:
            trades = [t for t in (trades_del_dia(fecha) or []) if t.get('entry_time')]
        if trades:
            antes, minimo_del_dia = minimo_del_dia, (lambda f: 1)     # la ventana aún no acabó: basta lo que haya
            try:
                estado, ficha, _ = ficha_del_dia(lector.cargar(path), d, lector.UMBRAL_VOL, d in fed_set, trades[:1])
            finally:
                minimo_del_dia = antes
            ops = (ficha.get('tu_operacion') or {}).get('operaciones') or [] if estado == 'ok' else []
            visto = medir.setup_visto(ops[0]) if ops else None
            if visto: out = {**visto, 'hora': ops[0]['hora']}
            log(f'{fecha}  setup del motor para la entrada de las {ops[0]["hora"] if ops else "?"}: '
                f'{(visto or {}).get("codigo") or "ninguno"}' + ('' if estado == 'ok' else f' ({estado})'))
        else:
            log(f'{fecha}  setup del motor: aún no hay trade en Supabase')
    except Exception as e:
        log(f'{fecha}  setup del motor: ❌ {e}')
    print('SETUP_MOTOR ' + json.dumps(out, ensure_ascii=False))
    return 0


def main(argv):
    if '--setup-motor' in argv:
        i = argv.index('--setup-motor')
        extra = argv[i + 3:i + 7]
        return setup_del_motor(argv[i + 1], argv[i + 2], tuple(extra) if len(extra) == 4 and ':' in extra[0] else None)
    if '--comparar' in argv: return comparar_todo()
    if '--publicar' in argv:
        publicar_sesiones(ensayo='--ensayo' in argv)
        if '--ensayo' not in argv: copiar_a_operativas()
        return 0
    huella_motor = hashlib.sha256(open(os.path.join(BT, 'lector.py'), 'rb').read()).hexdigest()
    try:
        umbral, desde = umbral_del_plan()
    except Exception as e:
        log(f'❌ {e}: no se sube nada (el umbral no se inventa)'); return 1
    fed_set = dias_fed()
    noticias_rojas()
    plan_desfasado()
    if '--pendientes' in argv:
        n = int(argv[argv.index('--dias') + 1]) if '--dias' in argv else 10
        fechas = pendientes(n)
        if not fechas:
            log('pendientes: nada que subir')
            medir_pendientes(n, huella_motor, fed_set)
            avisar_disciplina()
            publicar_sesiones(); copiar_a_operativas(); return 0
    else:
        fechas = [a for a in argv if re.fullmatch(r'\d{4}-\d{2}-\d{2}', a)]
        if not fechas: print(__doc__); return 1
    fallos = 0
    for f in fechas:
        try:
            procesar(f, umbral, desde, fed_set, huella_motor)
        except Exception as e:
            fallos += 1
            log(f'{f}  ❌ {e}')
            with open(os.path.join(SALIDA, 'registro.txt'), 'a', encoding='utf-8') as fh: traceback.print_exc(file=fh)
            try:
                sb('POST', 'motor_fichas?on_conflict=fecha',
                   {'fecha': f, 'estado': 'error', 'ficha': {'motivo': str(e)[:500]}, 'huella_motor': huella_motor},
                   'resolution=ignore-duplicates,return=minimal')   # una ficha buena no se pisa con un error
            except Exception: pass
    if '--pendientes' in argv:
        medir_pendientes(n, huella_motor, fed_set)
    avisar_disciplina()
    publicar_sesiones()
    copiar_a_operativas()
    return 1 if fallos else 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
