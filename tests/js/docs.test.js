import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const docs = new URL('../../docs/', import.meta.url)
const adrs = new URL('adr/', docs)
const readAll = (dir) => readdirSync(dir)
	.filter((name) => name.endsWith('.md'))
	.map((name) => readFileSync(new URL(name, dir), 'utf8'))

const historical = readAll(docs).filter((text) => text.includes('Historical plan'))
const current = [
	...readAll(docs).filter((text) => !text.includes('Historical plan')),
	...readAll(adrs),
].join('\n')

describe('documentation currency', () => {
	it('marks the early plans as historical rather than pending', () => {
		expect(historical).toHaveLength(2)
	})

	for (const stale of [
		'not yet implemented',
		'no implementation yet',
		'scripts/ci.sh',
		'scripts/dev.sh',
		'_nc_files_scope',
		'_nc_filelistheader',
		'OCA.Files',
		'getFileList(',
	]) {
		it(`does not leave ${stale} in current docs or ADRs`, () => {
			expect(current).not.toContain(stale)
		})
	}
})
