import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { clearQr, downloadQr, renderQr } from './qr'
import { createZzlink, type ZZLinkData } from './zzlink'

vi.mock('./qr', () => ({
  renderQr: vi.fn(() => Promise.resolve()),
  clearQr: vi.fn(),
  downloadQr: vi.fn(),
}))

const INCOMPLETE = 'Número incompleto. Confira o DDD e o número.'
const KEY = 'zzlink_history'

interface FakeButton {
  focus: ReturnType<typeof vi.fn>
}

const button = (): FakeButton => ({ focus: vi.fn() })

interface FakeTarget extends FakeButton {
  scrollIntoView: ReturnType<typeof vi.fn>
}

const target = (): FakeTarget => ({ focus: vi.fn(), scrollIntoView: vi.fn() })

// The page around the component: new for each test.
interface FakePage {
  store: Map<string, string>
  watchers: Map<string, (value: unknown) => void>
  pressKey: (event: { key: string }) => void
  options: FakeButton[]
  removeButtons: FakeButton[]
  trigger: FakeButton
  historyTitle: FakeButton
  result: FakeTarget
  phone: FakeTarget
  generate: FakeButton
  writeText: ReturnType<typeof vi.fn>
  readText: ReturnType<typeof vi.fn>
  open: ReturnType<typeof vi.fn>
  hasMouse: boolean
  activeElement: unknown
}

const newPage = (): FakePage => ({
  store: new Map(),
  watchers: new Map(),
  pressKey: vi.fn(),
  options: Array.from({ length: 8 }, button),
  removeButtons: [],
  trigger: button(),
  historyTitle: button(),
  result: target(),
  phone: target(),
  generate: button(),
  writeText: vi.fn(() => Promise.resolve()),
  readText: vi.fn(() => Promise.resolve('')),
  open: vi.fn(),
  hasMouse: false,
  activeElement: null,
})
const page = newPage()

// Only what the component uses from Alpine and from the browser. The real ones are in e2e/.
function start(): ZZLinkData {
  const app = Object.assign(createZzlink(), {
    $watch: (prop: string, callback: (value: unknown) => void) => {
      page.watchers.set(prop, callback)
    },
    $nextTick: (callback: () => void) => {
      callback()
      return Promise.resolve()
    },
  })
  app.init()
  return app
}

function type(app: ZZLinkData, value: string, caret = value.length): { value: string; at: number } {
  const input = {
    value,
    selectionEnd: caret,
    setSelectionRange: (from: number) => {
      input.selectionEnd = from
    },
  }
  app.onPhoneInput({ target: input } as unknown as Event)
  return { value: input.value, at: input.selectionEnd }
}

function setQrOpen(app: ZZLinkData, isOpen: boolean): void {
  if (isOpen) app.openQr()
  else app.closeQr()
  page.watchers.get('showQr')?.(app.showQr)
}

const press = (app: ZZLinkData, key: string, from: number): ReturnType<typeof vi.fn> => {
  const preventDefault = vi.fn()
  app.onCountryKey({ key, target: page.options[from], preventDefault } as unknown as KeyboardEvent)
  return preventDefault
}

const withLink = (): ZZLinkData => {
  const app = start()
  type(app, '11912345678')
  app.generate()
  return app
}

const copied = (text: string): void => {
  page.readText.mockResolvedValue(text)
}

const settle = (): Promise<unknown> => vi.advanceTimersByTimeAsync(0)

beforeEach(() => {
  vi.useFakeTimers({ now: new Date(2027, 0, 1, 12) })
  vi.clearAllMocks()
  Object.assign(page, newPage())
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => page.store.get(key) ?? null,
    setItem: (key: string, value: string) => page.store.set(key, value),
  })
  vi.stubGlobal('document', {
    body: null,
    get activeElement() {
      return page.activeElement
    },
    querySelector: (selector: string) =>
      ({
        '#country-trigger': page.trigger,
        '#history-title': page.historyTitle,
        '#result': page.result,
        '#phone': page.phone,
        '#generate': page.generate,
      })[selector],
    querySelectorAll: (selector: string) =>
      selector === '.zz-dropdown-item' ? page.options : page.removeButtons,
    addEventListener: (_: string, listener: typeof page.pressKey) => {
      page.pressKey = listener
    },
  })
  vi.stubGlobal('navigator', {
    clipboard: { writeText: page.writeText, readText: page.readText },
  })
  vi.stubGlobal('window', {
    open: page.open,
    matchMedia: () => ({ matches: page.hasMouse }),
  })
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('the focus at the start', () => {
  it('goes to the phone when there is a mouse', () => {
    page.hasMouse = true
    start()
    expect(page.phone.focus).toHaveBeenCalledWith({ preventScroll: true })
  })

  it('stays away on touch screens, where the keyboard would cover the page', () => {
    start()
    expect(page.phone.focus).not.toHaveBeenCalled()
  })

  it('stays where the user has already put it', () => {
    page.hasMouse = true
    page.activeElement = page.trigger
    start()
    expect(page.phone.focus).not.toHaveBeenCalled()
  })
})

