import type { Dispatch, SetStateAction } from 'react';
import { CubeIcon } from '@heroicons/react/24/outline';
import type { Egg } from '@definitions/account/billing';
import OptionTile from '@/elements/billing/OptionTile';

interface Props {
    egg: Egg;
    selected: number | undefined;
    setSelected: Dispatch<SetStateAction<number | undefined>>;
}

export default ({ egg, selected, setSelected }: Props) => (
    <OptionTile selected={selected === egg.id} onSelect={() => setSelected(egg.id)} icon={CubeIcon} title={egg.name} />
);
