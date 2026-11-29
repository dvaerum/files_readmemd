<?php
/**
 * @author 2024 Matthieu Le Corre <matthieu.lecorre@univ-nantes.fr>
 *
 * @license GNU AGPL version 3 or any later version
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

namespace OCA\ReadmeMD\Listeners;

use OCA\Files_Sharing\Event\BeforeTemplateRenderedEvent;
use OCP\EventDispatcher\Event;

class LoadAdditionalPublicScriptsListener extends AbstractScriptListener
{
    public const SCRIPT_ASSET = 'files_readmemd-public';

    /**
     * The password page has no file list to render into; loading the bundle,
     * stylesheet and config there would only add work to the auth request.
     *
     * @param Event $event triggering event
     * @return bool whether this is the share view rather than its auth page
     */
    protected function shouldHandle(Event $event): bool
    {
        return !$event instanceof BeforeTemplateRenderedEvent
            || $event->getScope() !== BeforeTemplateRenderedEvent::SCOPE_PUBLIC_SHARE_AUTH;
    }
}
