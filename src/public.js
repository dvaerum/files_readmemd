/**
 *  - SPDX-FileCopyrightText: Matthieu Le Corre <matthieu.lecorre@univ-nantes.fr>
 *  - SPDX-License-Identifier: AGPL-3.0-or-later
 */

import 'github-markdown-css/github-markdown.css'
import { getCSPNonce } from '@nextcloud/auth'
import { linkTo } from '@nextcloud/router'
import logger from './logger.js'
import { createPublicAdapter } from './adapters/publicShare.js'
import { createMount } from './modules/mount.js'

__webpack_nonce__ = getCSPNonce() // eslint-disable-line
__webpack_public_path__ = linkTo('files_readmemd', 'js/') // eslint-disable-line

document.addEventListener('DOMContentLoaded', () => {

	logger.info('Initializing for public page ...')

	const adapter = createPublicAdapter()
	let mounts = []
	let unsubscribePath = () => {}

	window.addEventListener('beforeunload', () => {
		adapter.dispose()
		unsubscribePath()
		mounts.forEach((mount) => mount.destroy())
	}, { once: true })

	// Core's share view can appear much later on a password-protected share, so
	// readiness also listens for the file-list event instead of using a deadline.
	adapter.whenReady({
		onWaiting: () => logger.warn('Still waiting for the public file list'),
	}).then(() => {
		logger.info('Share view is ready')

		const path = adapter.currentPath()
		mounts = [
			createMount({ zone: 'headermd', fileListAdapter: adapter, path }),
			createMount({ zone: 'footermd', fileListAdapter: adapter, path }),
		]

		unsubscribePath = adapter.onPathChange((nextPath) => {
			mounts.forEach((mount) => mount.update(nextPath))
		})
	})
})
