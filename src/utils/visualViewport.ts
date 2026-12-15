/**
 * Hält `--vv-height` und `--vv-top` auf der sichtbaren Fensterfläche.
 *
 * iOS verkleinert bei offener Tastatur nicht das Layout-Fenster, sondern legt die Tastatur
 * darüber – auch `dvh` rechnet sie nicht heraus. Ein unten angedocktes Sheet läge mit seinem
 * Speichern-Knopf dann unter der Tastatur. Mit diesen Variablen sitzen Sheets immer über ihr.
 */
export function trackVisualViewport(): void {
  const vv = window.visualViewport
  if (!vv) return
  const root = document.documentElement
  let frame = 0
  const sync = () => {
    cancelAnimationFrame(frame)
    frame = requestAnimationFrame(() => {
      root.style.setProperty('--vv-height', `${Math.round(vv.height)}px`)
      root.style.setProperty('--vv-top', `${Math.round(vv.offsetTop)}px`)
    })
  }
  vv.addEventListener('resize', sync)
  vv.addEventListener('scroll', sync)
  sync()
}
