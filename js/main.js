/*
 * Komponenty pro VR simulátor lovení žraloků ve stylu Cuphead:
 * hunt-timer, shark-swim, harpoon-bag, harpoon-throw.
 */

var _tmpAB = new THREE.Vector3();
var _tmpAP = new THREE.Vector3();
var _tmpNej = new THREE.Vector3();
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

// Spočítá nejkratší vzdálenost bodu p od úsečky ab (pro spolehlivý zásah rychlou harpunou).
function vzdalenostBodOdUsecky(p, a, b) {
  _tmpAB.subVectors(b, a);
  _tmpAP.subVectors(p, a);
  var delka2 = _tmpAB.lengthSq();
  if (delka2 === 0) { return _tmpAP.length(); }
  var t = Math.max(0, Math.min(1, _tmpAP.dot(_tmpAB) / delka2));
  _tmpNej.copy(a).addScaledVector(_tmpAB, t);
  return _tmpNej.distanceTo(p);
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

// Sestaví kresleného žraloka z primitiv v barvách Cuphead (+X je směr plavání).
function sestavZraloka(el, barvaTela, barvaBricha) {
  var casti = [
    ['a-sphere', { scale: '0.55 0.22 0.22', color: barvaTela }],
    ['a-sphere', { position: '0 -0.07 0', scale: '0.48 0.16 0.2', color: barvaBricha }],
    ['a-cone', { position: '-0.02 0.24 0', rotation: '0 0 18', 'radius-bottom': 0.14, 'radius-top': 0.01, height: 0.32, color: barvaTela }],
    ['a-cone', { position: '-0.56 0.08 0', rotation: '0 0 -55', 'radius-bottom': 0.16, 'radius-top': 0.01, height: 0.28, color: barvaTela }],
    ['a-box', { position: '0.36 -0.03 0', width: 0.16, height: 0.035, depth: 0.24, color: '#D94E41' }],
    ['a-sphere', { position: '0.3 0.07 0.15', scale: '0.055 0.07 0.03', color: barvaBricha }],
    ['a-sphere', { position: '0.32 0.07 0.175', radius: 0.022, color: '#111111' }],
    ['a-sphere', { position: '0.3 0.07 -0.15', scale: '0.055 0.07 0.03', color: barvaBricha }],
    ['a-sphere', { position: '0.32 0.07 -0.175', radius: 0.022, color: '#111111' }]
  ];
  for (var i = 0; i < casti.length; i++) {
    pridejCast(el, casti[i][0], casti[i][1]);
  }
}

// Vytvoří novou pruhovanou harpunu mířící ve směru -Z.
function vytvorHarpunu(scena) {
  var harpuna = document.createElement('a-entity');
  harpuna.classList.add('clickable');
  harpuna.setAttribute('grabbable', '');
  harpuna.setAttribute('harpoon-throw', '');
  harpuna.setAttribute('position', '0.35 0.95 -0.45');
  harpuna.setAttribute('rotation', '55 0 0');

  var casti = [
    ['a-cylinder', { radius: 0.03, height: 0.22, rotation: '90 0 0', position: '0 0 0.14', color: '#D94E41' }],
    ['a-cylinder', { radius: 0.032, height: 0.14, rotation: '90 0 0', position: '0 0 -0.04', color: '#FFF3D6' }],
    ['a-cylinder', { radius: 0.03, height: 0.1, rotation: '90 0 0', position: '0 0 -0.16', color: '#D94E41' }],
    ['a-cone', { 'radius-bottom': 0.045, 'radius-top': 0.005, height: 0.14, rotation: '-90 0 0', position: '0 0 -0.28', color: '#7D8597' }]
  ];
  for (var i = 0; i < casti.length; i++) {
    pridejCast(harpuna, casti[i][0], casti[i][1]);
  }
  scena.appendChild(harpuna);
  return harpuna;
}

// Časomíra 2 minuty, aktualizace skóre a ukončení lovu po vypršení času.
AFRAME.registerComponent('hunt-timer', {
  schema: {
    delka: { type: 'number', default: 120 }
  },
  init: function () {
    this.zbyvaCas = this.data.delka;
    this.skore = 0;
    this.aktivni = true;
    this.posledniSekunda = -1;
    this.textCas = this.el.querySelector('#text-cas');
    this.textSkore = this.el.querySelector('#text-skore');
    this.aktualizujCas(Math.ceil(this.zbyvaCas));
    this.aktualizujSkore();
  },
  bezi: function () {
    return this.aktivni;
  },
  pridejBod: function () {
    if (!this.aktivni) { return; }
    this.skore += 1;
    this.aktualizujSkore();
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
      this.el.sceneEl.emit('konec-lovu');
    }
  }
});

