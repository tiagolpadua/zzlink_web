const BRAZIL_CODE = '55'
const MIN_DIGITS = 10
const MAX_DIGITS = 20
const BR_MAX_DIGITS = 11
const MAX_NATIONAL_DIGITS = 15

export function sanitize(phone: string): string {
  return phone.replaceAll(/\D/g, '')
}

export function isValid(phone: string): boolean {
  const d = sanitize(phone).length
  return d >= MIN_DIGITS && d <= MAX_DIGITS
}

export type PhoneInput =
  | { kind: 'national'; dial: string; digits: string }
  | { kind: 'incomplete' | 'unknown' | 'tooLong'; text: string }

function maxNationalDigits(dial: string): number {
  return dial === BRAZIL_CODE ? BR_MAX_DIGITS : MAX_NATIONAL_DIGITS
}

// Brazilian numbers are often written with a zero before the area code: 011 91234-5678.
// A lone 0 stays, so that the 00 international prefix can still be typed.
function dropTrunkZero(digits: string, dial: string): string {
  return dial === BRAZIL_CODE ? digits.replace(/^0(?=[1-9])/, '') : digits
}

// Returns the national digits of what was typed or pasted, without the country code.
// `previous` is the field's value before this input; it tells typing apart from pasting.
export function parseNational(input: string, dial: string, previous = ''): string {
  const max = maxNationalDigits(dial)
  let digits = sanitize(input)

  if (/^\s*(?:\+|00)/.test(input)) {
    digits = digits.replace(/^00/, '')
    if (digits.startsWith(dial)) digits = digits.slice(dial.length)
  } else if (dial === BRAZIL_CODE && digits.length > max && digits.startsWith(BRAZIL_CODE)) {
    // 55 is also an area code (RS): an extra digit after a complete 55 mobile is just overflow.
    const isOverflow = digits.length === max + 1 && /^559\d{8}$/.test(previous)
    if (!isOverflow) digits = digits.slice(BRAZIL_CODE.length)
  }

  return dropTrunkZero(digits, dial).slice(0, max)
}

// Reads what was typed or pasted, switching country when it starts with + or 00.
// `dial` is the selected country; `dials` are all the available ones.
// A number with a country code is never truncated: it would lead to someone else.
export function parsePhoneInput(
  input: string,
  dial: string,
  dials: readonly string[],
  previous = '',
): PhoneInput {
  let digits = sanitize(input)

  // The + may come after invisible characters or "tel:", but always before any digit.
  if (!/^[^\d+]*\+/.test(input)) {
    if (!digits.startsWith('00')) {
      return { kind: 'national', dial, digits: parseNational(input, dial, previous) }
    }
    digits = digits.slice(2)
  }

  const match = dials.find((d) => digits.startsWith(d))
  if (match === undefined) {
    const isPartial = dials.some((d) => d.startsWith(digits))
    return { kind: isPartial ? 'incomplete' : 'unknown', text: input }
  }

  const national = dropTrunkZero(digits.slice(match.length), match)
  return national.length > maxNationalDigits(match)
    ? { kind: 'tooLong', text: input }
    : { kind: 'national', dial: match, digits: national }
}

// Expects the full international number: the country code is never guessed.
export function toWaUrl(fullNumber: string, message?: string): string {
  const base = `https://wa.me/${sanitize(fullNumber)}`
  return message?.trim() ? `${base}?text=${encodeURIComponent(message.trim())}` : base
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
