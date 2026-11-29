import isPropValid from '@emotion/is-prop-valid';
import { render } from 'preact';
import { StyleSheetManager } from 'styled-components';
import { App } from '@/components/App';

// styled-components v6 no longer filters props before passing them to the DOM. Keep the
// v5 behaviour of only forwarding valid HTML attributes to native elements.
const shouldForwardProp = (prop: string, target: unknown): boolean =>
    typeof target === 'string' ? isPropValid(prop) : true;

render(
    <StyleSheetManager shouldForwardProp={shouldForwardProp}>
        <App />
    </StyleSheetManager>,
    document.getElementById('app')!,
);
