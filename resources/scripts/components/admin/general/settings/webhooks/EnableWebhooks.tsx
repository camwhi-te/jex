import FeatureContainer from '@/elements/FeatureContainer';
import ToggleWebhooksButton from './ToggleWebhooksButton';
import WebhookSvg from '@/assets/images/themed/WebhookSvg';
import { colors } from '@/lib/theme';
import { ArrowTopRightOnSquareIcon } from '@heroicons/react/24/outline';

export default () => {
    const primary = colors.primary;

    return (
        <FeatureContainer image={<WebhookSvg color={primary} />} icon={ArrowTopRightOnSquareIcon} title={'Webhooks'}>
            Jexactyl&apos;s webhook system can send live updates directly to a URL of your choice - perfect for
            integration with platforms like Discord&trade;, Slack&trade; and more. Set what you want to monitor, and a
            webhook will be sent whenever that event has been triggered. Simple!
            <p className={'text-right'}>
                <ToggleWebhooksButton />
            </p>
        </FeatureContainer>
    );
};
