# -*- coding: utf-8 -*-
"""
TU OPERACIÓN, MEDIDA CON EL MOTOR (02/10/2026 · ruta A de D-034: «el motor mide, el Coach juzga»).

El Coach medía a ojo sobre la imagen la operación de Kris; el motor medía la suya con las velas
exactas, y nadie comparaba las dos. Esto pone la operación de Kris al lado de lo que marcó el motor,
con números, para que el Coach no tenga que adivinar ni preguntar.

NO AÑADE REGLAS (chaumer/CLAUDE.md, regla 1). Solo usa lo que el motor ya aplica a su propia
operación —el objetivo libre de zonas vigentes (`lector._libre`), el stop máximo (el del perfil de su cuenta, D-055),
la ventana de la noticia roja (`lector._noticia`)— y los eventos que el propio motor anotó a esa
hora. Lo que no se puede deducir se queda en None: el Coach dice «no se puede saber».

El stop y el objetivo de Kris no están en la tabla de trades: se deducen de la salida y del 1:1 del
plan. Si salió por stop, la salida es el stop; si salió por objetivo, la salida es el objetivo. Una
salida a mano (BE o sin resultado) no permite deducir ninguno de los dos.
"""
import re, json, hashlib
import lector

COINCIDE_VELAS = 2      # la operación del motor «es la misma» si llena a ±2 velas y en el mismo sentido
EVENTOS_ANTES = 15      # minutos de eventos del motor antes de la entrada de Kris
# Sube cuando cambia lo que se mide: entra en la huella y obliga a medir de nuevo las fichas ya hechas.
# 2 (10/11/2026): el juicio de cada operación («¿cumplía las reglas?») y los contratos.
# 3 (12/11/2026): el juicio solo mira las reglas de SU entrada; nada se compara con la operación del bot.
# 4 (17/11/2026, D-055): con los límites del perfil de su cuenta en esa fecha (parametros_*), no los del bot,
#   y con los eventos de una pasada del motor hecha con su stop máximo.
# 5 (18/11/2026): esa pasada, en modo auditoría (sin orden propia): el motor no deja de mirar tras llenar la suya, y
#   un trade de Kris posterior se juzga igual (02/11). «El bot es aparte: la disciplina mide mis entradas».
# 6 (18/11/2026): los días SIN trade también se juzgan (Kris: «si realmente no se presentó un setup válido y no se
#   operó, eso es cumplir disciplina»; puede que no se entrara por miedo). Va en `tu_operacion.sin_trade`.
# 7 (02/12/2026): «tu gráfico del motor»: lo que marcaba el motor hasta tu entrada.
# 8 (02/12/2026): ese gráfico va a la carpeta de fotos de NinjaTrader (AAAA-MM-DD-motor.png), no al Journal.
# 9 (02/12/2026): tu entrada se juzga contra la ORDEN del plan, no contra una ventana de minutos (`orden_del_plan`):
#   vale si al llenarte había una orden válida puesta, sin cancelar y a 4 ticks o menos de tu precio. Kris: entrar
#   antes de la consecución «es entrada anticipada, se incumple reglas»; «máximo 4 ticks».
MEDIR_VERSION = 9
TICKS_DE_MAS = 4        # lo que tu precio de entrada puede separarse del de la orden del plan
MISMO_SETUP = 5.0       # puntos: una orden más lejos de tu entrada es otro setup, no el tuyo

