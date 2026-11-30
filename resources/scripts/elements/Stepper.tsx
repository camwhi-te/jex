import classNames from 'classnames';
import { Link } from 'react-router-dom';
import Icon, { type IconType } from '@/elements/Icon';

interface Props {
    link?: string;
    content: string;
    className?: string;
    icon: IconType;
}

export default ({ className, icon, content, link }: Props) => {
    return (
        <li>
            <div
                className={
                    'glass ' +
                    classNames(
                        className,
                        'w-full p-4 rounded-xl shadow-md ring-1 ring-white/5 transition-all duration-200 hover:shadow-lg hover:-translate-y-0.5',
                    )
                }
            >
                <div className={'flex items-center justify-between font-semibold'}>
                    <Link to={link ?? ''}>{content}</Link>
                    <Icon icon={icon} />
                </div>
            </div>
        </li>
    );
};
