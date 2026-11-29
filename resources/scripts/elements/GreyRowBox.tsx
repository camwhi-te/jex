import tw from 'twin.macro';
import styled from 'styled-components';
import classNames from 'classnames';
import { ReactNode } from 'react';

interface Props {
    $hoverable?: boolean;
    children: ReactNode;
    className?: string;
}

const GreyRowBox = styled.div`
    ${tw`flex rounded-xl no-underline text-neutral-200 items-center p-4 overflow-hidden`};

    & .icon {
        ${tw`rounded-full w-16 flex items-center justify-center bg-black/30 ring-1 ring-white/10 p-3 shadow-inner`};
    }
`;

export default (props: Props) => (
    <GreyRowBox className={classNames('glass', props.$hoverable !== false && 'glass-hover', props.className)}>
        {props.children}
    </GreyRowBox>
);
