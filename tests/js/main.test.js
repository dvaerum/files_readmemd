// @vitest-environment jsdom
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

const { createMount, registerHeader } = vi.hoisted(() => ({
	createMount: vi.fn(() => ({ destroy: vi.fn(), update: vi.fn() })),
	registerHeader: vi.fn(),
}))

vi.mock('@nextcloud/auth', () => ({ getCSPNonce: () => 'nonce' }))
vi.mock('@nextcloud/router', () => ({ linkTo: () => '/js/' }))
vi.mock('../../src/logger.js', () => ({ default: { info: vi.fn() } }))
vi.mock('../../src/adapters/privateFiles.js', () => ({
	createPrivateAdapter: vi.fn(() => ({})),
	privateFooterLayout: vi.fn(() => ({})),
}))
vi.mock('../../src/modules/mount.js', () => ({ createMount }))
vi.mock('../../src/modules/registerHeader.js', async (importOriginal) => ({
	...await importOriginal(),
	registerHeader: (descriptor) => registerHeader(descriptor),
}))

describe('private Files bootstrap', () => {
	let descriptor

	beforeAll(async () => {
		globalThis.__webpack_nonce__ = ''
		globalThis.__webpack_public_path__ = ''
		await import('../../src/main.js')
		descriptor = registerHeader.mock.calls[0][0]
	})

	beforeEach(() => {
		createMount.mockClear()
	})

	it('mounts both Zones only for the Files view', () => {
		const element = document.createElement('span')
		const folder = { path: '/docs' }

		descriptor.render(element, folder, { id: 'favorites' })
		expect(createMount).not.toHaveBeenCalled()

		descriptor.render(element, folder, { id: 'files' })
		expect(createMount).toHaveBeenCalledTimes(2)
	})

	it('destroys existing mounts when the view changes away from Files', () => {
		const element = document.createElement('span')
		const folder = { path: '/docs' }

		descriptor.render(element, folder, { id: 'files' })
		const mounts = createMount.mock.results.map((result) => result.value)
		descriptor.render(element, folder, { id: 'favorites' })

		for (const mount of mounts) {
			expect(mount.destroy).toHaveBeenCalledTimes(1)
		}
	})

	it('updates mounts only when the Files view is active', () => {
		const element = document.createElement('span')
		const folder = { path: '/docs' }

		descriptor.render(element, folder, { id: 'files' })
		const mounts = createMount.mock.results.map((result) => result.value)

		descriptor.updated(folder, { id: 'favorites' })
		for (const mount of mounts) {
			expect(mount.update).not.toHaveBeenCalled()
		}

		descriptor.updated(folder, { id: 'files' })
		for (const mount of mounts) {
			expect(mount.update).toHaveBeenCalledWith('/docs')
		}
	})
})
