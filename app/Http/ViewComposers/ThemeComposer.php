<?php

namespace Everest\Http\ViewComposers;

use Illuminate\View\View;

class ThemeComposer
{
    /**
     * Fallbacks used when a configured colour is missing or not a valid HEX value.
     */
    public const DEFAULTS = [
        'primary' => '#16a34a',
        'secondary' => '#27272a',
        'background' => '#141414',
        'headers' => '#171717',
        'sidebar' => '#18181b',
    ];

    /**
     * Expose the theme colours to the views as CSS custom properties so the frontend
     * can consume them without any JavaScript (and without a flash of unthemed content).
     *
     * For each colour two variables are emitted:
     *   --theme-{key}:      the HEX value, e.g. #16a34a
     *   --theme-{key}-rgb:  space-separated channels, e.g. "22 163 74", for use with
     *                       alpha in CSS: rgb(var(--theme-primary-rgb) / 0.5)
     */
    public function compose(View $view): void
    {
        $colors = $this->colors();

        $view->with('themeColors', $colors);
        $view->with('themeCss', $this->toCss($colors));
    }

    /**
     * Resolve the configured theme colours, falling back to the defaults for any
     * value that is not a valid HEX colour. Values end up inside a <style> tag, so
     * anything else is rejected rather than escaped.
     *
     * @return array<string, string>
     */
    public function colors(): array
    {
        $colors = [];

        foreach (self::DEFAULTS as $key => $default) {
            $value = config("colors.$key") ?? config("modules.theme.colors.$key");

            $colors[$key] = is_string($value) && $this->isHex($value) ? strtolower($value) : $default;
        }

        return $colors;
    }

    /**
     * Build the :root rule declaring the theme CSS variables.
     *
     * @param array<string, string> $colors
     */
    public function toCss(array $colors): string
    {
        $declarations = [];

        foreach ($colors as $key => $hex) {
            $declarations[] = "--theme-$key:$hex";
            $declarations[] = "--theme-$key-rgb:" . implode(' ', $this->channels($hex));
        }

        return ':root{' . implode(';', $declarations) . '}';
    }

    /**
     * Whether the value is a #rgb, #rgba, #rrggbb or #rrggbbaa HEX colour.
     */
    public function isHex(string $value): bool
    {
        return (bool) preg_match('/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/D', $value);
    }

    /**
     * Convert a validated HEX colour into its red, green and blue channels. Any alpha
     * component is ignored; translucency is applied per-use in CSS.
     *
     * @return int[]
     */
    public function channels(string $hex): array
    {
        $hex = ltrim($hex, '#');

        if (strlen($hex) <= 4) {
            $hex = $hex[0] . $hex[0] . $hex[1] . $hex[1] . $hex[2] . $hex[2];
        }

        return array_map('hexdec', str_split(substr($hex, 0, 6), 2));
    }
}
