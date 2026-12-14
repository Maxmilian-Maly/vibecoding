/*
 * Komponenty pro VR simulátor lovení žraloků ve stylu Cuphead:
 * hunt-timer, shark-swim, harpoon-bag, harpoon-throw.
 */

var _tmpAB = new THREE.Vector3();
var _tmpAP = new THREE.Vector3();
var _tmpNej = new THREE.Vector3();
var _tmpRozdil = new THREE.Vector3();
var _tmpSmer = new THREE.Vector3();
var _osaDopredu = new THREE.Vector3(0, 0, -1);

// Vrátí komponentu časomíry na tabuli.
function vratCasovac(scena) {
  var tabule = scena && scena.querySelector('#tabule');
  return tabule && tabule.components['hunt-timer'] ? tabule.components['hunt-timer'] : null;
}

// Zjistí, zda hra ještě běží.
function jeLovAktivni(scena) {
  var casovac = vratCasovac(scena);
  return !casovac || casovac.bezi();
}

// Spočítá nejkratší vzdálenost bodu p od úsečky ab pro přesnou detekci zásahu.
function vzdalenostBodOdUsecky(p, a, b) {
  _tmpAB.subVectors(b, a);
  _tmpAP.subVectors(p, a);
  var delka2 = _tmpAB.lengthSq();
  if (delka2 === 0) { return _tmpAP.length(); }
  var t = Math.max(0, Math.min(1, _tmpAP.dot(_tmpAB) / delka2));
  _tmpNej.copy(a).addScaledVector(_tmpAB, t);
  return _tmpNej.distanceTo(p);
}

// Získá světovou pozici dlaně z WebXR motion trackingu (kloub 10 = střed dlaně, záloha kloub 0 = zápěstí).
function zjistiPoziciDlani(ruka, harpunaEl, cil) {
  var ovladani = ruka && ruka.components && ruka.components['hand-tracking-controls'];
  var klouby = ovladani && ovladani.hasPoses ? ovladani.jointPoses : null;
  if (klouby && klouby.length >= 175) {
    var k = 10 * 16 + 12;
    if (klouby[k] === 0 && klouby[k + 1] === 0 && klouby[k + 2] === 0) { k = 12; }
    if (klouby[k] !== 0 || klouby[k + 1] !== 0 || klouby[k + 2] !== 0) {
      cil.set(klouby[k], klouby[k + 1], klouby[k + 2]);
      ruka.object3D.localToWorld(cil);
      return true;
    }
  }
  harpunaEl.object3D.getWorldPosition(cil);
  return false;
}

// Spočítá vektor hodu ze souvislého pohybu dlaně (filtruje mikrozáchvěvy při uvolnění prstů).
function spoctiRychlostHodu(historie) {
  var nejVektor = new THREE.Vector3(0, 0, 0);
  if (historie.length < 2) { return nejVektor; }

  var nejVykon = 0;
  var prumerVektor = new THREE.Vector3(0, 0, 0);
  var pocetSilnych = 0;
  var casKonce = historie[historie.length - 1].cas;

  for (var j = historie.length - 1; j >= 1; j--) {
    if (casKonce - historie[j].cas > 140) { break; }
    for (var i = j - 1; i >= 0; i--) {
      var dtMs = historie[j].cas - historie[i].cas;
      if (dtMs < 45) { continue; }
      if (dtMs > 130) { break; }
      _tmpRozdil.subVectors(historie[j].pos, historie[i].pos).divideScalar(dtMs / 1000);
      var rychlost = _tmpRozdil.length();
      if (rychlost > nejVykon) {
        nejVykon = rychlost;
        nejVektor.copy(_tmpRozdil);
      }
      if (rychlost >= 0.65) {
        prumerVektor.add(_tmpRozdil);
        pocetSilnych += 1;
      }
    }
  }

  // Zkombinuje špičku švihu s průměrem silných oken pro hladký a předvídatelný hod.
  if (pocetSilnych > 0) {
    prumerVektor.divideScalar(pocetSilnych);
    nejVektor.lerp(prumerVektor, 0.35);
    return nejVektor;
  }

  var prvni = historie[0];
  var posledni = historie[historie.length - 1];
  var dtFallback = (posledni.cas - prvni.cas) / 1000;
  if (dtFallback > 0.02) {
    nejVektor.subVectors(posledni.pos, prvni.pos).divideScalar(dtFallback);
  }
  return nejVektor;
}

