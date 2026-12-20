# ToDo

ToDo ist ein cleaner, aufgeräumter Aufgaben-Planer als installierbare Progressive Web App (PWA), optimiert für iPhone. Alle Daten bleiben lokal auf dem Gerät (IndexedDB). Optional lässt sich der Tagesplan mit einem GitHub-/Obsidian-Vault synchronisieren.

## Struktur

Life-Planer im Glas-Design mit frei einstellbarer Akzentfarbe. Auf Tablet/Desktop führt eine Seitenleiste, auf dem iPhone eine untere Leiste mit „Mehr"-Menü:

- **Heute** – Tages-Score, Aufgaben mit Schnell-Eingabe in natürlicher Sprache, Wochen-Check-in, Medaillen und alle aktiven Tracker-Widgets (Schlaf-Tacho, Wasserglas, Streaks, Zähler, Timer, Supplements …)
- **Meine Woche** – Zeitraster Mo–So, Drag-&-Drop-Planer und Wochen-Rückblick
- **Aufgaben** – alle Aufgaben, gruppiert nach Fälligkeit
- **Notizen** – Notizen und Tagebuch
- **Coaches** – lokale Auswertungen je Lebensbereich
- **Bearbeiten** – Tracker-Bibliothek (46 Tracker) ein-/ausblenden und sortieren
- **Ziele** – Ziele mit Teilschritten, Top 10 fürs Jahr, Jahresmotto, Lebensrad
- **Ich** – Profil, Zahlen, Erfolge, Statistik, Backup

Die vollständige Funktionsliste steht in [FEATURES.md](FEATURES.md). Einstellungen (Design, Kategorien, Sync) öffnen sich über das Zahnrad.

## Tech-Stack

React + TypeScript + Vite, Dexie (IndexedDB), vite-plugin-pwa (Workbox), recharts, date-fns, `ics`. Kein Router – flache Ansichten werden über internen State umgeschaltet.

## Entwicklung

```bash
npm install
npm run dev       # http://localhost:5173/QuestDay/
npm run build     # Produktions-Build nach dist/
npm run preview   # Produktions-Build lokal testen (Service Worker aktiv)
npm run test      # Vitest (Sync-Kern: Determinismus, Parser, Löschregeln)
npm run lint      # oxlint
```

Service Worker, Manifest und Benachrichtigungen lassen sich vollständig nur im **Produktions-Build** (`build` + `preview`) testen, da `vite dev` standardmäßig keinen Service Worker registriert.

## Erinnerungen – wichtige Einschränkung

ToDo speichert alles lokal und nutzt **keinen eigenen Server**. Die App prüft beim Start, in Intervallen während sie offen ist, und beim Zurückkehren in den Vordergrund, ob Erinnerungen fällig sind. Ist die App vollständig beendet, pausiert iOS jeden Hintergrundcode – fällige Erinnerungen werden beim nächsten Öffnen nachgeholt.

## Obsidian-Sync

ToDo hat keinen Server. Zum Abgleichen schreibt die App ihren Bestand als Markdown-Dateien in
ein **privates GitHub-Repo** – dort sind sie in Obsidian lesbar und änderbar. Daneben liegt eine
JSON-Datei mit dem kompletten Datenbestand, aus der sich ein neues Gerät einrichten lässt.

Einrichtung unter **Einstellungen → Synchronisierung**: Benutzername, Repo-Name, Branch und ein
Fine-grained Personal Access Token mit **Contents: read and write** auf genau dieses Repo.

### Nur Lesen, bis die PIN eingegeben ist

Ohne Freischaltung liest die App das Vault nur: Änderungen aus Obsidian und der Fitness-App
kommen an, geschrieben wird nichts. Eigene Änderungen bleiben lokal gespeichert und gehen erst
nach der Freischaltung beim nächsten Abgleich ins Repo. Freigeschaltet wird unter
**Einstellungen → Synchronisierung** mit der vierstelligen PIN, pro Gerät, bis „Wieder sperren“.

Die Sperre sitzt in `pushCommit` (`githubApi.ts`), der einzigen Stelle, die ins Repo schreibt.
Sie schützt vor versehentlichem Schreiben, nicht vor Angreifern: Wer den Token hat, kann auch
ohne die App schreiben. Wer echten Schutz will, gibt dem Token nur **Contents: read-only**.

### Was im Repo liegt