# ── El juicio: ¿tu trade cumplía las reglas? (10/11/2026, docs/disenos/2026-11-10-disciplina-reglas.md) ──
# Solo las reglas de la entrada de Kris (12/11, D-053): NO se compara con la operación del bot —ni
# para dar por bueno un trade que coincide con ella—. Tampoco añade reglas: lee lo que ya mide esta
# medición y lo que el motor decidió en la vela de la entrada para ESE setup. Los motivos del motor se
# reconocen por su frase (lector.py); uno que no case va a 'otra' con su texto, no se pierde. Si
# lector.py cambia sus frases, se revisa esta tabla.
MOTIVOS = [
    (r'riesgo ([\d.]+) pts', 'stop_max'),
    (r'pasa del punto de referencia', 'punto_referencia'),
    (r'choca con', 'objetivo_zona'),
    (r'primer IRI', 'primer_iri'),
    (r'sin consecución', 'consecucion'),
    (r'retroceso se pasó|no la rompió|no es fluida|rompimiento directo', 'fluidez'),
    (r'día de Fed', 'fed'),
    (r'zona de premercado', 'premercado'),
]
TEXTO = {
    'punto_referencia': 'el objetivo pasaba del punto de referencia',
    'objetivo_zona': 'el objetivo chocaba con una zona',
    'primer_iri': 'primer IRI tras un movimiento contrario: el plan espera el segundo',
    'consecucion': 'sin consecución',
    'fluidez': 'la corrida no era fluida',
    'fed': 'continuación en día de Fed',
    'premercado': 'rompimiento de una zona de premercado: sin continuación',
}
ORDEN = re.compile(r'\s*(\d{1,2}):(\d{2})\s+(CONTINUACI[OÓ]N|REINGRESO)\b.*?\b(alcista|bajista)\b.*?'
                   r'entrada ([\d.]+) · stop ([\d.]+) · objetivo ([\d.]+) · riesgo ([\d.]+)\s+✓ orden enviada')


def orden_del_plan(ev, D, i_fill, sentido, e, fin_v):
    """La orden del plan que valía para TU entrada (02/12/2026). Las órdenes son las «✓ orden enviada» de la pasada de
    auditoría (cada setup, solo); su vida se sigue con las mismas reglas que el motor aplica a la suya: se puede llenar
    desde la vela siguiente a la que la pone, caduca a las 5 velas sin consecución, la cancela que el precio vuelva al
    punto del stop (también dentro de la vela del llenado, por su color) y el fin de ventana.
    → {'estado': 'viva'|'anticipada'|'lejos'|'cancelada', 'hora', 'tipo', 'entrada', 'riesgo', 'motivo'} o None."""
    if i_fill is None: return None
    por_minuto = {lector._minutos(k): i for i, k in enumerate(D)}
    tol = TICKS_DE_MAS * lector.TICK + 1e-9
    nd = 1 if sentido == 'alcista' else -1
    viva = lejos = cancelada = anticipada = None
    for l in ev or []:
        m = ORDEN.match(l)
        if not m or m[4] != sentido: continue
        i_ev = por_minuto.get(int(m[1]) * 60 + int(m[2]))
        # Las de las últimas PLAZO+1 velas (las de antes ya habían caducado) y las que pone en tu vela o en las 2 siguientes.
        if i_ev is None or i_ev < i_fill - lector.PLAZO - 1 or i_ev > i_fill + 2: continue
        o = {'hora': f'{m[1]}:{m[2]}', 'tipo': m[3].capitalize().replace('Continuacion', 'Continuación'),
             'entrada': float(m[5]), 'stop': float(m[6]), 'riesgo': float(m[8])}
        if i_ev >= i_fill:                      # el plan la pone en la vela de tu llenado o después
            anticipada = anticipada or dict(o, estado='anticipada'); continue
        if abs(e - o['entrada']) > MISMO_SETUP: continue     # a más distancia es otro setup, no el tuyo
        # La del retroceso nuevo (plan 3.64) no se cancela porque el precio pase su stop: su stop se mueve con él.
        retro = 'stop del retroceso nuevo' in l
        motivo = None
        for j in range(i_ev + 1, i_fill + 1):
            k = D[j]
            if j - i_ev > lector.PLAZO: motivo = 'caducó: 5 velas sin consecución'; break
            toca_stop = not retro and ((k['l'] <= o['stop']) if nd > 0 else (k['h'] >= o['stop']))
            if j == i_fill:
                if toca_stop and ((k['c'] >= k['o']) if nd > 0 else (k['c'] < k['o'])):
                    motivo = 'el precio volvió al punto del stop antes de llenar'
                break
            if toca_stop: motivo = 'el precio volvió al punto del stop'; break
            if lector.hm(k) >= fin_v - 1: motivo = 'fin de ventana'; break
        if motivo:
            cancelada = dict(o, estado='cancelada', motivo=motivo); continue
        if abs(e - o['entrada']) <= tol: viva = dict(o, estado='viva')
        elif lejos is None or abs(e - o['entrada']) < abs(e - lejos['entrada']): lejos = dict(o, estado='lejos')
    # Una orden ya puesta que te pilla cerca dice más que una que el plan pondría después (22/10: la de las 9:00 estaba
    # puesta a 3 pts; la de las 9:01, en tu vela).
    return viva or lejos or anticipada or cancelada


