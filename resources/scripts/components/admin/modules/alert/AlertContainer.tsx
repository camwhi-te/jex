import FlashMessageRender from '@/elements/FlashMessageRender';
import AlertSettings from './AlertSettings';
import AlertAppearance from './AlertAppearance';

export default () => (
    <>
        <FlashMessageRender byKey={'admin:alert'} className={'mb-4'} />
        <AlertSettings />
        <div className={'mt-6'}>
            <AlertAppearance />
        </div>
    </>
);