// Pomocník pro vytvoření primitiva ze slovníku atributů.
function pridejCast(rodic, znacka, atributy) {
  var prvek = document.createElement(znacka);
  var klice = Object.keys(atributy);
  for (var i = 0; i < klice.length; i++) {
    prvek.setAttribute(klice[i], atributy[klice[i]]);
  }
  rodic.appendChild(prvek);
  return prvek;
}

// Krátký kreslený efekt šplouchnutí na hladině při zásahu nebo dopadu harpuny do vody.
function vytvorSplouchnuti(scena, x, z, jeZasah) {
  var kruh = document.createElement('a-ring');
  kruh.setAttribute('rotation', '-90 0 0');
  kruh.setAttribute('position', x + ' 0.03 ' + z);
  kruh.setAttribute('radius-inner', 0.08);
  kruh.setAttribute('radius-outer', jeZasah ? 0.24 : 0.16);
  kruh.setAttribute('color', jeZasah ? '#F2B84B' : '#FFF3D6');

  var pocetKapek = jeZasah ? 4 : 3;
  var kapky = [];
  for (var i = 0; i < pocetKapek; i++) {
    var uhel = (Math.PI * 2 * i) / pocetKapek;
    var kapka = pridejCast(kruh, 'a-sphere', {
      radius: jeZasah ? 0.075 : 0.05,
      position: Math.cos(uhel) * 0.15 + ' ' + Math.sin(uhel) * 0.15 + ' 0.05',
      color: '#FFF3D6'
    });
    kapky.push({ el: kapka, uhel: uhel });
  }

  scena.appendChild(kruh);
  var start = performance.now();
  var trvani = jeZasah ? 450 : 350;

  function animuj() {
    var p = (performance.now() - start) / trvani;
    if (p >= 1 || !kruh.parentNode) {
      if (kruh.parentNode) { kruh.parentNode.removeChild(kruh); }
      return;
    }
    var skala = 1 + p * (jeZasah ? 2.4 : 1.7);
    kruh.object3D.scale.set(skala, skala, 1);
    for (var j = 0; j < kapky.length; j++) {
      var vyska = Math.sin(p * Math.PI) * (jeZasah ? 0.35 : 0.22);
      var kSkala = Math.max(0.05, 1 - p);
      kapky[j].el.object3D.position.z = vyska;
      kapky[j].el.object3D.scale.setScalar(kSkala);
    }
    requestAnimationFrame(animuj);
  }
  requestAnimationFrame(animuj);
}

// Sestaví kresleného žraloka z primitiv v barvách Cuphead a vrátí skupinu ocasu pro animaci.
function sestavZraloka(el, barvaTela, barvaBricha) {
  var casti = [
    // Tělo, krémové břicho a hřbetní ploutev.
    ['a-sphere', { scale: '0.56 0.23 0.22', color: barvaTela }],
    ['a-sphere', { position: '0 -0.075 0', scale: '0.49 0.16 0.205', color: barvaBricha }],
    ['a-cone', { position: '-0.02 0.25 0', rotation: '0 0 18', 'radius-bottom': 0.15, 'radius-top': 0.01, height: 0.34, color: barvaTela }],
    // Boční prsní ploutve.
    ['a-cone', { position: '0.06 -0.06 0.21', rotation: '55 0 25', 'radius-bottom': 0.09, 'radius-top': 0.01, height: 0.22, color: barvaTela }],
    ['a-cone', { position: '0.06 -0.06 -0.21', rotation: '-55 0 25', 'radius-bottom': 0.09, 'radius-top': 0.01, height: 0.22, color: barvaTela }],
    // Šklebící se tlama a ostré bílé zuby ve stylu Cuphead.
    ['a-box', { position: '0.35 -0.035 0', width: 0.2, height: 0.045, depth: 0.25, color: '#D94E41' }],
    ['a-cone', { position: '0.40 -0.01 0.06', rotation: '180 0 0', 'radius-bottom': 0.025, 'radius-top': 0.002, height: 0.045, color: '#FFF3D6' }],
    ['a-cone', { position: '0.40 -0.01 -0.06', rotation: '180 0 0', 'radius-bottom': 0.025, 'radius-top': 0.002, height: 0.045, color: '#FFF3D6' }],
    ['a-cone', { position: '0.33 -0.01 0.09', rotation: '180 0 0', 'radius-bottom': 0.022, 'radius-top': 0.002, height: 0.04, color: '#FFF3D6' }],
    ['a-cone', { position: '0.33 -0.01 -0.09', rotation: '180 0 0', 'radius-bottom': 0.022, 'radius-top': 0.002, height: 0.04, color: '#FFF3D6' }],
    // Velké kreslené oči se zorničkami a odleskem.
    ['a-sphere', { position: '0.28 0.08 0.15', scale: '0.062 0.078 0.032', color: '#FFF3D6' }],
    ['a-sphere', { position: '0.30 0.08 0.178', radius: 0.024, color: '#111111' }],
    ['a-sphere', { position: '0.315 0.095 0.194', radius: 0.008, color: '#FFFFFF' }],
    ['a-sphere', { position: '0.28 0.08 -0.15', scale: '0.062 0.078 0.032', color: '#FFF3D6' }],
    ['a-sphere', { position: '0.30 0.08 -0.178', radius: 0.024, color: '#111111' }],
    ['a-sphere', { position: '0.315 0.095 -0.194', radius: 0.008, color: '#FFFFFF' }]
  ];
  for (var i = 0; i < casti.length; i++) {
    pridejCast(el, casti[i][0], casti[i][1]);
  }

  // Samostatný ocasní díl pro plynulé mrskání při plavání.
  var ocas = pridejCast(el, 'a-entity', { position: '-0.48 0.03 0' });
  pridejCast(ocas, 'a-cone', { position: '-0.12 0.10 0', rotation: '0 0 52', 'radius-bottom': 0.13, 'radius-top': 0.01, height: 0.28, color: barvaTela });
  pridejCast(ocas, 'a-cone', { position: '-0.10 -0.07 0', rotation: '0 0 130', 'radius-bottom': 0.09, 'radius-top': 0.01, height: 0.20, color: barvaTela });
  return ocas;
}

