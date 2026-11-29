/**
 * Given a valid six character HEX color code, converts it into its associated
 * RGBA value with a user controllable alpha channel.
 */
function hexToRgba(hex: string, alpha = 1): string {
    // noinspection RegExpSimplifiable
    if (!/#?([a-fA-F0-9]{2}){3}/.test(hex)) {
        return hex;
    }

    // noinspection RegExpSimplifiable
    const [r, g, b] = hex.match(/[a-fA-F0-9]{2}/g)!.map(v => parseInt(v, 16));

    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/**
 * Converts a HEX color (#rgb, #rgba, #rrggbb or #rrggbbaa; alpha is ignored) into
 * space-separated RGB channels, e.g. "34 197 94". This format slots straight into
 * modern CSS color functions: `rgb(var(--theme-primary-rgb) / 0.5)`.
 *
 * Returns the fallback when the input is not a recognisable HEX color.
 */
function hexToRgbChannels(hex: string | undefined, fallback = '0 0 0'): string {
    const value = (hex ?? '').trim().replace(/^#/, '');

    const full =
        value.length === 3 || value.length === 4
            ? value
                  .slice(0, 3)
                  .split('')
                  .map(c => c + c)
                  .join('')
            : value.slice(0, 6);

    if (!/^[a-fA-F0-9]{6}$/.test(full)) {
        return fallback;
    }

    return [0, 2, 4].map(i => parseInt(full.slice(i, i + 2), 16)).join(' ');
}

const randomInt = (low: number, high: number) => Math.floor(Math.random() * (high - low) + low);

const cleanDirectoryPath = (path: string) => path.replace(/(\/(\/*))|(^$)/g, '/');

/**
 * URL-encodes the segments of a path.
 * This allows to use the path as part of a URL while preserving the slashes.
 * @param path the path to encode
 */
function encodePathSegments(path: string): string {
    return path
        .split('/')
        .map(s => encodeURIComponent(s))
        .join('/');
}

function hashToPath(hash: string): string {
    return hash.length > 0 ? decodeURIComponent(hash.substring(1)) : '/';
}

const withSubComponents = <C extends (...args: any[]) => any, P extends Record<string, any>>(
    component: C,
    properties: P,
): C & P => {
    Object.keys(properties).forEach((key: keyof P) => {
        (component as any)[key] = properties[key];
    });

    return component as C & P;
};

export {
    hexToRgba,
    hexToRgbChannels,
    randomInt,
    cleanDirectoryPath,
    encodePathSegments,
    hashToPath,
    withSubComponents,
};
