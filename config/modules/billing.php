<?php

return [
    /*
     * Enable or disable the billing module.
     */
    'enabled' => env('BILLING_ENABLED', false),

    /*
     * Configure the secret API key for Stripe.
     */
    'keys' => [
        'secret' => env('BILLING_SECRET_KEY', ''),
    ],

    /*
     * Set a currency code and symbol to use for billing.
     */
    'currency' => [
        'symbol' => '$',
        'code' => 'usd',
    ],

    /*
     * Configure URLs for legal documentation.
     */
    'links' => [
        'terms' => '',
        'privacy' => '',
    ],

    /*
     * Configure renewal and suspension settings.
     */
    'renewal' => [
        'days' => env('BILLING_RENEWAL_DAYS', 30),
        'threshold' => env('BILLING_RENEWAL_THRESHOLD', 7),
        'free_renewal_days' => env('BILLING_FREE_RENEWAL_DAYS', 30),
    ],

    /*
     * Control whether users should be allowed to upgrade their plan.
     */
    'allow_upgrades' => env('BILLING_ALLOW_UPGRADES', true),

    /*
     * Where the Panel looks for ready-made product templates (Admin → Billing → Templates).
     * The URL is the raw base of a repository containing an index.json, such as a fork of
     * https://github.com/camwhi-te/jex-product-templates. Responses are cached for
     * `cache_minutes`.
     */
    'templates' => [
        'url' => env('BILLING_TEMPLATES_URL', 'https://raw.githubusercontent.com/camwhi-te/jex-product-templates/dev'),
        'cache_minutes' => (int) env('BILLING_TEMPLATES_CACHE_MINUTES', 60),
    ],
];
