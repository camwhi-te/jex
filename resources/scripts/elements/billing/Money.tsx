import classNames from 'classnames';
import useMoney from '@/plugins/useMoney';

interface Props {
    value: number;
    suffix?: string;
    className?: string;
    /** Render in the theme's primary colour. */
    accent?: boolean;
}

export default ({ value, suffix, className, accent }: Props) => {
    const money = useMoney();

    return (
        <span className={classNames('tabular-nums', accent && 'text-theme-primary', className)}>
            {money(value)}
            {suffix}
        </span>
    );
};
