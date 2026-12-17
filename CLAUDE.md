# QuestDay

Privater Life-Planer (Aufgaben, Ziele, Tracker, Notizen) als PWA, genutzt auf dem iPhone. In der App heißt er „ToDo“. React + TypeScript + Vite, Dexie (IndexedDB), kein eigener Server, kein Router. Der Nutzer ist Programmier-Anfänger: auf Deutsch und ohne Fachjargon erklären. Oberfläche, Kommentare und Commits sind ebenfalls auf Deutsch.

## Befehle

- `npm run check`: Lint, Typen und Tests. Muss vor jedem Commit grün sein.
- `npm run dev`: lokal unter http://localhost:5173/QuestDay/
- `npm run build`: Produktions-Build. Nur damit laufen Service Worker und Benachrichtigungen.

Ein Push auf `main` veröffentlicht die App sofort. Deshalb auf einem Branch arbeiten und per Pull Request mergen.

## Aufbau

- `src/life/`: neuer Teil (Heute, Woche, Notizen, Coaches, Tracker) mit eigener Datenbank `questday-life`
- `src/features/`, `src/views/`: Aufgaben, Ziele, Planer, Einstellungen mit Datenbank `questday`
- `src/features/obsidianSync/`: Abgleich mit dem Obsidian-Repo über GitHub, Regeln stehen in `README.md`
- `src/life/modules/registry.ts`: Tracker-Liste. Ein neuer Tracker einer vorhandenen Art braucht nur einen Eintrag hier.

## Nicht kaputt machen

- **Nutzerdaten:** Auf dem iPhone liegen echte Daten. Datenbanknamen nie ändern. Schemaänderungen nur als neue `this.version(n)` mit `upgrade`, bestehende Versionen nie bearbeiten.
- **Sync:** Gleiche Daten müssen auf jedem Gerät byte-gleiche Dateien ergeben, sonst überschreiben sich Geräte im Kreis. Im Sync-Code kein `localeCompare`, kein `Intl`, keine ungeordneten Objekte in `JSON.stringify` (siehe `canonical.ts`).
- **Schreiben in `src/life/`:** über die Funktionen in `src/life/data/lifeRepo.ts`, nicht direkt in die Datenbank. Sie stoßen den Sync an und setzen Lösch-Marker.
- **Vault:** Außerhalb von `QuestDay/` schreibt die App nie. Dateien der Fitness-App (BBCoach) werden nur gelesen.
- **Repo ist öffentlich:** keine Tokens, keine persönlichen Daten, auch nicht in Tests.

## Oberfläche

- Zuerst fürs iPhone bauen, dann für breite Fenster prüfen. Hell, dunkel und der Kartenstil `flat` müssen funktionieren.
- Farben über die CSS-Variablen in `src/styles/index.css` und `glass.css`, keine festen Farbwerte. Die Akzentfarbe ist einstellbar.
- `modern.css` wird zuletzt geladen und überschreibt ältere Ansichten. Wirkt eine Änderung nicht, zuerst dort nachsehen.
- Eingabefelder mindestens 16px, sonst zoomt Safari hinein.
