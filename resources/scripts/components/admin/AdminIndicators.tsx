import { useStoreState } from '@/state/hooks';
import Tooltip from '@/elements/tooltip/Tooltip';
import { colors } from '@/lib/theme';
import { CurrencyDollarIcon, KeyIcon, ArrowPathIcon, TicketIcon } from '@heroicons/react/24/outline';
import Icon, { type IconType } from '@/elements/Icon';

export interface Props {
    text: string;
    icon: IconType;
}

const Indicator = ({ text, icon }: Props) => {
    const { primary } = colors;

    return (
        <Tooltip content={text} placement={'left'}>
            <div className={'glass p-3 rounded-lg'}>
                <Icon icon={icon} style={{ color: primary }} fixedWidth />
            </div>
        </Tooltip>
    );
};

export default () => {
    const settings = useStoreState(state => state.settings.data!);
    const everest = useStoreState(state => state.everest.data!);

    return (
        <div className={'hidden md:block fixed top-3 right-3'}>
            <div className={'grid grid-cols-1 gap-y-2'}>
                {settings.auto_update && <Indicator text={'Automatic updates are enabled.'} icon={ArrowPathIcon} />}
                {everest.auth.registration.enabled && (
                    <Indicator text={'User registration is enabled.'} icon={KeyIcon} />
                )}
                {everest.billing.enabled && <Indicator text={'Billing module is enabled.'} icon={CurrencyDollarIcon} />}
                {everest.tickets.enabled && <Indicator text={'Support ticket system is enabled.'} icon={TicketIcon} />}
            </div>
        </div>
    );
};
