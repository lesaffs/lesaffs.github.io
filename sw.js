/* LES AFFS – service worker.
   Règle : le cache ne sert que de secours hors ligne. Tout part d'abord sur le réseau.
   Le stock, l'Espace pro et les envois de devis ne sont JAMAIS servis depuis le cache. */
const VERSION = '20270101-1225';
const CACHE = 'affs-coquille-' + VERSION;
const COQUILLE = [
  'index.html', 'carte.html', 'compte.html', 'hors-ligne.html', 'app.js', 'comptes.js', 'qr.js', 'manifest.webmanifest',
  'img/logo.png', 'icons/logo.png', 'icons/icon-192-v2.png', 'icons/icon-512-v2.png', 'icons/apple-touch-icon-v2.png',
  'polices/poppins-400.woff2', 'polices/poppins-500.woff2', 'polices/poppins-600.woff2', 'polices/poppins-700.woff2'
];
const BASE = new URL('./', self.location).pathname;
const DELAI = 6000;
let panne = 0, maj = false;

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE)
    .then(c => c.addAll(COQUILLE.map(u => new Request(u, {cache: 'reload'}))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(noms => { maj = noms.some(n => n.startsWith('affs-') && n !== CACHE); return noms; })
    .then(noms => Promise.all(noms.filter(n => n.startsWith('affs-') && n !== CACHE).map(n => caches.delete(n))))
    .then(() => self.clients.claim())
    .then(() => { prevenirNouveaute(); }));   // sans attendre : la page rechargée a besoin d'un service worker déjà actif
});

// Nouvelle version en service : chaque page ouverte se recharge seule, au bon moment (voir app.js).
// Une page trop ancienne pour répondre est rechargée d'ici.
const vus = new Set();
async function prevenirNouveaute(){
  if(!maj) return;
  const l = await self.clients.matchAll({type: 'window'});
  // On prévient seulement : la page décide elle-même du moment où elle se recharge. Jamais de rechargement forcé,
  // qui effaçait le code qu'un client était en train de taper.
  l.forEach(c => c.postMessage({affs: 'nouvelle-version'}));
}
function prevenir(){
  panne = Date.now();
  self.clients.matchAll({type: 'window'}).then(l => l.forEach(c => c.postMessage({affs: 'hors-ligne'})));
}
function retour(){
  if(!panne) return;
  panne = 0;
  self.clients.matchAll({type: 'window'}).then(l => l.forEach(c => c.postMessage({affs: 'en-ligne'})));
}
self.addEventListener('message', e => {
  if(e.data && e.data.affs === 'vu' && e.source) vus.add(e.source.id);
  if(e.data && e.data.affs === 'etat' && e.source) e.source.postMessage({affs: Date.now() - panne < 20000 ? 'hors-ligne' : 'ok'});
});

