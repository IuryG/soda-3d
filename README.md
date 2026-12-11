# Soda — vitrine 3D de refrigerante

Hero de tela única: uma lata 3D que segue o mouse, frutas 3D em camadas que fogem do cursor, bolhas subindo e troca de sabor com giro da lata, textura nova e fundo em transição.

**No ar:** https://soda-psi-eight.vercel.app

![Soda — primeira tela](docs/captura.jpg)

## Destaques

- **Lata e frutas em 3D** com `<model-viewer>`, animadas com GSAP.
- **Página de 8,6 MB para ~2 MB:** texturas convertidas para WebP (a da lata foi de 2 MB para 344 KB na mesma resolução), modelos `.glb` com `EXT_texture_webp` (um deles de 1,66 MB para 215 KB) e fontes com só o recorte latino. O script `ferramentas/otimizar.py` faz essa conversão.
- **60 fps em celular:** num celular emulado (CPU 4× mais lenta), o quadro médio fica em 17 ms, com p95 de 16,8 ms. Em telas pequenas, a página usa 6 model-viewers em vez de 14.
- **Menos trabalho por quadro:** com o mouse parado, a lata para de redesenhar; as posições das frutas são todas lidas antes de qualquer escrita, para não forçar layout.
- **Troca automática de sabor com freio:** para no primeiro clique ou tecla, pausa com a aba escondida ou o hero fora da tela e não roda com "reduzir movimento".
- **Escala de 80% no desktop feita com `rem`**, medida: com `zoom` o canvas pintava 56% de pixels a mais.

## Stack

HTML, CSS e JavaScript puros, sem etapa de build. `<model-viewer>`, GSAP, Python (Pillow) para otimizar os assets.

## Rodar

Precisa de servidor HTTP (o model-viewer não carrega `.glb` de `file://`):

```bash
python -m http.server 4461 --directory site
```

## Estrutura

```
site/
├── index.html
├── css/soda.css       todo o estilo
├── js/soda.js         lata, frutas, bolhas, troca de sabor
└── assets/            modelos .glb, texturas, imagens e fontes
ferramentas/
├── otimizar.py        converte e comprime os assets
└── foto.mjs           capturas de tela com Chrome headless + GPU
```

> Página de demonstração, não é um site oficial: não tem ligação com a Guaraná Antarctica nem com a Ambev; a marca e a lata pertencem aos seus donos. Sabores e preços são fictícios.
