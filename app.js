/* LES AFFS – application installable : service worker, bouton « Installer », avis hors ligne.
   Aucune donnée n'est envoyée. Seule la fermeture du bandeau est retenue, sur l'appareil. */
(() => {
  'use strict';
  const ua = navigator.userAgent || '';
  const IOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const IPAD = IOS && !/iPhone|iPod/.test(ua);
  const ANDROID = /Android/i.test(ua);
  // Navigateur intégré à une autre application (Snapchat, Instagram, Facebook, Messenger, TikTok…) : l'installation y est impossible,
  // il faut d'abord ouvrir la page dans Safari (iPhone) ou Chrome (Android).
  const INTEGRE = /Snapchat|Instagram|FBAN|FBAV|FB_IAB|FB4A|FBIOS|Messenger|musical_ly|TikTok|Bytedance|Line\//i.test(ua) || (IOS && !/Safari\//.test(ua)) || (ANDROID && /; wv\)/.test(ua));
  const NAVIG = IOS ? 'Safari' : 'Chrome';
  const AUTRE = IOS && !INTEGRE && /CriOS|FxiOS|EdgiOS|OPiOS/.test(ua);
  const SAFARI = Number((ua.match(/Version\/(\d+)/) || [])[1]) || 0;
  const installee = () => (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
  const CLE = 'affs-app-plus-tard', PAUSE = 7 * 864e5;
  let invite = null, bandeau = null, fiche = null, avis = null;

  const css = `
.affs-app{display:flex;align-items:center;gap:10px;background:#faf6ee;color:#1a1712;padding:10px max(4vw,12px);font:500 14px/1.3 Poppins,system-ui,sans-serif;border-bottom:3px solid #d4a537}
.affs-app[hidden],.affs-fiche[hidden],.affs-avis[hidden],.affs-notif[hidden]{display:none}
.affs-app img{width:44px;height:44px;border-radius:11px;flex:none;box-shadow:0 2px 8px rgba(0,0,0,.25)}
.affs-app .tx{flex:1;min-width:0}
.affs-app .tx b{display:block;font-weight:700;font-size:14.5px;line-height:1.2}
.affs-app .tx span{color:#5c5346;font-size:12.5px}
.affs-app .go{flex:none;min-height:46px;font:700 15px Poppins,system-ui,sans-serif;background:#0b0b0b;color:#f3d27a;border:2px solid #d4a537;border-radius:999px;padding:0 16px;cursor:pointer;box-shadow:0 4px 14px rgba(0,0,0,.25)}
.affs-app .go:active{transform:scale(.97)}
.affs-app .x,.affs-fiche .x{flex:none;width:36px;height:40px;padding:0;border:0;border-radius:50%;background:transparent;color:inherit;font-size:24px;line-height:1;cursor:pointer}
.affs-fiche{position:fixed;top:0;right:0;bottom:0;left:0;z-index:90;background:rgba(0,0,0,.78);display:flex;align-items:flex-end;justify-content:center;font:400 15px/1.4 Poppins,system-ui,sans-serif}
.affs-fiche.haut{align-items:flex-start}
.affs-fiche .bo{position:relative;width:min(100%,460px);max-height:100%;overflow-y:auto;-webkit-overflow-scrolling:touch;background:#0b0b0b;color:#f3ede1;border:1px solid #d4a537;border-radius:22px 22px 0 0;padding:20px 20px calc(64px + env(safe-area-inset-bottom));box-shadow:0 -10px 40px rgba(0,0,0,.6)}
.affs-fiche.haut .bo{border-radius:0 0 22px 22px;padding:calc(64px + env(safe-area-inset-top)) 20px 20px}
.affs-fiche .x{position:absolute;right:8px;top:8px;color:#f3ede1}
.affs-fiche.haut .x{top:auto;bottom:8px}
.affs-fiche .ti{margin:0 44px 4px 0;font-size:19px;line-height:1.2;color:#f3d27a;font-weight:700}
.affs-fiche .so{margin:0 0 14px;color:#bdb3a0;font-size:13px}
.affs-fiche ol{list-style:none;margin:0;padding:0;display:grid;gap:10px}
.affs-fiche li{display:flex;align-items:center;gap:14px;background:#faf6ee;color:#1a1712;border-radius:16px;padding:12px 14px}
.affs-fiche li .n{flex:none;width:28px;height:28px;border-radius:50%;background:#0b0b0b;color:#f3d27a;font-weight:700;display:grid;place-items:center;font-size:15px}
.affs-fiche li .t{flex:1;min-width:0;font-weight:600;font-size:15.5px;line-height:1.3}
.affs-fiche li .t small{display:block;font-weight:400;font-size:12.5px;color:#5c5346}
.affs-fiche li svg{flex:none;width:40px;height:40px}
.affs-fiche li[role=button]{cursor:pointer}
.affs-fiche .pa{display:flex;gap:8px;margin-top:12px}
.affs-fiche .pa a,.affs-fiche .pa button{flex:1;min-width:0;min-height:46px;display:flex;align-items:center;justify-content:center;text-align:center;text-decoration:none;font:700 14px Poppins,system-ui,sans-serif;border:0;border-radius:12px;cursor:pointer;padding:0 6px}
.affs-fiche .pa .pg{background:#0b0b0b;color:#f3d27a;box-shadow:0 0 0 2px #d4a537 inset}
.affs-fiche .pa .wa{background:#1f9d55;color:#fff}
.affs-fiche .pa .sn{background:#fffc00;color:#111}
.affs-fiche p.so.si+ol{margin-top:0}
.affs-fiche.app .bo{padding-bottom:calc(22px + env(safe-area-inset-bottom))}
.affs-fiche .cp{display:flex;align-items:center;justify-content:center;width:100%;min-height:52px;text-align:center;text-decoration:none;margin-top:4px;font:700 16px Poppins,system-ui,sans-serif;background:linear-gradient(180deg,#f3d27a,#d4a537);color:#111;border:0;border-radius:14px;cursor:pointer}
.affs-fiche .cp.bis{margin-top:12px;background:#0b0b0b;color:#f3d27a;box-shadow:0 0 0 2px #d4a537 inset}
.affs-fiche .so.si{margin:14px 0 8px}
.affs-fiche .et{min-height:1.4em;margin-top:8px;font-size:13.5px;color:#f3d27a;text-align:center;overflow-wrap:anywhere}
.affs-fiche .fl{position:absolute;bottom:calc(8px + env(safe-area-inset-bottom));left:50%;margin-left:-22px;width:44px;height:48px;color:#f3d27a}
.affs-fiche .fl.dr{left:auto;right:18px;margin:0}
.affs-fiche.haut .fl{bottom:auto;top:calc(8px + env(safe-area-inset-top));left:auto;right:18px;margin:0;transform:rotate(180deg)}
.affs-fiche .fl svg{display:block;width:44px;height:48px}
.affs-avis{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(12px + env(safe-area-inset-bottom));z-index:14;display:flex;align-items:center;gap:10px;width:max-content;max-width:calc(100vw - 20px);background:#0b0b0b;color:#fff;border:2px solid #d4a537;border-radius:16px;padding:9px 12px 9px 14px;font:600 13.5px/1.3 Poppins,system-ui,sans-serif;box-shadow:0 8px 30px rgba(0,0,0,.45)}
.affs-avis i{flex:none;width:10px;height:10px;border-radius:50%;background:#e5484d}
.affs-avis.ok i{background:#3fb950}
.affs-avis span{flex:1;min-width:0}
.affs-avis button{flex:none;min-height:36px;font:700 13px Poppins,system-ui,sans-serif;background:#d4a537;color:#111;border:0;border-radius:999px;padding:0 14px;cursor:pointer}
.affs-notif{position:fixed;top:0;right:0;bottom:0;left:0;z-index:95;background:#0b0b0b;color:#f3ede1;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:calc(28px + env(safe-area-inset-top)) max(7vw,22px) calc(28px + env(safe-area-inset-bottom));font:400 16px/1.5 Poppins,system-ui,sans-serif;overflow:auto}
.affs-notif:before{content:"";position:absolute;left:0;right:0;top:0;height:5px;background:linear-gradient(90deg,#d4a537,#f3d27a,#d4a537)}
.affs-notif .in{width:min(100%,400px)}
.affs-notif img{width:112px;height:112px;border-radius:50%;box-shadow:0 0 60px rgba(212,165,55,.35)}
.affs-notif .mk{color:#f3d27a;font-weight:700;font-size:12px;letter-spacing:.2em;margin:16px 0 6px}
.affs-notif .ti{margin:0 0 10px;font-size:26px;line-height:1.15;color:#fff;font-weight:700}
.affs-notif p{margin:0 0 8px;color:#cfc6b4;font-size:15px}
.affs-notif ul{list-style:none;margin:14px 0 22px;padding:0;display:grid;gap:8px;text-align:left}
.affs-notif ul li{display:flex;gap:12px;align-items:center;background:#161512;border:1px solid #3a3122;border-radius:14px;padding:11px 14px;font-weight:500;font-size:15px;color:#f3ede1}
.affs-notif ul li:before{content:"";flex:none;width:9px;height:9px;border-radius:50%;background:#d4a537}
.affs-notif .ok{display:block;width:100%;min-height:56px;font:700 18px Poppins,system-ui,sans-serif;background:linear-gradient(180deg,#f3d27a,#d4a537);color:#111;border:0;border-radius:16px;cursor:pointer;box-shadow:0 10px 30px rgba(212,165,55,.3)}
.affs-notif .ok:disabled{opacity:.45;box-shadow:none;cursor:default}
.affs-notif .tard{display:inline-block;margin-top:16px;background:none;border:0;color:#bdb3a0;font:500 14px Poppins,system-ui,sans-serif;text-decoration:underline;cursor:pointer;padding:8px 12px}
.affs-notif .et{min-height:1.5em;margin-top:12px;font-size:13.5px;color:#f3d27a}
.affs-notif input[type=email]{width:100%;font:500 17px Poppins,system-ui,sans-serif;padding:13px 14px;border:2px solid #3a3122;border-radius:14px;background:#faf6ee;color:#1a1712;margin:6px 0 12px}
.affs-notif input[type=email]:focus{outline:none;border-color:#d4a537}
.affs-notif label.ac{display:flex;gap:12px;align-items:flex-start;text-align:left;font-size:13.5px;line-height:1.4;color:#cfc6b4;margin:0 0 16px;cursor:pointer}
.affs-notif label.ac input{flex:none;width:24px;height:24px;margin:1px 0 0;accent-color:#d4a537}
@media(max-width:360px){.affs-app img{display:none}}
@media(prefers-reduced-motion:no-preference){.affs-fiche .fl svg{animation:affs-saut 1.1s ease-in-out infinite}.affs-fiche .bo{animation:affs-monte .28s ease-out}.affs-fiche.haut .bo{animation:none}}
@keyframes affs-saut{0%,100%{transform:translateY(-8px)}50%{transform:translateY(4px)}}
@keyframes affs-monte{from{transform:translateY(40px);opacity:0}to{transform:none;opacity:1}}
@media print{.affs-app,.affs-fiche,.affs-avis,.affs-notif{display:none!important}}`;

  const IC_PARTAGER = '<svg viewBox="0 0 40 40" fill="none" stroke="#0a7aff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 25V6"/><path d="M13 12.5 20 5.5l7 7"/><path d="M14 17h-3.5A2.5 2.5 0 0 0 8 19.5V32a2.5 2.5 0 0 0 2.5 2.5h19A2.5 2.5 0 0 0 32 32V19.5a2.5 2.5 0 0 0-2.5-2.5H26"/></svg>';
  const IC_AJOUTER = '<svg viewBox="0 0 40 40" fill="none" stroke="#1a1712" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="6" y="6" width="28" height="28" rx="7"/><path d="M20 13v14M13 20h14"/></svg>';
  const IC_POINTS = '<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="15" fill="none" stroke="#1a1712" stroke-width="2.6"/><circle cx="13" cy="20" r="2.3" fill="#1a1712"/><circle cx="20" cy="20" r="2.3" fill="#1a1712"/><circle cx="27" cy="20" r="2.3" fill="#1a1712"/></svg>';
  const IC_SAFARI = '<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="15" fill="none" stroke="#0a7aff" stroke-width="2.6"/><path d="M26.5 13.5 22 22l-8.5 4.5L18 18z" fill="#0a7aff"/></svg>';
  const FLECHE = '<svg viewBox="0 0 44 48" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 4v36"/><path d="M8 27l14 14 14-14"/></svg>';

  function el(tag, cls, html){ const e = document.createElement(tag); if(cls) e.className = cls; if(html) e.innerHTML = html; return e; }
  function style(){ if(document.getElementById('affs-app-css')) return; const s = el('style'); s.id = 'affs-app-css'; s.textContent = css; document.head.appendChild(s); }
  function etat(){ return installee() ? 'installee' : INTEGRE && (IOS || ANDROID) ? 'appli' : invite ? 'android' : IOS ? 'ios' : ANDROID ? 'manuel' : 'aucun'; }
  function signaler(){ try { window.dispatchEvent(new CustomEvent('affs-app', {detail: etat()})); } catch(e) {} }
  function reporte(){ try { const t = Number(localStorage.getItem(CLE)); return t > 0 && Date.now() - t < PAUSE; } catch(e) { return false; } }

  /* Bandeau « Installer l'application », en haut de la page (dans le fil de la page : il ne recouvre rien). */
  function montrer(){
    const e = etat();
    if(e === 'installee' || e === 'aucun' || reporte() || document.documentElement.hasAttribute('data-affs-sans-bandeau')){ if(bandeau) bandeau.hidden = true; return; }
    style();
    if(!bandeau){
      bandeau = el('div', 'affs-app', '<img src="icons/icon-192.png" alt="" width="44" height="44"><div class="tx"><b></b><span></span></div><button type="button" class="go"></button><button type="button" class="x" aria-label="Fermer">×</button>');
      bandeau.setAttribute('role', 'region'); bandeau.setAttribute('aria-label', "Installer l'application LES AFFS"); bandeau.id = 'affs-app';
      bandeau.querySelector('.go').addEventListener('click', installer);
      bandeau.querySelector('.x').addEventListener('click', () => { try { localStorage.setItem(CLE, String(Date.now())); } catch(e) {} bandeau.hidden = true; });
      document.body.insertBefore(bandeau, document.body.firstChild);
    }
    const a = e === 'appli';
    bandeau.querySelector('b').textContent = a ? 'Ouvrir dans ' + NAVIG : "Installer l'application";
    bandeau.querySelector('span').textContent = a ? "Pour installer l'application" : 'Gratuit, sans store';
    bandeau.querySelector('.go').textContent = a ? 'Comment ?' : 'Installer';
    bandeau.hidden = false;
  }

  /* Fiche d'installation. Trois cas : navigateur intégré à une application (installation impossible : ouvrir d'abord Safari ou Chrome),
     iPhone / iPad dans Safari (deux gestes), autre navigateur (menu du navigateur). Chaque bouton répond par un message visible. */
  function lienPage(){ return location.href.split('#')[0]; }
  async function copier(t){
    let ok = false;
    try { if(navigator.clipboard && navigator.clipboard.writeText){ await navigator.clipboard.writeText(t); ok = true; } } catch(e) {}
    if(!ok){ try { const ta = document.createElement('textarea'); ta.value = t; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.top = '0'; ta.style.opacity = '0'; ta.style.fontSize = '16px'; document.body.appendChild(ta); ta.focus(); ta.select(); try { ta.setSelectionRange(0, t.length); } catch(e) {} ok = document.execCommand('copy'); ta.remove(); } catch(e) {} }
    return ok;
  }
  function dire(t){ const e = fiche && fiche.querySelector('.et'); if(e) e.textContent = t; }
  // « partage » : le lien est copié pour être envoyé à quelqu'un. Sinon : pour être collé dans Safari ou Chrome.
  async function copierLien(partage){
    const t = lienPage(), ok = await copier(t);
    dire(ok ? (partage ? 'Lien copié, collez-le dans votre message.' : 'Lien copié. Ouvrez ' + NAVIG + ' et collez-le dans la barre d\'adresse.') : 'Copie impossible ici. Recopiez ce lien : ' + t);
    return ok;
  }
  // Partager : la feuille de partage du téléphone si elle existe, sinon le lien est copié. Jamais de bouton muet.
  async function partager(){
    const t = lienPage();
    if(typeof navigator.share === 'function'){
      try { await navigator.share({title: 'LES AFFS', url: t}); dire('Partage ouvert.'); return 'partage'; }
      catch(e){ if(e && e.name === 'AbortError'){ dire('Partage annulé.'); return 'annule'; } }
    }
    return (await copierLien(true)) ? 'copie' : 'echec';
  }
  function ouvrirFiche(mode){
    style();
    if(fiche) fiche.remove();
    mode = mode || (INTEGRE && (IOS || ANDROID) ? 'integre' : AUTRE ? 'safari' : IOS ? 'ios' : 'manuel');
    const haut = mode === 'ios' && (IPAD || AUTRE);          // bouton Partager en haut à droite
    const recent = mode === 'ios' && !haut && SAFARI >= 26;  // Safari récent : Partager est rangé dans « ••• », en bas à droite
    const peutPartager = typeof navigator.share === 'function', U = encodeURIComponent(lienPage());
    // Partager le site : feuille de partage du téléphone (ou copie du lien), et deux liens directs. Aucun numéro : le client choisit son contact.
    const rangee = `<p class="so si">Partager le site :</p><div class="pa"><button type="button" class="pg" data-a="partager">${peutPartager ? 'Partager' : 'Copier le lien'}</button><a class="wa" data-a="wa" target="_blank" rel="noopener" href="https://wa.me/?text=${U}">WhatsApp</a><a class="sn" data-a="sn" target="_blank" rel="noopener" href="https://www.snapchat.com/scan?attachmentUrl=${U}">Snapchat</a></div>`;
    let titre, sous, corps;
    if(mode === 'integre'){
      titre = 'Ouvrez d\'abord dans ' + NAVIG;
      sous = "L'installation est impossible depuis cette application. Elle se fait dans " + NAVIG + '.';
      corps = (ANDROID ? `<a class="cp" data-a="chrome" href="${lienNavig()}">Ouvrir dans Chrome</a><p class="so si">Si rien ne se passe :</p>` : '')
        + `<button type="button" class="cp${ANDROID ? ' bis' : ''}" data-a="copier">Copier le lien</button>`
        + `<p class="so si">Puis ouvrez ${NAVIG} et collez le lien dans la barre d'adresse. Autre façon :</p>`
        + `<ol><li><span class="n">1</span><span class="t">Touchez ••• ou l'icône de partage<small>En haut ou en bas de cet écran, selon l'application</small></span>${IC_POINTS}</li><li><span class="n">2</span><span class="t">Choisissez « Ouvrir dans ${NAVIG} »<small>Ou « Ouvrir dans le navigateur »</small></span>${IC_SAFARI}</li></ol>`
        + rangee + '<div class="et" role="status"></div>';
    } else if(mode === 'safari'){
      titre = 'Installer LES AFFS';
      sous = 'Gratuit, sans store. Deux façons, selon votre iPhone.';
      corps = `<p class="so si" style="margin-top:0">Dans ce navigateur (iPhone à jour, iOS 16.4 ou plus récent) :</p><ol><li><span class="n">1</span><span class="t">Touchez Partager ou •••<small>À côté de l'adresse, en haut ou en bas de l'écran</small></span>${IC_PARTAGER}</li><li><span class="n">2</span><span class="t">Choisissez « Ajouter à l'écran d'accueil »<small>Faites défiler la liste si besoin, puis touchez Ajouter</small></span>${IC_AJOUTER}</li></ol>`
        + `<p class="so si">Cette ligne n'apparaît pas ? Passez par Safari :</p><button type="button" class="cp bis" data-a="copier" style="margin-top:0">Copier le lien</button><p class="so" style="margin:8px 0 0">Ouvrez Safari, collez le lien, puis Partager → « Sur l'écran d'accueil ».</p>`
        + rangee + '<div class="et" role="status"></div>';
    } else if(mode === 'ios'){
      titre = 'Installer LES AFFS en 2 gestes';
      sous = "Gratuit, sans store. Sur iPhone, l'installation passe par le bouton Partager de " + (AUTRE ? 'votre navigateur' : 'Safari') + '.';
      corps = `<ol><li role="button" tabindex="0" data-a="ou"><span class="n">1</span><span class="t">Touchez Partager<small>${haut ? "En haut de l'écran" : recent ? "En bas de l'écran. S'il n'y est pas : touchez d'abord •••" : "En bas de l'écran, au milieu"}</small></span>${recent ? IC_POINTS : ''}${IC_PARTAGER}</li><li role="button" tabindex="0" data-a="ou2"><span class="n">2</span><span class="t">Choisissez « Sur l'écran d'accueil »<small>Faites défiler la liste si besoin, puis touchez Ajouter</small></span>${IC_AJOUTER}</li></ol>`
        + `<p class="so si">Pas de ligne « Sur l'écran d'accueil » ? La page est ouverte dans une autre application : copiez le lien et collez-le dans Safari.</p>`
        + '<button type="button" class="cp bis" data-a="copier">Copier le lien</button>'
        + rangee + '<div class="et" role="status"></div>'
        + `<div class="fl${recent ? ' dr' : ''}">${FLECHE}</div>`;
    } else {
      titre = 'Installer LES AFFS';
      sous = "Gratuit, sans store. L'installation se fait depuis le menu de votre navigateur.";
      corps = `<ol><li><span class="n">1</span><span class="t">Ouvrez le menu du navigateur<small>Les trois points, en haut à droite de l'écran</small></span>${IC_POINTS}</li><li><span class="n">2</span><span class="t">Choisissez « Installer l'application »<small>Ou « Ajouter à l'écran d'accueil ». Déjà installée ? Ouvrez-la depuis votre écran d'accueil.</small></span>${IC_AJOUTER}</li></ol>`
        + rangee + '<div class="et" role="status"></div>';
    }
    fiche = el('div', 'affs-fiche' + (haut ? ' haut' : '') + (mode === 'ios' ? '' : ' app'), `<div class="bo"><button type="button" class="x" aria-label="Fermer">×</button><div class="ti" role="heading" aria-level="2" id="affs-fiche-t">${titre}</div><p class="so">${sous}</p>${corps}</div>`);
    fiche.id = 'affs-fiche'; fiche.setAttribute('data-mode', mode); fiche.setAttribute('role', 'dialog'); fiche.setAttribute('aria-modal', 'true'); fiche.setAttribute('aria-labelledby', 'affs-fiche-t');
    fiche.addEventListener('click', e => {
      if(e.target === fiche || e.target.closest('.x')) return fermerFiche();
      const c = e.target.closest('[data-a]'); if(!c) return;
      const a = c.getAttribute('data-a');
      if(a === 'copier') copierLien();
      else if(a === 'partager') partager();
      else if(a === 'wa') dire('Ouverture de WhatsApp… Choisissez votre contact.');
      else if(a === 'sn') dire('Ouverture de Snapchat…');
      else if(a === 'chrome') dire('Ouverture de Chrome… Si rien ne se passe, copiez le lien ci-dessous.');
      else if(a === 'ou') dire(haut ? 'Ce bouton est celui du navigateur : regardez en haut de l\'écran, là où pointe la flèche.' : 'Ce bouton est celui de Safari : regardez tout en bas de l\'écran, là où pointe la flèche.');
      else if(a === 'ou2') dire('Cette ligne apparaît après avoir touché Partager, dans la liste qui s\'ouvre.');
    });
    document.body.appendChild(fiche);
    fiche.querySelector('.x').focus();
    // Chrome, Firefox, Edge sur iPhone : l'installation se fait dans ce navigateur (iOS 16.4 et plus) ou dans Safari. Le lien est copié tout de suite, pour Safari.
    if(mode === 'safari') copier(lienPage()).then(ok => { if(ok && fiche) dire('Lien copié, au cas où vous passeriez par Safari.'); });
  }
  // Android : lien « intent » vers Chrome, avec l'adresse de la page en repli. Sur iPhone, aucun lien ne peut forcer Safari : on copie le lien.
  function lienNavig(){
    const u = lienPage();
    return ('intent://' + u.replace(/^https?:\/\//, '') + '#Intent;scheme=' + location.protocol.replace(':', '') + ';package=com.android.chrome;S.browser_fallback_url=' + encodeURIComponent(u) + ';end').replace(/"/g, '%22');
  }
  function fermerFiche(){ if(fiche){ fiche.remove(); fiche = null; } }
  document.addEventListener('keydown', e => { if(e.key === 'Escape') fermerFiche(); });

  // Le bouton « Installer » répond toujours : fenêtre d'installation du téléphone si elle existe, sinon la marche à suivre à l'écran.
  async function installer(){
    if(installee()) return 'installee';
    if(INTEGRE && (IOS || ANDROID)){ ouvrirFiche('integre'); return 'appli'; }
    if(invite){
      const p = invite; invite = null; let c = null;
      // Si le téléphone refuse d'ouvrir sa fenêtre d'installation, la marche à suivre s'affiche à la place : jamais de bouton muet.
      try { await p.prompt(); c = await p.userChoice; } catch(e) { ouvrirFiche('manuel'); signaler(); return 'fiche'; }
      if(c && c.outcome === 'accepted'){ if(bandeau) bandeau.hidden = true; signaler(); return 'acceptee'; }
      montrer(); signaler(); return 'refusee';
    }
    ouvrirFiche(AUTRE ? 'safari' : IOS ? 'ios' : 'manuel'); return 'fiche';
  }

  addEventListener('beforeinstallprompt', e => { e.preventDefault(); invite = e; montrer(); signaler(); });
  addEventListener('appinstalled', () => { invite = null; if(bandeau) bandeau.hidden = true; fermerFiche(); signaler(); });
  try { matchMedia('(display-mode: standalone)').addEventListener('change', () => { montrer(); signaler(); }); } catch(e) {}

  /* Avis hors ligne : dit clairement que le stock n'a pas pu être rechargé. Placé au-dessus de la barre « Mon devis ». */
  function placer(){ if(!avis) return; const c = document.querySelector('.cart.on'); avis.style.bottom = c ? 'calc(' + (c.offsetHeight + 10) + 'px + env(safe-area-inset-bottom))' : ''; }
  function horsLigne(){
    if(document.documentElement.hasAttribute('data-affs-sans-avis')) return;
    style();
    if(!avis){ avis = el('div', 'affs-avis'); avis.id = 'affs-avis'; avis.setAttribute('role', 'status'); document.body.appendChild(avis);
      try { new MutationObserver(placer).observe(document.body, {attributes: true, attributeFilter: ['class']}); } catch(e) {} }
    avis.className = 'affs-avis';
    avis.innerHTML = '<i></i><span>Hors ligne : le stock n\'a pas pu être rechargé. Les quantités ne sont pas à jour.</span>';
    avis.hidden = false; placer();
  }
  function enLigne(){
    if(!avis || avis.hidden || avis.classList.contains('ok')) return;
    avis.className = 'affs-avis ok';
    avis.innerHTML = '<i></i><span>Connexion revenue.</span><button type="button">Recharger le stock</button>';
    avis.querySelector('button').addEventListener('click', () => location.reload());
    placer();
  }
  addEventListener('offline', horsLigne);
  addEventListener('online', enLigne);

  /* Mise à jour automatique : dès qu'une page du site change, l'application ouverte se recharge seule.
     Jamais pendant une saisie ou un devis ouvert : on attend alors que l'écran soit quitté. */
  let reg = null, empreintePage = null, aRecharger = false, dernier = Date.now();
  const occupe = () => { const a = document.activeElement, g = document.getElementById('gate'), c = document.getElementById('code'), go = document.getElementById('go'); if(g && !g.hidden && ((c && (c.value || a === c)) || (go && go.disabled))) return true; return !!(a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && a.value) || !!document.querySelector('#sheet.on, .affs-fiche') || [...document.querySelectorAll('input[type=password]')].some(i => i.value); };
  function rafraichir(){
    aRecharger = true;
    if(occupe() && !document.hidden) return;
    try { const t = Number(sessionStorage.getItem('affs-maj')) || 0; if(Date.now() - t < 60000) return; sessionStorage.setItem('affs-maj', String(Date.now())); } catch(e) { return; }
    location.reload();
  }
  async function verifier(){
    if(aRecharger) return rafraichir();
    if(navigator.onLine === false) return;
    dernier = Date.now();
    if(reg) reg.update().catch(() => {});
    try {
      const r = await fetch(location.pathname, {cache: 'no-store'}); if(!r.ok) return;
      const t = await r.text(); if(!/LES AFFS/.test(t)) return;
      // Page affichée plus ancienne que celle du site (copie de secours servie sur réseau lent) : recharger aussi.
      const v = h => (String(h).match(/app\.js\?v=([\w-]+)/) || [])[1] || '';
      const ici = [...document.scripts].map(s => v(s.src)).find(Boolean) || '';
      if(v(t) && v(t) !== ici) return rafraichir();
      if(empreintePage === null) empreintePage = t; else if(t !== empreintePage) rafraichir();
    } catch(e) {}
  }
  if(document.readyState === 'complete') setTimeout(verifier, 1500); else addEventListener('load', () => setTimeout(verifier, 1500));
  addEventListener('pageshow', e => { if(e.persisted) verifier(); });
  document.addEventListener('visibilitychange', () => { if(document.hidden ? aRecharger : Date.now() - dernier > 20000) verifier(); });
  setInterval(() => { if(!document.hidden) verifier(); }, 300000);

  if('serviceWorker' in navigator){
    navigator.serviceWorker.addEventListener('message', e => { const m = e.data && e.data.affs; if(m === 'hors-ligne') horsLigne(); else if(m === 'en-ligne') enLigne(); else if(m === 'nouvelle-version'){ try { e.source.postMessage({affs: 'vu'}); } catch(x) {} rafraichir(); } });
    const demander = () => { try { if(navigator.serviceWorker.controller) navigator.serviceWorker.controller.postMessage({affs: 'etat'}); } catch(e) {} };
    navigator.serviceWorker.register('sw.js', {updateViaCache: 'none'}).then(r => { reg = r; demander(); }).catch(() => {});
    demander();
  }

  /* Écran de lancement iPhone aux couleurs LES AFFS (noir et logo), à la place de l'écran blanc par défaut. */
  function lancement(){
    if(!IOS || installee()) return;
    [[440,956,3],[430,932,3],[428,926,3],[402,874,3],[393,852,3],[390,844,3],[375,812,3],[414,896,3],[414,896,2],[375,667,2]].forEach(([w, h, r]) => {
      const l = document.createElement('link'); l.rel = 'apple-touch-startup-image';
      l.media = `(device-width: ${w}px) and (device-height: ${h}px) and (-webkit-device-pixel-ratio: ${r}) and (orientation: portrait)`;
      l.href = `icons/lancement-${w * r}x${h * r}.png`; document.head.appendChild(l);
    });
  }
  lancement();

  /* ───── Notifications (BROUILLON, coupé tant que PUSH_ACTIF vaut false) ─────
     Push d'abord ; l'e-mail n'est proposé qu'en secours (refus, ou appareil qui ne le permet pas).
     Aucune clé n'est écrite ici : la clé publique est demandée au service au moment de l'abonnement.
     Contrat avec le service :
       GET  SERVICE?notif=cle                 → {ok:true, cle:'<base64url>'}
       POST SERVICE  {espace:'affs', push:'abonner', sub:<PushSubscription.toJSON()>, ref:'<n° de demande, facultatif>'}
       POST SERVICE  {espace:'affs', push:'desabonner', endpoint:'…'}
       POST SERVICE  {espace:'affs', push:'mail', mail:'…', accord:true}
     Le push arrive sans contenu : le service worker va chercher le texte (voir sw.js). */
  const SERVICE = 'https://script.google.com/macros/s/AKfycbwZGhQS9cQvj5X7yG8wwtq_La8qNybaKpKVn4Ky4Cjy0ZXMHaOH954P6qBUUj2FzNbF/exec';
  const PUSH_ACTIF = false;
  const APERCU = '';
  const N_TARD = 'affs-notif-plus-tard', N_MAIL = 'affs-notif-mail';
  let ecran = null, clePub = null;
  const lire = k => { try { return localStorage.getItem(k); } catch(e) { return null; } };
  const noter = (k, v) => { try { localStorage.setItem(k, v); } catch(e) {} };
  const pushPossible = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window && (!IOS || installee());
  const b64u = t => { const b = atob(t.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - t.length % 4) % 4)); return Uint8Array.from(b, c => c.charCodeAt(0)); };
  const poster = o => fetch(SERVICE, {method: 'POST', body: JSON.stringify(o)}).then(r => r.text());
  function chercherCle(){ return clePub || (clePub = fetch(SERVICE + '?notif=cle', {cache: 'no-store'}).then(r => r.json()).then(j => { if(!j || !j.ok || !j.cle) throw new Error('cle'); return b64u(j.cle); }).catch(e => { clePub = null; throw e; })); }
  async function etatNotif(){
    if(!pushPossible()) return 'impossible';
    if(Notification.permission === 'denied') return 'refuse';
    try { const r = await navigator.serviceWorker.getRegistration(); if(r && Notification.permission === 'granted' && await r.pushManager.getSubscription()) return 'abonne'; } catch(e) {}
    return 'a-demander';
  }
  // À appeler directement depuis un clic (l'iPhone l'exige). Rend 'abonne', 'refuse', 'plus-tard', 'erreur', 'impossible' ou 'apercu'.
  async function activer(){
    if(!PUSH_ACTIF) return 'apercu';
    if(!pushPossible()) return 'impossible';
    const demande = Notification.requestPermission();   // tout de suite, dans le geste
    chercherCle().catch(() => {});
    const rep = await demande;
    if(rep === 'denied') return 'refuse';
    if(rep !== 'granted') return 'plus-tard';
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription() || await reg.pushManager.subscribe({userVisibleOnly: true, applicationServerKey: await chercherCle()});
      let ref = ''; try { ref = (JSON.parse(lire('affs-envoi') || 'null') || {}).ref || ''; } catch(e) {}
      await poster({espace: 'affs', push: 'abonner', sub: sub.toJSON(), ref});
      return 'abonne';
    } catch(e) { return 'erreur'; }
  }
  async function desactiver(){
    if(!PUSH_ACTIF) return 'apercu';
    try { const reg = await navigator.serviceWorker.ready, sub = await reg.pushManager.getSubscription();
      if(sub){ const endpoint = sub.endpoint; await sub.unsubscribe(); await poster({espace: 'affs', push: 'desabonner', endpoint}); } return 'ok'; } catch(e) { return 'erreur'; }
  }
  async function inscrireMail(mail, accord){
    if(accord !== true || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(mail)) return 'incomplet';
    if(!PUSH_ACTIF) return 'apercu';
    try { await poster({espace: 'affs', push: 'mail', mail, accord: true}); noter(N_MAIL, 'inscrit'); return 'ok'; } catch(e) { return 'erreur'; }
  }
  function fermerEcran(){ if(ecran){ ecran.remove(); ecran = null; } }
  const TETE = '<img src="icons/logo.png" alt="" width="112" height="112"><div class="mk">LES AFFS</div>';
  /* Écran de première ouverture : un seul bouton « Autoriser », un lien discret « Plus tard ». */
  function ecranAutoriser(){
    style(); fermerEcran();
    ecran = el('div', 'affs-notif', `<div class="in">${TETE}<div class="ti" role="heading" aria-level="2" id="affs-notif-t">Restez informé</div><p>Quelques notifications utiles, rien de plus.</p><ul><li>Une nouveauté arrive en stock</li><li>Une promotion se termine bientôt</li><li>Votre commande est prête</li></ul><button type="button" class="ok">Autoriser</button><button type="button" class="tard">Plus tard</button><div class="et" role="status"></div></div>`);
    ecran.id = 'affs-notif'; ecran.setAttribute('role', 'dialog'); ecran.setAttribute('aria-modal', 'true'); ecran.setAttribute('aria-labelledby', 'affs-notif-t');
    const et = ecran.querySelector('.et');
    ecran.querySelector('.ok').addEventListener('click', async () => {
      const r = await activer();
      if(r === 'apercu'){ et.textContent = 'Aperçu : rien n\'est demandé ni envoyé.'; return; }
      if(r === 'abonne'){ fermerEcran(); return; }
      if(r === 'refuse' || r === 'impossible'){ ecranSecours(); return; }
      if(r === 'plus-tard'){ noter(N_TARD, String(Date.now())); fermerEcran(); return; }
      et.textContent = 'L\'activation n\'a pas abouti. Réessayez dans un instant.';
    });
    ecran.querySelector('.tard').addEventListener('click', () => { noter(N_TARD, String(Date.now())); fermerEcran(); });
    document.body.appendChild(ecran);
    if(PUSH_ACTIF) chercherCle().catch(() => {});
  }
  /* Secours par e-mail : proposé une seule fois, case non cochée, désinscription dans chaque e-mail. */
  function ecranSecours(){
    style(); fermerEcran(); if(!APERCU) noter(N_MAIL, lire(N_MAIL) || 'propose');
    ecran = el('div', 'affs-notif', `<form class="in" novalidate>${TETE}<div class="ti" role="heading" aria-level="2" id="affs-notif-t">Recevoir les alertes par e-mail</div><p>Les notifications ne sont pas activées sur cet appareil. Vous pouvez recevoir les mêmes alertes par e-mail. C'est facultatif.</p><input type="email" autocomplete="email" inputmode="email" placeholder="Votre adresse e-mail" aria-label="Votre adresse e-mail"><label class="ac"><input type="checkbox"><span>J'accepte de recevoir par e-mail les alertes LES AFFS : nouveauté, fin de promotion, commande prête. Mon adresse ne sert qu'à cela. Je me désinscris quand je veux par le lien présent dans chaque e-mail.</span></label><button type="submit" class="ok" disabled>Recevoir par e-mail</button><button type="button" class="tard">Non merci</button><div class="et" role="status"></div></form>`);
    ecran.id = 'affs-notif'; ecran.setAttribute('role', 'dialog'); ecran.setAttribute('aria-modal', 'true'); ecran.setAttribute('aria-labelledby', 'affs-notif-t');
    const f = ecran.querySelector('form'), m = f.querySelector('input[type=email]'), c = f.querySelector('input[type=checkbox]'), b = f.querySelector('.ok'), et = f.querySelector('.et');
    const maj = () => { b.disabled = !(c.checked && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(m.value.trim())); };
    m.addEventListener('input', maj); c.addEventListener('change', maj);
    f.addEventListener('submit', async e => { e.preventDefault(); if(b.disabled) return;
      const r = await inscrireMail(m.value.trim(), c.checked);
      et.textContent = r === 'ok' ? 'C\'est noté. Vous recevrez les alertes par e-mail.' : r === 'apercu' ? 'Aperçu : rien n\'est envoyé.' : 'L\'inscription n\'a pas abouti. Réessayez dans un instant.';
      if(r === 'ok') setTimeout(fermerEcran, 1800); });
    f.querySelector('.tard').addEventListener('click', () => { if(!APERCU) noter(N_MAIL, 'non'); fermerEcran(); });
    document.body.appendChild(ecran);
  }
  function premiereOuverture(){
    if(APERCU === 'autoriser') return ecranAutoriser();
    if(APERCU === 'secours') return ecranSecours();
    if(!PUSH_ACTIF || !installee() || !pushPossible()) return;
    if(Notification.permission === 'default'){ const t = Number(lire(N_TARD)); if(!(t > 0 && Date.now() - t < 14 * 864e5)) ecranAutoriser(); }
    else if(Notification.permission === 'denied' && !lire(N_MAIL)) ecranSecours();
  }

  function depart(){ if(navigator.onLine === false) horsLigne(); montrer(); signaler(); premiereOuverture(); }
  // Le bandeau s'affiche dès que la page a un corps, sans attendre les polices ni le reste (sur iPhone en réseau lent, il arrivait trop tard).
  (function attendre(){ if(document.body) depart(); else requestAnimationFrame(attendre); })();

  window.AFFSApp = {etat, installer, installee, partager, copier, notif: {actif: PUSH_ACTIF, apercu: APERCU, possible: pushPossible, etat: etatNotif, activer, desactiver, autoriser: ecranAutoriser, secours: ecranSecours, mailPropose: () => !!lire(N_MAIL)}};
})();
