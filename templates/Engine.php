<?php
/**
 * @author Matthieu Le Corre <matthieu.lecorre@univ-nantes.fr>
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

/** @var $l \OCP\IL10N */
/** @var $_ array */

script("files_readmemd","files_readmemd-config") ;

$engines = $_['engines'];

?>
<div id="readmeMD-engine" class="section">
	<h2><?php p($l->t('Engines')) ?></h2>
<?php foreach ($engines->ids() as $id):
	$controlId = $engines->adminControlId($id);
	$wireKey = $engines->wireKey($id);
	$notice = $engines->adminNotice($id);
	$checked = $engines->isAlwaysOn($id) || ($wireKey !== null && ($_[$wireKey] ?? false) === true);
?>
	<p<?php if ($notice !== null): ?> class="warning"<?php endif ?>>
<?php if ($notice !== null): ?>
		<?php p($l->t($notice)) ?><br><br>
<?php endif ?>
		<input id="<?php p($controlId) ?>" name="<?php p($controlId) ?>"
			type="checkbox" class="checkbox " value="1"
			<?php if ($checked): ?>checked="checked"<?php endif ?>
			<?php if ($engines->isAlwaysOn($id)): ?>disabled<?php endif ?>
		/>
		<label for="<?php p($controlId) ?>"><?php p($l->t($engines->adminLabel($id))) ?></label>
	</p>
<?php endforeach ?>
</div>
