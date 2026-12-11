<?php

declare(strict_types=1);

define('ROOT_PATH', dirname(__DIR__, 2));

function env(string $key, ?string $default = null): ?string
{
    static $values = null;

    if ($values === null) {

        $values = [];

        $file = ROOT_PATH . '/.env';

        if (
            is_file($file)
        ) {
            foreach (
                file(
                    $file,
                    FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES
                ) as $line
            ) {

                if (
                    $line[0] === '#' ||
                    !str_contains($line, '=')
                ) {
                    continue;
                }

                [$k, $v] = explode('=', $line, 2);

                $values[trim($k)] =
                    trim($v, " \t\"'");
            }
        }
    }

    return $values[$key] ?? getenv($key) ?: $default;
}

define(
    'APP_URL',
    rtrim(
        env('APP_URL', 'http://localhost/Notes'),
        '/'
    )
);

define(
    'APP_DEBUG',
    env('APP_DEBUG', 'false') === 'true'
);

date_default_timezone_set('UTC');

ini_set(
    'display_errors',
    APP_DEBUG ? '1' : '0'
);

ini_set(
    'log_errors',
    '1'
);

ini_set(
    'error_log',
    ROOT_PATH . '/storage/logs/php-error.log'
);