```
QuestDay/
  Tage/2026-08-06.md      Aufgaben, Termine und fällige Ziel-Zyklen dieses Tages
  Ziele/<titel>.md        ein Ziel je Datei, mit seinen Teilschritten
  Aufgaben.md             wiederkehrende Aufgaben als Tabelle
  Ungeplant.md            einmalige Aufgaben ohne Datum
  Kategorien.md           Kategorien mit Farbe und ID
  questday-data.json      vollständiger Datenbestand für ein neues Gerät
  Life/
    Notizen/<titel>-<id>.md  eine Notiz je Datei (beidseitig)
    Tage/2026-12-15.md       Dankbarkeit, Tagebuch, Stimmung (beidseitig) + Tracker-Zusammenfassung (nur lesend)
    life-data.json           alle Tracker-Daten, Life Wheel, Top 10, Supplements, Menschen … (beidseitig, mit Lösch-Markern)
  _Konflikte/…            gesicherte lokale Fassung, falls beide Seiten dieselbe Datei änderten
```

Alles **außerhalb** von `QuestDay/` fasst die App nie an. Auch innerhalb gelten nur Dateien als
ihre, die das passende `typ:`-Frontmatter tragen – eine eigene Notiz unter `QuestDay/Ziele/`
bleibt unberührt.

Die `^qd-…` am Zeilenende sind Obsidian-Block-IDs: Sie verknüpfen die Zeile mit dem Eintrag in der
App und sind in der Leseansicht unsichtbar. Wer eine Zeile neu schreibt, lässt sie einfach weg –
die App ergänzt sie beim nächsten Schreiben.

### Was du in Obsidian ändern darfst

| Änderung im Repo | Wirkung in der App |
|---|---|
| Haken in einer Tagesdatei setzen/entfernen | Erledigung für **dieses Datum** anlegen/entfernen |
| Titel, Uhrzeit, Ort in einer Zeile ändern | wird übernommen |
| Kategorie in der Klammer ändern | wird übernommen, **wenn** der Name in `Kategorien.md` existiert |
| neue Zeile `- [ ] Titel (Kategorie)` in einer Tagesdatei | neue einmalige Aufgabe für diesen Tag |
| Haken in `Ungeplant.md` setzen/entfernen | Aufgabe ohne Datum erledigen/wieder öffnen |
| Zeile in `Ungeplant.md` entfernen | Aufgabe wird gelöscht |
| Zeile einer **einmaligen** Aufgabe / eines Termins entfernen | Aufgabe wird gelöscht |
| Zeile einer **wiederkehrenden** Aufgabe oder eines Ziel-Zyklus entfernen | **nichts** – sie erscheint wieder |
| neue Zeile unter `## Teilschritte` | neuer Teilschritt |
| Teilschritt-Zeile entfernen | Teilschritt wird gelöscht |
| Ziel-Datei löschen oder umbenennen | **nichts** – sie wird unter ihrem Namen aus dem Ziel-Titel neu geschrieben |
| Zeile in `Aufgaben.md` / `Kategorien.md` entfernen | **nichts** |
| Zelle leeren | **nichts** – leere Zelle heißt „unverändert“, ein `-` löscht den Wert |
| Zeile ohne ID in `Kategorien.md` | neue Kategorie |
| `questday-data.json` bearbeiten | wird ignoriert (außer beim Einrichten eines neuen Geräts) |
| Notiz unter `Life/Notizen/` bearbeiten | Titel, Text, Tags, Farbe, Anheften werden übernommen |
| neue `.md`-Datei unter `Life/Notizen/` | wird zur Notiz (Titel aus `# Überschrift` oder Dateiname) |
| Notiz-Datei löschen | **nichts** – in der App löschen; die Datei verschwindet dann beim nächsten Abgleich |
| `## Dankbarkeit`, `## Tagebuch`, `stimmung:` in `Life/Tage/…` ändern | wird übernommen |
| Abschnitt `## Tracker` in `Life/Tage/…` ändern | **nichts** – wird beim nächsten Schreiben überschrieben |

**Zur Klammer:** Sie gilt nur dann als Kategorie, wenn der Name in `Kategorien.md` vorkommt.
`- [ ] Einkaufen (Milch, Brot)` behält den Klammertext also im Titel, statt eine Kategorie
„Milch, Brot“ zu erfinden. Fehlt die Klammer ganz, bleibt die Kategorie **unverändert** –
entfernt wird sie in der App oder mit einem `-` in `Aufgaben.md`.

**Warum manches nur in der App löschbar ist:** wiederkehrende Aufgaben, Ziele und Kategorien
werden von Erledigungen, Zyklen und Verweisen referenziert. Eine versehentlich gelöschte Zeile
würde sonst eine ganze Historie mitreißen. Über das Repo gelöscht wird deshalb nur, was
ausschließlich zu genau einer Tagesdatei oder einer Plan-Phase gehört.

