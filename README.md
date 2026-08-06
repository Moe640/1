# 1

interaktive Webseiten erstellen

## Lernwerkstatt „Claude beherrschen“ (`index.html`)

Ein interaktiver Lernplan auf Deutsch, der in 16 Stufen von der Orientierung bis
zum Produktionsbetrieb führt. Keine Dokumentation, sondern eine Reihenfolge:
was wann gelernt wird — und was dabei bewusst weggelassen gehört.

**Öffnen:** `index.html` im Browser öffnen. Keine Installation, kein Server,
keine Netzverbindung nötig.

### Inhalt

| Reiter | Inhalt |
| --- | --- |
| Start | Gesamtfortschritt, nächste Stufe, drei sofortige Arbeitsschritte, die 80-%-Liste, Modellübersicht |
| Stufen | 16 Lernstufen mit Zielen, Begriffen, Aufgaben, Doku-Links, typischen Fehlern, Risiken, Selbsttest |
| Projekte | 11 Praxisprojekte, jeweils mit ausdrücklichem Nicht-Umfang und Abnahmekriterium |
| Plan | Drei Zeitpläne (Intensiv / Normal / Entspannt) und der geschätzte Gesamtaufwand |
| Tabelle | Fortschrittsübersicht, Export, Druckansicht, Zurücksetzen |

### Fortschritt

Angehakte Aufgaben, Kompetenzstufen und Notizen werden lokal gespeichert
(`window.storage`, sonst `localStorage`) und beim Verlassen der Seite sofort
geschrieben. Der Stand liegt nur in diesem Browser — für einen Gerätewechsel
gibt es im Reiter „Tabelle“ einen JSON-Export.

Fehlt beides, läuft die Seite weiterhin, merkt sich aber nichts.

### Stand der Inhalte

Modellnamen, Preise und Beta-Funktionen entsprechen dem Recherchestand
**6. August 2026**. Sie ändern sich regelmäßig — verbindlich ist immer die
offizielle Dokumentation unter <https://platform.claude.com/docs/de/intro>.