def _minutos_hhmm(h):
    a, b = str(h).split(':')[:2]
    return int(a) * 60 + int(b)


def _r(x): return None if x is None else round(x, 2)


def limites_del_bot():
    """Los límites del plan (los del bot): los de `reglas.json`, que lee el motor."""
    return {'perfil': None, 'STOP_MAX': float(lector.STOP_MAX), 'RIESGO_MAX': float(lector.RIESGO_MAX)}


def huella_trades(trades, limites=None):
    """Cambia si cambia algo de los trades del día que entre en la medición, o los límites de su perfil."""
    claves = ('market_pos', 'entry_time', 'exit_time', 'entry_price', 'exit_price', 'resultado', 'qty',
              'stop_inicial', 'objetivo_inicial')
    filas = sorted(json.dumps({k: str(t.get(k)) for k in claves}, sort_keys=True) for t in trades)
    filas.append(f'medir v{MEDIR_VERSION}')
    if limites: filas.append(json.dumps({k: limites.get(k) for k in ('STOP_MAX', 'RIESGO_MAX')}, sort_keys=True))
    return hashlib.sha256('\n'.join(filas).encode('utf-8')).hexdigest()[:16]


def _usd_punto(tr): return 2 if re.match(r'\s*MNQ', str(tr.get('instrument') or 'MNQ'), re.I) else 20


def _n(x): return f'{x:.0f}' if float(x) == int(x) else f'{x:.2f}'.rstrip('0').replace('.', ',')


