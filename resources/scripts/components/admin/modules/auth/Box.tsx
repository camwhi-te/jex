import AdminBox from '@/elements/AdminBox';
import { Button } from '@/elements/button';
import useFlash from '@/plugins/useFlash';
import { toggleModule } from '@/api/routes/admin/auth';
import { PuzzlePieceIcon, StarIcon } from '@heroicons/react/24/outline';
import Icon, { type IconType } from '@/elements/Icon';

interface Props {
    name: string;
    title: string;
    disabled?: boolean;
    description: string;
    recommended?: string;
    icon?: IconType | undefined;
}

export default ({ name, title, disabled, recommended, description, icon }: Props) => {
    const { clearFlashes, clearAndAddHttpError } = useFlash();

    const submit = () => {
        clearFlashes('auth:modules');

        toggleModule('enable', name)
            .then(() => {
                // @ts-expect-error this is fine
                window.location = '/admin/auth';
            })
            .catch(error => {
                clearAndAddHttpError({ key: 'auth:modules', error });
            });
    };

    if (disabled) return null;

    return (
        <AdminBox title={title} icon={icon ?? PuzzlePieceIcon}>
            <Button value={name} onClick={() => submit()} className={'h-8 absolute top-0 right-0 m-2'}>
                Add to Panel
            </Button>
            {description}
            {recommended && (
                <div className={'mt-2 bg-white/5 p-2 rounded-lg text-xs text-gray-400'}>
                    <Icon icon={StarIcon} className={'text-yellow-500 mr-1'} />
                    {recommended}
                </div>
            )}
        </AdminBox>
    );
};