describe('the paste button', () => {
  it('fills in the number and leaves the link to the user', async () => {
    copied('(11) 91234-5678')
    const app = start()
    app.message = 'Oi'
    await app.pastePhone()
    expect(app).toMatchObject({ rawPhone: '11912345678', message: 'Oi', result: null, history: [] })
    expect(page.generate.focus).toHaveBeenCalledOnce()
    expect(page.phone.focus).not.toHaveBeenCalled()
  })

  it('switches country when the number brings its code', async () => {
    copied('+351 912345678')
    const app = start()
    await app.pastePhone()
    expect(app.selectedCountry().code).toBe('PT')
    expect(app.rawPhone).toBe('912345678')
  })

  it('reads full-width digits', async () => {
    copied('１１９１２３４５６７８')
    const app = start()
    await app.pastePhone()
    expect(app.rawPhone).toBe('11912345678')
  })

  it('keeps and explains a number it cannot use', async () => {
    copied('+999 123')
    const app = start()
    await app.pastePhone()
    expect(app).toMatchObject({
      pendingText: '+999 123',
      error: 'Código de país não disponível.',
    })
  })

  it.each(['', 'Oi, tudo bem?'])('warns when there is no number in "%s"', async (text) => {
    copied(text)
    const app = start()
    await app.pastePhone()
    expect(app).toMatchObject({
      rawPhone: '',
      pendingText: '',
      toast: 'Nenhum número para colar.',
      toastType: 'error',
    })
    expect(page.generate.focus).not.toHaveBeenCalled()
  })

  it('warns when the browser refuses', async () => {
    page.readText.mockRejectedValue(new Error('denied'))
    const app = start()
    await app.pastePhone()
    expect(app).toMatchObject({
      toast: 'Não foi possível colar. Cole direto no campo.',
      toastType: 'error',
    })
  })

  it('does not warn about a refusal when the number was typed meanwhile', async () => {
    page.readText.mockRejectedValue(new Error('denied'))
    const app = start()
    const pasting = app.pastePhone()
    type(app, '11912345678')
    await pasting
    expect(app.toast).toBe('')
  })

  it.each(['+55', '0055', '+351'])('warns when there is only a country code: %s', async (text) => {
    copied(text)
    const app = start()
    await app.pastePhone()
    expect(app).toMatchObject({ toast: 'Nenhum número para colar.', toastType: 'error' })
    expect(page.generate.focus).not.toHaveBeenCalled()
  })

  it('announces the number until something else happens to it', async () => {
    copied('11912345678')
    const app = start()
    expect(app.status()).toBe('')
    await app.pastePhone()
    expect(app.status()).toBe('Número colado: +55 (11) 91234-5678')

    app.generate()
    expect(app.status()).toBe('Link pronto para +55 (11) 91234-5678')
    app.result = null // what editing the message does
    expect(app.status()).toBe('')
  })

  it('does not announce a number that was typed', async () => {
    copied('11912345678')
    const app = start()
    await app.pastePhone()
    type(app, '1191234567')
    expect(app.status()).toBe('')
  })

  it('keeps what was typed while the browser was asking', async () => {
    copied('21987654321')
    const app = start()
    const pasting = app.pastePhone()
    type(app, '11')
    await pasting
    expect(app.rawPhone).toBe('11')
    expect(page.generate.focus).not.toHaveBeenCalled()
  })

  it('pastes once when pressed twice', async () => {
    copied('11912345678')
    const app = start()
    await Promise.all([app.pastePhone(), app.pastePhone()])
    expect(app.rawPhone).toBe('11912345678')
    expect(page.generate.focus).toHaveBeenCalledOnce()
  })

  it.each([
    ['cannot read', { clipboard: { writeText: vi.fn() } }],
    ['is missing', {}],
  ])('is not offered when the clipboard %s', (_, navigator) => {
    expect(start().canPaste).toBe(true)
    vi.stubGlobal('navigator', navigator)
    expect(start().canPaste).toBe(false)
  })
})

