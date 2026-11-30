<?php

namespace Everest\Services\Billing;

use Everest\Models\Egg;
use Everest\Models\Nest;
use Illuminate\Support\Collection;

/**
 * Billing categories point at eggs by numeric ID, but those IDs differ from one Panel
 * to the next. Portable billing files (exports and product templates) name the egg
 * instead, and this class turns that name back into the IDs used on this Panel.
 *
 * A reference looks like {"nest": "Minecraft", "egg": "Paper", "author": "..."}.
 * "egg" may be null, meaning "any egg in this nest".
 */
class EggReferenceResolver
{
    private ?Collection $nests = null;

    private ?Collection $eggs = null;

    /**
     * Find the nest (and egg) on this Panel that a reference points at.
     *
     * @return array{nest: Nest, egg: Egg|null}|null
     */
    public function resolve(array $reference): ?array
    {
        $nestName = trim((string) ($reference['nest'] ?? ''));
        $eggName = trim((string) ($reference['egg'] ?? ''));
        $author = $reference['author'] ?? null;

        $nests = $this->nests()->filter(fn (Nest $nest) => strcasecmp($nest->name, $nestName) === 0);

        if ($eggName === '') {
            $nest = $nests->first();

            return $nest ? ['nest' => $nest, 'egg' => null] : null;
        }

        // Look in the named nest first. If the nest has been renamed, fall back to
        // looking for the egg anywhere on the Panel.
        $egg = $this->findEgg($eggName, $author, $nests->pluck('id')->all())
            ?? $this->findEgg($eggName, $author);

        if (!$egg) {
            return null;
        }

        return ['nest' => $this->nests()->firstWhere('id', $egg->nest_id), 'egg' => $egg];
    }

    /**
     * Build a portable reference for a category's nest and egg.
     */
    public function referenceFor(?int $nestId, ?int $eggId): ?array
    {
        $egg = $eggId ? $this->eggs()->firstWhere('id', $eggId) : null;
        $nest = $this->nests()->firstWhere('id', $egg->nest_id ?? $nestId);

        if (!$nest) {
            return null;
        }

        return [
            'nest' => $nest->name,
            'egg' => $egg?->name,
            'author' => $egg?->author,
        ];
    }

    /**
     * A human readable name for a reference, for use in error messages.
     */
    public static function describe(array $reference): string
    {
        $nest = (string) ($reference['nest'] ?? 'unknown');

        return empty($reference['egg'])
            ? sprintf('the "%s" nest', $nest)
            : sprintf('the "%s" egg in the "%s" nest', $reference['egg'], $nest);
    }

    private function findEgg(string $name, ?string $author, ?array $nestIds = null): ?Egg
    {
        $matches = $this->eggs()
            ->filter(fn (Egg $egg) => strcasecmp($egg->name, $name) === 0)
            ->when(!is_null($nestIds), fn (Collection $eggs) => $eggs->whereIn('nest_id', $nestIds));

        // When several eggs share a name, prefer the one from the same author.
        return $matches->first(fn (Egg $egg) => $author && strcasecmp($egg->author, $author) === 0)
            ?? $matches->first();
    }

    private function nests(): Collection
    {
        return $this->nests ??= Nest::query()->orderBy('id')->get(['id', 'name', 'author']);
    }

    private function eggs(): Collection
    {
        return $this->eggs ??= Egg::query()->orderBy('id')->get(['id', 'nest_id', 'name', 'author']);
    }
}
