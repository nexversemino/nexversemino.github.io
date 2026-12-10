# Vaelith — náhled a obličej, 10. 12. 2026

- Výchozí postava je Vaelith, první zobrazený a přehrávaný klip je Dovednost 4 (`Mon_BlackDragon31_Btl_Skl04_2`). Ostatních 779 klipů zůstává dostupných.
- Samostatná větší plocha náhledu, kamera sledující pánev a přepnutí na detail tváře. Ovládání nezasahuje do animačních stop.
- Původních 16 obličejových tvarů doplňuje 13 tvarů artikulace. Mrkání je zapnuté při načtení, kromě režimu omezeného pohybu. Opravené ovladače rozpoznávají levou i pravou stranu úsměvu a zamračení.
- Tlačítko Promluvit používá SpeechSynthesis a preferuje dostupný český hlas. Artikulace vychází z textu a hlasových hranic slov, není přesným rozborem zvuku. Při chybě hlasu se zobrazí stav; tichá ukázka úst zůstává dostupná. Hlas závisí na prohlížeči a systému.
- GLB má zachovaných všech 780 klipů, původní geometrii těla, kostru a binární data pohybových stop. Váhové stopy tváře jsou rozšířené z 16 na 29 kanálů. Název exportu je `vaelith`.

## Ověření

- `node tests/valkyra-face.test.cjs`, `facial-controls.test.cjs`, `dragon-loader.test.cjs`, `animation-downloads.test.cjs` a `arkanoid-handoff.test.cjs`: prošly.
- Export skutečného GLB Vaelith se dvěma vybranými klipy: zachovává 29 obličejových tvarů a správný název.
- Rozměry všech váhových stop: počet hodnot odpovídá počtu vzorků × 29.
- Headless Edge, 1440 × 1100 a 390 × 844: načtení GLB bez chyb JavaScriptu, výchozí animace a mrkání, přepnutí detailu, osm časových vzorků Dovednosti 4 uvnitř záběru, mobil bez vodorovného přetékání. Syntéza hlasu byla při automatickém testu nahrazena testovací implementací; ověřen text, jazyk, hranice slova a zastavení, nikoli slyšitelný zvuk. V headless prostředí nebyl dostupný systémový hlas.
- Generování HTML je opakovatelné. Z devíti stávajících Python testů prošlo osm; předem existující `test_one_shared_design_and_navigation` očekává `hero-video.css` také na stránce Laya, která tento styl již v produkčním základu `49af48e` nepoužívá. Stránka Laya se touto úpravou nemění.

Skript `scripts/upgrade-valkyra-speech.py` reprodukuje rozšíření z původního GLB. `scripts/check-valkyra-preview.py` ukládá lokální screenshoty a podrobný protokol; druhý volitelný argument je URL nasazeného webu.
