<?php
declare(strict_types=1);
require_once __DIR__ . '/config.php';
if (session_status() !== PHP_SESSION_ACTIVE) {
    $sessionPath = ROOT_PATH . '/storage/sessions';
    if (!is_dir($sessionPath)) mkdir($sessionPath, 0700, true);
    session_save_path($sessionPath);
    session_name('notes_session');
    session_set_cookie_params(['lifetime'=>0, 'path'=>'/', 'httponly'=>true, 'secure'=>env('SESSION_SECURE','false') === 'true', 'samesite'=>'Lax']);
    session_start();
}