// Vytvoří kreslenou harpunu s dřevěnou násadou, ocelovým hrotem se zpětnými háčky a provazovým okem (-Z dopředu).
function vytvorHarpunu(scena) {
  var harpuna = document.createElement('a-entity');
  harpuna.setAttribute('grabbable', '');
  harpuna.setAttribute('harpoon-throw', '');
  harpuna.setAttribute('position', '0.34 0.94 -0.45');
  harpuna.setAttribute('rotation', '58 -10 0');

  var casti = [
    // Dlouhá dubová násada, rukojeť se zlatými prstenci a červený retro proužek.
    ['a-cylinder', { radius: 0.017, height: 0.60, rotation: '90 0 0', position: '0 0 0.04', color: '#8C5230' }],
    ['a-cylinder', { radius: 0.030, height: 0.18, rotation: '90 0 0', position: '0 0 0.06', color: '#2B2D42' }],
    ['a-cylinder', { radius: 0.033, height: 0.018, rotation: '90 0 0', position: '0 0 0.15', color: '#F2B84B' }],
    ['a-cylinder', { radius: 0.033, height: 0.018, rotation: '90 0 0', position: '0 0 -0.03', color: '#F2B84B' }],
    ['a-cylinder', { radius: 0.022, height: 0.045, rotation: '90 0 0', position: '0 0 -0.21', color: '#D94E41' }],
    // Ocelová objímka, hrot harpuny a dva zpětné háčky.
    ['a-cylinder', { radius: 0.024, height: 0.055, rotation: '90 0 0', position: '0 0 -0.26', color: '#5C677D' }],
    ['a-cone', { 'radius-bottom': 0.044, 'radius-top': 0.004, height: 0.17, rotation: '-90 0 0', position: '0 0 -0.36', color: '#C8D3E0' }],
    ['a-cone', { 'radius-bottom': 0.018, 'radius-top': 0.003, height: 0.115, rotation: '90 -32 0', position: '-0.038 0 -0.30', color: '#8D99AE' }],
    ['a-cone', { 'radius-bottom': 0.018, 'radius-top': 0.003, height: 0.115, rotation: '90 32 0', position: '0.038 0 -0.30', color: '#8D99AE' }],
    // Krémové provazové očko na konci násady.
    ['a-torus', { radius: 0.032, 'radius-tubular': 0.009, rotation: '0 90 0', position: '0 0 0.35', color: '#FFF3D6' }]
  ];
  for (var i = 0; i < casti.length; i++) {
    pridejCast(harpuna, casti[i][0], casti[i][1]);
  }
  scena.appendChild(harpuna);
  return harpuna;
}

