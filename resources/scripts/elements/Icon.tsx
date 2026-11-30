import type { ComponentType, CSSProperties, MouseEventHandler } from 'react';
import classNames from 'classnames';

/**
 * Any icon component that renders an <svg> and accepts standard SVG props —
 * e.g. a Heroicon (`@heroicons/react/24/outline`) or one from `@/elements/CustomIcons`.
 */
export type IconType = ComponentType<{
    className?: string;
    style?: CSSProperties;
    onClick?: MouseEventHandler<SVGSVGElement>;
    'aria-hidden'?: boolean | 'true' | 'false';
}>;

export type IconSize = '2xs' | 'xs' | 'sm' | 'lg' | 'xl' | '2xl' | '1x' | '2x' | '3x' | '4x' | '5x';

const sizes: Record<IconSize, string> = {
    '2xs': '0.625em',
    xs: '0.75em',
    sm: '0.875em',
    lg: '1.25em',
    xl: '1.5em',
    '2xl': '2em',
    '1x': '1em',
    '2x': '2em',
    '3x': '3em',
    '4x': '4em',
    '5x': '5em',
};

interface Props {
    icon: IconType;
    className?: string;
    style?: CSSProperties;
    /** Scales the icon relative to the surrounding font size. */
    size?: IconSize;
    /** Shorthand for `style.color`. */
    color?: string;
    spin?: boolean;
    /** Icons are always square, so this is accepted for readability only. */
    fixedWidth?: boolean;
    onClick?: MouseEventHandler<SVGSVGElement>;
}

/**
 * Renders an icon sized to the current font size (1em x 1em), sitting on the text
 * baseline. Width/height/display can be overridden with regular utility classes.
 */
const Icon = ({ icon: Component, className, style, size, color, spin, onClick }: Props) => (
    <Component
        aria-hidden
        className={classNames('ui-icon', spin && 'animate-spin', className)}
        style={{ ...(size ? { fontSize: sizes[size] } : {}), ...(color ? { color } : {}), ...style }}
        onClick={onClick}
    />
);

export default Icon;
