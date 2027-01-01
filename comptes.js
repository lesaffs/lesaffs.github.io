/* LES AFFS – comptes clients (page Connexion, carte pro personnelle, « Mes commandes »).
   UN SEUL INTERRUPTEUR : COMPTES_ACTIF. À false, le site redevient celui d'avant : bouton « Carte pro », aucun appel au service des comptes.
   UNE SEULE ADRESSE : SERVICE, le service des comptes. Elle est séparée de l'adresse d'envoi des commandes (ENVOI, dans index.html) :
   on peut la pointer ailleurs sans toucher au reste.
   Le mot de passe ne quitte jamais l'appareil : il est broyé ici (PBKDF2-SHA256, 200 000 tours au moins, sel du compte)
   et seule cette empreinte part au service. L'appareil ne garde qu'un jeton de session, jamais le mot de passe ni son empreinte. */
const COMPTES_ACTIF = true;
const COMPTES = (() => {
  'use strict';
  const SERVICE = 'https://script.google.com/macros/s/AKfycbwZGhQS9cQvj5X7yG8wwtq_La8qNybaKpKVn4Ky4Cjy0ZXMHaOH954P6qBUUj2FzNbF/exec';
  const CLE = 'affs-compte', TOURS_MIN = 200000, MIN = 8;
  const lire = () => { try { const o = JSON.parse(localStorage.getItem(CLE) || 'null'); return o && /^[0-9a-f]{64}$/.test(o.jeton) ? o : null; } catch(e) { return null; } };
  const garder = o => { try { localStorage.setItem(CLE, JSON.stringify({jeton: o.jeton, id: o.id, nom: o.nom, pays: o.pays || '', carte: o.carte || ''})); } catch(e) {} };
  // Déconnexion de l'appareil : le jeton s'en va, et avec lui les codes que l'appareil gardait avant les comptes.
  const oublier = () => { for(const k of [CLE, 'affs-code', 'affs-pro-code', 'affs-carte-id', 'affs-e']) try { localStorage.removeItem(k); } catch(e) {} };
  const jeton = () => { const o = lire(); return o ? o.jeton : ''; };
  const BON = /^[A-Z0-9][A-Z0-9-]{2,15}$/;
  // Le service répond en JSON. Toute autre réponse (réseau coupé, service occupé) : {reseau: true}, jamais une déconnexion.
  async function appel(corps){
    const stop = new AbortController(), m = setTimeout(() => stop.abort(), 30000);
    try {
      const t = await fetch(SERVICE, {method: 'POST', signal: stop.signal, body: JSON.stringify({espace: 'affs', ...corps})}).then(r => r.text());
      const o = JSON.parse(t);
      return o && typeof o === 'object' ? o : {reseau: true};
    } catch(e) { return {reseau: true}; }
    finally { clearTimeout(m); }
  }
  const hex = u => Array.from(new Uint8Array(u), o => o.toString(16).padStart(2, '0')).join('');
  const deHex = h => Uint8Array.from(h.match(/../g), x => parseInt(x, 16));
  async function empreinte(mdp, sel, tours){
    const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(mdp.normalize('NFKC')), 'PBKDF2', false, ['deriveBits']);
    return hex(await crypto.subtle.deriveBits({name: 'PBKDF2', salt: deHex(sel), iterations: tours, hash: 'SHA-256'}, base, 256));
  }
  // Identifiant : majuscules ou minuscules, espaces et point final recopiés d'un message, peu importe.
  const propre = id => String(id || '').normalize('NFKD').toUpperCase().replace(/[^A-Z0-9-]/g, '');
  // Mot de passe de départ : 4 lettres et chiffres, toujours en majuscules. Tapé en minuscules, avec un espace ou le point du message : accepté.
  // Un mot de passe choisi par le client fait 8 caractères au moins : il n'est jamais touché.
  const depart = m => { const t = String(m == null ? '' : m).trim(); return /^[A-Za-z0-9]{4}[.,;:!]?$/.test(t) ? t.slice(0, 4).toUpperCase() : String(m == null ? '' : m); };
  async function sel(id){
    const s = await appel({cpt: 'sel', id});
    if(s.reseau) return s;
    // Un service qui demanderait moins de tours ou un sel bizarre n'est pas écouté.
    return s.ok && /^[0-9a-f]{32}$/.test(s.sel) && /^[0-9a-f]{32}$/.test(s.neuf) && s.tours >= TOURS_MIN && s.tours <= 2e6 ? s : {ok: false};
  }
  // Rend {ok, provisoire} ; {ok: false} si l'identifiant ou le mot de passe ne va pas ; {reseau: true} si le service ne répond pas.
  async function entrer(id, mdp){
    id = propre(id);
    if(!BON.test(id)) return {ok: false};
    const s = await sel(id);
    if(!s.ok) return s;
    const r = await appel({cpt: 'entrer', id, preuve: await empreinte(depart(mdp), s.sel, s.tours)});
    if(r.ok && r.jeton) garder(r);
    return r;
  }
  // Première connexion : le client garde le mot de passe reçu, sans en choisir un autre.
  async function garderMdp(id, mdp){
    id = propre(id);
    if(!BON.test(id)) return {ok: false};
    const s = await sel(id);
    if(!s.ok) return s;
    const r = await appel({cpt: 'entrer', id, garder: 'oui', preuve: await empreinte(depart(mdp), s.sel, s.tours)});
    if(r.ok && r.jeton) garder(r);
    return r;
  }
  // Le client crée lui-même son compte : il faut le code d'accès. Le mot de passe est broyé ici, comme pour la connexion.
  async function creer(f){
    const id = propre(f.id);
    if(!BON.test(id)) return {ok: false, raison: 'champs'};
    const s = await sel(id);
    if(!s.ok) return s;
    const r = await appel({cpt: 'creer', id, nom: f.nom, pays: f.pays, canal: f.canal, contact: f.contact, code: f.code, preuve: await empreinte(depart(f.mdp), s.sel, s.tours)});
    if(r.ok && r.jeton) garder(r);
    return r;
  }
  // Carte Club VIP : créée une fois, par le client, depuis son compte.
  async function carte(){ const o = lire(); return o ? appel({cpt: 'carte', jeton: o.jeton}) : {ok: false}; }
  async function changer(id, ancien, nouveau){
    id = propre(id);
    const s = await sel(id);
    if(!s.ok) return s;
    const [preuve, nouvelle, temoin] = await Promise.all([empreinte(depart(ancien), s.sel, s.tours), empreinte(nouveau, s.neuf, s.tours), empreinte(nouveau, s.sel, s.tours)]);
    const r = await appel({cpt: 'changer', id, preuve, nouvelle, temoin});
    if(r.ok && r.jeton) garder(r);
    return r;
  }
  // À chaque ouverture : la session repart pour 30 jours. Refusée (compte coupé, mot de passe remis à neuf, session finie) : l'appareil oublie tout.
  async function session(){
    const o = lire();
    if(!o) return null;
    const r = await appel({cpt: 'session', jeton: o.jeton});
    if(r.ok){ garder({...r, jeton: o.jeton}); try { r.role ? localStorage.setItem('affs-e', r.role) : localStorage.removeItem('affs-e'); } catch(e) {} } else if(!r.reseau) oublier();
    return r;
  }
  // Comptes d'équipe : le droit est décidé par le service à chaque demande, jamais par l'appareil. Ce repère sert seulement à afficher le bon écran.
  const equipe = () => { try { return localStorage.getItem('affs-e') || ''; } catch(e) { return ''; } };
  async function passage(no){ const o = lire(); return o ? appel({cpt: 'passage', jeton: o.jeton, carte: no}) : {ok: false, raison: 'droit'}; }
  async function terrain(op, corps){ const o = lire(); return o ? appel({cpt: 'terrain', op, jeton: o.jeton, ...corps}) : {ok: false, raison: 'session'}; }
  async function espace(){ const o = lire(); return o ? appel({cpt: 'revendeur', jeton: o.jeton}) : {ok: false}; }
  async function via(r, code){ const o = lire(); return appel({cpt: 'via', r, code: code || '', jeton: o ? o.jeton : ''}); }
  // Code d'accès propre à un partenaire : le service rend le code du stock et le code du lien, gardé sur l'appareil. Seul un code de cette forme part au service.
  async function codeLien(v){
    const c = String(v == null ? '' : v).toUpperCase().replace(/[^A-Z0-9]/g, '');
    if(!/^\d{4}[A-Z]$/.test(c)) return {ok: false};
    const r = await appel({cpt: 'codeRev', code: c});
    if(!r.ok || !r.code || !/^R[A-Z0-9]{4}$/.test(r.r || '')) return r.reseau ? r : {ok: false};
    try { localStorage.setItem('affs-via', r.r); } catch(e) {}
    return r;
  }
  async function commandes(){ const o = lire(); return o ? appel({cpt: 'commandes', jeton: o.jeton}) : {ok: false}; }
  async function sortir(){ const o = lire(); oublier(); if(o) await appel({cpt: 'sortir', jeton: o.jeton}); }
  // Les comptes sont-ils en service ? Toute réponse qui n'est pas un « oui » clair (service pas encore à jour, comptes coupés, réseau) : non.
  async function etat(){
    const stop = new AbortController(), m = setTimeout(() => stop.abort(), 20000);
    try { const o = await fetch(SERVICE + '?cpt=etat', {cache: 'no-store', signal: stop.signal}).then(r => r.json()); return {ok: o.ok === true, code: o.code !== false}; }
    catch(e) { return {ok: false, code: true}; }
    finally { clearTimeout(m); }
  }
  return {SERVICE, MIN, BON, equipe, passage, terrain, espace, via, codeLien, creer, carte, lire, jeton, propre, entrer, garderMdp, changer, session, commandes, sortir, oublier, etat};
})();
