// @vitest-environment jsdom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'

const { dav } = vi.hoisted(() => ({
	dav: {
		directoryNames: vi.fn(async () => ['README.md']),
		loadContent: vi.fn(async (file, path) => `content:${path}/${file}`),
		linkUrl: vi.fn((link, path) => `/share${path}/${link}`),
	},
}))

vi.mock('@nextcloud/auth', () => ({ getCSPNonce: () => 'nonce' }))
vi.mock('@nextcloud/router', () => ({ linkTo: () => '/js/' }))
vi.mock('@nextcloud/sharing/public', () => ({
	getSharingToken: () => 'fake-token',
	isPublicShare: () => true,
}))
vi.mock('@nextcloud/event-bus', () => ({ subscribe: vi.fn(), unsubscribe: vi.fn() }))
vi.mock('../../src/logger.js', () => ({ default: { info: vi.fn(), warn: vi.fn() } }))
vi.mock('../../src/modules/dav.js', () => ({ createDav: () => dav }))

vi.mock('../../src/view/Readmemd.vue', async () => {
	const { h, onMounted, ref, watch } = await import('vue')
	return {
		default: {
			name: 'Readmemd',
			props: {
				fileListAdapter: { type: Object, required: true },
				zone: { type: String, required: true },
				path: { type: String, default: '' },
			},
			setup(props, { expose }) {
				const currentPath = ref(props.path)
				const update = async (path) => {
					currentPath.value = path
					await props.fileListAdapter.directoryNames(path)
				}
				expose({ update })
				watch(() => props.path, update)
				onMounted(() => update(props.path))
				return { currentPath }
			},
			render() {
				return h('div', { class: this.zone, 'data-path': this.currentPath })
			},
		},
	}
})

const flush = async () => {
	for (let i = 0; i < 3; i += 1) {
		await Promise.resolve()
		await nextTick()
	}
}

const navigate = async (path) => {
	window.history.pushState({}, '', path)
	window.dispatchEvent(new PopStateEvent('popstate'))
	await flush()
}

describe('public share bootstrap', () => {
	beforeAll(async () => {
		globalThis.__webpack_nonce__ = ''
		globalThis.__webpack_public_path__ = ''
		await import('../../src/public.js')
	})

	beforeEach(async () => {
		vi.useFakeTimers()
		document.body.innerHTML = `
			<div id="app-content-vue">
				<div class="files-list__header"></div>
				<div class="files-list"><table class="files-list__table"></table></div>
			</div>`
		window.history.pushState({}, '', '/s/fake-token')
		dav.directoryNames.mockClear()
		document.dispatchEvent(new Event('DOMContentLoaded'))
		await vi.advanceTimersByTimeAsync(100)
		await flush()
	})

	afterEach(() => {
		window.dispatchEvent(new Event('beforeunload'))
		vi.useRealTimers()
	})

	it('refreshes each Zone once per URL change and unsubscribes on unload', async () => {
		expect(document.querySelectorAll('readmemd-zone')).toHaveLength(2)

		dav.directoryNames.mockClear()
		await navigate('/s/fake-token?dir=%2Fsubfolder')

		expect(dav.directoryNames).toHaveBeenCalledTimes(2)
		expect(dav.directoryNames).toHaveBeenCalledWith('/subfolder')

		window.dispatchEvent(new Event('beforeunload'))
		dav.directoryNames.mockClear()
		await navigate('/s/fake-token?dir=%2Fother')

		expect(dav.directoryNames).not.toHaveBeenCalled()
		expect(document.querySelectorAll('readmemd-zone')).toHaveLength(0)
	})
})
