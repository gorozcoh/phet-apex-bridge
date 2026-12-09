#!/usr/bin/env python3
"""Inserta cz-phet-bridge.js en el HTML compilado de una simulacion PhET.

Uso: python3 tools/inject.py <simulacion_compilada.html> <puente.js> <salida.html>

El puente va en un <script> propio, justo antes del ultimo </body>; el resto del HTML no cambia.
"""
import sys

def main():
    if len(sys.argv) != 4:
        sys.exit(__doc__)
    src, bridge, out = sys.argv[1:]
    html = open(src, encoding='utf-8').read()
    js = open(bridge, encoding='utf-8').read().rstrip('\n')
    i = html.rindex('</body>')
    open(out, 'w', encoding='utf-8').write(html[:i] + '<script>\n' + js + '\n\n</script>\n' + html[i:])

if __name__ == '__main__':
    main()
