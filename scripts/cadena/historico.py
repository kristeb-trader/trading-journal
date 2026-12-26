# -*- coding: utf-8 -*-
"""
EL BOT EN LOS DÍAS DE ANTES (26/12/2026): fichas SIMULADAS con su gráfico para el calendario Bot del Journal.

    python scripts/cadena/historico.py 2026-01-01 2026-03-31 --ensayo    corre el motor y dibuja; no sube nada
    python scripts/cadena/historico.py 2026-01-01 2026-03-31             sube los gráficos y crea las fichas

Las velas salen de lo que guarda NinjaTrader (Documentos/NinjaTrader 8/db/minute, archivos .ncd de MNQ), leídas aquí.
Las reglas y los límites son los de HOY (100 puntos y $200) en todos los días, como en el barrido del 26/12/2026.
Solo CREA: un día que ya tiene ficha se salta, y nunca pasa del 31/08/2026 (desde septiembre, lo de la cadena).
Los gráficos van a Cloudinary y su copia a la carpeta temporal: nada en chaumer/, para que no salgan en el portal.
La ficha va sin `tu_operacion`: la disciplina de Kris de esos días no se mide con el motor.
"""
import os, sys, struct, datetime, glob, tempfile, collections, concurrent.futures
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import subir_dia as S
lector, dia = S.lector, S.dia

HASTA = '2026-08-31'
STOP_MAX, RIESGO_MAX, UMBRAL = 100.0, 200.0, 8000
NCD = os.path.join(os.path.expanduser('~'), 'Documents', 'NinjaTrader 8', 'db', 'minute')
# El contrato vigente cada día (el corte, el fin de semana del cambio)
CONTRATOS = [('MNQ 03-26', '2026-01-01', '2026-03-13'), ('MNQ 06-26', '2026-03-14', '2026-06-11'),
             ('MNQ 09-26', '2026-06-12', '2026-09-11')]
_TAM = {0: 0, 1: 1, 2: 2, 3: 4}
_VOL = {0: (0, 0), 1: (1, 1), 2: (1, 100), 3: (1, 500), 4: (1, 1000), 5: (2, 1), 6: (4, 1), 7: (8, 1)}


