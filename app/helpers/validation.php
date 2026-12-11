<?php
declare(strict_types=1);
function clean_text(mixed $v, int $max=255): string { return mb_substr(trim((string)$v),0,$max); }
function valid_priority(string $v): bool { return in_array($v, ['none','low','medium','high','critical'], true); }
function valid_hex_color(string $v): bool { return (bool)preg_match('/^#[0-9a-fA-F]{6}$/', $v); }
