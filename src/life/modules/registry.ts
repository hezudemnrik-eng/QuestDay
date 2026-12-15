/**
 * Alle verfügbaren Tracker-Module. Jedes Modul ist reine Konfiguration – die Darstellung
 * übernimmt das Widget seiner `kind`. Neue Tracker brauchen daher nur einen Eintrag hier.
 */
export type ModuleKind =
  | 'counter'
  | 'glass'
  | 'sleep'
  | 'streak'
  | 'scale'
  | 'value'
  | 'timer'
  | 'supplements'
  | 'people'
  | 'cycle'
  | 'gratitude'
  | 'breath'
  | 'fitnessNutrition'
  | 'fitnessTraining'
  | 'fitnessWeight'
  | 'fitnessSupplements'

export interface ModuleDef {
  id: string
  title: string
  icon: string
  area: string
  kind: ModuleKind
  unit?: string
  /** Standard-Tagesziel (bei lowerIsBetter: Obergrenze). */
  goal?: number
  step?: number
  /** Zusätzliche Schnell-Buttons (z. B. +1 Flasche). */
  quick?: { label: string; value: number }[]
  lowerIsBetter?: boolean
  decimals?: number
  /** Für scale: Beschriftungen der Stufen 1–5. */
  scale?: string[]
  /** Für timer: Standarddauer in Minuten. */
  minutes?: number
  /** Vorschläge für Gewohnheiten unter dem Modul. */
  habits?: string[]
  /** Coach-Tipps. */
  tips: string[]
  defaultEnabled?: boolean
  /** Kurze Beschreibung für die Modul-Bibliothek. */
  description: string
}

const MOOD = ['😞', '😕', '😐', '🙂', '😄']

