import useFlash from '@/plugins/useFlash';
import { useState, useEffect } from 'react';
import Spinner from '@/elements/Spinner';
import classNames from 'classnames';
import { ExclamationTriangleIcon, HeartIcon } from '@heroicons/react/24/outline';
import Icon from '@/elements/Icon';

export default ({ database, className }: { database: string; className?: string }) => {
    const { clearFlashes } = useFlash();
    const [error, setError] = useState<boolean>(false);

    const [loading, setLoading] = useState(true);
    const [status, setStatus] = useState<boolean>();

    useEffect(() => {
        clearFlashes('node');

        fetch(database, { method: 'no-cors' })
            .then(() => setStatus(true))
            .catch(() => setError(true))
            .then(() => setLoading(false));
    }, []);

    if (loading) return <Spinner size={'small'} />;

    return (
        <Icon
            icon={error ? ExclamationTriangleIcon : HeartIcon}
            className={classNames(className, status ? 'text-green-400' : 'text-red-400', 'animate-pulse text-lg')}
        />
    );
};
