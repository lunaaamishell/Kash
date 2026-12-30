'use strict';
/* Marca de Papelería Kash: solo el nombre, en letra fina (Bodoni Moda). Blanco, negro y un toque rosado.
   La usan el encabezado, el recibo y el catálogo. Si el negocio sube un logo, el logo toma su lugar. */
const MC = { tinta: '#1d1b1c', gris: '#6b6567', linea: '#d9d5d4', acento: '#9c4a59', papel: '#f5f3f2', letra: '"Bodoni Moda", Didot, "Times New Roman", serif', texto: 'Jost, "Avenir Next", "Helvetica Neue", Arial, sans-serif' };
const cargarLetras = () => Promise.all(['400 60px "Bodoni Moda"', '400 30px Jost', '500 30px Jost', '600 30px Jost'].map(f => document.fonts.load(f).catch(() => { })));
const marcaHtml = () => S.conf.logo && FU[S.conf.logo] ? `<img class="lg" src="${esc(urlFoto(S.conf.logo))}" alt="${esc(negocioN())}">` : `<span class="nn">${esc(negocioN())}</span>`;