describe('typing a number', () => {
  it('formats it as it is typed', () => {
    const app = start()
    expect(type(app, '11912345678')).toEqual({ value: '(11) 91234-5678', at: 15 })
    expect(app.rawPhone).toBe('11912345678')
  })

  it('keeps the caret after the digit that was typed in the middle', () => {
    expect(type(start(), '(119) 1234-5678', 4)).toEqual({ value: '(11) 91234-5678', at: 6 })
  })

  it('switches country when the number brings its code', () => {
    const app = start()
    expect(type(app, '+351 912345678').value).toBe('912 345 678')
    expect(app.selectedCountry().code).toBe('PT')
    expect(app.phonePlaceholder()).toBe('Número')
  })

  it('waits while a country code is typed in front of a number', () => {
    const app = start()
    const text = '+5(11) 91234-5678'
    expect(type(app, text, 2)).toEqual({ value: text, at: 2 })
    expect(app).toMatchObject({ rawPhone: '', pendingText: text, error: '' })

    app.resolvePending()
    expect(app.error).not.toBe('')
  })

  it('keeps and explains what it cannot read', () => {
    const app = start()
    expect(type(app, '+999 123').value).toBe('+999 123')
    expect(app.error).toBe('Código de país não disponível.')
    expect(app.formattedPhone()).toBe('+999 123')
  })

  it('hides the previous link', () => {
    const app = start()
    type(app, '11912345678')
    app.generate()
    type(app, '1191234567')
    expect(app.result).toBeNull()
  })
})

describe('generating a link', () => {
  it('shows and stores it', () => {
    const app = start()
    type(app, '11912345678')
    app.message = ' Olá! '
    app.generate()

    const link = 'https://wa.me/5511912345678?text=Ol%C3%A1!'
    expect(app.result).toEqual({ link, display: '+55 (11) 91234-5678' })
    expect(app.error).toBe('')
    expect(JSON.parse(page.store.get(KEY) ?? '')).toEqual(app.history)
    expect(app.history[0]).toMatchObject({ link, ts: Date.now() })
    expect(app.relativeTime(app.history[0].ts)).toBe('agora')
  })

  it.each([
    ['119123456', INCOMPLETE],
    ['+5', INCOMPLETE],
    ['+351 123456', INCOMPLETE],
    ['+999 123', 'Código de país não disponível.'],
  ])('refuses %s', (text, error) => {
    const app = start()
    type(app, text)
    app.generate()
    expect(app).toMatchObject({ result: null, error, history: [] })
  })

  it('works when the storage is full', () => {
    const app = start()
    vi.stubGlobal('localStorage', {
      setItem: () => {
        throw new Error('quota')
      },
    })
    type(app, '11912345678')
    app.generate()
    expect(app.result).not.toBeNull()
  })

  it('drops the link when the message changes', () => {
    const app = start()
    type(app, '11912345678')
    app.generate()
    app.message = 'Oi'
    page.watchers.get('message')?.('Oi')
    expect(app.result).toBeNull()
  })

  it('opens it in WhatsApp, and only when there is one', () => {
    const app = start()
    app.openWhatsApp()
    expect(page.open).not.toHaveBeenCalled()

    type(app, '11912345678')
    app.generate()
    app.openWhatsApp()
    expect(page.open).toHaveBeenCalledWith(
      'https://wa.me/5511912345678',
      '_blank',
      'noopener,noreferrer',
    )
  })

  it('goes back to the start when cleared', () => {
    const app = start()
    app.toggleMessage()
    app.message = 'Oi'
    type(app, '11912345678')
    app.generate()
    app.clearInput()
    expect(app).toMatchObject({ rawPhone: '', message: '', showMessage: false, result: null })
    expect(app.history).toHaveLength(1)
  })
})

