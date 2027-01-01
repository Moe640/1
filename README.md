# Life OS

Ein persönliches Dashboard auf Deutsch: Tagesziele, Projekte, Jahresplaner, Training, Essen, Gewohnheiten, Jahresziele, Ideen, eine Technik-Zeitung und ein Synthesizer. Ohne Konto, ohne Tracker, ohne Installation.

## Starten

- **Am PC:** `index.html` per Doppelklick öffnen. Admin-Rechte sind nicht nötig. Die Datei am gleichen Ort lassen, sonst findet der Browser deine Daten nicht wieder.
- **Am Handy:** die Web-Fassung unter <https://moe640.github.io/1/> in Chrome öffnen und im Menü „Zum Startbildschirm hinzufügen“ wählen. Sie startet danach auch ohne Internet.

Die Web-Fassung wird bei jeder Änderung auf `main` und einmal täglich neu gebaut. Dafür muss in den Einstellungen des Repos unter **Pages** als Quelle **GitHub Actions** gewählt sein.

## Bedienen

| Taste | Wirkung |
|---|---|
| `N` | Neue Idee |
| `T` | Neue Aufgabe |
| `/` | Suchen |
| `F` | Fokus mit 25-Minuten-Timer |
| `Esc` | Fenster schließen |

Auf der Synth-Seite sind Buchstaben Klaviertasten: `A` bis `Ä` und die Reihe darüber spielen, `Y` und `X` wechseln die Oktave, die Leertaste startet und stoppt. `F` und `T` ruhen dort.

Texte änderst du, indem du sie anklickst. Gespeichert wird sofort.

### Planer und Alltag

| Wo | Was |
|---|---|
| Heute | Das Feld „Wie läuft dein Tag?“ versteht zum Beispiel `2 Gläser Wasser, 30 g Eiweiß, Freitag 14 Uhr Zahnarzt, Milch kaufen`. Was es erkannt hat, steht schon beim Tippen darunter. |
| Planer | Kalender mit Terminen, Geburtstagen, Fristen, Feiertagen in NRW und Brückentagen. Dazu ein Schwerpunkt je Monat und ein Wochenrhythmus. |
| Leben | Training am Körperbild zusammenstellen: Muskel antippen, Übung mit bewegter Figur wählen, Gewichte merken. Dazu Vitamine zum Abhaken, Essensplan im Wechsel von zwei Wochen mit Rezepten, Einkaufsliste daraus und ein Knopf zur Haussteuerung. |

Unter **Einstellungen → Aussehen** wechselst du zwischen „Weißes Glas“ (Vorgabe, Weiß und Orange), „Blaues Glas“ und „Nacht und Orange“.

Die Umrisse der Muskeln stammen aus [react-native-body-highlighter](https://github.com/HichamELBSI/react-native-body-highlighter) (MIT-Lizenz, Text in `src/teile/koerper-daten.ts`). Die Übungsfiguren sind selbst gezeichnet. Wer im Betriebssystem weniger Bewegung einstellt, sieht sie als Standbild.

## Sichern und umziehen

Unter **Einstellungen → Sicherung** lädst du alles als JSON-Datei herunter und liest sie auf einem anderen Gerät wieder ein. Einlesen ersetzt, was dort liegt. Lade Sicherungen nicht in dieses öffentliche Repo hoch.

## Bekannte Grenzen

- PC und Handy gleichen sich nicht automatisch ab. Der Weg ist die Sicherungsdatei.
- Wer die Browserdaten löscht, löscht auch das Dashboard. Nach 14 Tagen ohne Sicherung erinnert es daran.
- Hinweise und Termine erinnern nur im geöffneten Dashboard. Mit Google Kalender gleicht es sich nicht ab.
- Der Knopf zur Haussteuerung öffnet nur deren Adresse. Schalten kann das Dashboard selbst nichts.
- Die automatische Zeitung nutzt frei lesbare Quellen: Hackaday, BerryBase, Heise, Kickstarter, GitHub und Hugging Face. Fremdsprachige Artikel übersetzt der tägliche GitHub-Lauf vorab mit dem freien Modell TranslateGemma, ohne Schlüssel und ohne Kosten. Was sich nicht übersetzen lässt, erscheint nicht. MakerWorld, Printables und Indiegogo sperren automatische Abrufe.
- GitHub hält tägliche Abläufe in öffentlichen Repos nach 60 Tagen ohne Änderung an. Unter **Actions** lassen sie sich wieder einschalten.
- Der Synthesizer verstummt, sobald du seine Seite verlässt. Eigene Klänge stecken mit in der Sicherung, aufnehmen kann er nicht.

## Lernwerkstatt „Claude beherrschen“

Ein eigener, interaktiver Lernplan auf Deutsch: 16 Stufen von der Orientierung bis zum Produktionsbetrieb, unabhängig vom Dashboard.

**Öffnen:** <https://moe640.github.io/1/lernwerkstatt/> oder die Datei `public/lernwerkstatt/index.html` per Doppelklick. Keine Installation, keine Netzverbindung nötig.

| Reiter | Inhalt |
| --- | --- |
| Start | Gesamtfortschritt, nächste Stufe, drei sofortige Arbeitsschritte, die 80-%-Liste, Modellübersicht |
| Stufen | 16 Lernstufen mit Zielen, Begriffen, Aufgaben, Doku-Links, typischen Fehlern, Risiken, Selbsttest |
| Projekte | 11 Praxisprojekte, jeweils mit ausdrücklichem Nicht-Umfang und Abnahmekriterium |
| Plan | Drei Zeitpläne (Intensiv / Normal / Entspannt) und der geschätzte Gesamtaufwand |
| Tabelle | Fortschrittsübersicht, Export, Druckansicht, Zurücksetzen |

Angehakte Aufgaben, Kompetenzstufen und Notizen liegen nur in diesem Browser (`window.storage`, sonst `localStorage`). Für einen Gerätewechsel gibt es im Reiter „Tabelle“ einen JSON-Export. In der Sicherung des Dashboards stecken sie nicht.

Modellnamen, Preise und Beta-Funktionen entsprechen dem Recherchestand **6. August 2026**. Verbindlich ist immer die offizielle Dokumentation unter <https://platform.claude.com/docs/de/intro>.

## Entwickeln

```sh
npm ci
npm run dev           # Vorschau
npm test              # Rechenlogik
npm run build         # baut dist/index.html
npm run test:browser  # bedient die fertige Datei im Browser, braucht Playwright
npm run test:klang    # misst Tonhöhe, Pegel und jeden Regler des Synthesizers, braucht Playwright
npm ci --prefix scripts/uebersetzer   # einmalig, nur für die Zeitung (das Modell lädt beim ersten Lauf, 2,5 GB)
npm run zeitung       # holt und übersetzt die Quellen nach public/zeitung.json
```

Rechenregeln stehen in `src/lib/rechnen.ts`, das Datenmodell in `src/lib/typen.ts`, der Synthesizer in `src/klang`, die Gestaltungsentscheidungen in `docs/konzept.md`. Schriften: Barlow und Silkscreen (SIL Open Font License), Symbole: Lucide (ISC). Alle Zeichnungen sind selbst gemacht.
