<?php
declare(strict_types=1);

namespace OCA\ReadmeMD\Tests;

use OCA\ReadmeMD\EngineDefinition;
use OCP\IL10N;
use PHPUnit\Framework\TestCase;

/**
 * @covers \OCA\ReadmeMD\EngineDefinition
 */
class EngineTemplateTest extends TestCase
{
    public function testEngineControlsComeFromTheDeclaration(): void
    {
        $path = tempnam(sys_get_temp_dir(), 'readmemd-engines-');
        file_put_contents($path, json_encode([
            'markdown' => [
                'extensions' => ['md'],
                'wireKey' => null,
                'wireDefault' => true,
                'alwaysOn' => true,
                'adminControlId' => 'declared-markdown-control',
                'adminLabel' => 'Declared Markdown label',
                'adminNotice' => null,
            ],
            'asciidoc' => [
                'extensions' => ['adoc'],
                'wireKey' => 'show_asciidoc',
                'wireDefault' => false,
                'alwaysOn' => false,
                'adminControlId' => 'declared-asciidoc-control',
                'adminLabel' => 'Declared AsciiDoc label',
                'adminNotice' => 'Declared notice',
            ],
        ], JSON_THROW_ON_ERROR));

        try {
            $engines = new EngineDefinition($path);
            $translator = $this->createMock(IL10N::class);
            $translator->method('t')->willReturnCallback(
                static fn (string $text): string => 'T:' . $text
            );
            $_ = ['engines' => $engines, 'show_asciidoc' => true];
            $l = $translator;

            ob_start();
            require dirname(__DIR__) . '/templates/Engine.php';
            $html = (string) ob_get_clean();
        } finally {
            unlink($path);
        }

        self::assertStringContainsString('id="declared-markdown-control"', $html);
        self::assertStringContainsString('T:Declared Markdown label', $html);
        self::assertStringContainsString('id="declared-asciidoc-control"', $html);
        self::assertStringContainsString('T:Declared AsciiDoc label', $html);
        self::assertStringContainsString('checked="checked"', $html);
        self::assertStringContainsString('class="warning"', $html);
        self::assertStringContainsString('Declared notice', $html);
        self::assertStringNotContainsString('readmeMD-engine-', $html);
    }
}
