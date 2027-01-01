/* LES AFFS – lecture d'une liste écrite par un client. Tout se passe sur l'appareil, sans aucun service extérieur.
   Aucun goût n'est écrit ici : le dictionnaire (gammes, goûts, disponibilités) est remis par le service après connexion.
   Règle : jamais de choix silencieux. Sûr = « vert » ; à choisir = « orange » ; inconnu ou plus assez de stock = « rouge ». */
var LECTURE = (function(){
'use strict';
var NB = {un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9, dix: 10, onze: 11, douze: 12, quinze: 15, vingt: 20};
var VIDE = {};
'stp svp ba bah ben sa ca frr frero freres frere fr salam slm salem salut bonjour bonsoir cc wsh moi me en de la le les l du des d et pour avec il elle faut faudrait veux veut voudrais je tu on merci ok oui donc coup aussi encore plus voila vasi vas y hey bro khoya gout gouts boite boites bte btes bt puff puffs jnr x chaque alors puis ensuite mets met mettre mettez prends prend prendre commande total a au aux the'.split(' ').forEach(function(m){ VIDE[m] = 1; });
var PLUS = /^(r?ajout(e|es|er|ez)?|rajoutes?|plus)$/, MOINS = /^(enlev(e|es|er|ez)|retir(e|es|er|ez)|supprim(e|es|er|ez)|sans|vire|vires|virer|annule|moins)$/;
// Mots courants des clients. Une traduction ne donne jamais un « vert » : seulement des propositions.
var FR = {fraise: 'strawberry', fraises: 'strawberry', peche: 'peach', mangue: 'mango', pasteque: 'watermelon', cerise: 'cherry', myrtille: 'blueberry', framboise: 'raspberry', raisin: 'grape', menthe: 'mint', citron: 'lemon', ananas: 'pineapple', banane: 'banana', pomme: 'apple', poire: 'pear', glace: 'ice', glacee: 'ice', mure: 'blackberry', pamplemousse: 'grapefruit', orange: 'orange', cassis: 'blackcurrant'};
var SENS = {luv: 'love', hawai: 'hawaii', af: 'alfakher', berries: 'berry'};
var FAIBLE = {red: 1, jnr: 1};   // un mot que les clients oublient souvent devant le goût

function plat(s){
  s = String(s == null ? '' : s).toLowerCase().replace(/œ/g, 'oe').replace(/æ/g, 'ae').replace(/[×✕✖]/g, 'x');
  try { s = s.normalize('NFD').replace(/[\u0300-\u036f]/g, ''); } catch(e) {}
  return s.replace(/['’`´]/g, ' ').replace(/[^a-z0-9+\-\n;,\/|•·]/g, ' ');
}
function mot(m){ if(SENS[m]) return SENS[m]; if(m.length > 4 && /ies$/.test(m)) m = m.slice(0, -3) + 'y'; else if(m.length > 3 && /s$/.test(m) && !/ss$/.test(m)) m = m.slice(0, -1); return SENS[m] || m; }
function mots(s){ return plat(s).replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter(Boolean).map(mot); }
function ecart(a, b){   // nombre de fautes entre deux mots (lettre en trop, oubliée, changée, ou deux lettres inversées)
  var n = a.length, m = b.length, d = [], i, j;
  if(Math.abs(n - m) > 2) return 9;
  for(i = 0; i <= n; i++){ d[i] = [i]; for(j = 1; j <= m; j++) d[i][j] = i ? Math.min(d[i-1][j] + 1, d[i][j-1] + 1, d[i-1][j-1] + (a[i-1] === b[j-1] ? 0 : 1)) : j; for(j = 1; j <= m && i; j++) if(i > 1 && j > 1 && a[i-1] === b[j-2] && a[i-2] === b[j-1]) d[i][j] = Math.min(d[i][j], d[i-2][j-2] + 1); }
  return d[n][m];
}
function tolere(l){ return l < 5 ? 0 : l < 8 ? 1 : 2; }
function meme(a, b){ if(a === b) return 0; var t = tolere(Math.max(a.length, b.length)), e = t ? ecart(a, b) : 9; return e <= t ? e : 9; }

/* Gammes : leur nombre (16k, 46k…) et leurs mots viennent du nom remis par le service. */
var MARQUES = [['alfakher', /\bal ?fak\w*|\bfak(h|e)\w*|\balfak\w*|\baf\b/], ['starbuzz', /\bstar ?buz+\w*/], ['vasy', /\bva[sz]y(?= *(red|edition|\d|$))/], ['bykux', /\bb[yi]kux\b/], ['alien', /\balien\b/], ['lion', /\blion( king)?\b/], ['shishasip', /\bshisha ?sip\b/], ['classic', /\bclassi[cq]\w*/], ['crown', /\bcrown( bar)?\b/], ['ice bar', /\bice ?bars?\b/], ['aerox', /\baerox\b/], ['rechargeable', /\b(rechargeables?|legale?s?)\b/], ['hypermax', /\bhypermax( prime)?\b/]];
function preparer(stock){
  return stock.map(function(g){
    var n = plat(g.nom), k = /(\d{2,3}) ?k\b/.exec(n), M = MARQUES.filter(function(x){ return x[1].test(n) || n.indexOf(x[0]) >= 0; }).map(function(x){ return x[0]; });
    if(/red ?bull/.test(n)) M.push('red bull');
    return {g: g.g, nom: g.nom, k: k ? k[1] : '', marques: M, i: g.i.map(function(x){ return {n: x[0], q: x[1], m: mots(x[0]).filter(function(y){ return y !== 'jnr'; })}; })};
  });
}
// Cherche une gamme dans une ligne. Rend les gammes possibles et la ligne sans ces mots.
function gammeDe(l, G){
  var K = '', M = [], reste = l, r;
  r = /(^|[^a-z0-9])(\d{2,3}) ?k\b/.exec(reste);
  if(r){ K = r[2]; reste = reste.slice(0, r.index) + ' ' + reste.slice(r.index + r[0].length); }
  MARQUES.forEach(function(x){ var y = x[1].exec(reste); if(y && !(x[0] === 'ice bar' && /\d/.test('') )){ M.push(x[0]); reste = reste.replace(x[1], ' \u0001 '); } });
  // « red bull » est aussi un goût : c'est une gamme seulement avec son nombre, ou seul sur la ligne.
  var rb = /\bred ?bull( edition)?\b/.exec(reste);
  if(rb && !/(strawberr?y|fraise) +$/.test(reste.slice(0, rb.index)) && (K || M.indexOf('vasy') >= 0 || !/[a-z]{3}/.test(reste.replace(rb[0], '').replace(/\b(edition|boites?|en|et)\b/g, '')))){ M.push('red bull'); reste = reste.replace(rb[0], ' '); }
  if(!K && M.length){ r = /\u0001 *(\d{2,3})\b(?! *x)/.exec(reste) || /\b(\d{2,3}) *\u0001/.exec(reste); if(r && G.some(function(g){ return g.k === r[1]; })){ K = r[1]; reste = reste.replace(r[1], ' '); } }
  reste = reste.replace(/\u0001/g, ' ');
  if((K || M.length) && /\b(shishas?|edition|news?|prime|pro|ultra)\b/.test(reste)) reste = reste.replace(/\b(shishas?|edition|news?|prime|pro|ultra)\b/g, ' ');
  if(!K && !M.length) return null;
  var C = G.filter(function(g){ return (!K || g.k === K) && !(M.indexOf('red bull') >= 0 && M.indexOf('vasy') < 0 && g.marques.indexOf('vasy') >= 0) && M.every(function(m){ return g.marques.indexOf(m) >= 0; }); });
  // Un mot de marque qui ne colle pas au nombre : on garde le nombre, l'équipier verra les gammes possibles.
  return {C: C, reste: reste, K: K, dit: (M.join(' ') + (K ? ' ' + K + 'k' : '')).trim()};
}
/* Compare les mots du client à un goût. 0 : pas lui. 3 : exact. 2 : il ne manque qu'un mot souvent oublié. 1 : peut-être. */
function colle(A, B){   // mots coupés ou collés d'un côté : « pinacolada » et « pina colada », « water melon » et « watermelon »
  var R = [], i = 0;
  while(i < A.length){ var j = i + 1 < A.length ? A[i] + A[i + 1] : ''; if(j.length > 5 && B.some(function(b){ return b.length > 5 && meme(j, b) < 9; }) && !B.some(function(b){ return meme(A[i], b) < 9; })){ R.push(j); i += 2; } else R.push(A[i++]); }
  return R;
}
function note(Q, F){
  F = colle(F, Q); Q = colle(Q, F);
  var pris = [], f = 0, vus = 0;
  Q.forEach(function(q){ var b = -1, e = 9; F.forEach(function(w, i){ if(pris[i]) return; var x = meme(q, w); if(x < e){ e = x; b = i; } }); if(b >= 0){ pris[b] = 1; f += e; vus++; } });
  var manque = F.filter(function(w, i){ return !pris[i]; });
  if(vus === Q.length && !manque.length) return {s: 3, f: f};
  // Mots collés ou coupés : « pinacolada », « pina colada ».
  var a = Q.join(''), c = F.join(''); if(a.length > 5 && ecart(a, c) <= (a.length > 9 ? 1 : 0)) return {s: 3, f: f + 1};
  if(vus === Q.length && manque.every(function(w){ return FAIBLE[w]; })) return {s: 2, f: f};
  if(vus === Q.length) return {s: 1, f: f, p: vus / F.length};
  if(vus && vus / Q.length >= 0.5 && vus / F.length >= 0.5) return {s: 1, f: f + 1, p: vus / Math.max(F.length, Q.length) * 0.9};
  return {s: 0};
}
function chercher(Q, C){
  var T = [];
  C.forEach(function(g){ g.i.forEach(function(i){ var n = note(Q, i.m); if(n.s) T.push({g: g.g, gn: g.nom, s: i.n, q: i.q, n: n.s, f: n.f, p: n.p || 1}); }); });
  var haut = T.filter(function(x){ return x.n === 3; });
  // Un goût exact passe devant un goût qui contient seulement ces mots (« mint » devant « gum mint »).
  // Sauf s'il existe aussi, dans une autre gamme, le même goût avec le mot souvent oublié : là, on demande.
  if(haut.length){ var net = haut.filter(function(x){ return !x.f; }); if(net.length) haut = net; return {sur: true, L: haut.concat(T.filter(function(x){ return x.n === 2 && x.f === 0 && !haut.some(function(y){ return y.g === x.g; }); }))}; }
  var deux = T.filter(function(x){ return x.n === 2; });
  if(deux.length) return {sur: true, L: deux};
  return {sur: false, L: T.sort(function(a, b){ return (b.p - a.p) || (a.f - b.f) || (b.q - a.q); })};
}
function trier(L){ return L.slice().sort(function(a, b){ return (b.q > 0) - (a.q > 0); }); }

/* Lit un texte. Rend les lignes trouvées et les totaux annoncés (par bloc de gamme, ou pour toute la liste).
   « avant » : les lignes déjà dans la liste, pour « enlève 1 … ». */
function lire(texte, stock, avant){
  var G = preparer(stock), B = [], L = [], bloc = {C: null, dit: '', ann: null, n: 0}, total = null, signe = 1;
  B.push(bloc);
  var lignes = plat(texte).split('\n').map(function(l){ return l.replace(/[•·]/g, ' ').replace(/^[\s\-]+(?=[a-z0-9])/, function(t){ return /-\s*\d/.test(t + 'x') ? ' ' : ' '; }).trim(); }).filter(function(l){ return /[a-z0-9]/.test(l); });
  lignes.forEach(function(l, nl){
    var gg = gammeDe(l, G), cont = null, corps = l;
    var deuxGammes = (l.match(/\b\d{2,3} ?k\b/g) || []).length > 1;
    if(gg && !deuxGammes){ cont = gg; corps = gg.reste; }
    signe = 1;
    var parts = corps.split(/[;,\/|]| et (?=(?:\d|une? |deux |trois |quatre |cinq |six |r?ajout|enlev|retir))|\+(?= *\d)/);
    var seg = [];
    parts.forEach(function(p){
      var c2 = cont; if(deuxGammes){ c2 = gammeDe(p, G); if(c2) p = c2.reste; }
      var W = p.replace(/\b(luv|love) +66\b/g, 'love soixantesix').replace(/\blot +(\d)\b/g, 'lot numero$1').replace(/-/g, ' ').trim().split(/\s+/).filter(Boolean), q = [], Q = [], pieces = false, tot = false, bt = false;
      W.forEach(function(w){
        var m;
        if(PLUS.test(w)){ signe = 1; return; }
        if(MOINS.test(w)){ signe = -1; return; }
        if((m = /^x?(\d{1,3})x?$/.exec(w))){ q.push(Number(m[1])); return; }
        if((m = /^x?(\d{1,3})(boites?|btes?|bt|b)$/.exec(w))){ q.push(Number(m[1])); bt = true; return; }
        if(/^(pieces?|pcs|pc|unites?)$/.test(w) || (m = /^(\d{1,4})(pieces?|pcs|pc)$/.exec(w))){ pieces = true; if(m && m[1]) q.push(Number(m[1])); return; }
        if(/^\d+$/.test(w)){ q.push(Number(w)); return; }
        if(NB[w] && !(NB[w] === 1 && q.length)){ q.push(NB[w]); return; }
        if(w === 'total' || w === 'tout'){ tot = true; return; }
        if(/^(boites?|btes?|bt)$/.test(w)) bt = true;
        if(VIDE[w]) return;
        Q.push(w === 'soixantesix' ? '66' : w.replace(/^numero(\d)$/, '$1'));
      });
      seg.push({q: q, Q: Q.map(mot), pieces: pieces, tot: tot, bt: bt, signe: signe, c: c2, brut: p.replace(/\s+/g, ' ').trim()});
    });
    var gouts = seg.filter(function(s){ return s.Q.length; });
    // Une gamme sans goût : en-tête des lignes suivantes. « rajoute ça en … » tout à la fin vise les lignes d'avant.
    if(cont && !gouts.length){
      if(/\b(sa|ca)\b/.test(l) && nl === lignes.length - 1 && L.some(function(x){ return !x.b.C; })){ L.forEach(function(x){ if(!x.b.C) x.C = cont.C, x.dit = cont.dit; }); return; }
      bloc = {C: cont.C, dit: cont.dit, ann: null, n: 0, neg: signe}; B.push(bloc);
    } else if(cont && gouts.length){ bloc = {C: cont.C, dit: cont.dit, ann: null, n: 0, neg: 1}; B.push(bloc); }
    seg.forEach(function(s){
      if(s.c && s.c !== cont){ bloc = {C: s.c.C, dit: s.c.dit, ann: null, n: 0, neg: 1}; B.push(bloc); }
      if(!s.Q.length){
        if(s.q.length === 1 && !s.pieces){ if(s.tot || (!bloc.C && s.bt) || (!cont && !s.c && s.bt && nl === lignes.length - 1)) total = s.q[0]; else if(bloc.C || s.bt) bloc.ann = (bloc.ann || 0) + s.q[0] * (s.signe || 1); else L.push({b: bloc, rate: 'Quantité sans goût', brut: s.brut, q: s.q[0], signe: 1}); }
        else if(s.q.length || s.pieces) L.push({b: bloc, rate: s.pieces ? 'Écrit en pièces : mets le nombre de boîtes' : 'Quantité pas claire', brut: s.brut, q: 1, signe: s.signe});
        return;
      }
      L.push({b: bloc, Q: s.Q, q: s.q.length ? s.q[0] : 1, signe: (bloc.neg === -1 ? -1 : 1) * s.signe, brut: s.brut, rate: s.pieces ? 'Écrit en pièces : mets le nombre de boîtes' : s.q.length > 1 ? 'Quantité pas claire' : ''});
    });
  });
  var R = L.map(function(x){
    var C = x.C || x.b.C, o = {brut: x.brut, q: x.q || 1, signe: x.signe, bloc: B.indexOf(x.b), choix: [], g: '', s: '', etat: 'rouge', pourquoi: ''};
    if(x.rate){ o.pourquoi = x.rate; if(x.Q) o.choix = trier(chercher(x.Q, C && C.length ? C : G).L).slice(0, 3); o.bloque = true; return o; }
    if(C && !C.length){ o.pourquoi = 'Gamme inconnue : ' + (x.dit || x.b.dit); C = null; }
    if(x.signe < 0 && avant && avant.length){
      var A = G.map(function(g){ return {g: g.g, nom: g.nom, i: g.i.filter(function(i){ return avant.some(function(a){ return a.g === g.g && a.s === i.n; }); })}; }).filter(function(g){ return g.i.length && (!C || C.some(function(c){ return c.g === g.g; })); });
      var ra = chercher(x.Q, A); if(ra.L.length){ if(ra.sur && ra.L.length === 1){ o.g = ra.L[0].g; o.s = ra.L[0].s; o.etat = 'vert'; } else { o.etat = 'orange'; o.choix = ra.L.slice(0, 3); } return o; }
      o.pourquoi = 'À enlever, mais pas dans la liste'; return o;
    }
    var r = chercher(x.Q, C || G);
    // Pas sûr : on propose aussi la traduction des mots courants (« fraise », « pêche »…), en premier.
    if(!r.sur){ var tr = x.Q.map(function(w){ return FR[w] || w; }); if(tr.join() !== x.Q.join()){ var t = chercher(tr, C || G), T2 = trier(t.L), D2 = trier(r.L); r = {sur: false, L: T2.slice(0, D2.length ? 2 : 3).concat(D2, T2.slice(D2.length ? 2 : 3))}; } }
    if(!r.L.length){ if(!o.pourquoi) o.pourquoi = 'Goût inconnu' + (C ? ' en ' + (x.dit || x.b.dit) : ''); return o; }
    if(r.sur && r.L.length === 1 && !(x.Q.length && o.pourquoi)){ o.g = r.L[0].g; o.s = r.L[0].s; o.etat = 'vert'; return o; }
    o.etat = 'orange'; var V = r.sur ? trier(r.L) : r.L, dispo = V.filter(function(y){ return y.q > 0; }); if(r.sur && !dispo.length){ o.etat = 'rouge'; o.pourquoi = 'Plus de stock'; }
    o.choix = V.slice(0, 3); o.plus = Math.max(0, r.L.length - 3); if(!C && o.etat === 'orange') o.pourquoi = (o.pourquoi ? o.pourquoi + '. ' : '') + 'Quelle gamme ?';
    return o;
  });
  var ann = [];
  B.forEach(function(b, i){ if(b.ann == null) return; var a = R.some(function(r){ return r.bloc === i; }); ann.push({bloc: a ? i : -1, gammes: b.C ? b.C.map(function(g){ return g.g; }) : [], dit: b.dit, n: b.ann}); });
  return {lignes: R, annonces: ann, total: total};
}
return {lire: lire, mots: mots, plat: plat};
})();
if(typeof module !== 'undefined') module.exports = LECTURE;
