// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest'
import { createDav } from '../../src/modules/dav.js'

function harness() {
	const client = {
		getDirectoryContents: vi.fn(async () => [
			{ type: 'file', basename: 'README.md' },
			{ type: 'dir', basename: 'subfolder' },
			{ type: 'file', basename: 'HEADER.md' },
		]),
		getFileContents: vi.fn(async () => '# hello'),
	}
	return {
		client,
		dav: createDav({
			client,
			root: '/files/user',
			remote: 'https://cloud.example.org/remote.php/dav',
		}),
	}
}

describe('createDav', () => {
	it('lists only files below the encoded directory path', async () => {
		const { dav, client } = harness()

		expect(await dav.directoryNames('/docs/a?b#c')).toEqual(['README.md', 'HEADER.md'])
		expect(client.getDirectoryContents).toHaveBeenCalledWith('/files/user/docs/a%3Fb%23c')
	})

	it('loads content as text with an encoded file name', async () => {
		const { dav, client } = harness()

		expect(await dav.loadContent('README? #.md', '/docs')).toBe('# hello')
		expect(client.getFileContents).toHaveBeenCalledWith(
			'/files/user/docs/README%3F%20%23.md',
			{ format: 'text' },
		)
	})

	it('keeps absolute markdown links absolute when resolving URLs', () => {
		const { dav } = harness()

		expect(dav.linkUrl('image.png', '/docs')).toBe(
			'https://cloud.example.org/remote.php/dav/files/user/docs/image.png',
		)
		expect(dav.linkUrl('/guide.md', '/docs')).toBe(
			'https://cloud.example.org/remote.php/dav/files/user/guide.md',
		)
	})

	it('encodes each segment of a relative link without hiding slashes', () => {
		const { dav } = harness()

		expect(dav.linkUrl('sub/image.png', '/docs')).toBe(
			'https://cloud.example.org/remote.php/dav/files/user/docs/sub/image.png',
		)
		expect(dav.linkUrl('a?b/c#d.png', '/docs')).toBe(
			'https://cloud.example.org/remote.php/dav/files/user/docs/a%3Fb/c%23d.png',
		)
	})

	it('loads a nested Base name with encoded segments', async () => {
		const { dav, client } = harness()

		await dav.loadContent('sub/README? #.md', '/docs')

		expect(client.getFileContents).toHaveBeenCalledWith(
			'/files/user/docs/sub/README%3F%20%23.md',
			{ format: 'text' },
		)
	})

	it('rejects dot and encoded dot segments before listing a directory', async () => {
		const { dav, client } = harness()

		for (const path of ['../secret', 'a/../b', '%2e%2e', 'a/%2E%2E/b', '.', 'a/./b']) {
			await expect(dav.directoryNames(path)).rejects.toThrow(/invalid DAV path segment/)
		}
		expect(client.getDirectoryContents).not.toHaveBeenCalled()
	})

	it('rejects dot and encoded dot segments in a file name before loading it', async () => {
		const { dav, client } = harness()

		await expect(dav.loadContent('../secret', '/docs')).rejects.toThrow(/invalid DAV path segment/)
		await expect(dav.loadContent('a/../b.md', '/docs')).rejects.toThrow(/invalid DAV path segment/)
		await expect(dav.loadContent('%2e%2e/secret', '/docs')).rejects.toThrow(/invalid DAV path segment/)
		expect(client.getFileContents).not.toHaveBeenCalled()
	})

	it('rejects dot segments in a path used to resolve a link', () => {
		const { dav } = harness()

		expect(() => dav.linkUrl('../secret', '/docs')).toThrow(/invalid DAV path segment/)
	})

	it('allows hidden Base names and literal percent signs while rejecting bare dot segments', async () => {
		const { dav, client } = harness()

		expect(await dav.directoryNames('/docs/.hidden')).toEqual(['README.md', 'HEADER.md'])
		expect(client.getDirectoryContents).toHaveBeenCalledWith('/files/user/docs/.hidden')
		expect(await dav.directoryNames('/100%')).toEqual(['README.md', 'HEADER.md'])
		expect(client.getDirectoryContents).toHaveBeenCalledWith('/files/user/100%25')
	})
})
