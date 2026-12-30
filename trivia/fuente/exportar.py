"""Fuente de los bancos de trivia: revisa videojuegos.py y cultura.py y escribe trivia/<banco>.json (lo que lee el módulo).

Uso:  python3 trivia/fuente/exportar.py          (agrega --csv para una copia en trivia/fuente/salida/ que abre Excel)

Cada pregunta es una tupla:
  (id, categoria, dificultad 1-3, pregunta, respuesta, otras formas que valen "a|b", 3 opciones incorrectas "x|y|z", modo)
- id: fijo y único (V### videojuegos, C### cultura). Las preguntas desactivadas y reportadas se guardan por id:
  nunca cambies ni reutilices el de una pregunta que ya existe. Una nueva puede ir en cualquier parte con el id siguiente.
- otras formas: solo otro nombre de verdad (traducción, nombre oficial o completo, sigla, número en letras, singular o
  plural). Nada con artículo adelante ("la reina") ni con palabras de más ("monte everest", "40 millones").
- modo: "ambos" = se juega escribiendo; "opciones" = queda para un futuro modo de alternativas (hoy no sale).
Si algo no cumple, no escribe nada y dice qué arreglar.
"""
import csv, json, re, sys, unicodedata
from collections import Counter
from pathlib import Path

AQUI = Path(__file__).resolve().parent
sys.path.insert(0, str(AQUI))
import videojuegos, cultura

BANCOS = [('videojuegos', videojuegos, 'V'), ('cultura-general', cultura, 'C')]
ARTICULO = re.compile(r'^(el|la|los|las|the|un|una) ', re.I)


def normal(t):
    """Igual que normal() en src/trivia-preguntas.js: sin tildes, sin mayúsculas, sin signos ni espacios de más."""
    t = unicodedata.normalize('NFD', str(t).lower())
    t = ''.join(c for c in t if unicodedata.category(c) != 'Mn')
    return re.sub(r'\s+', ' ', re.sub(r'[^a-z0-9 ]+', ' ', t)).strip()


def separar(texto):
    return [x.strip() for x in texto.split('|') if x.strip()]


def revisar(preguntas, prefijo):
    errores, filas = [], []
    ids = Counter(p[0] for p in preguntas)
    textos = Counter(normal(p[3]) for p in preguntas)
    for id_, cat, dif, preg, resp, alias, malas, modo in preguntas:
        alias_l, malas_l = separar(alias), separar(malas)
        formas = [normal(resp), *map(normal, alias_l)]
        error = lambda m: errores.append(f'{id_}: {m}')
        if not re.fullmatch(prefijo + r'\d{3}', id_): error(f'el id tiene que ser {prefijo} y tres números')
        if ids[id_] > 1: error('id repetido')
        if textos[normal(preg)] > 1: error('pregunta repetida')
        if dif not in (1, 2, 3): error(f'dificultad {dif}')
        if modo not in ('ambos', 'opciones'): error(f'modo {modo}')
        if not preg.endswith('?'): error('no termina en "?"')
        # Una respuesta con artículo solo si es parte del nombre propio: "El Cairo" sí, "la reina" no
        if re.match(r'^(el|la|los|las|the) \S', resp, re.I) and not re.match(r'^\S+ [\d\W]*[A-ZÁÉÍÓÚÑ]', resp):
            error(f'la respuesta "{resp}" empieza con artículo')
        for a in alias_l:
            if ARTICULO.match(a): error(f'la forma "{a}" empieza con artículo')
            if len(normal(a)) < 2 <= len(normal(resp)): error(f'la forma "{a}" es de 1 letra: se adivina sola')
        if not all(formas) or len(set(formas)) != len(formas): error('una forma queda vacía o repetida al comparar')
        if len(malas_l) != 3: error(f'{len(malas_l)} opciones incorrectas')
        if len({normal(m) for m in malas_l}) != len(malas_l): error('opciones incorrectas repetidas')
        for m in malas_l:
            if normal(m) in formas: error(f'la opción incorrecta "{m}" también se acepta como correcta')
        filas.append({'id': id_, 'categoria': cat, 'dificultad': dif, 'pregunta': preg, 'respuesta': resp,
                      'tambien_vale': alias_l, 'incorrectas': malas_l, 'modo': modo})
    return errores, filas


def main():
    salidas, hubo_error = [], False
    for nombre, mod, prefijo in BANCOS:
        errores, filas = revisar(mod.PREGUNTAS, prefijo)
        for e in errores: print(f'[{nombre}] {e}')
        hubo_error |= bool(errores)
        salidas.append((nombre, mod.VERIFICADO, filas))
    if hubo_error: sys.exit('No se escribió nada: arregla lo de arriba.')
    for nombre, verificado, filas in salidas:
        with open(AQUI.parent / f'{nombre}.json', 'w', encoding='utf-8') as f:
            json.dump({'banco': nombre, 'verificado': verificado, 'preguntas': filas}, f, ensure_ascii=False, indent=1)
            f.write('\n')
        if '--csv' in sys.argv:
            (AQUI / 'salida').mkdir(exist_ok=True)
            # Con ; y BOM: así Excel en español lo abre bien, con tildes
            with open(AQUI / 'salida' / f'trivia-{nombre}.csv', 'w', encoding='utf-8-sig', newline='') as f:
                w = csv.writer(f, delimiter=';')
                w.writerow(['id', 'categoria', 'dificultad', 'pregunta', 'respuesta', 'tambien_vale',
                            'incorrecta_1', 'incorrecta_2', 'incorrecta_3', 'modo'])
                for r in filas:
                    w.writerow([r['id'], r['categoria'], r['dificultad'], r['pregunta'], r['respuesta'],
                                ' | '.join(r['tambien_vale']), *r['incorrectas'], r['modo']])
        c = Counter(r['categoria'] for r in filas if r['modo'] == 'ambos')
        print(f'{nombre}: {sum(c.values())} para escribir (+{len(filas) - sum(c.values())} solo alternativas) · {dict(c)}')


if __name__ == '__main__':
    main()
