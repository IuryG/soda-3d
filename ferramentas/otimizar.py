# Gera site/assets/ a partir de brutos/ (os arquivos como vieram do armazenamento original).
#
# - fotos dos cards: PNG 1024² de 1,5 MB → WebP 336² (o card mostra 140 px, 161 no hover, x2 de DPR)
# - textura azul da lata: JPG 2048² de 2 MB → WebP 2048² (a verde não é copiada: é igual à que já vem
#   embutida no deit_soda2.glb, e o script usa a embutida)
# - blueberry.glb: as três imagens embutidas (uma PNG RGBA de 1,5 MB) viram WebP com EXT_texture_webp,
#   do mesmo jeito que o cherry.glb já vem
# - os outros .glb já vêm com Draco e WebP e só são copiados
#
# uso: python ferramentas/otimizar.py   (a partir de soda-3d/)

import io
import json
import shutil
import struct
from pathlib import Path

from PIL import Image

RAIZ = Path(__file__).resolve().parent.parent
BRUTOS = RAIZ / 'brutos'
ASSETS = RAIZ / 'site' / 'assets'


def webp(img, qualidade):
    buf = io.BytesIO()
    img.save(buf, 'WEBP', quality=qualidade, method=6)
    return buf.getvalue()


def ler_glb(caminho):
    d = caminho.read_bytes()
    magic, versao, _ = struct.unpack('<III', d[:12])
    assert magic == 0x46546C67 and versao == 2, caminho
    json_len, _ = struct.unpack('<II', d[12:20])
    js = json.loads(d[20:20 + json_len])
    bin_len, _ = struct.unpack('<II', d[20 + json_len:28 + json_len])
    binario = d[28 + json_len:28 + json_len + bin_len]
    return js, binario


def gravar_glb(caminho, js, pedacos):
    """pedacos: os bytes de cada bufferView, na ordem; recalcula offsets com alinhamento de 4."""
    binario = bytearray()
    for i, dados in enumerate(pedacos):
        while len(binario) % 4:
            binario.append(0)
        js['bufferViews'][i]['byteOffset'] = len(binario)
        js['bufferViews'][i]['byteLength'] = len(dados)
        binario += dados
    while len(binario) % 4:
        binario.append(0)
    js['buffers'][0]['byteLength'] = len(binario)
    texto = json.dumps(js, separators=(',', ':')).encode()
    texto += b' ' * (-len(texto) % 4)
    total = 12 + 8 + len(texto) + 8 + len(binario)
    caminho.write_bytes(
        struct.pack('<III', 0x46546C67, 2, total)
        + struct.pack('<II', len(texto), 0x4E4F534A) + texto
        + struct.pack('<II', len(binario), 0x004E4942) + bytes(binario)
    )


def mirtilo_em_webp(origem, destino):
    js, binario = ler_glb(origem)
    assert len(js['buffers']) == 1
    pedacos = []
    for bv in js['bufferViews']:
        ini = bv.get('byteOffset', 0)
        pedacos.append(binario[ini:ini + bv['byteLength']])
    for img in js['images']:
        i = img['bufferView']
        im = Image.open(io.BytesIO(pedacos[i]))
        im = im.convert('RGBA' if im.mode in ('RGBA', 'LA', 'P') else 'RGB')
        pedacos[i] = webp(im, 85)
        img['mimeType'] = 'image/webp'
    for tex in js['textures']:
        tex['extensions'] = {'EXT_texture_webp': {'source': tex.pop('source')}}
    usadas = js.setdefault('extensionsUsed', [])
    if 'EXT_texture_webp' not in usadas:
        usadas.append('EXT_texture_webp')
    gravar_glb(destino, js, pedacos)


def main():
    for pasta in ('modelos', 'texturas', 'img'):
        (ASSETS / pasta).mkdir(parents=True, exist_ok=True)

    for nome in ('deit_soda2.glb', 'cherry.glb', 'leaves.glb'):
        shutil.copyfile(BRUTOS / nome, ASSETS / 'modelos' / nome.replace('deit_soda2', 'lata'))
    mirtilo_em_webp(BRUTOS / 'blueberry.glb', ASSETS / 'modelos' / 'blueberry.glb')

    azul = Image.open(BRUTOS / 'blue-base-color.jpg').convert('RGB')
    (ASSETS / 'texturas' / 'lata-azul.webp').write_bytes(webp(azul, 86))

    for origem, destino in (('green-soda.png', 'lata-verde.webp'), ('blue-soda.png', 'lata-azul.webp')):
        im = Image.open(BRUTOS / origem).convert('RGBA').resize((336, 336), Image.LANCZOS)
        (ASSETS / 'img' / destino).write_bytes(webp(im, 88))

    bolha = Image.open(BRUTOS / 'bubble.png').convert('RGBA').resize((64, 64), Image.LANCZOS)
    (ASSETS / 'img' / 'bolha.webp').write_bytes(webp(bolha, 90))

    total = 0
    for arq in sorted(ASSETS.rglob('*')):
        if arq.is_file() and arq.parent.name != 'fontes':
            total += arq.stat().st_size
            print(f'{arq.relative_to(ASSETS)}: {arq.stat().st_size / 1024:.0f} KB')
    print(f'total: {total / 1024 / 1024:.2f} MB')


if __name__ == '__main__':
    main()
