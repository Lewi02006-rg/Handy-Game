# Lagerfund

**Ersteigern. Aufbrechen. Reich werden.** Ein 3D-Handyspiel über Lagerraum-Auktionen.

![Icon](docs/icon.png)

## So läuft eine Runde

1. **Auktionen:** Jeden Tag kommen neue Lagerabteile in vier Bezirken unter den Hammer: Industriegebiet, Hafen, Altstadt und Villenviertel. Die Bezirke schaltest du mit deinem Ruf frei.
2. **Besichtigung:** Das Schloss wird geknackt und das Rolltor geht hoch. Drinnen ist es dunkel. Du hast ein paar Sekunden und eine Taschenlampe. Alles, was du anleuchtest, verbessert deine Schätzung.
3. **Bieten:** Du bietest live gegen KI-Bieter mit eigenem Charakter: Hitzkopf, Profi, Sammlerin und Vorsichtige. „Zum Ersten… zum Zweiten…“. Ein Sprunggebot kann die Konkurrenz einschüchtern.
4. **Ausräumen:** Tippe auf Kartons, Holzkisten, Koffer, Überseetruhen und Planen. Tresore knackst du in einem Minispiel. Jeder Fund steigt mit einer Lichtsäule in seiner Seltenheitsfarbe auf.
5. **Lager & Verkauf:** Gutachten decken Fälschungen auf. Beim Verkauf feilschst du mit Käufern oder gehst direkt ins Pfandhaus. Markttrends ändern die Preise.
6. **Sammlung & Upgrades:** Es gibt 32 Gegenstände in 5 Seltenheiten. Volle Sets geben dauerhafte Boni. Upgrades verbessern Taschenlampe, Gutachter-Auge, Verhandlung, Kontakte, Schlosser-Set und Transporter.

## Technik

- three.js (r170, im Ordner `vendor/`). Bloom, ACES-Tonemapping und dynamische Schatten von Taschenlampe und Mond.
- Alle Modelle stecken in `assets/lagerfund.glb`. Sie wurden in Blender gebaut (Higgsfield 3D Jutsu): Lagerhalle, Rolltor, Innenraum, Regale, Behälter mit Scharnier-Drehpunkten und über 30 Fundstücke.
- Sounds und Musik werden live mit WebAudio erzeugt.
- Der Spielstand liegt lokal im `localStorage`.

## APK bauen

```bash
sudo apt-get install android-sdk-platform-23 aapt dalvik-exchange zipalign apksigner
lagerfund/android/build-apk.sh   # erzeugt lagerfund/Lagerfund.apk
```

Die App ist eine schlanke WebView-Hülle (minSdk 23). Sie liefert die Spieldateien direkt aus den App-Assets aus und braucht keine Internetverbindung. Beim ersten Build wird ein Signaturschlüssel in `~/.lagerfund/` angelegt. Der Schlüssel liegt nicht im Repository.
