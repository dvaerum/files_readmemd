/**
 * @license AGPL-3.0-or-later
 *
 * Public-share adapter. The share token comes from the supported sharing
 * package and WebDAV handles authentication through the browser session that
 * core sets when a password-protected share is unlocked. No sharing globals,
 * row scraping or download endpoint are used.
 */

import { subscribe, unsubscribe } from '@nextcloud/event-bus'
import { getSharingToken, isPublicShare } from '@nextcloud/sharing/public'
import { findAnchor } from '../modules/anchors.js'
import { createDav } from '../modules/dav.js'
import { zoneForDomClass } from '../zones.js'

const LIST_UPDATED_EVENT = 'files:list:updated'
const WAIT_NOTICE_MS = 15000
const READY_INTERVAL_MS = 100
const PATH_INTERVAL_MS = 1000

/**
 * @return {boolean} whether the share view has produced a list to mount beside
 */
function hasShareView() {
	return Boolean(document.querySelector('.files-list__header, .files-list, .files-list__table'))
}

/**
 * Wait for core's public file list. The event covers password-protected shares
 * that unlock long after the page loaded; the poll covers lists rendered before
 * this bundle registered its listener.
 *
 * @param {object} [options] readiness options
 * @param {object} [options.bus] event bus with subscribe/unsubscribe
 * @param {Function} [options.onWaiting] called once when the wait is long
 * @return {object} readiness promise and disposer
 */
function waitForShareView({ bus = { subscribe, unsubscribe }, onWaiting } = {}) {
	let resolveReady
	const ready = new Promise((resolve) => { resolveReady = resolve })
	let settled = false
	let noticed = false
	const started = Date.now()

	function finish() {
		if (settled) {
			return
		}
		settled = true
		clearInterval(interval)
		bus.unsubscribe(LIST_UPDATED_EVENT, onListUpdated)
		resolveReady()
	}

	function onListUpdated() {
		if (hasShareView()) {
			finish()
		}
	}

	const interval = setInterval(() => {
		if (hasShareView()) {
			finish()
		} else if (!noticed && Date.now() - started >= WAIT_NOTICE_MS) {
			noticed = true
			onWaiting?.()
		}
	}, READY_INTERVAL_MS)
	bus.subscribe(LIST_UPDATED_EVENT, onListUpdated)

	return {
		ready,
		dispose: () => {
			clearInterval(interval)
			bus.unsubscribe(LIST_UPDATED_EVENT, onListUpdated)
		},
	}
}

/**
 * @param {object} [options] injected dependencies
 * @param {object} [options.dav] WebDAV seam
 * @return {object} file-list adapter for the current public share
 */
export function createPublicAdapter(options = {}) {
	const access = options.dav || createDav()
	let readiness = null

	/**
	 * @return {string} current share directory from the router query
	 */
	const currentPath = () => new URL(globalThis.location.href).searchParams.get('dir') || ''

	return {
		mode: 'public',

		whenReady: (waitOptions) => {
			readiness = waitForShareView(waitOptions)
			return readiness.ready
		},

		dispose: () => readiness?.dispose(),

		currentPath,

		/** @return {void} public paths come from the router, not the header */
		setPath: () => {},

		/**
		 * @param {string} path directory path
		 * @return {Promise<string[]>} file names in the current share directory
		 */
		directoryNames: (path) => access.directoryNames(path),

		/**
		 * @param {string} fileName elected file
		 * @param {string} path directory path
		 * @return {Promise<string>} content file
		 */
		loadContent: (fileName, path) => access.loadContent(fileName, path),

		/**
		 * @param {string} link link from rendered Markdown
		 * @param {string} path directory path
		 * @return {string} absolute URL for the link
		 */
		linkUrl: (link, path) => access.linkUrl(link, path),

		/** @return {string} share token from the supported sharing helper */
		token: () => isPublicShare() ? getSharingToken() : '',

		/** @param {object} definition zone definition */
		mountPoint: (definition) => ({
			parent: () => findAnchor(zoneForDomClass(definition.domClass)),
			position: 'after',
			existing: null,
		}),

		/**
		 * Nextcloud publishes node events but no directory-navigation event, so
		 * the query string is the only stable signal available here.
		 *
		 * @param {Function} callback path change listener
		 * @return {Function} unsubscribe
		 */
		onPathChange: (callback) => {
			let current = currentPath()
			const check = () => {
				const next = currentPath()
				if (next !== current) {
					current = next
					callback(next)
				}
			}
			const interval = setInterval(check, PATH_INTERVAL_MS)
			globalThis.addEventListener('popstate', check)
			return () => {
				clearInterval(interval)
				globalThis.removeEventListener('popstate', check)
			}
		},
	}
}
