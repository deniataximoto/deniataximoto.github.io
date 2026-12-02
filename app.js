/* Denia Taxi Moto Paris, v2 : calcul du prix dans la première vue, raccourcis, barre d'action. */
(function () {
  var TEL = '+33668244343';
  var WA = 'https://wa.me/33668244343?text=';
  var $ = function (id) { return document.getElementById(id); };
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ── Grille tarifaire de Denia (TTC) : [trajet, jour, nuit, week-end] ── */
  var ROUTES = [
    ['Paris ↔ Paris', 55, 75, 75],
    ['Paris ↔ Orly', 80, 100, 100],
    ['Paris ↔ Roissy CDG', 100, 120, 120],
    ['Roissy CDG → Orly', 130, 150, 150],
    ['La Défense ↔ Orly', 100, 120, 120],
    ['La Défense ↔ Roissy CDG', 110, 130, 130],
    ['La Défense ↔ Paris', 70, 90, 90],
    ['Orly → Roissy CDG', 140, 160, 160]
  ];
  var KM_BASE = [35, 55, 55], KM_RATE = 2.5;
  var LAST_MIN = [20, 20, 40];          // départ dans moins de 2 h
  var SLOT_NAME = ['tarif de jour', 'tarif de nuit', 'tarif week-end'];

  function slotOf(d) {
    var day = d.getDay(), h = d.getHours();
    if (day === 6 || day === 0) return 2;
    if (day === 5 && h >= 20) return 2;
    return (h >= 20 || h < 8) ? 1 : 0;
  }
  function fmt(n) { return (Math.round(n * 100) / 100).toLocaleString('fr-FR', { maximumFractionDigits: 2 }); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function ymd(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function hourText(d) { return d.getHours() + ' h' + (d.getMinutes() ? ' ' + pad(d.getMinutes()) : ''); }
  function dateText(d) { return d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }); }

  /* Compteur animé vers une valeur */
  function countTo(el, to, ms) {
    var from = parseFloat(el.getAttribute('data-v')) || 0;
    el.setAttribute('data-v', to);
    if (reduce || from === to) { el.textContent = fmt(to); return; }
    var t0 = performance.now();
    cancelAnimationFrame(el._raf); clearTimeout(el._end);
    el._end = setTimeout(function () { cancelAnimationFrame(el._raf); el.textContent = fmt(to); }, (ms || 500) + 150);
    (function tick(t) {
      var k = Math.min(1, (t - t0) / (ms || 500));
      var e = 1 - Math.pow(1 - k, 3);
      el.textContent = fmt(Math.round(from + (to - from) * e));
      if (k < 1) el._raf = requestAnimationFrame(tick); else el.textContent = fmt(to);
    })(t0);
  }

  /* Groupe de boutons à choix unique */
  function radios(box, onPick) {
    var btns = [].slice.call(box.querySelectorAll('button'));
    function pick(b, silent) {
      btns.forEach(function (x) { x.setAttribute('aria-checked', x === b ? 'true' : 'false'); x.tabIndex = x === b ? 0 : -1; });
      if (!silent) onPick(b);
    }
    btns.forEach(function (b, i) {
      b.tabIndex = b.getAttribute('aria-checked') === 'true' ? 0 : -1;
      b.addEventListener('click', function () { pick(b); });
      b.addEventListener('keydown', function (e) {
        var d = (e.key === 'ArrowRight' || e.key === 'ArrowDown') ? 1 : (e.key === 'ArrowLeft' || e.key === 'ArrowUp') ? -1 : 0;
        if (!d) return;
        e.preventDefault();
        var n = btns[(i + d + btns.length) % btns.length];
        n.focus(); pick(n);
      });
    });
  }

  /* ───────── Première vue : départ, arrivée, prix ───────── */
  var tripApi = null, lastCalc = null, onCalc = function () {};
  if ($('trip')) {
    var PRESETS = [
      { label: 'Aéroport d\'Orly', sub: 'Terminaux 1 à 4', lat: 48.7262, lon: 2.3652, zone: 'orly', k: 'orly aeroport' },
      { label: 'Aéroport Roissy CDG', sub: 'Charles de Gaulle', lat: 49.0097, lon: 2.5479, zone: 'cdg', k: 'roissy cdg charles de gaulle aeroport' },
      { label: 'Aéroport du Bourget', sub: 'Aviation d\'affaires', lat: 48.9614, lon: 2.4372, zone: null, k: 'bourget aeroport jet prive' },
      { label: 'La Défense', sub: 'Quartier d\'affaires', lat: 48.8918, lon: 2.2389, zone: 'defense', k: 'defense' },
      { label: 'Gare de Lyon', sub: 'Paris 12e', lat: 48.8443, lon: 2.3744, zone: 'paris', k: 'gare lyon' },
      { label: 'Gare du Nord', sub: 'Paris 10e', lat: 48.8809, lon: 2.3553, zone: 'paris', k: 'gare nord' },
      { label: 'Gare Montparnasse', sub: 'Paris 15e', lat: 48.8409, lon: 2.3200, zone: 'paris', k: 'gare montparnasse' },
      { label: 'Tribunal de Paris', sub: 'Porte de Clichy, Paris 17e', lat: 48.8940, lon: 2.3113, zone: 'paris', k: 'tribunal palais justice clichy' },
      { label: 'Porte Maillot', sub: 'Paris 17e', lat: 48.8780, lon: 2.2824, zone: 'paris', k: 'porte maillot palais congres' },
      { label: 'Paris Expo Porte de Versailles', sub: 'Paris 15e', lat: 48.8323, lon: 2.2876, zone: 'paris', k: 'porte versailles expo salon' },
      { label: 'Parc des expositions de Villepinte', sub: 'Paris Nord Villepinte', lat: 48.9720, lon: 2.5160, zone: null, k: 'villepinte parc expositions salon' },
      { label: 'Aéroport de Beauvais', sub: 'Beauvais-Tillé', lat: 49.4544, lon: 2.1128, zone: null, k: 'beauvais tille aeroport' }
    ];
    var norm = function (t) { return t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); };
    var hav = function (a, b) {
      var R = 6371, r = Math.PI / 180, dLat = (b.lat - a.lat) * r, dLon = (b.lon - a.lon) * r;
      var x = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
      return 2 * R * Math.asin(Math.sqrt(x));
    };
    /* Zone de la grille : Paris, Orly, Roissy CDG, La Défense, ou hors forfait */
    var zoneOf = function (p) {
      if (p.zone !== undefined) return p.zone;
      if (hav(p, PRESETS[0]) < 4) return 'orly';
      if (hav(p, PRESETS[1]) < 6) return 'cdg';
      if (hav(p, PRESETS[3]) < 1.4) return 'defense';
      if (/^75/.test(p.postcode || '')) return 'paris';
      return null;
    };
    var PAIRS = { 'paris|paris': 0, 'orly|paris': 1, 'cdg|paris': 2, 'defense|orly': 4, 'cdg|defense': 5, 'defense|paris': 6 };
    var forfaitOf = function (a, b) {
      var za = zoneOf(a), zb = zoneOf(b);
      if (!za || !zb) return -1;
      if (za === 'orly' && zb === 'cdg') return 7;
      if (za === 'cdg' && zb === 'orly') return 3;
      var k = [za, zb].sort().join('|');
      return (k in PAIRS) ? PAIRS[k] : -1;
    };

    var trip = { from: null, to: null, km: null, seq: 0 };
    var tJour = $('t-jour'), tHeure = $('t-heure'), tPrice = $('trip-price'), tLine = $('trip-line');
    var dToday = $('d-today'), dTomorrow = $('d-tomorrow');
    var today = new Date(), tomorrow = new Date(); tomorrow.setDate(tomorrow.getDate() + 1);
    tJour.min = ymd(today); tJour.value = ymd(tomorrow); tHeure.value = '08:30';

    var whenOf = function () { return new Date(tJour.value + 'T' + (tHeure.value || '08:30')); };
    var syncDays = function () {
      dToday.setAttribute('aria-pressed', tJour.value === ymd(new Date()) ? 'true' : 'false');
      var t = new Date(); t.setDate(t.getDate() + 1);
      dTomorrow.setAttribute('aria-pressed', tJour.value === ymd(t) ? 'true' : 'false');
    };

    var show = function () {
      syncDays();
      var when = whenOf(), bad = isNaN(when), past = !bad && when < new Date();
      var s = slotOf(bad ? new Date() : when), soon = !bad && (when - new Date()) < 2 * 3600 * 1000;
      var hide = function () { $('trip-wa').hidden = true; lastCalc = null; onCalc(null); };
      tLine.classList.remove('err');
      if (!trip.from || !trip.to) {
        tPrice.classList.remove('wait'); tPrice.textContent = 'Dès 55 €';
        tLine.textContent = trip.from ? 'Indiquez l\'arrivée pour voir le prix.' : trip.to ? 'Indiquez le départ pour voir le prix.' : 'Le prix de votre trajet s\'affiche ici dès que le départ et l\'arrivée sont remplis.';
        hide(); return;
      }
      if (bad || past) {
        tPrice.classList.add('wait');
        tLine.classList.add('err');
        tLine.textContent = bad ? 'Choisissez une date et une heure.' : 'Cette heure est déjà passée. Choisissez une heure à venir.';
        hide(); return;
      }
      var f = forfaitOf(trip.from, trip.to), price, line, calc;
      if (f > -1) {
        price = ROUTES[f][1 + s];
        line = '<b>Forfait ' + ROUTES[f][0] + '</b>, ' + SLOT_NAME[s] + '.';
        calc = { name: ROUTES[f][0], how: 'forfait ' + ROUTES[f][0] };
      } else {
        if (trip.km === null) { tPrice.classList.add('wait'); tLine.textContent = 'Calcul de la distance…'; hide(); return; }
        var k = Math.max(10, Math.round(trip.km));
        price = KM_BASE[s] + KM_RATE * k;
        line = '<b>' + k + ' km</b>, ' + SLOT_NAME[s] + ' : ' + fmt(KM_BASE[s]) + ' € + ' + k + ' × 2,50 €.' + (trip.km < 10 ? ' Minimum de 10 km.' : '');
        calc = { name: trip.from.label + ' → ' + trip.to.label, how: k + ' km' };
      }
      if (soon) { price += LAST_MIN[s]; line += ' Départ dans moins de 2 h : +' + LAST_MIN[s] + ' €.'; }
      line += ' Prix TTC, confirmé par Denia.';
      tPrice.classList.remove('wait');
      tPrice.innerHTML = '<span id="trip-n">0</span> €';
      var n = $('trip-n'); n.setAttribute('data-v', lastCalc ? lastCalc.price : Math.round(price * 0.6));
      countTo(n, price, 500);
      tLine.innerHTML = line;
      $('trip-wa').hidden = false;
      calc.price = price;
      calc.text = 'de ' + trip.from.label + ' à ' + trip.to.label + ', ' + dateText(when) + ' à ' + hourText(when);
      var msg = 'Bonjour Denia, je souhaite réserver : ' + calc.text + '. Prix calculé sur votre site : ' + fmt(price) + ' € (' +
        calc.how + ', ' + SLOT_NAME[s] + '). Merci de me confirmer votre disponibilité.';
      calc.msg = msg;
      calc.href = WA + encodeURIComponent(msg);
      $('trip-wa').href = calc.href;
      lastCalc = calc; onCalc(calc);
    };

    /* Distance par la route (OSRM), sinon à vol d'oiseau majoré */
    var findRoute = function () {
      trip.km = null;
      if (!trip.from || !trip.to) { show(); return; }
      if (forfaitOf(trip.from, trip.to) > -1) { show(); return; }
      var me = ++trip.seq, a = trip.from, b = trip.to;
      show();
      var done = function (km) { if (me !== trip.seq) return; trip.km = km; show(); };
      var ctl = ('AbortController' in window) ? new AbortController() : null;
      var to = setTimeout(function () { if (ctl) ctl.abort(); }, 6000);
      fetch('https://router.project-osrm.org/route/v1/driving/' + a.lon + ',' + a.lat + ';' + b.lon + ',' + b.lat + '?overview=false', ctl ? { signal: ctl.signal } : {})
        .then(function (r) { return r.json(); })
        .then(function (j) { clearTimeout(to); done(j && j.routes && j.routes[0] ? j.routes[0].distance / 1000 : hav(a, b) * 1.3); })
        .catch(function () { clearTimeout(to); done(hav(a, b) * 1.3); });
    };

    /* Champ d'adresse avec suggestions : lieux fréquents, puis adresses (Base adresse nationale) */
    var combo = function (input, list, key) {
      var opts = [], cur = -1, seq = 0, timer;
      var close = function () { list.hidden = true; input.setAttribute('aria-expanded', 'false'); input.removeAttribute('aria-activedescendant'); cur = -1; };
      var paint = function (head) {
        if (!opts.length) { close(); return; }
        list.innerHTML = (head ? '<li class="sug-h" role="presentation">' + head + '</li>' : '') + opts.map(function (o, i) {
          return '<li role="option" id="' + input.id + '-o' + i + '" data-i="' + i + '" aria-selected="false">' + o.label + (o.sub ? '<small>' + o.sub + '</small>' : '') + '</li>';
        }).join('');
        list.hidden = false; input.setAttribute('aria-expanded', 'true'); cur = -1;
      };
      var pick = function (o) {
        trip[key] = o; input.value = o.label; input.classList.add('ok'); close(); findRoute();
        /* Sur téléphone, on enchaîne : après le départ, l'arrivée */
        if (key === 'from' && !trip.to) setTimeout(function () { $('to').focus(); }, 60); else input.blur();
      };
      var mark = function (i) {
        var els = list.querySelectorAll('[role="option"]');
        [].forEach.call(els, function (el, j) { el.setAttribute('aria-selected', j === i ? 'true' : 'false'); });
        cur = i;
        if (els[i]) { input.setAttribute('aria-activedescendant', els[i].id); els[i].scrollIntoView({ block: 'nearest' }); }
      };
      var search = function () {
        var q = input.value.trim();
        if (q.length < 2) { opts = PRESETS.slice(0, 7); paint('Lieux fréquents'); return; }
        var nq = norm(q);
        var local = PRESETS.filter(function (p) { return norm(p.label + ' ' + p.k).indexOf(nq) > -1; }).slice(0, 4);
        opts = local; paint();
        if (q.length < 3) return;
        var me = ++seq;
        fetch('https://data.geopf.fr/geocodage/search?limit=5&autocomplete=1&lat=48.8566&lon=2.3522&q=' + encodeURIComponent(q))
          .then(function (r) { return r.json(); })
          .then(function (j) {
            if (me !== seq) return;
            var found = (j.features || []).map(function (f) {
              var p = f.properties;
              return { label: p.label, sub: p.context, lat: f.geometry.coordinates[1], lon: f.geometry.coordinates[0], postcode: p.postcode };
            });
            opts = local.concat(found); paint();
          })
          .catch(function () {});
      };
      input.addEventListener('focus', function () { if (!trip[key]) search(); });
      input.addEventListener('input', function () {
        if (trip[key]) { trip[key] = null; input.classList.remove('ok'); findRoute(); }
        clearTimeout(timer); timer = setTimeout(search, 200);
      });
      input.addEventListener('keydown', function (e) {
        if (list.hidden) return;
        if (e.key === 'ArrowDown') { e.preventDefault(); mark(Math.min(opts.length - 1, cur + 1)); }
        else if (e.key === 'ArrowUp') { e.preventDefault(); mark(Math.max(0, cur - 1)); }
        else if (e.key === 'Enter') { e.preventDefault(); if (opts[cur > -1 ? cur : 0]) pick(opts[cur > -1 ? cur : 0]); }
        else if (e.key === 'Escape') { close(); }
      });
      input.addEventListener('blur', function () { setTimeout(close, 150); });
      list.addEventListener('mousedown', function (e) {
        var li = e.target.closest('[role="option"]');
        if (!li) return;
        e.preventDefault(); pick(opts[+li.getAttribute('data-i')]);
      });
      return { set: function (o) { trip[key] = o; input.value = o ? o.label : ''; input.classList.toggle('ok', !!o); } };
    };
    var cFrom = combo($('from'), $('from-list'), 'from');
    var cTo = combo($('to'), $('to-list'), 'to');
    $('swap').addEventListener('click', function () {
      var a = trip.from, b = trip.to;
      cFrom.set(b); cTo.set(a); findRoute();
    });

    /* Raccourcis : un lieu fréquent remplit l'arrivée, ou le départ si l'arrivée est déjà remplie */
    [].forEach.call($('quick').querySelectorAll('button'), function (b) {
      b.addEventListener('click', function () {
        var p = PRESETS[+b.getAttribute('data-p')];
        if (!trip.to || trip.from) cTo.set(p); else cFrom.set(p);
        findRoute();
        if (!trip.from) $('from').focus();
      });
    });

    /* Aujourd'hui : on propose le premier départ sans supplément, dans un peu plus de 2 h */
    dToday.addEventListener('click', function () {
      var n = new Date(Date.now() + 125 * 60000);
      n.setMinutes(Math.ceil(n.getMinutes() / 5) * 5, 0, 0);
      if (ymd(n) !== ymd(new Date())) { n = new Date(); n.setHours(23, 55, 0, 0); }
      tJour.value = ymd(n); tHeure.value = pad(n.getHours()) + ':' + pad(n.getMinutes());
      show();
    });
    dTomorrow.addEventListener('click', function () {
      var t = new Date(); t.setDate(t.getDate() + 1);
      tJour.value = ymd(t); if (!tHeure.value) tHeure.value = '08:30';
      show();
    });
    tJour.addEventListener('change', show); tHeure.addEventListener('change', show);

    /* Pré-remplir le trajet depuis une autre section */
    tripApi = { set: function (o) {
      if (o && o.from !== undefined) cFrom.set(PRESETS[o.from]);
      if (o && o.to !== undefined) { cTo.set(PRESETS[o.to]); if (o.from === undefined) cFrom.set(null); }
      findRoute();
      $('haut').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' });
      var empty = !trip.from ? $('from') : !trip.to ? $('to') : null;
      if (empty) setTimeout(function () { empty.focus({ preventScroll: true }); }, 700);
    } };
    show();
  }

  /* « Calculer mon prix » ramène au calcul et place le curseur */
  [].forEach.call(document.querySelectorAll('[data-calc]'), function (a) {
    a.addEventListener('click', function (e) {
      if (a.id === 'dock-go' && lastCalc) return;      /* la barre porte alors le lien WhatsApp */
      if (!tripApi) return;
      e.preventDefault(); tripApi.set({});
    });
  });

  /* ───────── La colonne du créneau en cours ressort dans la grille ───────── */
  if ($('grid')) $('grid').setAttribute('data-now', slotOf(new Date()));

  /* ───────── Trajets professionnels ───────── */
  if ($('pro-rows')) {
    [].forEach.call($('pro-rows').querySelectorAll('button'), function (b) {
      b.addEventListener('click', function () {
        if (b.getAttribute('data-kind') === 'heure') {
          var msg = 'Bonjour Denia, je souhaite réserver ' + b.getAttribute('data-label') + ' (90 € l\'heure). Voici la date, les horaires et les adresses : ';
          window.open(WA + encodeURIComponent(msg), '_blank', 'noopener');
          return;
        }
        var o = { to: +b.getAttribute('data-to') };
        if (b.hasAttribute('data-from')) o.from = +b.getAttribute('data-from');
        if (tripApi) tripApi.set(o);
      });
    });
  }

  /* ───────── Balades ───────── */
  if ($('tours')) {
    var TOURS = [
      { name: 'Découverte', dur: '1 h', price: 120, say: 'Une première traversée de Paris, de l\'Arc de Triomphe au Trocadéro.',
        stops: ['Porte Maillot', 'Arc de Triomphe', 'Champs-Élysées', 'Place de la Concorde', 'Tour Eiffel', 'Trocadéro', 'Porte Maillot'], ph: [] },
      { name: 'Prestige', dur: '1 h 30', price: 150, say: 'La plus demandée : les grands monuments de la rive droite et de la rive gauche.',
        stops: ['Porte Maillot', 'Arc de Triomphe', 'Champs-Élysées', 'Grand Palais', 'Pont Alexandre III', 'Invalides', 'Tour Eiffel', 'Trocadéro', 'Avenue Kléber', 'Porte Maillot'], ph: [1, 4, 7] },
      { name: 'VIP', dur: '2 h', price: 190, say: 'Le tour complet, du Louvre à Notre-Dame, avec le temps de s\'arrêter.',
        stops: ['Porte Maillot', 'Arc de Triomphe', 'Champs-Élysées', 'Place de la Concorde', 'Jardin des Tuileries', 'Louvre', 'Pont-Neuf', 'Notre-Dame', 'Hôtel de Ville', 'Pont Alexandre III', 'Invalides', 'Tour Eiffel', 'Trocadéro', 'Porte Maillot'], ph: [] }
    ];
    var route = $('route');
    var tourRender = function (i) {
      var T = TOURS[i];
      $('tour-say').textContent = T.say + (T.ph.length ? ' En doré, les arrêts photo.' : '');
      route.classList.remove('go');
      route.innerHTML = T.stops.map(function (s, j) {
        var ph = T.ph.indexOf(j) > -1;
        return '<li style="--i:' + j + '"' + (ph ? ' class="ph"' : '') + '>' + s + (ph ? '<span class="vh"> (arrêt photo)</span>' : '') + '</li>';
      }).join('');
      void route.offsetWidth; route.classList.add('go');
      var msg = 'Bonjour Denia, je souhaite réserver la balade ' + T.name + ' (' + T.dur + ', ' + T.price + ' €). Voici la date et l\'heure souhaitées : ';
      $('tour-wa').href = WA + encodeURIComponent(msg);
    };
    radios($('tours'), function (b) { tourRender(+b.getAttribute('data-tour')); });
    tourRender(1);
  }

  /* ───────── Fin de page : la demande libre ───────── */
  if ($('ask')) {
    var askText = $('ask-text'), askGo = $('ask-go'), how = 'wa', touched = false;
    var askRender = function () {
      if (how === 'tel') { askGo.href = 'tel:' + TEL; askGo.textContent = 'Appeler le 06 68 24 43 43'; return; }
      var t = askText.value.trim();
      askGo.textContent = 'Envoyer à Denia';
      askGo.href = WA + encodeURIComponent('Bonjour Denia, je souhaite réserver' + (t ? ' : ' + t + '.' : ' un trajet.') + ' Merci de me confirmer votre disponibilité et le prix.');
    };
    askText.addEventListener('input', function () { touched = true; askRender(); });
    radios($('ask-how'), function (b) { how = b.getAttribute('data-how'); askRender(); });
    /* Si un prix vient d'être calculé, la demande reprend ce trajet */
    var prev = onCalc;
    onCalc = function (c) { prev(c); if (c && !touched) { askText.value = c.text.charAt(0).toUpperCase() + c.text.slice(1) + ' (' + fmt(c.price) + ' €)'; askRender(); } };
    askRender();
  }

  /* ───────── Le message WhatsApp, visible avant d'être envoyé ───────── */
  if ($('msg-text')) {
    var prevMsg = onCalc;
    onCalc = function (c) { prevMsg(c); $('msg-text').textContent = c ? c.msg : 'Bonjour Denia, je souhaite réserver un trajet.'; };
  }

  /* ───────── Barre d'action du téléphone ───────── */
  var dock = $('dock');
  if (dock) {
    var dockSay = $('dock-say'), dockGo = $('dock-go');
    var prevCalc = onCalc;
    onCalc = function (c) {
      prevCalc(c);
      if (c) {
        dockSay.innerHTML = '<b>' + fmt(c.price) + ' €</b><span>' + c.name + '</span>';
        dockGo.textContent = 'Réserver'; dockGo.href = c.href; dockGo.target = '_blank'; dockGo.rel = 'noopener';
      } else {
        dockSay.innerHTML = '<b>Dès 55 €</b><span>Prix fixe, TTC</span>';
        dockGo.textContent = 'Calculer mon prix'; dockGo.href = '#haut'; dockGo.removeAttribute('target');
      }
    };
    /* Elle s'efface quand les boutons de la page font déjà le travail, et quand le clavier est ouvert */
    var zones = [document.querySelector('.trip-go'), $('reserver')].filter(Boolean), typing = false;
    var bubble = document.querySelector('.bubble');
    var sync = function () {
      var seen = zones.some(function (z) { return z._in; });
      dock.classList.toggle('off', seen || typing);
      if (bubble) bubble.classList.toggle('off', seen);
    };
    if ('IntersectionObserver' in window) {
      var zio = new IntersectionObserver(function (es) { es.forEach(function (e) { e.target._in = e.isIntersecting; }); sync(); });
      zones.forEach(function (z) { zio.observe(z); });
    }
    document.addEventListener('focusin', function (e) { typing = /^(INPUT|TEXTAREA)$/.test(e.target.tagName); sync(); });
    document.addEventListener('focusout', function () { typing = false; setTimeout(sync, 120); });
  }

  /* ───────── Liens WhatsApp : nouvel onglet ───────── */
  [].forEach.call(document.querySelectorAll('[data-wa]'), function (a) { a.target = '_blank'; a.rel = 'noopener'; });

  /* ───────── Entrées au défilement ───────── */
  var items = document.querySelectorAll('.rv');
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      var n = 0;
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        e.target.style.setProperty('--dl', (n++ * 70) + 'ms');
        e.target.classList.add('in');
        io.unobserve(e.target);
      });
    }, { rootMargin: '0px 0px -6% 0px' });
    items.forEach(function (el) { io.observe(el); });
  } else {
    items.forEach(function (el) { el.classList.add('in'); });
  }

  /* ───────── Barre haute ───────── */
  var top = $('top');
  var onScroll = function () { if (top) top.classList.toggle('scrolled', window.scrollY > 24); };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
})();