// Plavání žraloka před hráčem a jeho obnova po zásahu.
AFRAME.registerComponent('shark-swim', {
  schema: {
    rychlost: { type: 'number', default: 1.4 },
    rozsahX: { type: 'number', default: 3.2 },
    smer: { type: 'number', default: 1 },
    hloubkaZ: { type: 'number', default: -3.5 },
    polomerZasahu: { type: 'number', default: 0.62 },
    barvaTela: { default: '#2B2D42' },
    barvaBricha: { default: '#FFF3D6' }
  },
  init: function () {
    sestavZraloka(this.el, this.data.barvaTela, this.data.barvaBricha);
    this.zivy = true;
    this.cekaObnovu = 0;
    this.smer = this.data.smer >= 0 ? 1 : -1;
    this.startY = this.el.object3D.position.y;
    this.faze = Math.random() * Math.PI * 2;
    this.el.object3D.rotation.y = this.smer > 0 ? 0 : Math.PI;
  },
  jeZivy: function () {
    return this.zivy;
  },
  zasazen: function () {
    if (!this.zivy) { return false; }
    this.zivy = false;
    this.el.object3D.visible = false;
    this.el.classList.remove('clickable');
    this.cekaObnovu = 1.2 + Math.random() * 0.8;
    return true;
  },
  tick: function (t, dt) {
    var krok = Math.min(dt, 100) / 1000;
    if (!this.zivy) {
      this.cekaObnovu -= krok;
      if (this.cekaObnovu <= 0 && jeLovAktivni(this.el.sceneEl)) {
        this.smer = Math.random() < 0.5 ? 1 : -1;
        this.el.object3D.position.x = -this.smer * this.data.rozsahX;
        this.el.object3D.position.z = Math.max(-4.8, Math.min(-2.2, this.data.hloubkaZ + (Math.random() - 0.5) * 0.5));
        this.el.object3D.rotation.y = this.smer > 0 ? 0 : Math.PI;
        this.zivy = true;
        this.el.object3D.visible = true;
        this.el.classList.add('clickable');
      }
      return;
    }

    var x = this.el.object3D.position.x + this.smer * this.data.rychlost * krok;
    if (x >= this.data.rozsahX) { x = this.data.rozsahX; this.smer = -1; }
    if (x <= -this.data.rozsahX) { x = -this.data.rozsahX; this.smer = 1; }
    this.el.object3D.position.x = x;
    this.el.object3D.position.y = this.startY + Math.sin(t * 0.004 + this.faze) * 0.04;
    this.el.object3D.rotation.y = this.smer > 0 ? 0 : Math.PI;
  }
});

// Nekonečná zásoba harpun v tašce: podporuje fyzické uchopení i kliknutí/paprsek.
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

    // Kliknutí v paprskovém nebo desktopovém režimu: vezme harpunu nebo ji hodí na cíl.
    this.onSceneClick = function (evt) {
      if (self.konec || !jeLovAktivni(scena)) { return; }
      var cil = evt.target;
      if (!self.nesena) {
        if (cil === self.el || self.el.contains(cil) || cil === self.pripravena) {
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

    // Na PC umožní hod i při kliknutí mimo žraloka (např. do oblohy), bez zásahu při otáčení pohledu.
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
    }, 350);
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
    var cursorEl = evt.detail && evt.detail.cursorEl;
    var ray = cursorEl && cursorEl.components && cursorEl.components.raycaster;
    if (ray && ray.intersections && ray.intersections[0]) {
      return ray.intersections[0].point.clone();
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
    var bod = this.raycasterMys.ray.origin.clone().addScaledVector(this.raycasterMys.ray.direction, 8);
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
      var smer = bod.sub(start);
      komp.vystrel(smer, 15);
    }
  }
});