it('forgets the message when the field is removed', () => {
  const app = start()
  app.toggleMessage()
  app.message = 'Oi'
  app.toggleMessage()
  expect(app).toMatchObject({ showMessage: false, message: '' })
})

describe('country list', () => {
  it('opens on the selected country', async () => {
    const app = start()
    app.selectCountry(2)
    app.toggleCountry()
    await settle()
    expect(app.countryOpen).toBe(true)
    expect(page.options[2].focus).toHaveBeenCalledOnce()

    app.toggleCountry()
    expect(app.countryOpen).toBe(false)
  })

  it.each([
    ['ArrowDown', 3, 4],
    ['ArrowDown', 7, 7],
    ['ArrowUp', 3, 2],
    ['ArrowUp', 0, 0],
    ['Home', 5, 0],
    ['End', 5, 7],
  ])('%s moves from option %i to %i', (key, from, to) => {
    expect(press(start(), key, from)).toHaveBeenCalledOnce()
    expect(page.options[to].focus).toHaveBeenCalledOnce()
  })

  it('leaves the other keys to the browser', () => {
    expect(press(start(), 'a', 0)).not.toHaveBeenCalled()
  })

  it.each(['Tab', 'Escape'])('closes with %s and goes back to the button', (key) => {
    const app = start()
    app.toggleCountry()
    if (key === 'Tab') press(app, key, 0)
    else page.pressKey({ key })
    expect(app.countryOpen).toBe(false)
    expect(page.trigger.focus).toHaveBeenCalledOnce()
  })

  it('does not take the focus when it is closed by a click elsewhere', () => {
    const app = start()
    app.toggleCountry()
    app.closeCountries(false)
    expect(app.countryOpen).toBe(false)
    expect(page.trigger.focus).not.toHaveBeenCalled()
  })

  it('clears the number only when the country changes', () => {
    const app = start()
    type(app, '11912345678')
    app.selectCountry(0)
    expect(app.rawPhone).toBe('11912345678')
    app.selectCountry(1)
    expect(app.rawPhone).toBe('')
  })
})

describe('reopening a recent link', () => {
  const PT = 'https://wa.me/351912345678?text=Oi'

  it('fills the card as if it had been typed', async () => {
    const app = start()
    type(app, '11912345678')
    app.message = 'Outra'
    app.reopenLink(PT)
    page.watchers.get('message')?.(app.message) // Alpine calls it after the method
    expect(app.selectedCountry().code).toBe('PT')
    expect(app).toMatchObject({
      rawPhone: '912345678',
      pendingText: '',
      message: 'Oi',
      showMessage: true,
      error: '',
      copied: false,
      result: { link: PT, display: '+351 912 345 678' },
    })
    await settle()
    expect(page.result.focus).toHaveBeenCalledOnce()
    expect(page.result.scrollIntoView).toHaveBeenCalledWith({ block: 'nearest' })
  })

  it('closes the message field when the link has none', () => {
    const app = start()
    app.toggleMessage()
    app.message = 'Oi'
    app.reopenLink('https://wa.me/5511912345678')
    page.watchers.get('message')?.(app.message)
    expect(app).toMatchObject({ message: '', showMessage: false })
    expect(app.result?.link).toBe('https://wa.me/5511912345678')
  })

  it('leaves the history as it was', () => {
    const app = withLink()
    type(app, '21912345678')
    app.generate()
    const before = structuredClone(app.history)
    vi.advanceTimersByTime(60_000)
    app.reopenLink(before[1].link)
    expect(app.result?.link).toBe(before[1].link)
    expect(app.history).toEqual(before)
    expect(JSON.parse(page.store.get(KEY) ?? '')).toEqual(before)
  })

  it.each([
    ['https://wa.me/55912345678', INCOMPLETE],
    ['https://wa.me/999123', 'Código de país não disponível.'],
    ['https://wa.me/', INCOMPLETE],
  ])('explains what is wrong with %s', async (link, error) => {
    const app = withLink()
    app.reopenLink(link)
    expect(app).toMatchObject({ result: null, error })
    await settle()
    expect(page.phone.focus).toHaveBeenCalledOnce()
    expect(page.result.focus).not.toHaveBeenCalled()
  })
})

