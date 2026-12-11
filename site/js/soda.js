// Soda — hero de lata 3D com troca de sabor.
//
// Depende de GSAP (cores do fundo e giro da lata) e do <model-viewer> do Google (os modelos .glb).
// Cada sabor em SABORES diz as cores do fundo, a textura da lata e o modelo das frutas.

(function () {
  const ARQ = 'assets/';
  // textura null = a que já vem dentro do lata.glb (é a verde; não vale baixar de novo)
  const SABORES = {
    cereja: { fundo: ['#0b8a78', '#044e3b', '#011411'], textura: null, fruta: ARQ + 'modelos/cherry.glb' },
    mirtilo: { fundo: ['#0b4f8a', '#04294e', '#010c14'], textura: ARQ + 'texturas/lata-azul.webp', fruta: ARQ + 'modelos/blueberry.glb' },
  };
  const ORDEM = Object.keys(SABORES);

  const raiz = document.documentElement;
  const soda = document.querySelector('[data-soda]');
  if (!soda) return;
  const $ = (s) => soda.querySelector(s);
  const $$ = (s) => Array.from(soda.querySelectorAll(s));

  const reduzir = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const palco = $('[data-soda-palco]');
  const lata = $('[data-soda-lata]');
  const centro = $('[data-soda-centro]');
  const camadas = {
    frente: $('[data-soda-camada="frente"]'),
    fundo: $('[data-soda-camada="fundo"]'),
    folhas: $('[data-soda-camada="folhas"]'),
  };
  const frutas = $$('[data-soda-fruta]');
  const folhas = $$('[data-soda-folha]');
  const cards = $$('[data-soda-sabor]');

  let saborAtual = 'cereja';
  let trocando = false;
  let giroExtra = 0;
  const texturas = {};

  // Os deslocamentos daqui (fuga, paralaxe, flutuação) foram desenhados em px a 100%. No desktop o html
  // está a 80%, e eles encolhem junto com o resto da página.
  let rem = 1;
  // no celular parte das frutas e as folhas ficam escondidas pelo CSS; o laço só mexe nas que aparecem
  let frutasVisiveis = frutas;
  let folhasVisiveis = folhas;
  function medir() {
    rem = parseFloat(getComputedStyle(raiz).fontSize) / 16 || 1;
    frutasVisiveis = frutas.filter((f) => f.offsetParent !== null);
    folhasVisiveis = folhas.filter((f) => f.offsetParent !== null);
  }
  medir();
  let medindo = false;
  addEventListener('resize', function () {
    if (medindo) return;
    medindo = true;
    requestAnimationFrame(() => { medindo = false; medir(); });
  });

  // ---- texturas: guarda as duas e "aquece" o shader com a azul para a primeira troca não travar ----
  lata.addEventListener('load', async function () {
    try {
      const material = lata.model && lata.model.materials[0];
      const base = material && material.pbrMetallicRoughness.baseColorTexture;
      if (!base || !base.texture) return;
      for (const nome of ORDEM) {
        texturas[nome] = SABORES[nome].textura ? await lata.createTexture(SABORES[nome].textura) : base.texture;
      }
      base.setTexture(texturas.mirtilo);
      await new Promise((r) => requestAnimationFrame(r));
      base.setTexture(texturas[saborAtual]);
    } catch (e) {
      console.warn('Não deu para carregar as texturas da lata', e);
    }
  });

  function aplicarTextura(nome) {
    if (!lata.model || !texturas[nome]) return;
    lata.model.materials.forEach(function (m) {
      if (m.pbrMetallicRoughness.baseColorTexture) m.pbrMetallicRoughness.baseColorTexture.setTexture(texturas[nome]);
    });
  }

  function corDeFundo(s) {
    raiz.style.setProperty('--soda-centro', s.fundo[0]);
    raiz.style.setProperty('--soda-meio', s.fundo[1]);
    raiz.style.setProperty('--soda-borda', s.fundo[2]);
  }

  // ---- troca de sabor ----
  function trocarSabor(nome) {
    if (trocando || nome === saborAtual) return;
    trocando = true;
    saborAtual = nome;
    const s = SABORES[nome];

    cards.forEach(function (c) {
      const ativo = c.dataset.sodaSabor === nome;
      c.classList.toggle('soda__card--ativo', ativo);
      c.setAttribute('aria-pressed', String(ativo));
    });

    if (reduzir || !window.gsap) {
      corDeFundo(s);
      aplicarTextura(nome);
      frutas.forEach((f) => { f.src = s.fruta; });
      trocando = false;
      return;
    }

    // a troca termina quando a lata assenta e todas as frutas voltam
    const animadas = frutasVisiveis;
    let pendentes = animadas.length + 1;
    const pronto = () => { if (--pendentes === 0) trocando = false; };

    // 1. fundo (na raiz, para a faixa de aviso e o fundo da página irem junto)
    gsap.to(raiz, { '--soda-centro': s.fundo[0], '--soda-meio': s.fundo[1], '--soda-borda': s.fundo[2], duration: 1.5, ease: 'power2.inOut' });

    // 2. a lata gira 360° borrando, troca a textura no pico e volta mais 360° assentando
    const giro = { graus: 0, borrao: 0 };
    const atualizar = () => { giroExtra = giro.graus; lata.style.filter = `blur(${giro.borrao}px)`; };
    gsap.to(giro, {
      graus: 360, borrao: 15, duration: 0.6, ease: 'power2.in', onUpdate: atualizar,
      onComplete: function () {
        aplicarTextura(nome);
        gsap.to(giro, {
          graus: 720, borrao: 0, duration: 1.5, ease: 'back.out(0.7)', onUpdate: atualizar,
          onComplete: () => { giroExtra = 0; lata.style.filter = ''; pronto(); },
        });
      },
    });

    // 3. as frutas são sugadas para o centro do hero, trocam de modelo e voltam em posições novas
    frutas.forEach((f) => { if (!animadas.includes(f)) f.src = s.fruta; });
    animadas.forEach(function (fruta) {
      const meiaL = fruta.offsetWidth / 2;
      const meiaA = fruta.offsetHeight / 2;
      const paraCentroX = palco.clientWidth / 2 - fruta.offsetLeft - meiaL;
      const paraCentroY = palco.clientHeight / 2 - fruta.offsetTop - meiaA;
      const angulo = parseFloat(fruta.dataset.angulo) || 0;
      const proximoX = (Math.random() - 0.5) * 200 * rem;
      const proximoY = (Math.random() - 0.5) * 200 * rem;

      gsap.set(fruta, { rotation: angulo, x: parseFloat(fruta.dataset.baseX) || 0, y: parseFloat(fruta.dataset.baseY) || 0 });
      gsap.timeline()
        .to(fruta, {
          x: paraCentroX, y: paraCentroY, rotation: angulo + 45, scale: 0.1, opacity: 0, duration: 0.5, ease: 'power2.in',
          onComplete: () => { fruta.src = s.fruta; centro.style.zIndex = 50; },
        })
        .to(fruta, { duration: 0.3 })
        .to(fruta, {
          onStart: () => { centro.style.zIndex = ''; },
          x: proximoX, y: proximoY, rotation: angulo + 90, scale: 1, opacity: parseFloat(fruta.dataset.opacidade), duration: 0.9, ease: 'back.out(1.5)',
          onComplete: function () {
            fruta.dataset.angulo = angulo + 90;
            fruta.dataset.baseX = proximoX;
            fruta.dataset.baseY = proximoY;
            fruta.dataset.rx = 0;
            fruta.dataset.ry = 0;
            gsap.set(fruta, { clearProps: 'transform,scale,rotation,x,y' });
            pronto();
          },
        });
    });
  }

  function passoSabor(direcao) {
    const i = ORDEM.indexOf(saborAtual);
    trocarSabor(ORDEM[(i + direcao + ORDEM.length) % ORDEM.length]);
  }

  cards.forEach((c) => c.addEventListener('click', () => trocarSabor(c.dataset.sodaSabor)));
  $$('[data-soda-seta]').forEach((b) => b.addEventListener('click', () => passoSabor(parseInt(b.dataset.sodaSeta, 10))));

  // ---- mouse: inclina a lata, paralaxe nas camadas e as frutas fogem do cursor ----
  frutas.forEach(function (f) {
    f.dataset.rx = 0;
    f.dataset.ry = 0;
    f.dataset.angulo = Math.random() * 360;
    f.dataset.baseX = 0;
    f.dataset.baseY = 0;
    f.dataset.opacidade = getComputedStyle(f).opacity; // as do fundo são semitransparentes; a troca devolve a mesma
  });

  // começa longe: com 0,0 as frutas do canto eram empurradas antes do cursor aparecer
  const LONGE = -9999;
  const mouse = { x: 0, y: 0, px: LONGE, py: LONGE };
  const suave = { x: 0, y: 0 };
  const DURACOES = [5, 7, 6, 8, 5.5, 6.5, 9, 11, 10];

  function soltarMouse() {
    mouse.x = 0;
    mouse.y = 0;
    mouse.px = LONGE;
    mouse.py = LONGE;
  }
  soda.addEventListener('pointermove', function (e) {
    if (e.pointerType !== 'mouse') return;
    mouse.x = e.clientX / innerWidth - 0.5;
    mouse.y = e.clientY / innerHeight - 0.5;
    mouse.px = e.clientX;
    mouse.py = e.clientY;
  });
  soda.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') soltarMouse(); });
  raiz.addEventListener('mouseleave', soltarMouse);

  let orbitaAnterior = '';
  function quadro() {
    const t = performance.now() / 1000;
    suave.x += (mouse.x - suave.x) * 0.05;
    suave.y += (mouse.y - suave.y) * 0.05;

    // arredondada: com o mouse parado a órbita para de mudar e o model-viewer para de redesenhar a lata
    const orbita = `${(suave.x * 40 + giroExtra).toFixed(2)}deg ${(90 + suave.y * 20).toFixed(2)}deg 380%`;
    if (orbita !== orbitaAnterior) {
      lata.cameraOrbit = orbita;
      orbitaAnterior = orbita;
    }
    camadas.frente.style.transform = `translate(${suave.x * 60 * rem}px, ${suave.y * 60 * rem}px)`;
    camadas.fundo.style.transform = `translate(${suave.x * -30 * rem}px, ${suave.y * -30 * rem}px)`;
    camadas.folhas.style.transform = `translate(${suave.x * -15 * rem}px, ${suave.y * -15 * rem}px)`;

    if (!trocando) {
      // lê todas as posições antes de escrever qualquer transform (ler depois de escrever força
      // um recálculo de estilo por fruta). Sem mouse na página, nem lê.
      const longe = mouse.px === LONGE;
      const raio = 400 * rem;
      const centros = longe ? null : frutasVisiveis.map(function (f) {
        const r = f.getBoundingClientRect();
        return [r.left + r.width / 2, r.top + r.height / 2];
      });

      frutasVisiveis.forEach(function (fruta, j) {
        const i = frutas.indexOf(fruta);
        let alvoX = 0, alvoY = 0, giro = 1;
        if (!longe) {
          const dx = mouse.px - centros[j][0];
          const dy = mouse.py - centros[j][1];
          const dist = Math.hypot(dx, dy);
          if (dist < raio && dist > 0) {
            const forca = (raio - dist) / raio;
            alvoX = (dx / dist) * forca * -80 * rem;
            alvoY = (dy / dist) * forca * -80 * rem;
            giro = 1 + forca * 5;
          }
        }
        const rx = (parseFloat(fruta.dataset.rx) || 0) + (alvoX - (parseFloat(fruta.dataset.rx) || 0)) * 0.1;
        const ry = (parseFloat(fruta.dataset.ry) || 0) + (alvoY - (parseFloat(fruta.dataset.ry) || 0)) * 0.1;
        const angulo = (parseFloat(fruta.dataset.angulo) || 0) + 0.2 * giro;
        fruta.dataset.rx = rx;
        fruta.dataset.ry = ry;
        fruta.dataset.angulo = angulo;

        const fase = (t + i * 0.7) * (Math.PI * 2 / DURACOES[i % DURACOES.length]);
        const x = rx + (parseFloat(fruta.dataset.baseX) || 0);
        const y = ry + (parseFloat(fruta.dataset.baseY) || 0) + Math.sin(fase) * 15 * rem;
        fruta.style.transform = `translate(${x}px, ${y}px) rotate(${angulo + Math.cos(fase) * 6}deg)`;
      });
    }

    folhasVisiveis.forEach(function (folha) {
      const i = folhas.indexOf(folha);
      const fase = (t + i * 1.2) * (Math.PI * 2 / (10 + i * 2));
      folha.style.transform = `translate(${Math.cos(fase * 0.5) * 15 * rem}px, ${Math.sin(fase) * 20 * rem}px) rotate(${Math.sin(fase * 0.3) * 15}deg)`;
    });

    requestAnimationFrame(quadro);
  }
  if (!reduzir) requestAnimationFrame(quadro);

  // ---- bolhas subindo ----
  const bolhas = $('[data-soda-bolhas]');
  function soltarBolha() {
    if (document.hidden) return;
    const bolha = document.createElement('img');
    const duracao = Math.random() * 6 + 4;
    bolha.src = ARQ + 'img/bolha.webp';
    bolha.alt = '';
    bolha.className = 'soda__bolha';
    bolha.style.cssText = `width:${(Math.random() * 20 + 10) / 16}rem;left:${Math.random() * 100}%;opacity:${Math.random() * 0.4 + 0.2};--d:${duracao}s`;
    bolhas.appendChild(bolha);
    setTimeout(() => bolha.remove(), duracao * 1000);
  }
  if (!reduzir) setInterval(soltarBolha, 400);

  // ---- troca automática: mostra o efeito para quem só olha a página. Para de vez no primeiro clique
  // ou tecla, espera enquanto o hero está fora da tela ou a aba escondida e não roda com "reduzir movimento". ----
  let automatico = !reduzir;
  let heroNaTela = true;
  if ('IntersectionObserver' in window) {
    // 0.25: no celular deitado a página rola e, no topo, só metade do hero aparece
    new IntersectionObserver(([e]) => { heroNaTela = e.isIntersecting; }, { threshold: 0.25 }).observe(palco);
  }
  ['pointerdown', 'keydown'].forEach(function (tipo) {
    document.addEventListener(tipo, function () { automatico = false; }, { once: true, capture: true });
  });
  function passeio() {
    if (!automatico) return;
    if (heroNaTela && !document.hidden) passoSabor(1);
    setTimeout(passeio, 5000);
  }
  if (automatico) setTimeout(passeio, 3500);
})();
