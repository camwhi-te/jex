import type { CSSProp } from 'styled-components';

import type styledImport from 'styled-components';
import type { css as cssImport } from 'styled-components';

declare module 'react' {
    interface Attributes {
        css?: CSSProp;
    }
}

declare module 'twin.macro' {
    const css: typeof cssImport;
    const styled: typeof styledImport;
}