// Časomíra 2 minuty, aktualizace skóre, série zásahů a ukončení lovu po vypršení času.
AFRAME.registerComponent('hunt-timer', {
  schema: {
    delka: { type: 'number', default: 120 }
  },
  init: function () {
    this.zbyvaCas = this.data.delka;
    this.skore = 0;
    this.serie = 0;
    this.casPoslednihoZasahu = 0;
    this.aktivni = true;
    this.posledniSekunda = -1;
    this.textCas = this.el.querySelector('#text-cas');
    this.textSkore = this.el.querySelector('#text-skore');
    this.textStav = this.el.querySelector('#text-stav');
    this.aktualizujCas(Math.ceil(this.zbyvaCas));
    this.aktualizujSkore();
  },
  bezi: function () {
    return this.aktivni;
  },
  pridejBod: function () {
    if (!this.aktivni) { return; }
    var ted = performance.now();
    this.serie = (ted - this.casPoslednihoZasahu < 5500) ? this.serie + 1 : 1;
    this.casPoslednihoZasahu = ted;
    this.skore += 1;
    this.aktualizujSkore();
    if (this.serie >= 2) {
      this.nastavStav('SERIE x' + this.serie + '! SKVELY HOD!', '#F2B84B');
    } else {
      this.nastavStav('PRESNY ZASAH!', '#90EE90');
    }
  },
  nastavStav: function (text, barva) {
    if (!this.aktivni || !this.textStav) { return; }
    this.textStav.setAttribute('value', text);
    this.textStav.setAttribute('color', barva || '#FFF3D6');
  },
  aktualizujSkore: function () {
    if (this.textSkore) {
      this.textSkore.setAttribute('value', 'ULOVENO: ' + this.skore);
    }
  },
  aktualizujCas: function (sekundy) {
    if (sekundy === this.posledniSekunda) { return; }
    this.posledniSekunda = sekundy;
    var min = String(Math.floor(sekundy / 60)).padStart(2, '0');
    var sek = String(sekundy % 60).padStart(2, '0');
    if (this.textCas) {
      this.textCas.setAttribute('value', 'LIMIT: ' + min + ':' + sek);
      if (sekundy <= 10) {
        this.textCas.setAttribute('color', '#D94E41');
      } else if (sekundy <= 20) {
        this.textCas.setAttribute('color', '#F2B84B');
      }
    }
  },
  tick: function (t, dt) {
    if (!this.aktivni) { return; }
    this.zbyvaCas = Math.max(0, this.zbyvaCas - Math.min(dt, 100) / 1000);
    this.aktualizujCas(Math.ceil(this.zbyvaCas));
    if (this.zbyvaCas <= 0) {
      this.aktivni = false;
      if (this.textCas) {
        this.textCas.setAttribute('value', 'KONEC HRY!');
        this.textCas.setAttribute('color', '#D94E41');
      }
      if (this.textStav) {
        this.textStav.setAttribute('value', 'CELKEM ULOVENO: ' + this.skore);
        this.textStav.setAttribute('color', '#FFF3D6');
      }
      this.el.sceneEl.emit('konec-lovu');
    }
  }
});

