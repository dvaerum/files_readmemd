import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const workflow = readFileSync(new URL('../../.github/workflows/e2e.yml', import.meta.url), 'utf8')

describe('pull request gates', () => {
	for (const command of [
		'npm ci',
		'npm test',
		'npm run lint',
		'npm run stylelint',
		'npm run build',
		'nextcloud:33-apache',
		'NEXTCLOUD_ROOT=/usr/src/nextcloud',
		'phpunit',
	]) {
		it(`runs ${command} before merge`, () => {
			expect(workflow).toContain(command)
		})
	}
})
