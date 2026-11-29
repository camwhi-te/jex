import type { Dispatch, SetStateAction } from 'react';
import { GlobeAltIcon } from '@heroicons/react/24/outline';
import type { Node } from '@definitions/account/billing';
import OptionTile from '@/elements/billing/OptionTile';
import Money from '@/elements/billing/Money';

interface Props {
    node: Node;
    selected: number | undefined;
    setSelected: Dispatch<SetStateAction<number>>;
    disabled?: boolean;
}

export default ({ node, selected, setSelected, disabled }: Props) => (
    <OptionTile
        selected={selected === Number(node.id)}
        onSelect={() => setSelected(Number(node.id))}
        icon={GlobeAltIcon}
        title={node.name}
        description={<span className={'font-mono text-xs'}>{node.fqdn}</span>}
        aside={
            node.deploymentFee > 0 ? (
                <span className={'text-neutral-300'}>
                    +<Money value={node.deploymentFee} />
                    <span className={'block text-xs text-neutral-500'}>one-time setup</span>
                </span>
            ) : (
                <span className={'text-xs text-neutral-500'}>No setup fee</span>
            )
        }
        disabled={disabled}
        disabledReason={'Only available for paid plans'}
    />
);