Kann die App eine Datei nicht vollständig lesen – etwa weil Fließtext in einem verwalteten
Abschnitt steht –, **lässt sie sie komplett in Ruhe**: nichts wird übernommen, nichts gelöscht und
die Datei wird nicht überschrieben. Das Panel listet solche Dateien auf.

### Wie der Abgleich läuft

Beide Richtungen: Was in Obsidian geändert wurde, wird zuerst in die App übernommen, dann schreibt
die App ihren Stand zurück. **Bei gleichzeitiger Änderung gewinnt die Datei im Repo** – die
verdrängte lokale Fassung landet als Sicherung unter `QuestDay/_Konflikte/`.

Jeder Durchlauf prüft den gesamten Bestand, nicht nur die letzten Tage. Billig bleibt das, weil
eine einzige Anfrage alle Dateien mit ihrer Version auflistet; die App berechnet die Versionen
ihres eigenen Stands lokal und überspringt alles, was sich auf beiden Seiten nicht geändert hat.

| Fall | Anfragen | Commits |
|---|---|---|
| nichts geändert | **1** (und die zählt nicht gegen das GitHub-Limit) | **0** |
| nur lokal geändert | 5 | 1 |
| im Repo geändert | 5 + eine je geänderter Datei | 1 |

Ausgelöst wird beim App-Start, alle 15 Minuten, rund 3 Sekunden nach jeder Änderung und beim
Zurückkehren in die App. Schlägt ein Durchlauf fehl, wächst der Abstand (30 s → 1 → 2 → 5 →
15 min). Läuft die App nicht, ruht der Abgleich – aus demselben Grund wie bei den Erinnerungen:
echter Hintergrundbetrieb bräuchte einen Server.

Vergangene Tagesdateien sind **eingefroren**: Sie zeigen nur, was an diesem Tag tatsächlich
anstand oder erledigt wurde. Eine neu angelegte tägliche Aufgabe schreibt deshalb nicht die
gesamte Vergangenheit um. In die Zukunft reicht der Vorlauf zwei Wochen.

### Daten der Fitness-App (nur lesen)

Liegen im selben Repo Dateien der Fitness-App, **liest** QuestDay sie mit – geschrieben, geändert
oder gelöscht werden sie nie, die Fitness-App bleibt die Autorität.

| Typ (`typ:` im Frontmatter) | Wo es in QuestDay erscheint |
|---|---|
| `ernaehrung` (Tages-Logs) | Tracker „Ernährung“: kcal-Ring, Makros, Mahlzeiten, Coach-Auswertung, Wochenrückblick |
| `training` | Tracker „Training“: letzte Einheit, Sätze, Vergleich zur vorigen Einheit, Trainings pro Woche |
| `gewicht` | Tracker „Gewicht & KFA“: Verlauf, 7-Tage-Schnitt, Abstand zum Zielgewicht |
| `supplemente` | Tracker „Supplements“: Plan der Fitness-App zusammen mit deinen eigenen Supplements, nach Uhrzeit, abhaken (nur in QuestDay) |
| `athlet` | Profil unter „Ich“, Name in der Begrüßung, optional die Akzentfarbe der Fitness-App |
| Pläne, Rezepte, Berichte, Auswertungen, Fragebögen, Datenbanken | Notizen → Tab **Vault**: durchsuchbar, Markdown-Ansicht |

Gelesen werden alle `.md`-Dateien außerhalb von `QuestDay/`, `99-Archiv/`, `App/`, `scripts/`
und versteckten Ordnern. Pro Durchlauf lädt die App nur Dateien, deren Version sich geändert hat
(höchstens 400, der Rest folgt im nächsten Durchlauf); im Repo gelöschte Dateien verschwinden
auch aus der App. Ändert sich nichts, bleibt es bei der einen Auflistungs-Anfrage.

### Neues Gerät einrichten

Sync im neuen Gerät mit demselben Repo einrichten – ist die lokale Datenbank leer, stellt der
erste Durchlauf alles aus `questday-data.json` wieder her. Ist bereits etwas eingetragen, geht es
über **Mehr → „Aus JSON wiederherstellen“**.

## Deployment (GitHub Pages)

Der Workflow `.github/workflows/deploy.yml` baut die App bei jedem Push auf `main` und deployt sie automatisch auf GitHub Pages. Der Deploy-Pfad bleibt `/QuestDay/`, solange das Repository `questday` heißt.

## Installation auf dem iPhone

1. Öffne die App-URL in **Safari** auf dem iPhone.
2. Tippe auf das **Teilen-Symbol** in der Menüleiste.
3. Wähle **„Zum Home-Bildschirm"** und bestätige mit **„Hinzufügen"**.
