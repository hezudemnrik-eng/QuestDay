export const QUOTES: [string, string][] = [
  ['Kleine Schritte jeden Tag führen zu großen Ergebnissen.', 'Unbekannt'],
  ['Wir sind, was wir wiederholt tun.', 'Will Durant'],
  ['Der beste Zeitpunkt, einen Baum zu pflanzen, war vor 20 Jahren. Der zweitbeste ist jetzt.', 'Sprichwort'],
  ['Disziplin ist die Brücke zwischen Zielen und Erfolg.', 'Jim Rohn'],
  ['Du musst nicht großartig sein, um anzufangen – aber anfangen, um großartig zu werden.', 'Zig Ziglar'],
  ['Fortschritt, nicht Perfektion.', 'Unbekannt'],
  ['Was du heute tust, kann all deine Morgen verbessern.', 'Ralph Marston'],
  ['Motivation bringt dich in Gang. Gewohnheit bringt dich voran.', 'Jim Ryun'],
  ['Ruhe ist Teil des Trainings.', 'Unbekannt'],
  ['Sei freundlich zu dir selbst – du bist auch nur ein Mensch.', 'Unbekannt'],
  ['Konzentriere dich auf das, was du kontrollieren kannst.', 'Epiktet (frei)'],
  ['Ein Ziel ohne Plan ist nur ein Wunsch.', 'Antoine de Saint-Exupéry (zugeschr.)'],
]

export function quoteOfDay(date: string): [string, string] {
  return QUOTES[Number(date.replace(/-/g, '')) % QUOTES.length]
}
