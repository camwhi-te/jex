import { useStoreState } from '@/state/hooks';
import Box from '@/components/admin/modules/auth/Box';
import FlashMessageRender from '@/elements/FlashMessageRender';
import { ArrowRightEndOnRectangleIcon, ShieldCheckIcon } from '@heroicons/react/24/outline';
import { DiscordIcon, GoogleIcon } from '@/elements/CustomIcons';

export default () => {
    const modules = useStoreState(state => state.everest.data!.auth.modules);
    /**
     * Everest - Authentication Extensions
     *
     * name (string, required): The name for this extension. This MUST match the other files for this extension.
     * icon (IconDefinition, optional): The icon for this extension. This can be left blank.
     * title (string, required): The user-friendly name for this extension.
     * description (string, required): A short description on what this extension has to offer.
     *
     */
    return (
        <>
            <FlashMessageRender byKey={'auth:modules'} />
            <Box
                icon={ArrowRightEndOnRectangleIcon}
                name={'onboarding'}
                title={'Onboarding'}
                disabled={modules.onboarding.enabled}
                recommended={
                    "It is strongly recommended you use this module with OAuth modules. If you don't, users may be without a password."
                }
                description={
                    'This module allows users to create usernames and passwords after signing up with an OAuth provider.'
                }
            />
            <Box
                name={'jguard'}
                icon={ShieldCheckIcon}
                title={'jGuard'}
                disabled={modules.jguard.enabled}
                description={'Detects alt account signups and adds an optional access delay for new users.'}
            />
            <Box
                name={'discord'}
                icon={DiscordIcon}
                title={'Discord SSO'}
                disabled={modules.discord.enabled}
                description={'This module allows users to sign up and login via the Discord Authentication API.'}
            />
            <Box
                name={'google'}
                icon={GoogleIcon}
                title={'Google SSO'}
                disabled={modules.google.enabled}
                description={'This module allows users to sign up and login via the Google Auth API.'}
            />
        </>
    );
};