describe('copying and sharing', () => {
  it('confirms the copy for a moment', async () => {
    const app = withLink()
    await app.copyLink('https://wa.me/1')
    expect(page.writeText).toHaveBeenCalledWith('https://wa.me/1')
    expect(app).toMatchObject({ copied: true, toast: 'Link copiado!', toastType: 'success' })

    vi.advanceTimersByTime(1600)
    expect(app.copied).toBe(false)
    vi.advanceTimersByTime(900)
    expect(app.toast).toBe('')
  })

  it('says when the copy fails', async () => {
    page.writeText.mockRejectedValueOnce(new Error('denied'))
    const app = withLink()
    await app.copyLink('https://wa.me/1')
    expect(app).toMatchObject({ copied: false, toast: 'Falha ao copiar.', toastType: 'error' })
  })

  it('shares with the system, and accepts a cancellation', async () => {
    const share = vi.fn(() => Promise.reject(new Error('cancelled')))
    vi.stubGlobal('navigator', { share, clipboard: { writeText: page.writeText } })
    await withLink().shareLink()
    expect(share).toHaveBeenCalledWith({
      title: 'Link do WhatsApp',
      url: 'https://wa.me/5511912345678',
    })
    expect(page.writeText).not.toHaveBeenCalled()
  })

  it('copies when the system cannot share', async () => {
    await withLink().shareLink()
    expect(page.writeText).toHaveBeenCalledWith('https://wa.me/5511912345678')
  })

  it('shares nothing without a link', async () => {
    await start().shareLink()
    expect(page.writeText).not.toHaveBeenCalled()
  })
})

describe('QR code', () => {
  it('is ready after it is drawn', async () => {
    const app = start()
    type(app, '11912345678')
    app.generate()
    setQrOpen(app, true)
    expect(app.qrReady).toBe(false)
    await settle()
    expect(app).toMatchObject({ qrReady: true, qrError: false })
    expect(renderQr).toHaveBeenCalledWith(
      'qr-container',
      'https://wa.me/5511912345678',
      expect.any(Function),
    )

    app.downloadQrCode()
    expect(downloadQr).toHaveBeenCalledWith('qr-container')
  })

  it('reports a failure', async () => {
    vi.mocked(renderQr).mockRejectedValueOnce(new Error('offline'))
    const app = start()
    setQrOpen(app, true)
    await settle()
    expect(app).toMatchObject({ qrReady: false, qrError: true })
  })

  it.each(['resolve', 'reject'])('ignores a late %s after it is closed', async (outcome) => {
    vi.mocked(renderQr).mockImplementationOnce(async () => {
      await new Promise((resolve) => {
        setTimeout(resolve, 100)
      })
      if (outcome === 'reject') throw new Error('late')
    })
    const app = start()
    setQrOpen(app, true)
    setQrOpen(app, false)
    await vi.advanceTimersByTimeAsync(100)
    expect(app).toMatchObject({ qrReady: false, qrError: false })
    expect(clearQr).toHaveBeenCalledWith('qr-container')
  })

  it('closes with Escape, and with no other key', () => {
    const app = start()
    app.openQr()
    page.pressKey({ key: 'a' })
    expect(app.showQr).toBe(true)
    page.pressKey({ key: 'Escape' })
    expect(app.showQr).toBe(false)
  })
})

describe('history', () => {
  const saved = ['a', 'b', 'c'].map((id) => ({
    id,
    link: `https://wa.me/${id}`,
    display: id,
    ts: 1,
  }))

  beforeEach(() => {
    page.store.set(KEY, JSON.stringify(saved))
  })

  it('comes back when the page opens', () => {
    expect(start().history).toEqual(saved)
  })

  it.each([
    ['a', 0],
    ['c', 1],
  ])('moves the focus to a neighbor after deleting %s', (id, focused) => {
    const app = start()
    page.removeButtons = [button(), button()]
    app.deleteHistoryItem(id)
    expect(app.history.map((h) => h.id)).toEqual(['a', 'b', 'c'].filter((other) => other !== id))
    expect(JSON.parse(page.store.get(KEY) ?? '')).toEqual(app.history)
    expect(page.removeButtons[focused].focus).toHaveBeenCalledOnce()
  })

  it('moves the focus to the title when it is emptied', () => {
    const app = start()
    app.clearHistory()
    expect(app.history).toEqual([])
    expect(page.store.get(KEY)).toBe('[]')
    expect(page.historyTitle.focus).toHaveBeenCalledOnce()
  })
})
