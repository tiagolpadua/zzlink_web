import { describe, it, expect } from 'vitest'
import { sanitize, isValid, toWaUrl, maskPhone, parseNational } from './phone'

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

describe('parseNational', () => {
  it('returns the digits of a number without country code', () => {
    expect(parseNational('(11) 91234-5678', '55')).toBe('11912345678')
  })

  it.each([
    ['+55 11 91234-5678', '55', '11912345678'],
    ['0055 11 91234-5678', '55', '11912345678'],
    ['5511912345678', '55', '11912345678'],
    ['55 11 3333-4444', '55', '1133334444'],
    ['+1 202 555 0123', '1', '2025550123'],
    ['+351 912 345 678', '351', '912345678'],
  ])('removes the country code from pasted %s', (input, dial, expected) => {
    expect(parseNational(input, dial)).toBe(expected)
  })

  it('keeps area code 55 (RS) when there is no country code', () => {
    expect(parseNational('(55) 99123-4567', '55')).toBe('55991234567')
  })

  it('ignores an extra digit typed after a complete area code 55 number', () => {
    expect(parseNational('(55) 99123-45678', '55', '55991234567')).toBe('55991234567')
  })

  it('handles a country code typed digit by digit', () => {
    let typed = ''
    for (const digit of '5511912345678') typed = parseNational(typed + digit, '55', typed)
    expect(typed).toBe('11912345678')
  })

  it('caps non-Brazilian numbers at 15 digits', () => {
    expect(parseNational('12345678901234567', '34')).toBe('123456789012345')
  })
})
