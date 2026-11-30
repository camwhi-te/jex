import AISvg from '@/assets/images/themed/AISvg';
import FeatureContainer from '@/elements/FeatureContainer';
import ToggleFeatureButton from '@admin/modules/ai/ToggleFeatureButton';
import { colors } from '@/lib/theme';
import { SparklesIcon } from '@heroicons/react/24/outline';

export default () => {
    const primary = colors.primary;

    return (
        <FeatureContainer image={<AISvg color={primary} />} icon={SparklesIcon} title={'JexpanelAI'}>
            Use Jexactyl&apos;s Artificial Intelligence suite to give users better insights into errors, provide instant
            support and help administrators take better control over their Panel. Jexpaneluses Gemini AI in order to
            serve intelligence requests.
            <p className={'text-right mt-2'}>
                <ToggleFeatureButton />
            </p>
        </FeatureContainer>
    );
};
