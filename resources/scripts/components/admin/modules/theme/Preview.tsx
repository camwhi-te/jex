import AdminBox from '@/elements/AdminBox';
import { colors } from '@/lib/theme';
import { ComputerDesktopIcon } from '@heroicons/react/24/outline';

export default ({ reload }: { reload: boolean }) => {
    const { primary } = colors;

    return (
        <AdminBox title={'Preview'} icon={ComputerDesktopIcon} className={'lg:col-span-2'}>
            <iframe
                src={reload ? '/null' : '/'}
                style={{ borderColor: primary }}
                className={'w-full rounded-lg h-[60vh] border-2 transition duration-500'}
            />
        </AdminBox>
    );
};