def juicio(op, i, tr, limites=None):
    """¿La operación cumplía las reglas? → {cumple, regla, texto}. i = su orden en el día (0 = la primera).
    La primera comprobación que salta manda: lo medido por esta medición, y después lo que decidió el motor
    para su setup en la vela de la entrada (entre 2 minutos antes y la del llenado, en el mismo sentido).
    `limites`: los del perfil de su cuenta (D-055); sin ellos, los del bot. Los eventos tienen que venir de
    una pasada del motor con ese mismo STOP_MAX (subir_dia.eventos_con_stop)."""
    lim = limites or limites_del_bot()
    stop_max, riesgo_max = float(lim['STOP_MAX']), float(lim['RIESGO_MAX'])
    def mal(regla, texto): return {'cumple': False, 'regla': regla, 'texto': texto}
    riesgo = op.get('riesgo')
    if i > 0: return mal('una_operacion', 'segunda operación del día')
    if riesgo is not None and riesgo > stop_max:
        return mal('stop_max', f'stop de {riesgo:.0f} pts (tu máximo son {_n(stop_max)})')
    if op.get('en_ventana') is False: return mal('ventana', 'fuera de la ventana 09:30–11:30 ET')
    if op.get('noticia_cerca'): return mal('noticia', f"en la ventana de la noticia de las {op['noticia_cerca']}")
    if op.get('objetivo_libre') is False: return mal('objetivo_zona', TEXTO['objetivo_zona'])

    # La orden del plan (MEDIR_VERSION 9): manda sobre lo que el motor anotó cerca de tu entrada.
    o = op.get('orden_plan')
    if o and o['estado'] == 'viva':
        qty = int(tr.get('qty') or 0) if tr else 0
        caben = int(riesgo_max // (o['riesgo'] * _usd_punto(tr))) if qty else None
        return (mal('contratos', f'{qty} contratos (con ${_n(riesgo_max)} cabían {caben})') if caben is not None and qty > caben
                else {'cumple': True, 'regla': None, 'texto': 'setup válido del plan'})
    if o and o['estado'] == 'anticipada':
        return mal('anticipada', f"entrada anticipada: el plan ponía la orden a las {o['hora']}, al confirmarse la consecución")
    if o and o['estado'] == 'lejos':
        return mal('precio', f"entraste en {_n(op['entrada'])} y la orden del plan estaba en {_n(o['entrada'])} "
                             f"(máximo {TICKS_DE_MAS} ticks)")
    if o and o['estado'] == 'cancelada':
        return mal('orden_cancelada', f"la orden del plan de las {o['hora']} ya no existía: {o['motivo']}")

    m = _minutos_hhmm(op['hora'])
    hallado = None
    for l in op.get('eventos_motor') or []:
        mm = re.match(r'\s*(\d{1,2}):(\d{2})\s+(.*)', l)
        if not mm or not (m - 2 <= int(mm[1]) * 60 + int(mm[2]) <= m + 1): continue
        txt = mm[3]
        sentido = ('alcista' if re.search(r'alcista|rompimiento de R ', txt) else
                   'bajista' if re.search(r'bajista|rompimiento de S ', txt) else None)
        if sentido != op['sentido']: continue
        if '✓ orden enviada' in txt and 'orden_plan' in op:
            continue                            # la decide orden_del_plan (versión 9)
        if '✓ orden enviada' in txt:
            # Los contratos que caben en el riesgo máximo, con el stop que el plan da a SU setup (el
            # deslizamiento de la salida no cuela falsos fallos); sin él, con el suyo.
            g = re.search(r'riesgo ([\d.]+)', txt)
            r_c = float(g[1]) if g else riesgo
            qty = int(tr.get('qty') or 0) if tr else 0
            caben = int(riesgo_max // (r_c * _usd_punto(tr))) if r_c and qty else None
            hallado = (mal('contratos', f'{qty} contratos (con ${_n(riesgo_max)} cabían {caben})') if caben is not None and qty > caben
                       else {'cumple': True, 'regla': None, 'texto': 'setup válido del plan'})
        elif '✗' in txt:
            motivo = txt.split('✗', 1)[1].strip(' —')
            # El motor junta los motivos con « · ». Un «riesgo X pts» dentro del máximo de Kris no es motivo para
            # él (D-055): pasa cuando los eventos vienen de la pasada con el stop del bot (ver medir()).
            partes = [m for m in motivo.split(' · ')
                      if not ((g := re.search(MOTIVOS[0][0], m)) and float(g[1]) <= stop_max)]
            if not partes:
                g = re.search(r'riesgo ([\d.]+)', txt)
                r_c = float(g[1]) if g else riesgo
                qty = int(tr.get('qty') or 0) if tr else 0
                caben = int(riesgo_max // (r_c * _usd_punto(tr))) if r_c and qty else None
                hallado = (mal('contratos', f'{qty} contratos (con ${_n(riesgo_max)} cabían {caben})') if caben is not None and qty > caben
                           else {'cumple': True, 'regla': None, 'texto': 'setup válido del plan'})
                continue
            motivo = ' · '.join(partes)
            for patron, regla in MOTIVOS:
                g = re.search(patron, motivo)
                if not g: continue
                if regla == 'stop_max':   # el stop del plan, no el suyo (el suyo ya pasó la regla 2)
                    hallado = mal(regla, f'con el stop del plan ({float(g[1]):.0f} pts) pasaba de tu máximo ({_n(stop_max)})')
                else:
                    hallado = mal(regla, TEXTO[regla])
                break
            else:
                hallado = mal('otra', motivo[:120])
    return hallado or mal('sin_setup', 'el motor no veía ningún setup a esa hora')


def setup_visto(op):
    """El setup que el motor veía a la hora de la entrada de Kris (02/12/2026): con la misma ventana y el mismo sentido
    que `juicio` (de 2 minutos antes a la vela del llenado), el tipo de la línea del motor, válida o descartada.
    → {'codigo': 'continuacion_bajista', 'valido': bool, 'linea': …} o None si el motor no veía ninguno.
    Es solo la PROPUESTA de Telegram: Kris la confirma o la cambia; no entra en la disciplina."""
    m = _minutos_hhmm(op['hora'])
    visto = None
    for l in op.get('eventos_motor') or []:
        mm = re.match(r'\s*(\d{1,2}):(\d{2})\s+(.*)', l)
        if not mm or not (m - 2 <= int(mm[1]) * 60 + int(mm[2]) <= m + 1): continue
        txt = mm[3]
        sentido = ('alcista' if re.search(r'alcista|rompimiento de R ', txt) else
                   'bajista' if re.search(r'bajista|rompimiento de S ', txt) else None)
        tipo = re.search(r'\b(CONTINUACI[OÓ]N|REINGRESO)\b', txt)
        if sentido != op['sentido'] or not tipo or ('✓' not in txt and '✗' not in txt): continue
        valido = '✓' in txt
        if visto and visto['valido'] and not valido: continue      # un setup válido manda sobre uno descartado
        fam = 'reingreso' if tipo[1] == 'REINGRESO' else 'continuacion'
        visto = {'codigo': f'{fam}_{sentido}', 'valido': valido, 'linea': l.strip()}
    return visto


def _eventos_cerca(ev, desde, hasta):
    out = []
    for l in ev:
        m = re.match(r'\s*(\d{1,2}):(\d{2})\s', l)
        if m and desde <= int(m[1]) * 60 + int(m[2]) <= hasta: out.append(l.strip())
    return out[-8:]


def medir(r, ev, t, trades, dia, limites_de=None, ev_de=None):
    """r, ev, t: lo que devuelven lector.leer_sesion y lector.detectar_setups ese día.
    trades: las filas de `trades` del día. dia: 'AAAAMMDD'. Devuelve la lista de operaciones medidas.
    limites_de(tr) → los límites del perfil de la cuenta de ese trade (D-055); sin él, los del bot.
    ev_de(stop_max) → (eventos, operación) de una pasada del motor con ese stop máximo; sin él, `ev`."""
    D, Z = r['D'], r['Z']
    por_minuto = {lector._minutos(k): i for i, k in enumerate(D)}
    ops = []
    for tr in sorted(trades, key=lambda x: str(x.get('entry_time') or '')):
        if not tr.get('entry_time') or tr.get('entry_price') is None: continue
        nd = -1 if re.search(r'short|sell', str(tr.get('market_pos') or ''), re.I) else 1
        e = float(tr['entry_price'])
        x = float(tr['exit_price']) if tr.get('exit_price') is not None else None
        res = (tr.get('resultado') or '').lower() or None
        m_ent = _minutos_hhmm(tr['entry_time'])
        # La vela del llenado es la que CIERRA en el minuto siguiente: NinjaTrader y el motor
        # etiquetan cada vela por su hora de cierre (08:47:05 → la vela de las 8:48).
        i_fill = por_minuto.get(m_ent + 1)

        # Los de tu orden, si NinjaTrader los apuntó (SupabaseAutoExport, 02/12/2026); si no, deducidos con el 1:1.
        si, oi = tr.get('stop_inicial'), tr.get('objetivo_inicial')
        if si is not None and oi is not None:
            st, obj = float(si), float(oi); riesgo = abs(e - st)
            deduccion = 'el stop y el objetivo de tu orden, tal como los pusiste al entrar (NinjaTrader)'
        elif res == 'stop' and x is not None:
            st, riesgo = x, abs(e - x); obj = e + riesgo * nd
            deduccion = 'salió por stop: el stop es la salida y el objetivo, el mismo recorrido (1:1)'
        elif res == 'target' and x is not None:
            obj, riesgo = x, abs(x - e); st = e - riesgo * nd
            deduccion = 'salió por objetivo: el objetivo es la salida y el stop, el mismo recorrido (1:1)'
        else:
            st = obj = riesgo = None
            deduccion = 'salida a mano: el stop y el objetivo no se pueden deducir'

        op = dict(hora=str(tr['entry_time'])[:5], sentido='alcista' if nd > 0 else 'bajista',
                  entrada=_r(e), salida=_r(x), resultado=res, stop=_r(st), objetivo=_r(obj),
                  riesgo=_r(riesgo), deduccion=deduccion,
                  vela=(f"{lector.col(D[i_fill]) // 100}:{D[i_fill]['t'][2:4]}" if i_fill is not None else None))

        lim = (limites_de(tr) if limites_de else None) or limites_del_bot()
        # Los eventos de la pasada de auditoría (subir_dia.eventos_con_stop): con su stop máximo y sin orden propia,
        # así el motor mira el día entero y no deja de buscar setups tras llenar la suya. Sin ella (sin velas), los de
        # la pasada normal, donde el juicio no cuenta el «riesgo X pts» que quepa en su máximo.
        ev_op = ev
        if ev_de:
            ek, _ = ev_de(float(lim['STOP_MAX'])) or (None, None)
            if ek is not None: ev_op = ek
        op['limites'] = lim
        op['en_ventana'] = i_fill is not None and r['b'] < i_fill <= r['fin']
        op['riesgo_dentro_del_maximo'] = None if riesgo is None else riesgo <= float(lim['STOP_MAX'])
        op['stop_maximo'] = float(lim['STOP_MAX'])

        # El objetivo, con el mismo filtro que el motor aplica a su orden (zonas vivas en el camino),
        # mirado en la vela anterior al llenado: ahí la orden ya estaba puesta.
        if obj is not None and i_fill is not None:
            libre, z = lector._libre(Z, i_fill - 1, e, obj)
            op['objetivo_libre'] = libre
            if not libre:
                lo, hi = z.en(i_fill - 1)
                op['zona_en_el_camino'] = (f"{'resistencia' if z.tipo == 'R' else 'soporte' if z.tipo == 'S' else 'zona'} "
                                           f"{lo:.2f}-{hi:.2f} (vela {z.origen})")
        else:
            op['objetivo_libre'] = None

        T = lector._noticia(dia, m_ent, lector.VENTANA_NOTICIA)
        op['noticia_cerca'] = lector._hhmm(T) if T is not None else None

        # La operación del motor, y si es la misma que la de Kris.
        if t:
            mot = dict(setup=t['tipo'], sentido='alcista' if t['dir'] > 0 else 'bajista', hora=t['hora'],
                       entrada=_r(t['e']), stop=_r(t['s']), objetivo=_r(t['t']), riesgo=_r(t['r']),
                       resultado=t.get('res'), puntos=_r(t.get('pts')))
            op['motor'] = mot
            op['coincide'] = (t['dir'] == nd and i_fill is not None
                              and abs(t['i_fill'] - i_fill) <= COINCIDE_VELAS)
            if op['coincide'] and riesgo is not None:
                op['diferencias'] = dict(entrada=_r(e - t['e']), stop=_r(st - t['s']),
                                         objetivo=_r(obj - t['t']), riesgo=_r(riesgo - t['r']))
        else:
            op['motor'] = None
            op['coincide'] = False

        # Lo que anotó el motor justo antes de la entrada: ahí está el stop que el plan le daba a ese
        # rompimiento aunque lo descartara («CONTINUACIÓN alcista · entrada … · stop … ✗ descartado — …»).
        # Con los límites de su perfil: un setup que el plan descarta por 90 pts vale con 100 (D-055).
        op['eventos_motor'] = _eventos_cerca(ev_op, m_ent + 1 - EVENTOS_ANTES, m_ent + 1)
        op['orden_plan'] = orden_del_plan(ev_op, D, i_fill, op['sentido'], e, r.get('fin_v') or 9999)
        op['contratos'] = int(tr['qty']) if tr.get('qty') is not None else None
        op['juicio'] = juicio(op, len(ops), tr, lim)
        ops.append(op)
    return ops
