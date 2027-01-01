const BRAZIL_CODE = '55'
const MIN_DIGITS = 10
const MAX_DIGITS = 20
const BR_MAX_DIGITS = 11
const MAX_INTERNATIONAL_DIGITS = 15

export function sanitize(phone: string): string {
  return phone.replaceAll(/\D/g, '')
}

export function isValid(phone: string): boolean {
  const d = sanitize(phone).length
  return d >= MIN_DIGITS && d <= MAX_DIGITS
}

export type PhoneInput =
  | { kind: 'national'; dial: string; digits: string }
  | { kind: 'incomplete' | 'unknown' | 'tooLong' | 'invalid'; text: string }

function maxNationalDigits(dial: string): number {
  return dial === BRAZIL_CODE ? BR_MAX_DIGITS : MAX_INTERNATIONAL_DIGITS - dial.length
}

// Numbers are often written with a zero that is not dialled from abroad: 011 91234-5678,
// +44 (0)7400 123456. No country in the list has national numbers that start with 0.
// A lone 0 stays, so that the 00 international prefix can still be typed.
function dropTrunkZero(digits: string): string {
  return digits.replace(/^0(?=[1-9])/, '')
}

// A + after a digit, or digits after a word: "Casa 2: +351…", "3333-4444 r. 5"
const UNCLEAR = /\d.*\+|\d.*\p{L}.*\d/su

// 55 is also an area code (RS). With 12 digits, 55 9… may be one of its mobiles with
// a digit too many, so it is not taken for the country code.
const BRAZIL_WITH_CODE = /^55(?!9\d{9}$)0?\d{10,11}$/

// Whether the text starts with an international prefix, + or 00.
export function isInternational(input: string): boolean {
  return /^[^\d+]*\+/.test(input.normalize('NFKC')) || sanitize(input).startsWith('00')
}

// Reads what was typed or pasted, switching country when there is an international prefix.
// `dial` is the selected country; `dials` are all the available ones.
// Digits are never cut to fit: a shortened number would lead to someone else.
export function parsePhoneInput(input: string, dial: string, dials: readonly string[]): PhoneInput {
  const text = input.normalize('NFKC')
  if (UNCLEAR.test(text)) return { kind: 'invalid', text: input }

  let digits = sanitize(text)
  let country = dial

  if (isInternational(text)) {
    digits = digits.replace(/^00/, '')
    const match = dials.find((d) => digits.startsWith(d))
    if (match === undefined) {
      const isPartial = dials.some((d) => d.startsWith(digits))
      return { kind: isPartial ? 'incomplete' : 'unknown', text: input }
    }
    country = match
    digits = digits.slice(match.length)
  } else if (dial === BRAZIL_CODE) {
    digits = dropTrunkZero(digits)
    if (BRAZIL_WITH_CODE.test(digits)) digits = digits.slice(BRAZIL_CODE.length)
  }

  digits = dropTrunkZero(digits)
  return digits.length > maxNationalDigits(country)
    ? { kind: 'tooLong', text: input }
    : { kind: 'national', dial: country, digits }
}

// Expects the full international number: the country code is never guessed.
export function toWaUrl(fullNumber: string, message?: string): string {
  const base = `https://wa.me/${sanitize(fullNumber)}`
  return message?.trim() ? `${base}?text=${encodeURIComponent(message.trim())}` : base
}

// The reverse of toWaUrl. A saved link may be damaged: what cannot be read comes back empty.
export function parseWaUrl(link: string): { number: string; message: string } {
  const [address, ...rest] = link.split('?text=')
  const number = sanitize(address)
  try {
    return { number, message: decodeURIComponent(rest.join('?text=')) }
  } catch {
    return { number, message: '' }
  }
}

// Applies BR phone mask: (XX) XXXXX-XXXX for mobile (11 digits), (XX) XXXX-XXXX for landline.
export function maskPhone(raw: string): string {
  const d = sanitize(raw).slice(0, 11)
  if (d.length === 0) return ''
  if (d.length <= 2) return d.replace(/^(\d{0,2})/, '($1')
  if (d.length <= 6) return d.replace(/^(\d{2})(\d+)/, '($1) $2')
  if (d.length <= 10) return d.replace(/^(\d{2})(\d{4})(\d+)/, '($1) $2-$3')
  return d.replace(/^(\d{2})(\d{5})(\d{4})/, '($1) $2-$3')
}

// Groups digits in sets of 3 for non-BR countries (e.g. "123 456 789").
export function maskPhoneGeneric(raw: string): string {
  const d = sanitize(raw).slice(0, 15)
  return d.replaceAll(/(\d{3})(?=\d)/g, '$1 ').trim()
}
