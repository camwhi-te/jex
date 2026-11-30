import { useState } from 'react';
import { CustomLink } from '@definitions/admin';
import FlashMessageRender from '@/elements/FlashMessageRender';
import { Button } from '@/elements/button';
import CreateLinkDialog from './CreateLinkDialog';
import DeleteLinkDialog from './DeleteLinkDialog';
import LinksTable from './LinksTable';

export type VisibleDialog = 'none' | 'create' | 'update' | 'delete';

export default () => {
    const [link, setLink] = useState<CustomLink | null>(null);
    const [open, setOpen] = useState<VisibleDialog>('none');

    return (
        <>
            {open === 'create' && <CreateLinkDialog setOpen={setOpen} />}
            {open === 'update' && link && <CreateLinkDialog link={link} setOpen={setOpen} />}
            {open === 'delete' && <DeleteLinkDialog id={link?.id} setOpen={setOpen} />}
            <FlashMessageRender byKey={'admin:links'} className={'mb-4'} />
            <div className={'w-full flex flex-row items-center mb-4'}>
                <p className={'text-neutral-400'}>Create custom links to external sites for clients.</p>
                <div className={'flex ml-auto pl-4'}>
                    <Button onClick={() => setOpen('create')}>New Link</Button>
                </div>
            </div>
            <LinksTable setLink={setLink} setOpen={setOpen} />
        </>
    );
};
