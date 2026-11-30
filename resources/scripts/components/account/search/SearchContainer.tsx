import { useState } from 'react';
import useEventListener from '@/plugins/useEventListener';
import SearchModal from '@account/search/SearchModal';
import { MagnifyingGlassIcon } from '@heroicons/react/24/outline';
import Icon from '@/elements/Icon';

export default () => {
    const [visible, setVisible] = useState(false);

    useEventListener('keydown', (e: KeyboardEvent) => {
        if (['input', 'textarea'].indexOf(((e.target as HTMLElement).tagName || 'input').toLowerCase()) < 0) {
            if (!visible && e.metaKey && e.key.toLowerCase() === '/') {
                setVisible(true);
            }
        }
    });

    return (
        <>
            <SearchModal open={visible} onClose={() => setVisible(false)} />

            <div className={'navigation-link'} onClick={() => setVisible(true)}>
                <Icon icon={MagnifyingGlassIcon} />
                Search
            </div>
        </>
    );
};