export const MODULES: ModuleDef[] = [
  // ——— Aus der Fitness-App (nur lesend aus dem Obsidian-Vault) ———
  {
    id: 'fit-nutrition', title: 'Ernährung', icon: '🍽️', area: 'food', kind: 'fitnessNutrition', unit: 'kcal',
    description: 'Aus der Fitness-App: Kalorien, Makros und Mahlzeiten des Tages (Vault: 40-Ernaehrung/Log).',
    tips: ['Protein auf 3–4 Mahlzeiten verteilen hält länger satt.', 'Ein Defizit von 300–500 kcal ist nachhaltig.'],
    defaultEnabled: true,
  },
  {
    id: 'fit-training', title: 'Training', icon: '🏋️', area: 'body', kind: 'fitnessTraining', unit: 'Sätze',
    description: 'Aus der Fitness-App: Plan, Übungen, Sätze, Gewichte (Vault: 20-Fitness/Training).',
    tips: ['Progression Übung für Übung vergleichen – nicht über das Gesamtvolumen.', 'Technik vor Gewicht.'],
    defaultEnabled: true,
  },
  {
    id: 'fit-weight', title: 'Gewicht & KFA', icon: '⚖️', area: 'body', kind: 'fitnessWeight', unit: 'kg', decimals: 1,
    description: 'Aus der Fitness-App: Gewicht, Körperfett und Maße (Vault: 20-Fitness/Gewicht.md).',
    tips: ['Wochendurchschnitte sind aussagekräftiger als einzelne Tage.'],
    defaultEnabled: true,
  },
  {
    id: 'fit-supplements', title: 'Supplement-Plan', icon: '💊', area: 'food', kind: 'fitnessSupplements',
    description: 'Aus der Fitness-App: Supplement-Plan zum Abhaken (Vault: 20-Fitness/Supplemente.md).',
    tips: ['Kreatin wirkt durch tägliche Einnahme, der Zeitpunkt ist zweitrangig.'],
    defaultEnabled: true,
  },
  // ——— Schlaf ———
  {
    id: 'sleep', title: 'Schlaf', icon: '🌙', area: 'sleep', kind: 'sleep', unit: 'h', goal: 8, decimals: 1,
    description: 'Schlafdauer mit Tacho, Bett- und Aufstehzeit, Qualität.',
    habits: ['Kein Koffein nach 14 Uhr', 'Gleiche Aufstehzeit', 'Kein Handy 30 Min vor dem Schlafen'],
    tips: ['Gleiche Aufstehzeit – auch am Wochenende – stabilisiert deinen Rhythmus.', 'Schlafzimmer kühl (16–19 °C) und dunkel halten.', 'Koffein hat eine Halbwertszeit von ~5 Stunden.', 'Morgens 10 Minuten Tageslicht helfen beim Einschlafen am Abend.'],
    defaultEnabled: true,
  },
  {
    id: 'nap', title: 'Powernap', icon: '😴', area: 'sleep', kind: 'counter', unit: 'Min', goal: 20, step: 5,
    description: 'Mittagsschlaf in Minuten.', tips: ['10–20 Minuten sind ideal, länger macht oft träge.'],
  },
  {
    id: 'screen-free-evening', title: 'Handyfreier Abend', icon: '📵', area: 'sleep', kind: 'streak',
    description: 'Tage am Stück ohne Handy im Bett.', tips: ['Lade dein Handy außerhalb des Schlafzimmers.'],
  },
  // ——— Ernährung ———
  {
    id: 'water', title: 'Essen & Wasser', icon: '💧', area: 'food', kind: 'glass', unit: 'Gläser', goal: 6, step: 1,
    quick: [{ label: '+ Glas', value: 1 }, { label: '+ Flasche 0,5 l', value: 2 }],
    description: 'Wasserglas zum Auffüllen – 1 Glas = 0,25 l.',
    habits: ['Gemüse zum Mittag', '2 Liter Wasser', 'Obst als Snack'],
    tips: ['Starte den Tag mit einem Glas Wasser.', 'Stell dir eine Flasche sichtbar auf den Schreibtisch.', 'Zu jeder Mahlzeit ein Glas Wasser.'],
    defaultEnabled: true,
  },
  {
    id: 'sugar-free', title: 'Zuckerfrei', icon: '🍬', area: 'food', kind: 'streak',
    description: 'Streak mit Medaillen (1, 3, 7, 14, 30 … Tage).',
    tips: ['Heißhunger hält meist nur 15–20 Minuten an.', 'Lies Etiketten – Zucker versteckt sich oft.'],
    defaultEnabled: true,
  },
  {
    id: 'veggies', title: 'Obst & Gemüse', icon: '🥦', area: 'food', kind: 'counter', unit: 'Portionen', goal: 5, step: 1,
    description: '„5 am Tag" zählen.', tips: ['Eine Portion ist etwa eine Handvoll.'],
  },
  {
    id: 'protein', title: 'Protein', icon: '🥚', area: 'food', kind: 'counter', unit: 'g', goal: 100, step: 10,
    quick: [{ label: '+25 g', value: 25 }], description: 'Eiweiß in Gramm.', tips: ['Verteile Protein über alle Mahlzeiten.'],
  },
  {
    id: 'calories', title: 'Kalorien', icon: '🔥', area: 'food', kind: 'counter', unit: 'kcal', goal: 2200, step: 100,
    quick: [{ label: '+500', value: 500 }], lowerIsBetter: true, description: 'Kalorien mit Tageslimit.',
    tips: ['Getränke werden beim Zählen oft vergessen.'],
  },
  {
    id: 'coffee', title: 'Kaffee', icon: '☕', area: 'food', kind: 'counter', unit: 'Tassen', goal: 3, step: 1, lowerIsBetter: true,
    description: 'Tassen pro Tag mit Obergrenze.', tips: ['Nach 14 Uhr lieber koffeinfrei.'],
  },
  {
    id: 'alcohol-free', title: 'Alkoholfrei', icon: '🍷', area: 'food', kind: 'streak',
    description: 'Tage ohne Alkohol.', tips: ['Alkoholfreie Alternativen bereitstellen hilft sozial enorm.'],
  },
  {
    id: 'fasting', title: 'Intervallfasten', icon: '⏳', area: 'food', kind: 'timer', minutes: 16 * 60,
    description: 'Fastenfenster mit Timer (Standard 16 h).', tips: ['Wasser, Tee und schwarzer Kaffee sind erlaubt.'],
  },
  {
    id: 'cooked', title: 'Selbst gekocht', icon: '🍳', area: 'food', kind: 'counter', unit: 'Mahlzeiten', goal: 1, step: 1,
    description: 'Selbst gekochte Mahlzeiten.', tips: ['Meal-Prep am Sonntag spart unter der Woche Zeit.'],
  },
  {
    id: 'supplements', title: 'Supplements', icon: '💊', area: 'food', kind: 'supplements',
    description: 'Vitamine & Medikamente mit Uhrzeit abhaken.',
    tips: ['Vitamin D am besten mit einer fetthaltigen Mahlzeit.', 'Magnesium abends kann beim Entspannen helfen.'],
    defaultEnabled: true,
  },
  // ——— Körper ———
  {
    id: 'steps', title: 'Schritte', icon: '👟', area: 'body', kind: 'counter', unit: 'Schritte', goal: 8000, step: 500,
    quick: [{ label: '+1.000', value: 1000 }], description: 'Schritte mit Tagesziel.',
    habits: ['Kurzes Workout', 'Treppe statt Aufzug'], tips: ['Telefonate im Gehen führen.', 'Nach dem Essen 10 Minuten spazieren.'],
    defaultEnabled: true,
  },
  {
    id: 'workout', title: 'Training', icon: '🏋️', area: 'body', kind: 'counter', unit: 'Min', goal: 30, step: 5,
    quick: [{ label: '+15', value: 15 }], description: 'Trainingsminuten.', tips: ['Leg deine Sportsachen am Vorabend bereit.'],
    defaultEnabled: true,
  },
  {
    id: 'pushups', title: 'Liegestütze', icon: '💪', area: 'body', kind: 'counter', unit: 'Wdh.', goal: 50, step: 5,
    description: 'Wiederholungen pro Tag.', tips: ['Lieber mehrere kleine Sätze über den Tag verteilt.'],
  },
  {
    id: 'stretch', title: 'Dehnen', icon: '🤸', area: 'body', kind: 'counter', unit: 'Min', goal: 10, step: 5,
    description: 'Mobility & Dehnen.', tips: ['Nach dem Aufstehen 5 Minuten dehnen weckt den Körper.'],
  },
  {
    id: 'outdoor', title: 'Zeit draußen', icon: '🌳', area: 'body', kind: 'counter', unit: 'Min', goal: 30, step: 10,
    description: 'Frische Luft & Tageslicht.', tips: ['Morgenlicht wirkt am stärksten auf deine innere Uhr.'],
  },
  {
    id: 'weight', title: 'Gewicht', icon: '⚖️', area: 'body', kind: 'value', unit: 'kg', decimals: 1, step: 0.1,
    description: 'Gewichtsverlauf (letzter Wert zählt).', tips: ['Immer zur gleichen Zeit wiegen – morgens nach dem Aufstehen.'],
  },
  {
    id: 'resting-hr', title: 'Ruhepuls', icon: '❤️', area: 'body', kind: 'value', unit: 'bpm', step: 1,
    description: 'Ruhepuls am Morgen.', tips: ['Ein dauerhaft erhöhter Ruhepuls kann auf Stress hindeuten.'],
  },
  {
    id: 'cycle', title: 'Zyklus', icon: '🌸', area: 'body', kind: 'cycle',
    description: 'Periode eintragen, nächsten Start vorhersagen.', tips: ['Ein Zyklus zwischen 21 und 35 Tagen gilt als normal.'],
  },
  {
    id: 'skincare', title: 'Hautpflege', icon: '🧴', area: 'body', kind: 'counter', unit: 'Routinen', goal: 2, step: 1,
    description: 'Morgen- & Abendroutine.', tips: ['Sonnenschutz ist die beste Anti-Aging-Pflege.'],
  },
  // ——— Geist ———
  {
    id: 'mood', title: 'Stimmung', icon: '🙂', area: 'mind', kind: 'scale', scale: MOOD,
    description: 'Stimmung 1–5 tracken.', tips: ['Schreib dazu, was deine Stimmung beeinflusst hat.'], defaultEnabled: true,
  },
  {
    id: 'energy', title: 'Energie', icon: '⚡', area: 'mind', kind: 'scale', scale: ['🪫', '😪', '😐', '🔋', '⚡'],
    description: 'Energielevel 1–5.', tips: ['Achte darauf, welche Mahlzeiten dich müde machen.'],
  },
  {
    id: 'stress', title: 'Stress', icon: '🌪️', area: 'mind', kind: 'scale', scale: ['😌', '🙂', '😐', '😣', '🤯'], lowerIsBetter: true,
    description: 'Stresslevel 1–5 (niedriger ist besser).', tips: ['Drei tiefe Atemzüge senken akuten Stress spürbar.'],
  },
  {
    id: 'meditation', title: 'Meditation', icon: '🧘', area: 'mind', kind: 'timer', minutes: 10,
    description: 'Meditations-Timer.', tips: ['Schon 5 Minuten täglich wirken – Regelmäßigkeit schlägt Dauer.'], defaultEnabled: true,
  },
  {
    id: 'breathing', title: 'Atemübung', icon: '🌬️', area: 'mind', kind: 'breath',
    description: 'Geführte 4-7-8- bzw. Box-Atmung.', tips: ['Langes Ausatmen aktiviert den Parasympathikus.'],
  },
  {
    id: 'gratitude', title: 'Dankbarkeit', icon: '🙏', area: 'mind', kind: 'gratitude',
    description: 'Drei Dinge, für die du heute dankbar bist.', tips: ['Sei konkret: „Der Kaffee mit Lea" statt „Freunde".'], defaultEnabled: true,
  },
  {
    id: 'no-social', title: 'Social-Media-Pause', icon: '📱', area: 'mind', kind: 'streak',
    description: 'Tage ohne Social Media.', tips: ['Apps vom Homescreen entfernen senkt die Nutzung deutlich.'],
  },
  {
    id: 'screen-time', title: 'Bildschirmzeit', icon: '🖥️', area: 'mind', kind: 'counter', unit: 'h', goal: 3, step: 0.5, decimals: 1, lowerIsBetter: true,
    description: 'Freizeit-Bildschirmzeit mit Limit.', tips: ['Graustufen-Modus macht das Handy langweiliger.'],
  },
  {
    id: 'journal', title: 'Tagebuch', icon: '📓', area: 'mind', kind: 'counter', unit: 'Einträge', goal: 1, step: 1,
    description: 'Tagebuch-Einträge (Text unter Notizen).', tips: ['Ein Satz pro Tag reicht für den Anfang.'],
  },
  {
    id: 'no-smoking', title: 'Rauchfrei', icon: '🚭', area: 'body', kind: 'streak',
    description: 'Rauchfreie Tage.', tips: ['Nach 72 Stunden ist das Nikotin aus dem Körper.'],
  },
  // ——— Wachstum ———
  {
    id: 'reading', title: 'Lesen', icon: '📖', area: 'growth', kind: 'counter', unit: 'Seiten', goal: 20, step: 1,
    description: 'Seiten pro Tag – Halten zum Beschleunigen.', tips: ['Leg das Buch dorthin, wo sonst das Handy liegt.'], defaultEnabled: true,
  },
  {
    id: 'language', title: 'Sprache lernen', icon: '🗣️', area: 'growth', kind: 'counter', unit: 'Min', goal: 15, step: 5,
    description: 'Lernminuten.', tips: ['Kleine tägliche Einheiten schlagen lange Sessions.'],
  },
  {
    id: 'instrument', title: 'Instrument', icon: '🎸', area: 'growth', kind: 'counter', unit: 'Min', goal: 20, step: 5,
    description: 'Üben am Instrument.', tips: ['Lass das Instrument sichtbar stehen statt im Koffer.'],
  },
  {
    id: 'creative', title: 'Kreativzeit', icon: '🎨', area: 'growth', kind: 'counter', unit: 'Min', goal: 20, step: 5,
    description: 'Malen, Schreiben, Basteln.', tips: ['Plane kreative Zeit wie einen Termin ein.'],
  },
  {
    id: 'podcast', title: 'Lernen & Podcasts', icon: '🎧', area: 'growth', kind: 'counter', unit: 'Min', goal: 20, step: 10,
    description: 'Lern-Audio & Kurse.', tips: ['Notiere eine Erkenntnis pro Folge.'],
  },
  // ——— Arbeit ———
  {
    id: 'focus', title: 'Fokus-Sessions', icon: '🎯', area: 'work', kind: 'timer', minutes: 25,
    description: 'Pomodoro-Timer (25 Min).', tips: ['Nach 4 Pomodoros eine längere Pause von 15–30 Minuten.'], defaultEnabled: true,
  },
  {
    id: 'deep-work', title: 'Deep Work', icon: '🧠', area: 'work', kind: 'counter', unit: 'h', goal: 3, step: 0.5, decimals: 1,
    description: 'Stunden konzentrierter Arbeit.', tips: ['Benachrichtigungen während Deep Work komplett aus.'],
  },
  {
    id: 'inbox-zero', title: 'Inbox Zero', icon: '📥', area: 'work', kind: 'streak',
    description: 'Tage mit leerem Posteingang.', tips: ['E-Mails nur zu festen Zeiten bearbeiten.'],
  },
  // ——— Finanzen ———
  {
    id: 'savings', title: 'Sparen', icon: '🐷', area: 'money', kind: 'counter', unit: '€', goal: 10, step: 1,
    quick: [{ label: '+10 €', value: 10 }], description: 'Gesparter Betrag pro Tag.', tips: ['Automatischer Dauerauftrag am Gehaltstag.'],
  },
  {
    id: 'spending', title: 'Ausgaben', icon: '🧾', area: 'money', kind: 'counter', unit: '€', goal: 30, step: 5, lowerIsBetter: true,
    quick: [{ label: '+20 €', value: 20 }], description: 'Ausgaben mit Tagesbudget.', tips: ['Bei Spontankäufen eine 24-Stunden-Regel einführen.'],
  },
  {
    id: 'no-spend', title: 'No-Spend-Days', icon: '🚫', area: 'money', kind: 'streak',
    description: 'Tage ohne unnötige Ausgaben.', tips: ['Plane No-Spend-Tage bewusst unter der Woche.'],
  },
  // ——— Beziehungen ———
  {
    id: 'people', title: 'Menschen, die ich liebe', icon: '💞', area: 'love', kind: 'people',
    description: 'Kontakt-Rhythmus & Geburtstage.', habits: ['Jemanden anrufen, den ich liebe', 'Qualitätszeit'],
    tips: ['Eine kurze Sprachnachricht zählt auch.', 'Trag Geburtstage ein, dann erinnert dich die App.'], defaultEnabled: true,
  },
  {
    id: 'kindness', title: 'Gute Taten', icon: '🤝', area: 'love', kind: 'counter', unit: 'Taten', goal: 1, step: 1,
    description: 'Kleine Gesten der Freundlichkeit.', tips: ['Ein ehrliches Kompliment kostet nichts.'],
  },
  {
    id: 'household', title: 'Haushalt', icon: '🧹', area: 'work', kind: 'counter', unit: 'Min', goal: 20, step: 5,
    description: 'Haushaltsminuten.', tips: ['Die 2-Minuten-Regel: Was sofort geht, sofort erledigen.'],
  },
]

export function moduleById(id: string): ModuleDef | undefined {
  return MODULES.find((m) => m.id === id)
}

/** Medaillenstufen für Streaks in Tagen. */
export const MEDAL_STEPS = [1, 3, 7, 14, 30, 60, 100, 180, 365]
