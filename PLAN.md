# Plán implementace: Simulátor lovení žraloků

## 1. Cíl
Aplikace je jednoduchý VR simulátor lovení žraloků v kresleném retro stylu inspirovaném hrou Cuphead. Hráč stojí nad vodní hladinou, bere si harpuny z neomezené tašky u sebe a hází je na proplouvající žraloky. Cílem hry je během dvou minut ulovit co nejvíce žraloků.

## 2. Scéna
- Obloha a hladina: teplá krémová obloha (#F4E4BC) a rovná retro tyrkysová voda (#3B8C88) v y = 0 na ploše x, z od -20 do 20.
- Plošina hráče: malá hnědá dřevěná paluba (#7A4928) pod hráčem na [0, 0, 0] s pohledem směřujícím do -z.
- Taška s harpunami: koženě hnědý vak (#8C5230) s vyčnívající špičkou harpuny vpravo na dosah ruky kolem [0.35, 0.9, -0.45].
- Žraloci: 4 kreslení žraloci z jednoduchých tvarů v tmavě břidlicové (#2B2D42) a krémové (#FFF3D6) barvě v hloubce z = -3 až -8, x = -5 až 5, kolem y = 0.2.
- Harpuny a tabule: červenokrémově pruhovaná harpuna (#D94E41, #FFF3D6) v ruce hráče a tmavý retro štítek se skóre a časem nad vodou na [0, 2.3, -4].

## 3. Interakce
- Nabírání harpuny: hráč natáhne ruku k tašce (nebo na ni namíří rukou) a štípne či chytí, čímž se mu v ruce objeví nová harpuna.
- Hození harpuny: hráč švihne rukou vpřed a uvolní štípnutí/stisk, načež harpuna letí rovně před něj směrem ke žralokům.
- Zásah cíle: když letící harpuna zasáhne žraloka, žralok zmizí, skóre vzroste o bod a po krátké prodlevě se objeví nový žralok.

## 4. Komponenty v `js/main.js`
- **harpoon-bag**: Po přiblížení a stisku ruky vytvoří v dlani hráče novou harpunu z neomezené zásoby.
- **harpoon-throw**: Po uvolnění vyšle harpunu vpřed a při přiblížení ke žralokovi vyhodnotí zásah.
- **shark-swim**: Plynule pohybuje žralokem ve vodě před hráčem a po ulovení ho po chvíli znovu objeví.
- **hunt-timer**: Odpočítává dvě minuty, aktualizuje tabuli se skóre a po vypršení času lov ukončí.

## 5. Kroky implementace
1. Vytvořit základní scénu s krémovou oblohou, tyrkysovou vodou, dřevěnou plošinou a tabulí pro čas a skóre.
2. Sestavit modely žraloka, pruhované harpuny a tašky ze základních 3D tvarů v barvách Cuphead.
3. Implementovat komponentu pohybu a obnovování žraloků na hladině.
4. Přidat komponenty pro nabírání harpuny z tašky, její hod rukou a kontrolu zásahu žraloka.
5. Doplnit komponentu pro 120sekundový odpočet, přičítání bodů a ukončení lovu po vypršení času.
6. Otestovat nabírání harpun, házení na plovoucí žraloky a zastavení hry na konci limitu.

## 6. Předpoklady
- Aplikace využívá WebXR (např. A-Frame) se sledováním rukou (štípnutí/chycení) a na desktopu umožňuje záložní ovládání kliknutím myši.
- Kreslený styl Cuphead zajišťuje teplá retro barevná paleta a jednoduché 3D tvary bez textur a post-processingu.
- Hráč stojí na místě, harpuna letí rovně bez simulace odporu vody či gravitace a po minutí po chvíli zmizí.
- Žraloci neútočí, stačí jeden zásah k jejich ulovení a po vypršení 2 minut se jen zablokuje házení se zobrazením finálního skóre.

## 7. Mimo rozsah
- Ručně kreslené černé obrysy, animace ploutví a filmový filtr zrna či sépie.
- Zvukové efekty šplouchnutí, dobová hudba ani částicové efekty vody při zásahu.
- Útoky žraloků, životy hráče, různé druhy cílů, komba nebo pohyb po lodi.
- Tlačítko pro restart bez obnovení stránky, menu obtížnosti a ukládání nejvyššího skóre.
