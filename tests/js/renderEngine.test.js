// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest'
import { createRenderEngine, loadMarkdownPlugins } from '../../src/modules/renderEngine.js'

function deferred() {
	let resolve
	const promise = new Promise((done) => { resolve = done })
	return { promise, resolve }
}

function converter(render) {
	return { use: vi.fn(), render: vi.fn(render) }
}

function harness(overrides = {}) {
	const result = converter(async (content) => '<p>' + content + '</p>')
	const deps = {
		logger: { debug: vi.fn(), warn: vi.fn(), error: vi.fn() },
		createConverter: vi.fn(() => result),
		loadMarkdownPlugins: vi.fn(async () => {}),
		...overrides,
	}
	return {
		render: createRenderEngine(deps),
		deps,
		converter: result,
		host: document.createElement('div'),
	}
}

function mountFixture(mode = 'private') {
	return {
		mode,
		currentPath: () => '/docs',
		linkUrl: (link, path) => '/files' + path + '/' + link,
	}
}

function election(engine = 'markdown', fileName = 'README.md') {
	return { fileName, engine, baseName: 'README', hidden: false, reason: 'test election' }
}

describe('createRenderEngine', () => {
	it('renders Markdown markup, class and elected filename into the host', async () => {
		const { render, host, deps, converter: md } = harness()

		await render({ election: election(), content: 'hello', mount: mountFixture(), host })

		expect(host.innerHTML).toBe('<p>hello</p>')
		expect(host.className).toBe('markdown-body')
		expect(host.dataset.filename).toBe('README.md')
		expect(deps.createConverter).toHaveBeenCalledWith({
			engine: 'markdown',
			mount: expect.any(Object),
			path: '/docs',
		})
		expect(md.render).toHaveBeenCalledWith('hello')
	})

	it('dispatches AsciiDoc through the same seam', async () => {
		const { render, host, deps } = harness()
		const mounted = mountFixture()

		await render({ election: election('asciidoc', 'README.adoc'), content: '*bold*', mount: mounted, host })

		expect(deps.createConverter).toHaveBeenCalledWith({
			engine: 'asciidoc',
			mount: mounted,
			path: '/docs',
		})
		expect(deps.loadMarkdownPlugins).not.toHaveBeenCalled()
		expect(host.className).toBe('markdown-body')
	})

	it('passes HTML through without a converter or Markdown plugins', async () => {
		const { render, host, deps } = harness()
		const mounted = mountFixture()

		await render({ election: election('html', 'README.html'), content: '<b>raw</b>', mount: mounted, host })

		expect(host.innerHTML).toBe('<b>raw</b>')
		expect(host.className).toBe('html-body')
		expect(deps.createConverter).not.toHaveBeenCalled()
		expect(deps.loadMarkdownPlugins).not.toHaveBeenCalled()
	})

	it('removes active markup from a raw HTML README', async () => {
		const { render, host } = harness()

		await render({
			election: election('html', 'README.html'),
			content: '<div class="fixture"><strong>Safe</strong></div><img src=x onerror="alert(1)"><script>alert(2)</script>',
			mount: mountFixture(),
			host,
		})

		expect(host.innerHTML).toContain('<strong>Safe</strong>')
		expect(host.innerHTML).not.toContain('onerror')
		expect(host.innerHTML).not.toContain('<script')
		expect(host.querySelector('img')).not.toBeNull()
		expect(host.querySelector('img').getAttribute('onerror')).toBeNull()
	})

	it('sanitizes converter output before writing any Render engine to the host', async () => {
		const payload = '<script>alert(1)</script><img src=x onerror="alert(2)"><a href="javascript:alert(3)">x</a>'
		for (const engineName of ['markdown', 'asciidoc']) {
			const { render, host } = harness({
				createConverter: vi.fn(() => converter(async () => payload)),
			})

			await render({
				election: election(engineName),
				content: 'x',
				mount: mountFixture(),
				host,
			})

			expect(host.innerHTML).not.toContain('<script')
			expect(host.innerHTML).not.toContain('onerror')
			expect(host.innerHTML).not.toContain('javascript:')
		}
	})

	it('loads Markdown plugins before converting', async () => {
		const { render, deps, converter: md } = harness()
		const order = []
		deps.loadMarkdownPlugins.mockImplementation(async () => { order.push('plugins') })
		md.render.mockImplementation(async () => { order.push('render'); return '<p>x</p>' })

		await render({ election: election(), content: 'x', mount: mountFixture(), host: document.createElement('div') })

		expect(order).toEqual(['plugins', 'render'])
	})

	it('loads Mermaid for a fenced mermaid block regardless of diagram type', async () => {
		const { default: mermaidPlugin } = await import('@wekanteam/markdown-it-mermaid')
		const md = converter(async () => '<p>x</p>')
		const { render } = harness({ createConverter: vi.fn(() => md), loadMarkdownPlugins })

		await render({
			election: election(),
			content: '```mermaid\nflowchart LR\nA --> B\n```',
			mount: mountFixture(),
			host: document.createElement('div'),
		})

		expect(md.use).toHaveBeenCalledWith(mermaidPlugin)
	})

	it('does not load Mermaid for ordinary Markdown that mentions a diagram', async () => {
		const { default: mermaidPlugin } = await import('@wekanteam/markdown-it-mermaid')
		const md = converter(async () => '<p>x</p>')
		const { render } = harness({ createConverter: vi.fn(() => md), loadMarkdownPlugins })

		await render({
			election: election(),
			content: 'This paragraph mentions graph TB and sequenceDiagram without a fence.',
			mount: mountFixture(),
			host: document.createElement('div'),
		})

		expect(md.use).not.toHaveBeenCalledWith(mermaidPlugin)
	})

	it('clears the host and logs for an unknown engine', async () => {
		const { render, host, deps } = harness()
		host.innerHTML = '<p>stale</p>'
		host.className = 'markdown-body'
		host.dataset.filename = 'README.md'

		await render({ election: election('pdf'), content: 'x', mount: mountFixture(), host })

		expect(host.innerHTML).toBe('')
		expect(host.className).toBe('')
		expect(host.dataset.filename).toBeUndefined()
		expect(deps.logger.error).toHaveBeenCalled()
	})

	it('clears the host when no file is elected', async () => {
		const { render, host } = harness()
		host.innerHTML = '<p>stale</p>'
		host.className = 'markdown-body'
		host.dataset.filename = 'README.md'

		await render({ election: null, content: null, mount: mountFixture(), host })

		expect(host.innerHTML).toBe('')
		expect(host.className).toBe('')
		expect(host.dataset.filename).toBeUndefined()
	})

	it('lets the newest overlapping render reach the DOM', async () => {
		const first = deferred()
		const second = deferred()
		let calls = 0
		const { render, host } = harness({
			createConverter: vi.fn(() => {
				calls += 1
				return converter(() => (calls === 1 ? first.promise : second.promise))
			}),
		})
		const request = { election: election(), content: 'x', mount: mountFixture(), host }

		const older = render({ ...request, content: 'old' })
		const newer = render({ ...request, content: 'new' })
		second.resolve('<p>new</p>')
		await newer
		first.resolve('<p>old</p>')
		await older

		expect(host.innerHTML).toBe('<p>new</p>')
		expect(host.dataset.filename).toBe('README.md')
	})

	it('degrades to base markup when a plugin fails to load', async () => {
		const { render, host, deps } = harness({
			loadMarkdownPlugins: vi.fn(async () => { throw new Error('plugin missing') }),
		})

		await expect(render({
			election: election(), content: 'x', mount: mountFixture(), host,
		})).resolves.toBeUndefined()

		expect(host.innerHTML).toBe('<p>x</p>')
		expect(deps.logger.warn).toHaveBeenCalled()
	})

	it('logs the plugin error object at warn level', async () => {
		const failure = new Error('plugin missing')
		const { render, deps } = harness({
			loadMarkdownPlugins: vi.fn(async () => { throw failure }),
		})

		await render({ election: election(), content: 'x', mount: mountFixture(), host: document.createElement('div') })

		expect(deps.logger.warn).toHaveBeenCalledWith(
			expect.stringContaining('plugins'),
			{ app: 'readmemd', error: failure },
		)
	})

	it('never throws a converter failure to the caller', async () => {
		const failure = new Error('convert failed')
		const { render, host, deps } = harness({
			createConverter: vi.fn(() => converter(async () => { throw failure })),
		})
		host.innerHTML = '<p>stale</p>'

		await expect(render({
			election: election(), content: 'x', mount: mountFixture(), host,
		})).resolves.toBeUndefined()

		expect(host.innerHTML).toBe('')
		expect(deps.logger.error).toHaveBeenCalledWith(
			expect.stringContaining('Failed to render'),
			{ app: 'readmemd', error: failure },
		)
	})

	it('disables rendered checkboxes', async () => {
		const { render, host } = harness({
			createConverter: vi.fn(() => converter(async () => '<input type="checkbox">')),
		})

		await render({ election: election(), content: 'x', mount: mountFixture(), host })

		const checkbox = host.querySelector('input[type=checkbox]')
		expect(checkbox).not.toBeNull()
		expect(checkbox.onclick()).toBe(false)
	})

	it('renders the same result for both Zones and both Mounts', async () => {
		for (const [zoneClass, mode] of [['headermd', 'private'], ['footermd', 'public']]) {
			const { render, host } = harness()
			const wrapper = document.createElement('div')
			wrapper.className = zoneClass
			wrapper.appendChild(host)

			await render({ election: election(), content: 'x', mount: mountFixture(mode), host })

			expect(host.innerHTML).toBe('<p>x</p>')
			expect(host.className).toBe('markdown-body')
			expect(wrapper.className).toBe(zoneClass)
		}
	})
})
