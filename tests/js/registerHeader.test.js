// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { HEADER_ID, createHeaderDescriptor, registerHeader } from '../../src/modules/registerHeader.js'

const registerFileListHeader = vi.fn()
vi.mock('@nextcloud/files', () => ({ registerFileListHeader: (...args) => registerFileListHeader(...args) }))

describe('supported header registration', () => {
	beforeEach(() => {
		registerFileListHeader.mockClear()
	})

	it('registers one descriptor through the public API', () => {
		const descriptor = createHeaderDescriptor({ render: () => {}, updated: () => {} })

		registerHeader(descriptor)

		expect(registerFileListHeader).toHaveBeenCalledTimes(1)
		expect(registerFileListHeader).toHaveBeenCalledWith(descriptor)
		expect(descriptor.id).toBe(HEADER_ID)
		expect(descriptor.order).toBe(100)
		expect(descriptor.enabled({ path: '/' }, { id: 'files' })).toBe(true)
	})

	it('only enables the header on the Files view', () => {
		const descriptor = createHeaderDescriptor({ render: () => {}, updated: () => {} })

		expect(descriptor.enabled({ path: '/' }, { id: 'trashbin' })).toBe(false)
		expect(descriptor.enabled({ path: '/' }, { id: 'favorites' })).toBe(false)
		expect(descriptor.enabled({ path: '/' }, { id: 'files' })).toBe(true)
	})

	it('never adds private header globals to the window', () => {
		const before = new Set(Object.keys(globalThis))
		registerHeader(createHeaderDescriptor({ render: () => {}, updated: () => {} }))

		expect(Object.keys(globalThis).filter((key) => key.startsWith('_nc_') && !before.has(key)))
			.toEqual([])
	})

	it('passes the lifecycle callbacks straight through', () => {
		const render = vi.fn()
		const updated = vi.fn()
		const descriptor = createHeaderDescriptor({ render, updated })

		descriptor.render('el', 'folder', 'view')
		descriptor.updated('folder', 'view')

		expect(render).toHaveBeenCalledWith('el', 'folder', 'view')
		expect(updated).toHaveBeenCalledWith('folder', 'view')
	})
})
