<?php
declare(strict_types=1);
require_once __DIR__ . '/config.php';

/**
 * Self-healing schema guard for the sticky-note board.
 *
 * The board feature depends on columns/enum values added after some
 * installations were already set up from an older database/schema.sql,
 * which without this guard could cause errors like:
 *
 *   SQLSTATE[42S22]: Column not found: 1054 Unknown column 'position_x'
 *
 * Rather than requiring every existing install to remember to run a SQL
 * migration by hand, this check runs once per PHP process (guarded by a
 * static flag) and, after the first successful run, is skipped on later
 * requests via a marker file -- so it never adds meaningful overhead.
 *
 * IMPORTANT: the marker filename is versioned ($schemaVersion below). Any
 * time a new column/value check is added to this function, bump that
 * version so installs that already passed an older version don't skip the
 * new check just because an old marker file exists.
 */
function ensure_reminder_board_schema(PDO $pdo): void
{
    static $checked = false;
    if ($checked) return;
    $checked = true;

    $schemaVersion = 2; // v1: position_x/position_y/z_index + priority 'none'. v2: location_name.
    $flag = ROOT_PATH . "/storage/.board_schema_ok_v{$schemaVersion}";
    if (is_file($flag)) return;

    try {
        $dbName = (string)$pdo->query('SELECT DATABASE()')->fetchColumn();
        if ($dbName === '') return;

        $columns = $pdo->prepare(
            "SELECT COLUMN_NAME FROM information_schema.COLUMNS
             WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'reminders'
               AND COLUMN_NAME IN ('position_x', 'position_y', 'z_index', 'location_name')"
        );
        $columns->execute([$dbName]);
        $existing = $columns->fetchAll(PDO::FETCH_COLUMN);

        if (!in_array('position_x', $existing, true)) {
            $pdo->exec('ALTER TABLE reminders ADD COLUMN position_x INT NULL');
        }
        if (!in_array('position_y', $existing, true)) {
            $pdo->exec('ALTER TABLE reminders ADD COLUMN position_y INT NULL');
        }
        if (!in_array('z_index', $existing, true)) {
            $pdo->exec('ALTER TABLE reminders ADD COLUMN z_index INT NOT NULL DEFAULT 0');
        }
        if (!in_array('location_name', $existing, true)) {
            $pdo->exec('ALTER TABLE reminders ADD COLUMN location_name VARCHAR(255) NULL');
        }

        $type = $pdo->prepare(
            "SELECT COLUMN_TYPE FROM information_schema.COLUMNS
             WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'reminders' AND COLUMN_NAME = 'priority'"
        );
        $type->execute([$dbName]);
        $columnType = (string)$type->fetchColumn();

        if ($columnType !== '' && !str_contains($columnType, "'none'")) {
            $pdo->exec("ALTER TABLE reminders MODIFY COLUMN priority ENUM('none','low','normal','high','critical') NOT NULL DEFAULT 'normal'");
        }

        @touch($flag);
    } catch (Throwable $e) {
        // If information_schema is unreachable or ALTER fails (e.g. the DB
        // user lacks DDL rights), fall back silently -- the request should
        // still work as before, and an admin can run the migration by hand.
        error_log('ensure_reminder_board_schema: ' . $e->getMessage());
    }
}

function db(): PDO {
    static $pdo = null;
    if ($pdo instanceof PDO) return $pdo;
    $dsn = sprintf('mysql:host=%s;port=%s;dbname=%s;charset=utf8mb4', env('DB_HOST'), env('DB_PORT', '3306'), env('DB_DATABASE'));
    $pdo = new PDO($dsn, env('DB_USERNAME'), env('DB_PASSWORD'), [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
    ]);
    ensure_reminder_board_schema($pdo);
    return $pdo;
}

