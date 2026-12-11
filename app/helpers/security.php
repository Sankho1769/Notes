<?php
declare(strict_types=1);
function e(?string $value): string { return htmlspecialchars((string)$value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8'); }
function client_ip(): string { return substr($_SERVER['REMOTE_ADDR'] ?? 'unknown', 0, 45); }
function audit(string $event, ?string $subjectType = null, ?string $subjectId = null): void {
    try { $s = db()->prepare('INSERT INTO audit_logs (user_id,event,subject_type,subject_id,ip_address) VALUES (?,?,?,?,?)'); $s->execute([current_user_id(),$event,$subjectType,$subjectId,client_ip()]); } catch (Throwable $ex) { error_log($ex->getMessage()); }
}
