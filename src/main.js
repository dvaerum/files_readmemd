/**
 * @author Matthieu Le Corre <matthieu.lecorre@univ-nantes.fr>
 *
 * @license AGPL-3.0-or-later
 *
 * This program is free software: you can redistribute it and/or modify it under
 * the terms of the GNU Affero General Public License as
 * published by the Free Software Foundation, either version 3 of the
 * License, or (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 * GNU Affero General Public License for more details.
 *
 * You should have received a copy of the GNU Affero General Public License
 * along with this program.  If not, see <http://www.gnu.org/licenses/>.
 *
 */
import 'github-markdown-css/github-markdown.css'
import { getCSPNonce } from '@nextcloud/auth'
import { linkTo } from '@nextcloud/router'
import logger from './logger.js'
import { createPrivateAdapter, privateFooterLayout } from './adapters/privateFiles.js'
import { createMount } from './modules/mount.js'
import { createHeaderDescriptor, registerHeader } from './modules/registerHeader.js'

// getCSPNonce() falls back to the request token when core has no csp-nonce
// meta tag, but honours a configured CSP_NONCE. The request token alone does not.
__webpack_nonce__ = getCSPNonce() // eslint-disable-line
__webpack_public_path__ = linkTo('files_readmemd', 'js/') // eslint-disable-line

logger.info('initializing ...')

let mounts = []

// Register before Files initializes so its registry always sees this header,
// whatever order the scripts load in. The Zone mounts into the supported slot.
registerHeader(createHeaderDescriptor({
	render(el, folder, view) {
		mounts.forEach((mount) => mount.destroy())
		mounts = []
		if (view?.id !== 'files') {
			return
		}
		mounts = [
			createMount({
				zone: 'headermd',
				fileListAdapter: createPrivateAdapter(
					{ parent: el, position: 'append' },
					{ path: folder.path },
				),
				path: folder.path,
			}),
			createMount({
				zone: 'footermd',
				fileListAdapter: createPrivateAdapter(privateFooterLayout('footermd'), {
					path: folder.path,
				}),
				path: folder.path,
			}),
		]
	},

	updated(folder, view) {
		if (view?.id !== 'files') {
			return
		}
		mounts.forEach((mount) => mount.update(folder.path))
	},
}))
