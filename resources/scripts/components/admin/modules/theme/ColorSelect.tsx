import { Dispatch, SetStateAction, useMemo, useState } from 'react';
import debounce from 'debounce';
import useFlash from '@/plugins/useFlash';
import Label from '@/elements/Label';
import Input from '@/elements/Input';
import AdminBox from '@/elements/AdminBox';
import Spinner from '@/elements/Spinner';
import { updateColors } from '@/api/routes/admin/theme';
import { CheckCircleIcon } from '@heroicons/react/24/outline';
import FlashMessageRender from '@/elements/FlashMessageRender';
import { faPaintbrush } from '@fortawesome/free-solid-svg-icons';
import { applyColor, resolveColor, THEME_COLORS, type ThemeColor } from '@/lib/theme';

interface Props {
    setReload: Dispatch<SetStateAction<boolean>>;
}

const FIELDS: { key: ThemeColor; label: string; description: string; divider?: boolean }[] = [
    {
        key: 'primary',
        label: 'Primary Content (Accent Color)',
        description:
            'This color is used as the main text color on the application and is also used for the buttons and other components.',
    },
    {
        key: 'secondary',
        label: 'Secondary Content (Components)',
        description:
            "Secondary content is elements of pages like this box, tables and other components. This should usually be a dark, muted colour which doesn't blend in with the background easily.",
        divider: true,
    },
    {
        key: 'background',
        label: 'Background Color',
        description: 'This color is used for the background of this application.',
    },
    {
        key: 'headers',
        label: 'Component Headers',
        description:
            "This color is used for headers of forms, boxes and tables. We usually advise that this colour is slightly darker than 'Secondary Content'.",
    },
    {
        key: 'sidebar',
        label: 'Sidebar & Navigation',
        description: 'This is the color of the sidebar to the left-hand side of your screen.',
    },
];

export default ({ setReload }: Props) => {
    const [loading, setLoading] = useState<boolean>(false);
    const [success, setSuccess] = useState<boolean>(false);
    const { clearFlashes, clearAndAddHttpError } = useFlash();

    // The colour inputs need real HEX values, so read the current ones from the CSS variables.
    const [values, setValues] = useState(
        () => Object.fromEntries(THEME_COLORS.map(key => [key, resolveColor(key)])) as Record<ThemeColor, string>,
    );

    // Dragging a colour picker fires onChange continuously: preview instantly, save once it
    // settles. One debouncer per colour so quickly editing two colours doesn't drop a save.
    const savers = useMemo(
        () =>
            THEME_COLORS.reduce(
                (acc, key) => ({
                    ...acc,
                    [key]: debounce((value: string) => {
                        updateColors(key, value)
                            .then(() => {
                                setReload(false);
                                setSuccess(true);
                                setLoading(false);

                                setTimeout(() => setSuccess(false), 2000);
                            })
                            .catch(error => {
                                clearAndAddHttpError({ key: 'theme:colors', error });

                                setLoading(false);
                            });
                    }, 400),
                }),
                {} as Record<ThemeColor, (value: string) => void>,
            ),
        [],
    );

    const update = (key: ThemeColor, value: string) => {
        clearFlashes('theme:colors');
        setReload(true);
        setLoading(true);
        setSuccess(false);

        setValues(current => ({ ...current, [key]: value }));
        applyColor(key, value);
        savers[key](value);
    };

    return (
        <AdminBox title={'Color Selection'} icon={faPaintbrush}>
            <FlashMessageRender byKey={'theme:colors'} className={'my-2'} />
            {loading && <Spinner className={'absolute top-0 right-0 m-3.5'} size={'small'} />}
            {success && <CheckCircleIcon className={'w-5 h-5 absolute top-0 right-0 m-3.5 text-green-500'} />}
            {FIELDS.map(({ key, label, description, divider }, index) => (
                <div key={key}>
                    <div className={index > 0 ? 'mt-6' : undefined}>
                        <Label>{label}</Label>
                        <Input
                            id={key}
                            type={'color'}
                            name={key}
                            value={values[key]}
                            onChange={e => update(key, e.target.value)}
                        />
                        <p className={'text-xs text-gray-400 mt-1'}>{description}</p>
                    </div>
                    {divider && <div className={'h-0.5 mt-6 rounded-full border-b border-white/10 border-dashed'} />}
                </div>
            ))}
        </AdminBox>
    );
};
