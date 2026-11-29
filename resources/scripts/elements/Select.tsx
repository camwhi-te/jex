import styled, { css } from 'styled-components';
import tw from 'twin.macro';

interface Props {
    hideDropdownArrow?: boolean;
}

const selectStyle = () => {
    return css<Props>`
        ${tw`shadow-none block p-3 pr-8 rounded-lg border w-full text-sm transition-all duration-150 ease-linear`};

        &,
        &:hover:not(:disabled),
        &:focus {
            ${tw`outline-none`};
        }

        &:focus {
            border-color: rgb(var(--theme-primary-rgb) / 0.8);
            box-shadow: 0 0 0 4px rgb(var(--theme-primary-rgb) / 0.2);
        }

        -webkit-appearance: none;
        -moz-appearance: none;
        background-size: 1rem;
        background-repeat: no-repeat;
        background-position-x: calc(100% - 0.75rem);
        background-position-y: center;

        &::-ms-expand {
            display: none;
        }

        ${props =>
            !props.hideDropdownArrow &&
            css`
                ${tw`border-white/20 text-neutral-200`};

                filter: brightness(75%);
                /* Opaque on purpose: some browsers paint the native option list with this colour. */
                background-color: var(--theme-secondary);

                background-image: url("data:image/svg+xml;charset=UTF-8,%3csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 20 20'%3e%3cpath fill='%23C3D1DF' d='M9.293 12.95l.707.707L15.657 8l-1.414-1.414L10 10.828 5.757 6.586 4.343 8z'/%3e%3c/svg%3e ");

                &:hover:not(:disabled),
                &:focus {
                    ${tw`border-neutral-400`};
                }
            `};
    `;
};

const Select = styled.select<Props>`
    ${selectStyle}
`;

export default Select;
