# Sky Dash

Ein 3D-Endlos-Runner fürs Handy. Der kleine Roboter **Bolt** rennt über schwebende Himmelsinseln.

![Modelle aus Blender](docs/assets-preview.png)

## Spielen

- **Wischen links/rechts**: Spur wechseln
- **Wischen hoch**: springen (über gelb-schwarze Schranken)
- **Wischen runter**: rutschen (unter Laser-Toren durch) – in der Luft: schnell landen
- Kristallfelsen und rollende Stachelkugeln: ausweichen
- Am Computer: Pfeiltasten / WASD, Leertaste, P = Pause

## Was süchtig machen soll

- Münz-Combos mit steigender Tonhöhe, „Knapp!“-Bonus mit Zeitlupe beim knappen Ausweichen
- Power-ups: Magnet, Schild, Jetpack (im Shop aufrüstbar)
- 3 Missionen gleichzeitig – alle erfüllt = dauerhaft höherer Punkte-Multiplikator
- Tagesbonus mit 7-Tage-Serie, Diamanten zum Weiterlaufen nach einem Crash
- Skins für Bolt, Rekord-Linie auf der Strecke, Tag-Nacht-Wechsel beim Laufen

## Technik

- `assets/skydash.glb` – alle 3D-Modelle, gebaut per Python in Blender (Higgsfield 3D Jutsu, kostenlos)
- `src/game.js` – Spiel (three.js), `src/audio.js` – Sound & Musik (WebAudio, live erzeugt), `src/save.js` – Spielstand, Shop, Missionen
- `vendor/` – three.js r170 (MIT-Lizenz)

Lokal starten: Ordner mit einem beliebigen statischen Webserver ausliefern und `index.html` öffnen
(direkt per Doppelklick geht nicht, weil Browser Module und die GLB-Datei dann blockieren).
