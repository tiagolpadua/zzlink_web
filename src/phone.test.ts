import { describe, it, expect } from 'vitest'
import { sanitize, isValid, toWaUrl, maskPhone, parsePhoneInput, parseWaUrl } from './phone'

describe('sanitize', () => {
  it('removes non-digit characters', () => {
    expect(sanitize('(11) 99999-9999')).toBe('11999999999')
  })

  it('returns only digits from a clean number', () => {
    expect(sanitize('11999999999')).toBe('11999999999')
  })

  it('handles an empty string', () => {
    expect(sanitize('')).toBe('')
  })
})

describe('isValid', () => {
  it('accepts a valid 11-digit number', () => {
    expect(isValid('11999999999')).toBe(true)
  })

  it('accepts a number with formatting characters', () => {
    expect(isValid('(11) 99999-9999')).toBe(true)
  })

  it('accepts a number that already has the country code (13 digits)', () => {
    expect(isValid('5511999999999')).toBe(true)
  })

  it('rejects a number with fewer than 10 digits', () => {
    expect(isValid('123456789')).toBe(false)
  })

  it('rejects an empty string', () => {
    expect(isValid('')).toBe(false)
  })
})

describe('maskPhone', () => {
  it('formats a mobile number (11 digits)', () => {
    expect(maskPhone('11999999999')).toBe('(11) 99999-9999')
  })

  it('formats a landline number (10 digits)', () => {
    expect(maskPhone('1133334444')).toBe('(11) 3333-4444')
  })

  it('applies mask progressively while typing', () => {
    expect(maskPhone('1')).toBe('(1')
    expect(maskPhone('11')).toBe('(11')
    expect(maskPhone('119')).toBe('(11) 9')
    expect(maskPhone('11999')).toBe('(11) 999')
    expect(maskPhone('119999')).toBe('(11) 9999')
    expect(maskPhone('1199999')).toBe('(11) 9999-9')
    expect(maskPhone('11999999999')).toBe('(11) 99999-9999')
  })

  it('strips non-digits from input', () => {
    expect(maskPhone('(11) 99999-9999')).toBe('(11) 99999-9999')
  })

  it('caps at 11 digits', () => {
    expect(maskPhone('119999999991234')).toBe('(11) 99999-9999')
  })

  it('returns empty string for empty input', () => {
    expect(maskPhone('')).toBe('')
  })
})

describe('toWaUrl', () => {
  it.each([
    ['BR', '5511912345678'],
    ['US', '12025550123'],
    ['PT', '351912345678'],
  ])('keeps the %s country code untouched', (_country, full) => {
    expect(toWaUrl(full)).toBe(`https://wa.me/${full}`)
  })

  it('strips formatting before building the URL', () => {
    expect(toWaUrl('+55 (11) 99999-9999')).toBe('https://wa.me/5511999999999')
  })

  it('appends the encoded message', () => {
    expect(toWaUrl('12025550123', ' Olá & oi ')).toBe(
      'https://wa.me/12025550123?text=Ol%C3%A1%20%26%20oi',
    )
  })
})

describe('parseWaUrl', () => {
  it.each(['', 'Olá! Tudo bem?', 'a&b=c+d 100% 😀\nfim', '?text=x'])('reads back %j', (message) => {
    expect(parseWaUrl(toWaUrl('5511912345678', message))).toEqual({
      number: '5511912345678',
      message,
    })
  })

  it.each(['', 'abc', 'https://wa.me/', 'https://wa.me/5511912345678?text=%'])(
    'does not break with %j',
    (link) => {
      expect(parseWaUrl(link).message).toBe('')
    },
  )
})

const DIALS = ['55', '1', '351', '54', '52', '34', '57', '44']