// Plavání žraloka s animací ocasu, potopení po zásahu a obnova.
AFRAME.registerComponent('shark-swim', {
  schema: {
    rychlost: { type: 'number', default: 1.4 },
    rozsahX: { type: 'number', default: 3.2 },
    smer: { type: 'number', default: 1 },
    hloubkaZ: { type: 'number', default: -3.5 },
    meritko: { type: 'number', default: 1.0 },
    polomerZasahu: { type: 'number', default: 0.66 },
    barvaTela: { default: '#2B2D42' },
    barvaBricha: { default: '#FFF3D6' }
  },
  init: function () {
    this.ocasEl = sestavZraloka(this.el, this.data.barvaTela, this.data.barvaBricha);
    this.el.object3D.scale.setScalar(this.data.meritko);
    this.stav = 'plave'; // plave | potapi-se | ceka
    this.cekaObnovu = 0;
    this.casPotopeni = 0;
    this.smer = this.data.smer >= 0 ? 1 : -1;
    this.startY = this.el.object3D.position.y;
    this.faze = Math.random() * Math.PI * 2;
    this.el.object3D.rotation.y = this.smer > 0 ? 0 : Math.PI;
  },
  jeZivy: function () {
    return this.stav === 'plave';
  },
  efektivniPolomer: function () {
    return this.data.polomerZasahu * this.data.meritko;
  },
  zasazen: function () {
    if (this.stav !== 'plave') { return false; }
    this.stav = 'potapi-se';
    this.casPotopeni = 0;
    this.el.classList.remove('clickable');
    var poz = this.el.object3D.position;
    vytvorSplouchnuti(this.el.sceneEl, poz.x, poz.z, true);
    return true;
  },
  tick: function (t, dt) {
    var krok = Math.min(dt, 100) / 1000;

    if (this.stav === 'potapi-se') {
      this.casPotopeni += krok;
      var p = Math.min(1, this.casPotopeni / 0.38);
      this.el.object3D.position.y = this.startY - p * 0.55;
      this.el.object3D.rotation.x = p * 2.6;
      if (p >= 1) {
        this.stav = 'ceka';
        this.el.object3D.visible = false;
        this.cekaObnovu = 0.9 + Math.random() * 0.7;
      }
      return;
    }

    if (this.stav === 'ceka') {
      this.cekaObnovu -= krok;
      if (this.cekaObnovu <= 0 && jeLovAktivni(this.el.sceneEl)) {
        this.smer = Math.random() < 0.5 ? 1 : -1;
        this.el.object3D.position.x = -this.smer * this.data.rozsahX;
        this.el.object3D.position.y = this.startY;
        this.el.object3D.position.z = Math.max(-4.8, Math.min(-2.2, this.data.hloubkaZ + (Math.random() - 0.5) * 0.5));
        this.el.object3D.rotation.set(0, this.smer > 0 ? 0 : Math.PI, 0);
        this.stav = 'plave';
        this.el.object3D.visible = true;
        if (!veBrylich(this.el.sceneEl)) { this.el.classList.add('clickable'); }
      }
      return;
    }

    var x = this.el.object3D.position.x + this.smer * this.data.rychlost * krok;
    if (x >= this.data.rozsahX) { x = this.data.rozsahX; this.smer = -1; }
    if (x <= -this.data.rozsahX) { x = -this.data.rozsahX; this.smer = 1; }
    this.el.object3D.position.x = x;
    this.el.object3D.position.y = this.startY + Math.sin(t * 0.0045 + this.faze) * 0.045;
    this.el.object3D.rotation.y = this.smer > 0 ? 0 : Math.PI;
    this.el.object3D.rotation.x = Math.sin(t * 0.005 + this.faze) * 0.05;

    if (this.ocasEl) {
      this.ocasEl.object3D.rotation.y = Math.sin(t * 0.011 * this.data.rychlost + this.faze) * 0.34;
    }
  }
});

