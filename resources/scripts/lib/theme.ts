import { hexToRgbChannels } from '@/lib/helpers';

/**
 * Panel theme colours.
 *
 * The admin-configured colours are rendered by the server into the page <head> as CSS
 * custom properties (see app/Http/ViewComposers/ThemeComposer.php):
 *
 *   --theme-{name}       the HEX value
 *   --theme-{name}-rgb   space-separated channels, for alpha: rgb(var(--theme-primary-rgb) / 0.5)
 *
 * Prefer the Tailwind tokens in className strings (`text-theme-primary`,
 * `bg-theme-primary/20`, `border-theme-headers`, ...). Use the helpers below for
 * inline styles and styled-components. Because they reference CSS variables they never
 * need React state or re-renders: changing a variable repaints everything that uses it.
 */
export type ThemeColor = 'primary' | 'secondary' | 'background' | 'headers' | 'sidebar';

export const THEME_COLORS: readonly ThemeColor[] = ['primary', 'secondary', 'background', 'headers', 'sidebar'];

/** `var(--theme-*)` references, usable anywhere CSS accepts a colour. */
export const colors: Readonly<Record<ThemeColor, string>> = {
    primary: 'var(--theme-primary)',
    secondary: 'var(--theme-secondary)',
    background: 'var(--theme-background)',
    headers: 'var(--theme-headers)',
    sidebar: 'var(--theme-sidebar)',
};

/** A theme colour with an alpha channel, e.g. `withAlpha('primary', 0.1)`. */
export const withAlpha = (color: ThemeColor, alpha: number): string => `rgb(var(--theme-${color}-rgb) / ${alpha})`;

/**
 * The current HEX value of a theme colour, for APIs that cannot take a CSS variable
 * (canvas / Chart.js, <input type="color">). Read at call time, so it reflects live edits.
 */
export function resolveColor(color: ThemeColor): string {
    if (typeof document === 'undefined') return '';

    return getComputedStyle(document.documentElement).getPropertyValue(`--theme-${color}`).trim();
}

/**
 * Update a theme colour for the current page (used for the admin live preview). Inline
 * properties on <html> take precedence over the server-rendered :root rule.
 */
export function applyColor(color: ThemeColor, hex: string): void {
    const root = document.documentElement.style;

    root.setProperty(`--theme-${color}`, hex);
    root.setProperty(`--theme-${color}-rgb`, hexToRgbChannels(hex));
}
