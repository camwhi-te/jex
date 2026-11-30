/** Formats a memory/disk size given in MB, e.g. 512 MB, 1.5 GB. */
export const formatSize = (mb: number): string =>
    mb < 1024 ? `${mb} MB` : `${Number((mb / 1024).toFixed(1)).toLocaleString()} GB`;

export const formatRange = (min: number, max: number, format: (value: number) => string): string =>
    min === max ? format(min) : `${format(min)} – ${format(max)}`;

export const plural = (count: number, word: string): string => {
    if (count === 1) return `${count} ${word}`;

    return `${count} ${/[^aeiou]y$/.test(word) ? `${word.slice(0, -1)}ies` : `${word}s`}`;
};
