<?php

namespace Everest\Services\Billing;

use Illuminate\Support\Facades\Http;
use Everest\Exceptions\DisplayException;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Contracts\Cache\Repository as CacheRepository;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;

/**
 * Reads ready-made billing product templates from a remote repository, by default
 * https://github.com/camwhi-te/jex-product-templates.
 *
 * The repository serves an index.json listing every template and where its file lives.
 * Template files are only ever fetched by looking their ID up in that index, so the
 * Panel never requests a URL supplied by the browser.
 */
class ProductTemplateRepository
{
    /**
     * The newest index/template format this Panel understands.
     */
    public const SCHEMA = 1;

    public const ID_PATTERN = '[a-z0-9-]+/[a-z0-9-]+';

    private const PATH_PATTERN = '#^templates/[a-z0-9-]+/[a-z0-9-]+/template\.json$#';

    private const MAX_BYTES = 2 * 1024 * 1024;

    public function __construct(private CacheRepository $cache)
    {
    }

    /**
     * The base URL templates are downloaded from.
     */
    public function source(): string
    {
        return rtrim((string) config('modules.billing.templates.url'), '/');
    }

    /**
     * Return the repository index. The index is cached; pass $refresh to fetch it again.
     *
     * @return array{name: string|null, repository: string|null, templates: array<int, array>}
     *
     * @throws DisplayException
     */
    public function index(bool $refresh = false): array
    {
        $key = 'billing:templates:index:' . sha1($this->source());

        if ($refresh) {
            $this->cache->forget($key);
        }

        return $this->cache->remember(
            $key,
            now()->addMinutes(max(1, (int) config('modules.billing.templates.cache_minutes', 60))),
            fn () => $this->parseIndex($this->fetch('index.json')),
        );
    }

    /**
     * Download a single template file by its ID.
     *
     * @throws DisplayException
     * @throws NotFoundHttpException
     */
    public function find(string $id): array
    {
        $entry = collect($this->index()['templates'])->firstWhere('id', $id);

        if (!$entry) {
            throw new NotFoundHttpException('That template does not exist in the template repository.');
        }

        $template = $this->fetch($entry['path']);

        if (($template['template']['id'] ?? null) !== $id) {
            throw new DisplayException('The template file does not match the repository index. Refresh the template list and try again.');
        }

        if ((int) ($template['template']['schema'] ?? 1) > self::SCHEMA) {
            throw new DisplayException('This template needs a newer version of the Panel.');
        }

        return $template;
    }

    /**
     * @throws DisplayException
     */
    private function parseIndex(array $index): array
    {
        if ((int) ($index['schema'] ?? 0) > self::SCHEMA) {
            throw new DisplayException('The template repository uses a newer format than this Panel supports. Update the Panel to browse templates.');
        }

        if (!is_array($index['templates'] ?? null)) {
            throw new DisplayException('The template repository index is not in the expected format.');
        }

        $templates = collect($index['templates'])
            // Skip anything malformed rather than failing the whole list.
            ->filter(fn ($t) => is_array($t)
                && is_string($t['id'] ?? null) && preg_match('#^' . self::ID_PATTERN . '$#', $t['id'])
                && is_string($t['path'] ?? null) && preg_match(self::PATH_PATTERN, $t['path'])
                && is_string($t['name'] ?? null)
                && is_array($t['categories'] ?? null))
            ->unique('id')
            ->map(fn (array $t) => [
                'id' => $t['id'],
                'name' => $t['name'],
                'description' => is_string($t['description'] ?? null) ? $t['description'] : null,
                'group' => is_string($t['group'] ?? null) ? $t['group'] : 'Other',
                'tags' => array_values(array_filter((array) ($t['tags'] ?? []), 'is_string')),
                'icon' => $this->safeUrl($t['icon'] ?? null),
                'path' => $t['path'],
                'categories' => collect($t['categories'])->filter(fn ($c) => is_array($c))->map(fn (array $c) => [
                    'name' => (string) ($c['name'] ?? ''),
                    'icon' => $this->safeUrl($c['icon'] ?? null),
                    'egg_reference' => is_array($c['egg_reference'] ?? null) ? $c['egg_reference'] : null,
                    'products' => (int) ($c['products'] ?? 0),
                ])->values()->all(),
                'product_count' => (int) ($t['product_count'] ?? 0),
                'price' => ['min' => (float) ($t['price']['min'] ?? 0), 'max' => (float) ($t['price']['max'] ?? 0)],
                'memory' => ['min' => (int) ($t['memory']['min'] ?? 0), 'max' => (int) ($t['memory']['max'] ?? 0)],
            ])
            ->values()
            ->all();

        return [
            'name' => is_string($index['name'] ?? null) ? $index['name'] : null,
            'repository' => $this->safeUrl($index['repository'] ?? null),
            'templates' => $templates,
        ];
    }

    /**
     * @throws DisplayException
     */
    private function fetch(string $path): array
    {
        $url = $this->source() . '/' . $path;

        try {
            $response = Http::timeout(15)->connectTimeout(5)->acceptJson()->get($url);
        } catch (ConnectionException $exception) {
            throw new DisplayException('Could not connect to the template repository at ' . $this->source() . '.', $exception);
        }

        if (!$response->successful()) {
            throw new DisplayException(sprintf('The template repository returned HTTP %d for %s.', $response->status(), $path));
        }

        if (strlen($response->body()) > self::MAX_BYTES) {
            throw new DisplayException(sprintf('%s from the template repository is too large to import.', $path));
        }

        $data = json_decode($response->body(), true);

        if (!is_array($data)) {
            throw new DisplayException(sprintf('%s from the template repository is not valid JSON.', $path));
        }

        return $data;
    }

    /**
     * Only pass through http(s) URLs, so a repository can't smuggle other schemes into the UI.
     */
    private function safeUrl(mixed $url): ?string
    {
        return is_string($url) && preg_match('#^https?://#i', $url) ? $url : null;
    }
}
