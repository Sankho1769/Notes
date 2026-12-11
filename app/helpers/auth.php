<?php

declare(strict_types=1);

function current_user_id(): ?string
{
    return $_SESSION['user_id'] ?? null;
}

function current_user(): ?array
{
    static $user = false;

    if ($user !== false) {
        return $user;
    }

    if (!current_user_id()) {
        return $user = null;
    }

    $s = db()->prepare(
        'SELECT
            id,
            name AS full_name,
            email,
            timezone,
            status
         FROM users
         WHERE id = ?
         LIMIT 1'
    );

    $s->execute([
        current_user_id()
    ]);

    return $user = $s->fetch() ?: null;
}

function require_auth(): void
{
    if (!current_user()) {

        if (
            str_contains(
                $_SERVER['SCRIPT_NAME'] ?? '',
                '/api/'
            )
        ) {
            json_error(
                'Authentication required.',
                401
            );
        }

        header(
            'Location: ' .
            APP_URL .
            '/public/login.php'
        );

        exit;
    }
}

function require_guest(): void
{
    if (current_user()) {

        header(
            'Location: ' .
            APP_URL .
            '/public/dashboard.php'
        );

        exit;
    }
}