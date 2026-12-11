<?php
require_once dirname(__DIR__) . '/app/config/bootstrap.php';

// This file used to also host the authenticated "Shared with me / Shared
// by me" nav page, which has been removed. The token branch below is a
// separate, still-active feature: it's the public landing page a link
// created via the "Share" action on a reminder actually points to
// (see api/sharing/save.php / api/sharing/list.php), so it stays.
$token = clean_text($_GET['token'] ?? '', 43);
if ($token !== '') {
    $s = db()->prepare('SELECT r.title, r.description, r.target_datetime FROM reminder_shares rs JOIN reminders r ON r.id = rs.reminder_id WHERE rs.share_token = ? AND rs.revoked_at IS NULL AND rs.visibility IN ("link", "public") AND r.deleted_at IS NULL LIMIT 1');
    $s->execute([$token]);
    $reminder = $s->fetch();
    if (!$reminder) { http_response_code(404); $error = 'This share link is unavailable.'; }
    else { db()->prepare('UPDATE reminder_shares SET view_count = view_count + 1 WHERE share_token = ?')->execute([$token]); }
    ?>
    <!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="../assets/css/style.css"><title>Shared reminder · BOARDING</title></head><body class="auth"><main class="auth-card"><p class="eyebrow">SHARED REMINDER</p><?php if(isset($error)): ?><p class="alert error"><?=e($error)?></p><?php else: ?><h1><?=e($reminder['title'])?></h1><p><?=e($reminder['description']??'')?></p><p class="muted"><?=e($reminder['target_datetime'])?></p><?php endif; ?></main></body></html>
    <?php exit;
}

// No token -> the old "Shared" nav page lived here; send visitors back to
// their reminders instead of a dead end.
header('Location: dashboard.php');
exit;
