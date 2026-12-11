<?php
declare(strict_types=1);
function csrf_token(): string { if (empty($_SESSION['csrf_token'])) $_SESSION['csrf_token'] = bin2hex(random_bytes(32)); return $_SESSION['csrf_token']; }
function csrf_is_valid(?string $token): bool { $stored = $_SESSION['csrf_token'] ?? null; return is_string($token) && is_string($stored) && $stored !== '' && hash_equals($stored, $token); }
function validate_csrf(): void { $token = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? $_POST['csrf_token'] ?? ''; if (!csrf_is_valid($token)) json_error('Your session token has expired. Refresh and try again.', 403); }
