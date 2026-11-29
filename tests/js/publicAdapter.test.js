// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPublicAdapter } from '../../src/adapters/publicShare.js'

vi.mock('@nextcloud/sharing/public', () => ({
	getSharingToken: () => globalThis.__shareToken ?? 'fake-token',
	isPublicShare: () => globalThis.__isPublicShare !== false,
}))

const { eventBusMock } = vi.hoisted(() => ({
	eventBusMock: {
		handlers: new Map(),
		subscribe: vi.fn((name, handler) => {
			const handlers = eventBusMock.handlers.get(name) ?? []
			handlers.push(handler)
			eventBusMock.handlers.set(name, handlers)
		}),
		unsubscribe: vi.fn((name, handler) => {
			const handlers = eventBusMock.handlers.get(name) ?? []
			eventBusMock.handlers.set(name, handlers.filter((entry) => entry !== handler))
		}),
	},
}))

vi.mock('@nextcloud/event-bus', () => ({
	subscribe: eventBusMock.subscribe,
	unsubscribe: eventBusMock.unsubscribe,
}))

const shareDom = () => `
	<div id="content-vue">
		<main id="app-content-vue">
			<div class="files-list__header files-list__header--public"></div>
			<div class="files-list"><table class="files-list__table"></table></div>
		</main>
	</div>`

const setUrl = (path) => window.history.pushState({}, '', path)

function fakeDav() {
	return {
		directoryNames: vi.fn(async () => ['HEADER.md', '.README.md']),
		loadContent: vi.fn(async (file) => `content:${file}`),
		linkUrl: vi.fn((link, path) => `/share${path}/${link}`),
	}
}

describe('createPublicAdapter on modern public shares', () => {
	beforeEach(() => {
		document.body.innerHTML = shareDom()
		setUrl('/s/fake-token')
		delete globalThis.__shareToken
		delete globalThis.__isPublicShare
		eventBusMock.handlers.clear()
		eventBusMock.subscribe.mockClear()
		eventBusMock.unsubscribe.mockClear()
		vi.useRealTimers()
	})

	afterEach(() => {
		vi.useRealTimers()
	})

	it('waits for the share view before reporting readiness', async () => {
		document.body.innerHTML = '<div id="app-content-vue"></div>'
		vi.useFakeTimers()
		const adapter = createPublicAdapter({ dav: fakeDav() })
		let resolved = false
		const ready = adapter.whenReady().then(() => { resolved = true })

		await vi.advanceTimersByTimeAsync(1000)
		expect(resolved).toBe(false)

		document.body.innerHTML = shareDom()
		await vi.advanceTimersByTimeAsync(1000)
		await ready
		expect(resolved).toBe(true)
		vi.useRealTimers()
	})

	it('keeps waiting past the deadline and mounts when the list event arrives', async () => {
		document.body.innerHTML = '<div id="app-content-vue"></div>'
		vi.useFakeTimers()
		const onWaiting = vi.fn()
		const adapter = createPublicAdapter({ dav: fakeDav() })
		const ready = adapter.whenReady({ onWaiting })
		const resolved = vi.fn()
		ready.then(resolved)

		await vi.advanceTimersByTimeAsync(15000)
		expect(onWaiting).toHaveBeenCalledTimes(1)
		expect(resolved).not.toHaveBeenCalled()

		document.body.innerHTML = shareDom()
		for (const handler of eventBusMock.handlers.get('files:list:updated') ?? []) {
			handler({ view: { id: 'public' }, folder: {}, contents: [] })
		}
		await ready
		expect(resolved).toHaveBeenCalled()
		expect(eventBusMock.unsubscribe).toHaveBeenCalledWith('files:list:updated', expect.any(Function))
	})

	it('stops polling and listening when disposed', async () => {
		document.body.innerHTML = '<div id="app-content-vue"></div>'
		vi.useFakeTimers()
		const onWaiting = vi.fn()
		const adapter = createPublicAdapter({ dav: fakeDav() })
		adapter.whenReady({ onWaiting })

		adapter.dispose()
		await vi.advanceTimersByTimeAsync(16000)

		expect(onWaiting).not.toHaveBeenCalled()
		expect(eventBusMock.unsubscribe).toHaveBeenCalledWith('files:list:updated', expect.any(Function))
	})

	it('reads the directory from the URL', async () => {
		const dav = fakeDav()
		const adapter = createPublicAdapter({ dav })

		await expect(adapter.whenReady()).resolves.toBeUndefined()
		expect(adapter.currentPath()).toBe('')
		setUrl('/s/fake-token?dir=%2Fsubfolder')
		expect(adapter.currentPath()).toBe('/subfolder')
		expect(await adapter.directoryNames('/subfolder')).toEqual(['HEADER.md', '.README.md'])
		expect(dav.directoryNames).toHaveBeenCalledWith('/subfolder')
	})

	it('takes the token from the supported sharing helper', () => {
		const adapter = createPublicAdapter({ dav: fakeDav() })

		expect(adapter.token()).toBe('fake-token')
		globalThis.__shareToken = 'other-token'
		expect(adapter.token()).toBe('other-token')
		globalThis.__isPublicShare = false
		expect(adapter.token()).toBe('')
	})

	it('mounts beside the probed header and list anchors', () => {
		const adapter = createPublicAdapter({ dav: fakeDav() })
		const header = adapter.mountPoint({ adminToken: 'header', domClass: 'headermd' })
		const footer = adapter.mountPoint({ adminToken: 'footer', domClass: 'footermd' })

		expect(header.parent()).toBe(document.querySelector('.files-list__header'))
		expect(header.position).toBe('after')
		expect(header.existing).toBeNull()
		expect(footer.parent()).toBe(document.querySelector('.files-list'))
		expect(footer.position).toBe('after')
	})

	it('follows URL path changes until unsubscribed', async () => {
		vi.useFakeTimers()
		const adapter = createPublicAdapter({ dav: fakeDav() })
		const callback = vi.fn()
		const unsubscribe = adapter.onPathChange(callback)

		setUrl('/s/fake-token?dir=%2Fsubfolder')
		await vi.advanceTimersByTimeAsync(1000)
		expect(callback).toHaveBeenCalledWith('/subfolder')

		unsubscribe()
		setUrl('/s/fake-token?dir=%2Fother')
		await vi.advanceTimersByTimeAsync(1000)
		expect(callback).toHaveBeenCalledTimes(1)
		vi.useRealTimers()
	})
})