// Let vržené harpuny, sledování švihu ruky a detekce zásahu žraloka.
AFRAME.registerComponent('harpoon-throw', {
  init: function () {
    var self = this;
    var el = this.el;
    this.stav = 'v-tasce'; // v-tasce | v-ruce | pripravena | leti
    this.historiePozic = [];
    this.smerLetu = new THREE.Vector3(0, 0, -1);
    this.rychlost = 14;
    this.dobaLetu = 0;
    this.predchoziPozice = new THREE.Vector3();
    this.tmpPos = new THREE.Vector3();
    this.tmpQuat = new THREE.Quaternion();
    this.tmpAimQuat = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.08, -0.08, 0));
    this.tmpZralokPos = new THREE.Vector3();
    this.kamera = el.sceneEl.querySelector('#kamera');

    // Fyzické chycení harpuny rukou ve VR (událost z js/interakce.js).
    this.onUchopeno = function () {
      if (self.stav === 'leti') { return; }
      self.stav = 'v-ruce';
      self.historiePozic = [];
      el.classList.remove('clickable');
      var taska = el.sceneEl.querySelector('#taska');
      if (taska && taska.components['harpoon-bag']) {
        taska.components['harpoon-bag'].onHarpunaVzata(el);
      }
    };

    // Puštění harpuny rukou ve VR: spočítá směr hodu ze švihu a vystřelí.
    this.onPusteno = function () {
      if (self.stav !== 'v-ruce') { return; }
      if (!jeLovAktivni(el.sceneEl)) {
        self.smaz();
        return;
      }
      var startPos = el.object3D.getWorldPosition(new THREE.Vector3());
      if (el.object3D.parent !== el.sceneEl.object3D) {
        el.sceneEl.object3D.attach(el.object3D);
      }
      el.object3D.position.copy(startPos);

      var smer = null;
      var rychlostHodu = 13;
      if (self.historiePozic.length >= 2) {
        var prvni = self.historiePozic[0];
        var posledni = self.historiePozic[self.historiePozic.length - 1];
        var dtHist = (posledni.cas - prvni.cas) / 1000;
        if (dtHist > 0.015) {
          var rozdil = posledni.pos.clone().sub(prvni.pos);
          var rychlostRuky = rozdil.length() / dtHist;
          if (rychlostRuky >= 0.45) {
            smer = rozdil.normalize();
            rychlostHodu = Math.min(18, Math.max(10, rychlostRuky * 3.2));
          }
        }
      }
      if (!smer && self.kamera) {
        smer = new THREE.Vector3(0, 0, -1).applyQuaternion(
          self.kamera.object3D.getWorldQuaternion(new THREE.Quaternion())
        );
      }
      self.vystrel(smer || new THREE.Vector3(0, 0, -1), rychlostHodu);
    };

    el.addEventListener('uchopeno', this.onUchopeno);
    el.addEventListener('pusteno', this.onPusteno);
  },
  nastavPripravenou: function () {
    this.stav = 'pripravena';
    this.el.removeAttribute('grabbable');
    this.el.classList.remove('clickable');
  },
  vystrel: function (smer, rychlost) {
    if (!jeLovAktivni(this.el.sceneEl)) {
      this.smaz();
      return;
    }
    this.stav = 'leti';
    this.dobaLetu = 0;
    this.rychlost = rychlost || 14;
    this.smerLetu.copy(smer).normalize();
    if (this.smerLetu.lengthSq() === 0) { this.smerLetu.set(0, 0, -1); }
    this.el.removeAttribute('grabbable');
    this.el.classList.remove('clickable');
    this.el.object3D.quaternion.setFromUnitVectors(_osaDopredu, this.smerLetu);
  },
  smaz: function () {
    if (this.el.parentNode) {
      this.el.parentNode.removeChild(this.el);
    }
  },
  tick: function (t, dt) {
    if (this.stav === 'v-ruce') {
      this.el.object3D.getWorldPosition(this.tmpPos);
      this.historiePozic.push({ pos: this.tmpPos.clone(), cas: t });
      while (this.historiePozic.length > 2 && t - this.historiePozic[0].cas > 140) {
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
    this.el.object3D.position.addScaledVector(this.smerLetu, this.rychlost * krok);

    // Zkontroluje zásah živých žraloků podél dráhy harpuny (střed i špička).
    var konecSpicky = this.tmpPos.copy(this.el.object3D.position).addScaledVector(this.smerLetu, 0.25);
    var zraloci = this.el.sceneEl.querySelectorAll('[shark-swim]');
    for (var i = 0; i < zraloci.length; i++) {
      var zralokEl = zraloci[i];
      var zralok = zralokEl.components['shark-swim'];
      if (!zralok || !zralok.jeZivy()) { continue; }
      zralokEl.object3D.getWorldPosition(this.tmpZralokPos);
      var vzdalenost = vzdalenostBodOdUsecky(this.tmpZralokPos, this.predchoziPozice, konecSpicky);
      if (vzdalenost <= zralok.data.polomerZasahu) {
        if (zralok.zasazen() && jeLovAktivni(this.el.sceneEl)) {
          var casovac = vratCasovac(this.el.sceneEl);
          if (casovac) { casovac.pridejBod(); }
        }
        this.smaz();
        return;
      }
    }

    if (this.dobaLetu > 2.5 || this.el.object3D.position.y < -0.5 || this.el.object3D.position.length() > 25) {
      this.smaz();
    }
  }
});
