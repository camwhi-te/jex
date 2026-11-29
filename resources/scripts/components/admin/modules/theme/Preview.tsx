import AdminBox from '@/elements/AdminBox';
import { faDesktop } from '@fortawesome/free-solid-svg-icons';
import { colors } from '@/lib/theme';

export default ({ reload }: { reload: boolean }) => {
    const { primary } = colors;

    return (
        <AdminBox title={'Preview'} icon={faDesktop} className={'lg:col-span-2'}>
            <iframe
                src={reload ? '/null' : '/'}
                style={{ borderColor: primary }}
                className={'w-full rounded-lg h-[60vh] border-2 transition duration-500'}
            />
        </AdminBox>
    );
};
