<?php

namespace Everest\Tests\Unit\Http\ViewComposers;

use Everest\Tests\TestCase;
use Everest\Http\ViewComposers\ThemeComposer;

class ThemeComposerTest extends TestCase
{
    #[\PHPUnit\Framework\Attributes\DataProvider('channelDataProvider')]
    public function testHexIsConvertedToChannels(string $hex, array $expected): void
    {
        $this->assertSame($expected, (new ThemeComposer())->channels($hex));
    }

    public static function channelDataProvider(): array
    {
        return [
            ['#16a34a', [22, 163, 74]],
            ['#FFFFFF', [255, 255, 255]],
            ['#000', [0, 0, 0]],
            ['#f0a', [255, 0, 170]],
            ['#f0a8', [255, 0, 170]],
            ['#16a34a80', [22, 163, 74]],
        ];
    }

    #[\PHPUnit\Framework\Attributes\DataProvider('hexDataProvider')]
    public function testHexValidation(string $value, bool $expected): void
    {
        $this->assertSame($expected, (new ThemeComposer())->isHex($value));
    }

    public static function hexDataProvider(): array
    {
        return [
            ['#16a34a', true],
            ['#abc', true],
            ['#abcd', true],
            ['#16a34a80', true],
            ['16a34a', false],
            ['#12345', false],
            ['#ggg', false],
            ['red', false],
            ['#000;}body{display:none', false],
            ["#000\n", false],
        ];
    }

    public function testInvalidConfiguredColorsFallBackToDefaults(): void
    {
        config()->set('colors.primary', '#ABCDEF');
        config()->set('colors.secondary', '#000;}</style><script>alert(1)</script>');
        config()->set('colors.background', null);
        config()->set('modules.theme.colors.background', 'not-a-colour');

        $colors = (new ThemeComposer())->colors();

        $this->assertSame('#abcdef', $colors['primary']);
        $this->assertSame(ThemeComposer::DEFAULTS['secondary'], $colors['secondary']);
        $this->assertSame(ThemeComposer::DEFAULTS['background'], $colors['background']);
    }

    public function testCssDeclaresHexAndChannelVariables(): void
    {
        $css = (new ThemeComposer())->toCss(['primary' => '#16a34a', 'sidebar' => '#18181b']);

        $this->assertSame(
            ':root{--theme-primary:#16a34a;--theme-primary-rgb:22 163 74;--theme-sidebar:#18181b;--theme-sidebar-rgb:24 24 27}',
            $css,
        );
    }
}
