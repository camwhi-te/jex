import { ReactElement } from 'react';
import Icon, { type IconType } from '@/elements/Icon';

interface LimitProps {
    icon: IconType;
    limit: ReactElement;
}

export default ({ icon, limit }: LimitProps) => (
    <div className={'text-gray-400 mt-1'}>
        <Icon icon={icon} className={'w-4 h-4 mr-2'} />
        {limit}
    </div>
);
