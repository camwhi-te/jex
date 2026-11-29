import tw from 'twin.macro';
import { createGlobalStyle } from 'styled-components';

/**
 * Global styles for the panel.
 *
 * Theme colours are available as CSS custom properties (--theme-primary,
 * --theme-primary-rgb, ...) rendered server-side by ThemeComposer; see @/lib/theme.
 */
export default createGlobalStyle`
    :root {
        color-scheme: dark;
    }

    body {
        ${tw`font-sans text-neutral-200 antialiased`};
        letter-spacing: 0.015em;
        background-color: var(--theme-background);
        min-height: 100vh;
    }

    /*
     * Ambient backdrop: soft glows of the primary colour over the base background.
     * Painted on a fixed pseudo-element (rather than background-attachment: fixed) so
     * it stays put while the inner layout scrolls and behaves on mobile Safari.
     */
    body::before {
        content: '';
        position: fixed;
        inset: 0;
        z-index: -1;
        pointer-events: none;
        background:
            radial-gradient(60rem 45rem at -10% -10%, rgb(var(--theme-primary-rgb) / 0.26), transparent 60%),
            radial-gradient(50rem 40rem at 110% 0%, rgb(var(--theme-primary-rgb) / 0.14), transparent 60%),
            radial-gradient(70rem 50rem at 60% 115%, rgb(var(--theme-primary-rgb) / 0.16), transparent 65%),
            linear-gradient(160deg, rgb(var(--theme-primary-rgb) / 0.06) 0%, transparent 45%),
            var(--theme-background);
    }

    ::selection {
        background-color: rgb(var(--theme-primary-rgb) / 0.35);
        color: #fff;
    }

    h1, h2, h3, h4, h5, h6 {
        ${tw`font-medium tracking-normal font-header`};
    }

    p {
        ${tw`text-neutral-200 leading-snug font-sans`};
    }

    form {
        ${tw`m-0`};
    }

    textarea, select, input, button, button:focus {
        ${tw`outline-none`};
    }

    /* Keep a visible, theme-coloured focus ring for keyboard users (buttons have their own rings). */
    a:focus-visible,
    [role='button']:focus-visible,
    [tabindex]:not([tabindex='-1']):focus-visible {
        outline: 2px solid rgb(var(--theme-primary-rgb) / 0.8);
        outline-offset: 2px;
    }

    input[type=number]::-webkit-outer-spin-button,
    input[type=number]::-webkit-inner-spin-button {
        -webkit-appearance: none !important;
        margin: 0;
    }

    input[type=number] {
        -moz-appearance: textfield !important;
    }

    /* Scroll Bar Style */
    /* Firefox only: in Chromium, scrollbar-color would disable the ::-webkit-scrollbar styles below. */
    @supports not selector(::-webkit-scrollbar) {
        * {
            scrollbar-color: rgb(255 255 255 / 0.18) transparent;
        }
    }

    ::-webkit-scrollbar {
        background: none;
        width: 12px;
        height: 12px;
    }

    ::-webkit-scrollbar-thumb {
        background-color: rgb(255 255 255 / 0.14);
        border: 3px solid transparent;
        border-radius: 9999px;
        background-clip: padding-box;
    }

    ::-webkit-scrollbar-thumb:hover {
        background-color: rgb(var(--theme-primary-rgb) / 0.55);
    }

    ::-webkit-scrollbar-track-piece {
        margin: 4px 0;
    }

    ::-webkit-scrollbar-corner {
        background: transparent;
    }

    @media (prefers-reduced-motion: reduce) {
        *,
        *::before,
        *::after {
            animation-duration: 0.01ms !important;
            animation-iteration-count: 1 !important;
            transition-duration: 0.01ms !important;
            scroll-behavior: auto !important;
        }
    }
`;
