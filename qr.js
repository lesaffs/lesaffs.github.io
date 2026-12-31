/* LES AFFS – générateur de QR embarqué (aucune bibliothèque extérieure). Mode octets, correction M, versions 1 à 6. */
const QR = (() => {
  const BLOCS = [, [10, 1, 16], [16, 1, 28], [26, 1, 44], [18, 2, 32], [24, 2, 43], [16, 4, 27]];   // [octets de correction par bloc, blocs, octets de données par bloc]
  const EXP = new Uint8Array(512), LOG = new Uint8Array(256);
  for(let i = 0, x = 1; i < 255; i++){ EXP[i] = x; LOG[x] = i; x <<= 1; if(x & 256) x ^= 0x11d; }
  for(let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
  const mul = (a, b) => a && b ? EXP[LOG[a] + LOG[b]] : 0;
  function correction(data, n){
    let g = [1];
    for(let i = 0; i < n; i++){ const s = new Array(g.length + 1).fill(0); for(let j = 0; j < g.length; j++){ s[j] ^= g[j]; s[j + 1] ^= mul(g[j], EXP[i]); } g = s; }
    const r = new Array(n).fill(0);
    for(const d of data){ const f = d ^ r.shift(); r.push(0); for(let j = 0; j < n; j++) r[j] ^= mul(g[j + 1], f); }
    return r;
  }
  function matrice(texte){
    const oct = Array.from(new TextEncoder().encode(texte));
    let v = 1; while(v <= 6 && oct.length > BLOCS[v][1] * BLOCS[v][2] - 2) v++;
    if(v > 6) throw new Error('texte trop long');
    const [nc, nb, nd] = BLOCS[v], total = nb * nd, bits = [];
    const pousser = (val, n) => { for(let i = n - 1; i >= 0; i--) bits.push(val >> i & 1); };
    pousser(4, 4); pousser(oct.length, 8); oct.forEach(o => pousser(o, 8));
    pousser(0, Math.min(4, total * 8 - bits.length)); while(bits.length % 8) bits.push(0);
    const mots = []; for(let i = 0; i < bits.length; i += 8) mots.push(parseInt(bits.slice(i, i + 8).join(''), 2));
    for(let p = 0xec; mots.length < total; p ^= 0xec ^ 0x11) mots.push(p);
    const D = [], C = []; for(let b = 0; b < nb; b++){ D.push(mots.slice(b * nd, b * nd + nd)); C.push(correction(D[b], nc)); }
    const flux = []; for(let i = 0; i < nd; i++) D.forEach(d => flux.push(d[i])); for(let i = 0; i < nc; i++) C.forEach(c => flux.push(c[i]));
    const n = 17 + 4 * v, M = Array.from({length: n}, () => new Array(n).fill(0)), F = Array.from({length: n}, () => new Array(n).fill(false));
    const fixe = (x, y, noir) => { if(x >= 0 && y >= 0 && x < n && y < n){ M[y][x] = noir ? 1 : 0; F[y][x] = true; } };
    for(const [cx, cy] of [[3, 3], [n - 4, 3], [3, n - 4]]) for(let dy = -4; dy <= 4; dy++) for(let dx = -4; dx <= 4; dx++){ const d = Math.max(Math.abs(dx), Math.abs(dy)); fixe(cx + dx, cy + dy, d !== 2 && d !== 4); }
    if(v > 1){ const c = n - 7; for(let dy = -2; dy <= 2; dy++) for(let dx = -2; dx <= 2; dx++) fixe(c + dx, c + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1); }
    for(let i = 8; i < n - 8; i++){ fixe(i, 6, i % 2 === 0); fixe(6, i, i % 2 === 0); }
    const format = masque => {
      let rem = masque; for(let i = 0; i < 10; i++) rem = rem << 1 ^ (rem >> 9) * 0x537;
      const b = (masque << 10 | rem) ^ 0x5412, bit = i => b >> i & 1;
      for(let i = 0; i <= 5; i++) fixe(8, i, bit(i));
      fixe(8, 7, bit(6)); fixe(8, 8, bit(7)); fixe(7, 8, bit(8));
      for(let i = 9; i < 15; i++) fixe(14 - i, 8, bit(i));
      for(let i = 0; i < 8; i++) fixe(n - 1 - i, 8, bit(i));
      for(let i = 8; i < 15; i++) fixe(8, n - 15 + i, bit(i));
      fixe(8, n - 8, 1);
    };
    format(0);
    let k = 0;
    for(let droite = n - 1; droite >= 1; droite -= 2){
      if(droite === 6) droite = 5;
      for(let vert = 0; vert < n; vert++) for(let j = 0; j < 2; j++){
        const x = droite - j, y = (droite + 1 & 2) === 0 ? n - 1 - vert : vert;
        if(!F[y][x]){ M[y][x] = k < flux.length * 8 ? flux[k >> 3] >> (7 - (k & 7)) & 1 : 0; k++; }
      }
    }
    const MASQUES = [(x, y) => (x + y) % 2, (x, y) => y % 2, (x, y) => x % 3, (x, y) => (x + y) % 3, (x, y) => ((x / 3 | 0) + (y / 2 | 0)) % 2, (x, y) => x * y % 2 + x * y % 3, (x, y) => (x * y % 2 + x * y % 3) % 2, (x, y) => ((x + y) % 2 + x * y % 3) % 2];
    const appliquer = m => { for(let y = 0; y < n; y++) for(let x = 0; x < n; x++) if(!F[y][x] && MASQUES[m](x, y) === 0) M[y][x] ^= 1; };
    const penalite = () => {
      let p = 0, noirs = 0;
      const ligne = l => { let s = 0; for(let i = 0, run = 1; i < n; i++){ if(i + 1 < n && l[i + 1] === l[i]) run++; else { if(run >= 5) s += run - 2; run = 1; } }
        const t = l.join(''); for(const motif of ['10111010000', '00001011101']) for(let i = t.indexOf(motif); i >= 0; i = t.indexOf(motif, i + 1)) s += 40; return s; };
      for(let y = 0; y < n; y++){ p += ligne(M[y]); p += ligne(M.map(r => r[y])); }
      for(let y = 0; y < n - 1; y++) for(let x = 0; x < n - 1; x++){ const c = M[y][x]; if(c === M[y][x + 1] && c === M[y + 1][x] && c === M[y + 1][x + 1]) p += 3; }
      for(const r of M) for(const c of r) noirs += c;
      return p + 10 * Math.floor(Math.abs(noirs * 20 - n * n * 10) / (n * n));
    };
    let meilleur = 0, min = Infinity;
    for(let m = 0; m < 8; m++){ appliquer(m); format(m); const p = penalite(); if(p < min){ min = p; meilleur = m; } appliquer(m); }
    appliquer(meilleur); format(meilleur);
    return M;
  }
  function svg(texte, marge = 2){
    const M = matrice(texte), n = M.length, t = n + 2 * marge; let d = '';
    for(let y = 0; y < n; y++) for(let x = 0; x < n; x++) if(M[y][x]) d += `M${x + marge} ${y + marge}h1v1h-1z`;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${t} ${t}" shape-rendering="crispEdges" role="img" aria-label="QR du site LES AFFS"><path fill="#0b0b0b" d="${d}"/></svg>`;
  }
  return {matrice, svg};
})();
window.AFFSQR = QR;