def leer_ncd(ruta):
    """Las velas de 1 minuto de un .ncd: [(hora de cierre UTC, o, h, l, c, v)]. NinjaTrader guarda la hora de Colombia.
    Cada vela: dos bytes de tamaños y los saltos en ticks (apertura contra la apertura anterior; máximo y mínimo contra
    la apertura; cierre contra el mínimo). Comprobado contra lo que exporta la cadena, vela a vela."""
    b = open(ruta, 'rb').read()
    tick, o = struct.unpack_from('<dd', b, 4)
    t = datetime.datetime(1, 1, 1) + datetime.timedelta(microseconds=struct.unpack_from('<q', b, 20)[0] // 10)
    p, n, out = 28, round(o / tick), []

    def u(k):
        nonlocal p
        v = int.from_bytes(b[p:p + k], 'big'); p += k
        return v
    while p < len(b):
        a, c = b[p], b[p + 1]; p += 2
        k = _TAM[a & 3]; t += datetime.timedelta(minutes=u(k) if k else 1)
        k = _TAM[(a >> 2) & 3]; n += u(k) - (1 << (8 * k - 1)) if k else 0
        hi, lo, ci = u(_TAM[(c >> 4) & 3]), u(_TAM[(c >> 6) & 3]), u(_TAM[c & 3])
        k, m = _VOL[a >> 5]; v = u(k) * m
        out.append((t + datetime.timedelta(hours=5), n * tick, (n + hi) * tick, (n - lo) * tick, (n - lo + ci) * tick, v))
    if p != len(b): raise ValueError(f'{ruta}: no se pudo leer entero')
    return out


def velas(desde, hasta):
    """{fecha: (contrato, [líneas como las del AddOn])}, de lunes a viernes, por día UTC."""
    dias = {}
    for c, a, z in CONTRATOS:
        a, z = max(a, desde), min(z, hasta)
        if a > z: continue
        for ruta in sorted(glob.glob(os.path.join(NCD, c, '*.Last.ncd'))):
            f = os.path.basename(ruta)[:8]; f = f'{f[:4]}-{f[4:6]}-{f[6:]}'
            un = datetime.timedelta(days=1)
            if not (datetime.date.fromisoformat(a) - un <= datetime.date.fromisoformat(f) <= datetime.date.fromisoformat(z) + un): continue
            for t, *k in leer_ncd(ruta):
                d = f'{t:%Y-%m-%d}'
                if a <= d <= z and t.weekday() < 5:
                    dias.setdefault(d, (c, {}))[1][t] = f'{t:%Y%m%d %H%M%S};' + ';'.join(f'{x:.10g}' for x in k) + '\n'
    return {d: (c, [v[t] for t in sorted(v)]) for d, (c, v) in sorted(dias.items())}


def main(argv):
    fechas = [a for a in argv if a[:2] == '20']
    if len(fechas) != 2: print(__doc__); return 1
    desde, hasta = fechas[0], min(fechas[1], HASTA)
    ensayo = '--ensayo' in argv
    lector.STOP_MAX, lector.RIESGO_MAX, lector.UMBRAL_VOL = STOP_MAX, RIESGO_MAX, UMBRAL
    lector.VUELTA_EN_VELA_DESDE = 20000101            # las reglas de hoy, también en los días de antes
    hay = {f['fecha'] for f in S.sb('GET', f'motor_fichas?fecha=gte.{desde}&fecha=lte.{hasta}&select=fecha')}
    tmp = os.path.join(tempfile.gettempdir(), 'bot-historico'); os.makedirs(tmp, exist_ok=True)
    huella_motor, listas, cuenta, puntos = S.huella_del_motor(), [], collections.Counter(), 0.0
    for f, (contrato, lineas) in velas(desde, hasta).items():
        if f in hay: print(f, 'ya tiene ficha: no se toca'); continue
        d = f.replace('-', ''); fed = d in lector.FOMC
        ruta = os.path.join(tmp, f + '.txt')
        with open(ruta, 'w', encoding='utf-8', newline='\n') as fh: fh.writelines(lineas)
        V = lector.cargar(ruta)
        estado, ficha, t = S.ficha_del_dia(V, d, UMBRAL, fed)
        if estado == 'sin_jornada': print(f, 'sin ventana (festivo): sin ficha'); cuenta['sin ventana'] += 1; continue
        png = None
        if estado == 'ok':
            png = os.path.join(tmp, f + '.png')
            _, t2 = dia.dibujar(d, png, ruta)
            if (t and (t['e'], t['s'], t['t'], t['res'])) != (t2 and (t2['e'], t2['s'], t2['t'], t2['res'])):
                raise RuntimeError(f'{f}: el gráfico y la ficha no dan la misma operación')
            ficha['avisos'].append('simulado con las reglas y los límites vigentes el 26/12/2026 (100 puntos y $200)')
            if f not in {f'{n[:4]}-{n[4:6]}-{n[6:]}' for n in lector.NOTICIAS} and f < '2026-06-01':
                ficha['avisos'].append('sin noticias registradas en el Journal antes de junio de 2026')
            ficha['motor'] = {'umbral_vol': UMBRAL, 'dia_fed': fed, 'huella': huella_motor,
                              'stop_max': STOP_MAX, 'riesgo_max': RIESGO_MAX, 'historico': True}
        op = ficha.get('operacion')
        cuenta[op['resultado'] if op else estado if estado != 'ok' else 'sin operación'] += 1
        puntos += (op or {}).get('puntos') or 0
        listas.append((png, {'fecha': f, 'estado': estado, 'instrumento': contrato, 'umbral_vol': UMBRAL, 'dia_fed': fed,
                             'ficha': ficha, 'velas': S.velas_del_dia(ruta, d), 'huella_motor': huella_motor,
                             'huella_datos': S.huella(S.todas_del_dia(ruta, d)), 'origen_datos': 'manual'}))
    print(f'{len(listas)} días · {dict(cuenta)} · {puntos:+.2f} puntos · gráficos en {tmp}')
    if ensayo: return 0

    def subir(x):
        png, fila = x
        fila['grafico_url'] = S.subir_grafico(png, fila['fecha']) if png else None
        fila['generada_en'] = datetime.datetime.now(datetime.timezone.utc).isoformat()
        S.sb('POST', 'motor_fichas?on_conflict=fecha', fila, 'resolution=ignore-duplicates,return=minimal')
        return fila['fecha']
    fallos = 0
    with concurrent.futures.ThreadPoolExecutor(4) as ex:
        for fut in {ex.submit(subir, x): x for x in listas}:
            try: fut.result()
            except Exception as e: fallos += 1; print('❌', e)
    print(f'{len(listas) - fallos} fichas creadas, {fallos} fallos (repetir el mismo comando completa lo que falte)')
    return 1 if fallos else 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
