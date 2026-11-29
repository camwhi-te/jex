import type * as React from 'react';
import { ElementType } from 'react';

export enum Shape {
    Default,
    IconSquare,
}

export enum Size {
    Default,
    Small,
    Large,
}

export enum Variant {
    Primary,
    Secondary,
}

export const Options = { Shape, Size, Variant };

export type ButtonProps = React.JSX.IntrinsicElements['button'] & {
    shape?: Shape;
    size?: Size;
    loading?: boolean;
    variant?: Variant;
    icon?: ElementType;
};
