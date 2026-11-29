import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

describe('webpack entrypoints', () => {
	for (const file of ['main.js', 'public.js']) {
		it(`${file} uses the supported nonce and URL helpers`, () => {
			const source = readFileSync(new URL(`../../src/${file}`, import.meta.url), 'utf8')

			expect(source).toContain("from '@nextcloud/auth'")
			expect(source).toMatch(/__webpack_nonce__\s*=\s*getCSPNonce\(\)/)
			expect(source).toContain("from '@nextcloud/router'")
			expect(source).toMatch(/__webpack_public_path__\s*=\s*linkTo\('files_readmemd', 'js\/'\)/)
			expect(source).not.toMatch(/\bOC\./)
		})
	}
})
