import { type Page } from './test'

// Lists every visible text whose contrast is below 4.5:1, as "text ratio".
// It does not read typed values, opacity, filters or disabled controls.
// Each text is compared with the worst colour behind it, including gradient stops and
// translucent layers, which axe cannot measure.
export function lowContrastTexts(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    type Color = [number, number, number, number]

    const parse = (text: string): Color[] =>
      (text.match(/rgba?\([^)]+\)/g) ?? []).map((value) => {
        const [r, g, b, a = 1] = (value.match(/[\d.]+/g) ?? []).map(Number)
        return [r, g, b, a]
      })
    const over = (top: Color, below: Color): Color => {
      const mix = (i: 0 | 1 | 2): number => top[i] * top[3] + below[i] * (1 - top[3])
      return [mix(0), mix(1), mix(2), 1]
    }
    const luminance = (color: Color): number => {
      const [r, g, b] = color.slice(0, 3).map((value) => {
        const channel = value / 255
        return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
      })
      return 0.2126 * r + 0.7152 * g + 0.0722 * b
    }
    const contrast = (a: Color, b: Color): number => {
      const [light, dark] = [luminance(a), luminance(b)].toSorted((x, y) => y - x)
      return (light + 0.05) / (dark + 0.05)
    }
    const backgrounds = (element: Element | null): Color[] => {
      if (!element) return [[255, 255, 255, 1]]
      const style = getComputedStyle(element)
      const [fill] = parse(style.backgroundColor)
      const behind =
        fill[3] === 1 ? [fill] : backgrounds(element.parentElement).map((c) => over(fill, c))
      const stops = parse(style.backgroundImage)
      return stops.length > 0 ? behind.flatMap((c) => stops.map((stop) => over(stop, c))) : behind
    }

    const low: string[] = []
    for (const element of document.querySelectorAll('body *')) {
      if (!element.checkVisibility() || element.matches(':disabled')) continue
      const isEmptyField =
        (element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement) &&
        !element.value
      const text = isEmptyField
        ? element.placeholder
        : [...element.childNodes]
            .filter((node) => node.nodeType === Node.TEXT_NODE)
            .map((node) => node.textContent?.trim())
            .join('')
      if (!/[\p{L}\d]/u.test(text)) continue
      const style = getComputedStyle(element, isEmptyField ? '::placeholder' : null)
      const [color] = parse(style.color)
      const ratio = Math.min(...backgrounds(element).map((c) => contrast(over(color, c), c)))
      if (ratio < 4.5) low.push(`${text} ${ratio.toFixed(2)}`)
    }
    return low
  })
}