// Nekonečná zásoba harpun v tašce: ve VR fyzické chycení a hod rukou, na PC kliknutí myší.
AFRAME.registerComponent('harpoon-bag', {
  init: function () {
    var self = this;
    var scena = this.el.sceneEl;
    this.pripravena = null;
    this.nesena = null;
    this.casovacDoplneni = null;
    this.konec = false;
    this.voda = scena.querySelector('#voda');
    this.kamera = scena.querySelector('#kamera');
    this.raycasterMys = new THREE.Raycaster();
    this.downPos = { x: 0, y: 0 };
    this.bylaNesenaPriDown = false;

    this.doplnHarpunu();

    // Ve VR vypne paprskové klikání, aby se harpuny braly a házely pouze reálně rukou.
    this.nastavVrRezim = function (vBrylich) {
      var zraloci = scena.querySelectorAll('[shark-swim]');
      if (vBrylich) {
        self.el.classList.remove('clickable');
        if (self.voda) { self.voda.classList.remove('clickable'); }
        for (var i = 0; i < zraloci.length; i++) { zraloci[i].classList.remove('clickable'); }
        if (self.nesena && self.nesena.parentNode) {
          self.nesena.parentNode.removeChild(self.nesena);
          self.nesena = null;
        }
      } else if (!self.konec) {
        self.el.classList.add('clickable');
        for (var j = 0; j < zraloci.length; j++) {
          var kom = zraloci[j].components['shark-swim'];
          if (!kom || kom.jeZivy()) { zraloci[j].classList.add('clickable'); }
        }
      }
    };
    scena.addEventListener('enter-vr', function () { self.nastavVrRezim(true); });
    scena.addEventListener('exit-vr', function () { self.nastavVrRezim(false); });

    // Záložní ovládání kliknutím myší pouze na PC (mimo VR).
    this.onSceneClick = function (evt) {
      if (self.konec || veBrylich(scena) || !jeLovAktivni(scena)) { return; }
      var cil = evt.target;
      if (!self.nesena) {
        if (cil === self.el || self.el.contains(cil)) {
          self.vezmiKliknutim();
        }
        return;
      }

      var zralokEl = cil && cil.closest ? cil.closest('[shark-swim]') : null;
      if (zralokEl || cil === self.voda) {
        var bod = self.zjistiBodZasahu(evt, zralokEl);
        self.hodNesenuNaBod(bod);
      }
    };
    scena.addEventListener('click', this.onSceneClick);

    // Na PC umožní hod i při kliknutí mimo žraloka, bez zásahu při otáčení pohledu tažením.
    this.onCanvasReady = function () {
      var platno = scena.canvas;
      if (!platno) { return; }
      platno.addEventListener('pointerdown', function (e) {
        self.downPos.x = e.clientX;
        self.downPos.y = e.clientY;
        self.bylaNesenaPriDown = !!self.nesena;
      });
      platno.addEventListener('click', function (e) {
        if (self.konec || veBrylich(scena)) { return; }
        if (!self.bylaNesenaPriDown || !self.nesena) { return; }
        var dx = e.clientX - self.downPos.x;
        var dy = e.clientY - self.downPos.y;
        if (dx * dx + dy * dy > 36) { return; }
        self.hodPodleMysi(platno, e.clientX, e.clientY);
      });
    };
    if (scena.hasLoaded) { this.onCanvasReady(); } else { scena.addEventListener('loaded', this.onCanvasReady); }

    // Po konci 2minutového limitu odstraní čekající i drženou harpunu.
    this.onKonecLovu = function () {
      self.konec = true;
      self.el.classList.remove('clickable');
      if (self.voda) { self.voda.classList.remove('clickable'); }
      if (self.casovacDoplneni) { clearTimeout(self.casovacDoplneni); self.casovacDoplneni = null; }
      if (self.pripravena && self.pripravena.parentNode) {
        self.pripravena.parentNode.removeChild(self.pripravena);
        self.pripravena = null;
      }
      if (self.nesena && self.nesena.parentNode) {
        self.nesena.parentNode.removeChild(self.nesena);
        self.nesena = null;
      }
    };
    scena.addEventListener('konec-lovu', this.onKonecLovu);
  },
  doplnHarpunu: function () {
    if (this.konec || this.pripravena || !jeLovAktivni(this.el.sceneEl)) { return; }
    this.pripravena = vytvorHarpunu(this.el.sceneEl);
  },
  naplanujDoplneni: function () {
    var self = this;
    if (this.konec || this.casovacDoplneni) { return; }
    this.casovacDoplneni = setTimeout(function () {
      self.casovacDoplneni = null;
      self.doplnHarpunu();
    }, 220);
  },
  onHarpunaVzata: function (harpunaEl) {
    if (this.nesena && this.nesena !== harpunaEl && this.nesena.parentNode) {
      this.nesena.parentNode.removeChild(this.nesena);
      this.nesena = null;
      if (this.voda) { this.voda.classList.remove('clickable'); }
    }
    if (this.pripravena === harpunaEl) {
      this.pripravena = null;
      this.naplanujDoplneni();
    }
  },
  vezmiKliknutim: function () {
    var harpuna = this.pripravena;
    if (harpuna) {
      this.pripravena = null;
      this.naplanujDoplneni();
    } else {
      harpuna = vytvorHarpunu(this.el.sceneEl);
    }
    var komp = harpuna.components['harpoon-throw'];
    if (komp) { komp.nastavPripravenou(); }
    this.nesena = harpuna;
    if (this.voda) { this.voda.classList.add('clickable'); }
  },
  zjistiBodZasahu: function (evt, zralokEl) {
    if (evt.detail && evt.detail.intersection && evt.detail.intersection.point) {
      return evt.detail.intersection.point.clone();
    }
    if (zralokEl) {
      return zralokEl.object3D.getWorldPosition(new THREE.Vector3());
    }
    var smer = new THREE.Vector3(0, 0, -1).applyQuaternion(this.kamera.object3D.getWorldQuaternion(new THREE.Quaternion()));
    return this.kamera.object3D.getWorldPosition(new THREE.Vector3()).addScaledVector(smer, 6);
  },
  hodPodleMysi: function (platno, klientX, klientY) {
    var cam = this.kamera && this.kamera.getObject3D('camera');
    if (!cam) { return; }
    var rect = platno.getBoundingClientRect();
    var ndc = new THREE.Vector2(
      ((klientX - rect.left) / rect.width) * 2 - 1,
      -((klientY - rect.top) / rect.height) * 2 + 1
    );
    this.raycasterMys.setFromCamera(ndc, cam);
    var bod = this.raycasterMys.ray.origin.clone().addScaledVector(this.raycasterMys.ray.direction, 7);
    this.hodNesenuNaBod(bod);
  },
  hodNesenuNaBod: function (bod) {
    var harpuna = this.nesena;
    if (!harpuna) { return; }
    this.nesena = null;
    if (this.voda) { this.voda.classList.remove('clickable'); }
    var komp = harpuna.components['harpoon-throw'];
    if (komp) {
      var start = harpuna.object3D.getWorldPosition(new THREE.Vector3());
      var vzdalenost = start.distanceTo(bod);
      var vektor = bod.sub(start).normalize().multiplyScalar(14);
      vektor.y += Math.min(2.6, vzdalenost * 0.34);
      komp.hodVektorem(vektor, true);
    }
  }
});

