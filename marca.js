'use strict';
/* Marca de Papelería Kash: toldo de tienda amarillo, azul y rojo, con letra Archivo gruesa.
   La usan el encabezado, el recibo y el catálogo. Si el negocio sube un logo, el logo toma su lugar. */
const MC = { tinta: '#19203a', gris: '#5b6177', linea: '#dfdfdd', acento: '#1c3eac', rojo: '#c13536', amarillo: '#f8d34e', papel: '#f3f4ee', letra: 'Archivo, "Arial Black", Arial, sans-serif', texto: 'Archivo, "Helvetica Neue", Arial, sans-serif' };
const cargarLetras = () => Promise.all(['850 60px Archivo', '700 30px Archivo', '450 30px Archivo'].map(f => document.fonts.load(f).catch(() => { })));
const marcaHtml = () => S.conf.logo && FU[S.conf.logo] ? `<img class="lg" src="${esc(urlFoto(S.conf.logo))}" alt="${esc(negocioN())}">` : `<span class="nn">${esc(negocioN())}</span>`;
// Borde del toldo: medias lunas rojas, amarillas y azules.
function feston(g, x, y, w, n) { const r = w / n / 2; for (let i = 0; i < n; i++) { g.fillStyle = [MC.rojo, MC.amarillo, MC.acento][i % 3]; g.beginPath(); g.arc(x + r * (2 * i + 1), y, r, 0, Math.PI); g.fill(); } }
const DIBUJO = (() => {
  const TOL = [['#c13536', '#ae3137'], ['#fff', '#e3e4e8'], ['#1c3eac', '#1a3a9d']], c = (x, y, w, h, f) => `<path d="M${x} ${y}h${w}v${h}h-${w}z" fill="${f}"/>`;
  return `<svg class="d" viewBox="256 580 676 484" aria-hidden="true"><ellipse cx="594" cy="1041" rx="337" ry="21" fill="${MC.tinta}" opacity=".12"/>${c(298, 700, 592, 334, '#f8d34e')}${c(298, 700, 592, 53, '#d2aa38')}
${[0, 1, 2, 3, 4, 5].map(i => { const x = 262.5 + i * 110.5, [a, b] = TOL[i % 3]; return c(x, 600, 110.5, 82, a) + `<path d="M${x} 681h110.5v16.500a55.250 55.250 0 01-110.500 0z" fill="${b}"/>`; }).join('')}${c(262, 581, 664, 22, MC.tinta)}
${c(343, 775, 309, 166, MC.tinta)}${c(381, 813, 45, 50, '#c13536')}${c(442, 797, 33, 66, '#6791f7')}${c(486, 813, 31, 50, '#fff')}${c(530, 825, 72, 38, '#c13536')}${c(365, 863, 265, 11, '#5b6177')}${c(387, 891, 61, 39, '#6791f7')}${c(470, 896, 38, 34, '#fff')}${c(525, 885, 44, 45, '#fff')}${c(320, 941, 354, 19, '#6791f7')}${c(320, 960, 354, 74, '#1c3eac')}
${c(718, 791, 122, 243, '#1c3eac')}${c(735, 811, 88, 94, '#c3d7fc')}<circle cx="738" cy="938" r="8.500" fill="#f8d34e"/></svg>`;
})();
