import AISvg from '@/assets/images/themed/AISvg';
import FeatureContainer from '@/elements/FeatureContainer';
import { faWandMagicSparkles } from '@fortawesome/free-solid-svg-icons';
import ToggleFeatureButton from '@admin/modules/ai/ToggleFeatureButton';
import { colors } from '@/lib/theme';

export default () => {
    const primary = colors.primary;

    return (
        <FeatureContainer image={<AISvg color={primary} />} icon={faWandMagicSparkles} title={'JexpanelAI'}>
            Use Jexactyl&apos;s Artificial Intelligence suite to give users better insights into errors, provide instant
            support and help administrators take better control over their Panel. Jexpaneluses Gemini AI in order to
            serve intelligence requests.
            <p className={'text-right mt-2'}>
                <ToggleFeatureButton />
            </p>
        </FeatureContainer>
    );
};
