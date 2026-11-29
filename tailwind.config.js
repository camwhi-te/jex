const colors = require('tailwindcss/colors');

// Theme colours backed by CSS variables. Function form rather than '<alpha-value>' because
// twin.macro 2.x (which bundles older Tailwind config handling) emits '<alpha-value>' literally.
// NOTE: twin's tw`` macro ignores opacity modifiers on these (tw`bg-theme-primary/20` renders
// fully opaque). Put such classes in className, or use withAlpha() from @/lib/theme.
const themeColor =
    name =>
    ({ opacityValue, opacityVariable } = {}) => {
        if (opacityValue !== undefined) return `rgb(var(--theme-${name}-rgb) / ${opacityValue})`;
        if (opacityVariable !== undefined) return `rgb(var(--theme-${name}-rgb) / var(${opacityVariable}, 1))`;

        return `rgb(var(--theme-${name}-rgb))`;
    };

module.exports = {
    content: ['./resources/scripts/**/*.{js,ts,tsx}'],
    theme: {
        extend: {
            fontFamily: {
                header: ['"IBM Plex Sans"', '"Roboto"', 'system-ui', 'sans-serif'],
            },
            colors: {
                black: '#09090b',
                slate: colors.slate,
                // "primary" and "neutral" are deprecated, prefer the use of "blue" and "gray"
                // in new code.
                primary: colors.green,
                neutral: colors.slate,
                cyan: colors.cyan,
                zinc: colors.zinc,
                // Admin-configurable theme colours, backed by CSS variables rendered by
                // app/Http/ViewComposers/ThemeComposer.php. Supports opacity: bg-theme-primary/20.
                theme: {
                    primary: themeColor('primary'),
                    secondary: themeColor('secondary'),
                    background: themeColor('background'),
                    headers: themeColor('headers'),
                    sidebar: themeColor('sidebar'),
                },
            },
            fontSize: {
                '2xs': '0.625rem',
            },
            transitionDuration: {
                250: '250ms',
            },
            borderColor: theme => ({
                default: theme('colors.neutral.400', 'currentColor'),
            }),
        },
    },
    plugins: [
        require('@tailwindcss/line-clamp'),
        require('@tailwindcss/forms')({
            strategy: 'class',
        }),
    ],
};
