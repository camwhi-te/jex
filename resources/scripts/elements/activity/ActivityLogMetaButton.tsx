import { useState } from 'react';
import { ClipboardDocumentListIcon } from '@heroicons/react/24/outline';
import { Dialog } from '@/elements/dialog';
import { Button } from '@/elements/button/index';

export default ({ meta }: { meta: Record<string, unknown> }) => {
    const [open, setOpen] = useState(false);

    return (
        <div className={'self-center md:px-4'}>
            <Dialog open={open} onClose={() => setOpen(false)} hideCloseIcon title={'Metadata'}>
                <pre
                    className={
                        'overflow-x-auto whitespace-pre-wrap rounded-lg bg-black/40 p-3 font-mono text-sm leading-relaxed ring-1 ring-white/10'
                    }
                >
                    {JSON.stringify(meta, null, 2)}
                </pre>
                <Dialog.Footer>
                    <Button.Text onClick={() => setOpen(false)}>Close</Button.Text>
                </Dialog.Footer>
            </Dialog>
            <button
                aria-describedby={'View additional event metadata'}
                className={
                    'rounded-lg p-2 text-neutral-400 transition-colors duration-150 hover:bg-white/5 group-hover:text-neutral-300 group-hover:hover:text-neutral-50'
                }
                onClick={() => setOpen(true)}
            >
                <ClipboardDocumentListIcon className={'h-5 w-5'} />
            </button>
        </div>
    );
};