// Reálný hod harpuny podle motion trackingu dlaně, balistika s gravitací, šplouchnutí a detekce zásahu.
AFRAME.registerComponent('harpoon-throw', {
  init: function () {
    var self = this;
    var el = this.el;
    this.stav = 'v-tasce'; // v-tasce | v-ruce | pripravena | leti
    this.ruka = null;
    this.historiePozic = [];
    this.vektorRychlosti = new THREE.Vector3(0, 0, 0);
    this.otacetPoDraze = true;
    this.aktivniZasah = false;
    this.splouchla = false;
    this.dobaLetu = 0;
    this.vyrostla = false;
    this.vznikCas = performance.now();
    this.predchoziPozice = new THREE.Vector3();
    this.tmpPos = new THREE.Vector3();
    this.tmpQuat = new THREE.Quaternion();
    this.tmpAimQuat = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.08, -0.08, 0));
    this.tmpZralokPos = new THREE.Vector3();
    this.kamera = el.sceneEl.querySelector('#kamera');

    // Fyzické chycení harpuny rukou ve VR (událost z js/interakce.js).
    this.onUchopeno = function (evt) {
      if (self.stav === 'leti') { return; }
      self.stav = 'v-ruce';
      el.object3D.scale.setScalar(1);
      self.ruka = evt.detail && evt.detail.ruka ? evt.detail.ruka : null;
      self.historiePozic = [];
      zjistiPoziciDlani(self.ruka, el, self.tmpPos);
      self.historiePozic.push({ pos: self.tmpPos.clone(), cas: performance.now() });

      var taska = el.sceneEl.querySelector('#taska');
      if (taska && taska.components['harpoon-bag']) {
        taska.components['harpoon-bag'].onHarpunaVzata(el);
      }
    };

    // Puštění harpuny: při reálném švihu letí po směru dlaně, bez švihu jen spadne gravitací.
    this.onPusteno = function () {
      if (self.stav !== 'v-ruce') { return; }
      var startPos = el.object3D.getWorldPosition(new THREE.Vector3());
      var startQuat = el.object3D.getWorldQuaternion(new THREE.Quaternion());
      if (el.object3D.parent !== el.sceneEl.object3D) {
        el.sceneEl.object3D.attach(el.object3D);
      }
      el.object3D.position.copy(startPos);
      el.object3D.quaternion.copy(startQuat);

      if (!jeLovAktivni(el.sceneEl)) {
        self.smaz();
        return;
      }

      var vektorDlani = spoctiRychlostHodu(self.historiePozic);
      var rychlostDlani = vektorDlani.length();
      self.ruka = null;

      if (rychlostDlani >= 0.65) {
        var rychlostHodu = Math.min(18.5, rychlostDlani * 3.1);
        vektorDlani.normalize().multiplyScalar(rychlostHodu);
        self.hodVektorem(vektorDlani, true);
      } else {
        // Bez hodu se harpuna nevystřelí, pouze spadne s gravitací.
        self.hodVektorem(vektorDlani, false);
      }
    };

    el.addEventListener('uchopeno', this.onUchopeno);
    el.addEventListener('pusteno', this.onPusteno);
  },
  nastavPripravenou: function () {
    this.stav = 'pripravena';
    this.el.object3D.scale.setScalar(1);
    this.el.removeAttribute('grabbable');
  },
  hodVektorem: function (vektor, jeHod) {
    if (!jeLovAktivni(this.el.sceneEl)) {
      this.smaz();
      return;
    }
    this.stav = 'leti';
    this.dobaLetu = 0;
    this.splouchla = false;
    this.el.object3D.scale.setScalar(1);
    this.vektorRychlosti.copy(vektor);
    this.otacetPoDraze = !!jeHod;
    this.aktivniZasah = !!jeHod;
    this.el.removeAttribute('grabbable');
    if (jeHod && this.vektorRychlosti.lengthSq() > 0.01) {
      _tmpSmer.copy(this.vektorRychlosti).normalize();
      this.el.object3D.quaternion.setFromUnitVectors(_osaDopredu, _tmpSmer);
    }
  },
  smaz: function () {
    if (this.el.parentNode) {
      this.el.parentNode.removeChild(this.el);
    }
  },
  tick: function (t, dt) {
    if (this.stav === 'v-tasce') {
      // Jemné vynoření nové harpuny z tašky pro okamžitou čitelnost.
      if (!this.vyrostla) {
        var p = Math.min(1, (performance.now() - this.vznikCas) / 180);
        this.el.object3D.scale.setScalar(0.4 + 0.6 * p);
        if (p >= 1) { this.vyrostla = true; }
      }
      return;
    }

    if (this.stav === 'v-ruce') {
      zjistiPoziciDlani(this.ruka, this.el, this.tmpPos);
      this.historiePozic.push({ pos: this.tmpPos.clone(), cas: performance.now() });
      var ted = this.historiePozic[this.historiePozic.length - 1].cas;
      while (this.historiePozic.length > 2 && ted - this.historiePozic[0].cas > 220) {
        this.historiePozic.shift();
      }
      return;
    }

    if (this.stav === 'pripravena' && this.kamera) {
      this.tmpPos.set(0.24, -0.22, -0.5);
      this.kamera.object3D.localToWorld(this.tmpPos);
      this.el.object3D.position.copy(this.tmpPos);
      this.kamera.object3D.getWorldQuaternion(this.tmpQuat);
      this.el.object3D.quaternion.copy(this.tmpQuat).multiply(this.tmpAimQuat);
      return;
    }

    if (this.stav !== 'leti') { return; }

    this.predchoziPozice.copy(this.el.object3D.position);
    var krok = Math.min(dt, 50) / 1000;
    this.dobaLetu += krok;

    // Gravitace a aerodynamické natáčení harpuny po směru letu.
    this.vektorRychlosti.y -= 9.8 * krok;
    this.el.object3D.position.addScaledVector(this.vektorRychlosti, krok);

    if (this.otacetPoDraze && this.vektorRychlosti.lengthSq() > 0.25) {
      _tmpSmer.copy(this.vektorRychlosti).normalize();
      this.el.object3D.quaternion.setFromUnitVectors(_osaDopredu, _tmpSmer);
    }

    if (this.aktivniZasah) {
      _tmpSmer.copy(_osaDopredu).applyQuaternion(this.el.object3D.quaternion);
      var konecSpicky = this.tmpPos.copy(this.el.object3D.position).addScaledVector(_tmpSmer, 0.34);
      var zraloci = this.el.sceneEl.querySelectorAll('[shark-swim]');
      var nejblizsiMimo = 999;

      for (var i = 0; i < zraloci.length; i++) {
        var zralokEl = zraloci[i];
        var zralok = zralokEl.components['shark-swim'];
        if (!zralok || !zralok.jeZivy()) { continue; }
        zralokEl.object3D.getWorldPosition(this.tmpZralokPos);
        var vzdalenost = vzdalenostBodOdUsecky(this.tmpZralokPos, this.predchoziPozice, konecSpicky);
        if (vzdalenost <= zralok.efektivniPolomer()) {
          if (zralok.zasazen() && jeLovAktivni(this.el.sceneEl)) {
            var casovac = vratCasovac(this.el.sceneEl);
            if (casovac) { casovac.pridejBod(); }
          }
          this.smaz();
          return;
        }
        if (vzdalenost < nejblizsiMimo) { nejblizsiMimo = vzdalenost; }
      }

      // Při průletu hladinou vytvoří viditelné šplouchnutí a zpětnou vazbu na tabuli.
      if (!this.splouchla && this.el.object3D.position.y <= 0.04) {
        this.splouchla = true;
        var pos = this.el.object3D.position;
        if (Math.abs(pos.x) > 0.9 || Math.abs(pos.z) > 0.9) {
          vytvorSplouchnuti(this.el.sceneEl, pos.x, pos.z, false);
          if (nejblizsiMimo < 1.35) {
            var casovacBlizko = vratCasovac(this.el.sceneEl);
            if (casovacBlizko) { casovacBlizko.nastavStav('TESNE VEDLE!', '#FFF3D6'); }
          }
        }
      }
    }

    if (this.dobaLetu > 3.5 || this.el.object3D.position.y < -0.35 || this.el.object3D.position.length() > 25) {
      this.smaz();
    }
  }
});