describe('parsePhoneInput', () => {
  it.each([
    ['+55 11 91234-5678', '55', '11912345678'],
    ['+1 202 555 0123', '1', '2025550123'],
    ['+351 912 345 678', '351', '912345678'],
    ['+54 9 11 1234-5678', '54', '91112345678'],
    ['+52 55 1234 5678', '52', '5512345678'],
    ['+34 612 345 678', '34', '612345678'],
    ['+57 300 123 4567', '57', '3001234567'],
    ['+44 7400 123456', '44', '7400123456'],
    ['001 202 555 0123', '1', '2025550123'],
    ['(00) 1', '1', ''], // "001" digitado com a máscara BR
    ['\u{202A}+1 202 555 0123\u{202C}', '1', '2025550123'],
    ['tel:+12025550123', '1', '2025550123'],
    ['+55 (011) 91234-5678', '55', '11912345678'],
  ])('detects the country of %s', (input, dial, digits) => {
    expect(parsePhoneInput(input, '55', DIALS)).toEqual({ kind: 'national', dial, digits })
  })

  it.each(['+', '+3', '+35', '00', '+4'])('waits for the rest of %s', (text) => {
    expect(parsePhoneInput(text, '55', DIALS)).toEqual({ kind: 'incomplete', text })
  })

  it('reports a country code outside the list', () => {
    const text = '+49 1512 3456789'
    expect(parsePhoneInput(text, '55', DIALS)).toEqual({ kind: 'unknown', text })
  })

  it('never truncates a number that has a country code', () => {
    const text = '+55 11 91234-5678 / 11 98765-4321'
    expect(parsePhoneInput(text, '55', DIALS)).toEqual({ kind: 'tooLong', text })
  })

  it('uses the selected country when there is no prefix', () => {
    expect(parsePhoneInput('912 345 678', '351', DIALS)).toEqual({
      kind: 'national',
      dial: '351',
      digits: '912345678',
    })
  })

  it.each([
    ['(11) 91234-5678', '11912345678'],
    ['5511912345678', '11912345678'],
    ['55 11 3333-4444', '1133334444'],
    ['011 91234-5678', '11912345678'],
    ['0 55 11 91234-5678', '11912345678'],
    ['(55) 99123-4567', '55991234567'], // area code 55 (RS), not the country code
    ['0', '0'],
  ])('reads %s with Brazil selected', (input, digits) => {
    expect(parsePhoneInput(input, '55', DIALS)).toEqual({ kind: 'national', dial: '55', digits })
  })

  it('handles the country code typed digit by digit without +', () => {
    let typed = ''
    for (const digit of '5511912345678') {
      const parsed = parsePhoneInput(typed + digit, '55', DIALS)
      typed = parsed.kind === 'national' ? parsed.digits : parsed.text
    }
    expect(typed).toBe('11912345678')
  })

  it.each([
    ['+44 (0)7400 123456', '44', '7400123456'],
    ['\u{FF0B}1 202 555 0123', '1', '2025550123'],
  ])('reads the common notation %s', (input, dial, digits) => {
    expect(parsePhoneInput(input, '55', DIALS)).toEqual({ kind: 'national', dial, digits })
  })

  it.each([
    ['11912345678 9', '55'],
    ['11 91234-5678 / 21 98765-4321', '55'],
    ['351912345678', '55'],
    ['015 11 91234-5678', '55'],
    ['(55) 99123-45678', '55'],
    ['+34 612 345 678 / 612 345', '55'],
    ['12345678901234', '34'],
  ])('refuses %s instead of cutting it', (text, dial) => {
    expect(parsePhoneInput(text, dial, DIALS)).toEqual({ kind: 'tooLong', text })
  })

  it.each([
    'Casa 2: +351 912 345 678',
    '11+1 202 555 0123',
    '(11) 91234-5678+1 202 555 0123',
    '+55 11 3333-4444 r. 5',
    '+1 202 555 0123 ext. 45',
  ])('refuses %s, where it is unclear which digits are the number', (text) => {
    expect(parsePhoneInput(text, '55', DIALS)).toEqual({ kind: 'invalid', text })
  })
})