// Réseau d'abord ; la copie en cache ne sert que si le réseau ne répond pas.
async function reseauPuisCache(req, cle, opts){
  const cache = await caches.open(CACHE);
  let minuteur;
  const lent = new Promise((_, non) => { minuteur = setTimeout(() => non(new Error('lent')), DELAI); });
  try {
    const rep = await Promise.race([fetch(req, opts), lent]);
    clearTimeout(minuteur);
    if(rep && rep.ok && rep.type === 'basic' && !rep.redirected) cache.put(cle, rep.clone());
    return rep;
  } catch(err) {
    clearTimeout(minuteur);
    const garde = await cache.match(cle);
    if(garde) return garde;
    throw err;
  }
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if(req.method !== 'GET') return;                       // envois de devis : jamais touchés
  const url = new URL(req.url);
  if(url.origin !== self.location.origin) return;        // script.google.com, polices, WhatsApp : réseau direct
  if(!url.pathname.startsWith(BASE)) return;
  const chemin = url.pathname.slice(BASE.length);

  // Stock chiffré (et tout autre fichier .json de données) : réseau seulement, jamais de cache.
  if(/\.json$/.test(chemin)){
    e.respondWith(fetch(req).then(r => { retour(); return r; }, err => { prevenir(); return Response.error(); }));
    return;
  }

  if(req.mode === 'navigate'){
    // Espace pro (prix) : réseau seulement, sans cache du navigateur. Hors ligne : page d'attente, jamais d'anciens prix.
    if(chemin === 'pro.html'){
      e.respondWith(fetch(url.href, {cache: 'no-store', credentials: 'same-origin'})
        .catch(() => { prevenir(); return caches.match('hors-ligne.html'); }));
      return;
    }
    // Coquille des pages stock, carte et compte : réseau d'abord, cache en secours. (Les réponses du service des comptes ne passent jamais par ici.)
    if(chemin === '' || chemin === 'index.html' || chemin === 'carte.html' || chemin === 'compte.html'){
      const cle = chemin === '' ? 'index.html' : chemin;
      e.respondWith(reseauPuisCache(url.href, cle, {cache: 'no-cache', credentials: 'same-origin'})
        .catch(() => caches.match('hors-ligne.html')));
      return;
    }
    return;                                              // autres pages : réseau direct, sans cache
  }

  // Images, icônes, script de l'application, manifest : réseau d'abord, cache en secours.
  if(/^(img|icons|polices)\//.test(chemin) || chemin === 'app.js' || chemin === 'comptes.js' || chemin === 'qr.js' || chemin === 'manifest.webmanifest'){
    e.respondWith(reseauPuisCache(url.href, url.pathname, {cache: 'no-cache', credentials: 'same-origin'}).catch(() => Response.error()));
  }
});

/* Notifications (BROUILLON : sans abonnement, ces écouteurs ne se déclenchent jamais).
   Le push arrive SANS contenu. On demande le texte au service avec les 16 premiers caractères
   du SHA-256 de l'adresse d'abonnement, puis on affiche toujours une notification
   (l'iPhone retire l'autorisation si rien n'est affiché) : texte de repli si la demande échoue. */
const SERVICE = 'https://script.google.com/macros/s/AKfycbwZGhQS9cQvj5X7yG8wwtq_La8qNybaKpKVn4Ky4Cjy0ZXMHaOH954P6qBUUj2FzNbF/exec';
const REPLI = {titre: 'LES AFFS', texte: 'Du nouveau chez LES AFFS. Ouvrez l\'application pour voir.', url: 'index.html', id: 'affs'};
async function empreinte(t){
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)));
  return Array.from(h.slice(0, 8), o => o.toString(16).padStart(2, '0')).join('');
}
// Une notification n'ouvre jamais autre chose qu'une page du site.
function pageDuSite(u){
  try { const x = new URL(u || 'index.html', self.registration.scope); return x.origin === self.location.origin && x.href.startsWith(self.registration.scope) ? x.href : self.registration.scope + 'index.html'; }
  catch(e) { return self.registration.scope + 'index.html'; }
}
async function texteDuPush(){
  try {
    const sub = await self.registration.pushManager.getSubscription();
    if(!sub) return REPLI;
    const stop = new AbortController(), m = setTimeout(() => stop.abort(), 8000);
    const j = await fetch(SERVICE + '?notif=' + await empreinte(sub.endpoint), {cache: 'no-store', signal: stop.signal}).then(r => r.json());
    clearTimeout(m);
    return j && j.ok && j.titre ? j : REPLI;
  } catch(e) { return REPLI; }
}
self.addEventListener('push', e => {
  e.waitUntil(texteDuPush().then(d => self.registration.showNotification(String(d.titre || REPLI.titre).slice(0, 60), {
    body: String(d.texte || '').slice(0, 180),
    icon: 'icons/icon-192-v2.png',
    badge: 'icons/icon-192-v2.png',
    tag: String(d.id || REPLI.id),
    data: {url: pageDuSite(d.url)}
  })));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const cible = pageDuSite(e.notification.data && e.notification.data.url);
  e.waitUntil(self.clients.matchAll({type: 'window', includeUncontrolled: true}).then(l => {
    const c = l.find(x => x.url.split('#')[0] === cible);
    return c ? c.focus() : self.clients.openWindow(cible);
  }));
});
