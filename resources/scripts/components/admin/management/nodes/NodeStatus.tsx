import useFlash from '@/plugins/useFlash';
import { useState, useEffect } from 'react';
import { getNodeInformation, NodeInformation } from '@/api/routes/admin/nodes';
import Spinner from '@/elements/Spinner';
import classNames from 'classnames';
import Tooltip from '@/elements/tooltip/Tooltip';
import { BoltIcon, ExclamationTriangleIcon, HeartIcon } from '@heroicons/react/24/outline';
import Icon from '@/elements/Icon';

export default ({ node, className }: { node: number; className?: string }) => {
    const { clearFlashes } = useFlash();
    const [error, setError] = useState<boolean>(false);

    const [loading, setLoading] = useState(true);
    const [info, setInfo] = useState<NodeInformation | null>(null);

    useEffect(() => {
        clearFlashes('node');

        getNodeInformation(node)
            .then(info => setInfo(info))
            .catch(error => {
                console.error(error);
                setError(true);
            })
            .then(() => setLoading(false));
    }, []);

    if (loading) return <Spinner size={'small'} />;

    return (
        <Tooltip
            placement={'top'}
            content={
                info ? `${info.system.supercharged ? 'Supercharged' : ''} version ${info.version}` : 'Node Unavailable'
            }
        >
            <Icon
                icon={error ? ExclamationTriangleIcon : info?.system.supercharged ? BoltIcon : HeartIcon}
                className={classNames(className, info ? 'text-green-400' : 'text-red-400', 'animate-pulse text-lg')}
            />
        </Tooltip>
    );
};
