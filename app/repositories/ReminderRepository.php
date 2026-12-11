<?php

declare(strict_types=1);

class ReminderRepository
{
    private function userTimezone(string $userId): DateTimeZone
    {
        $s = db()->prepare('SELECT timezone FROM users WHERE id = ? LIMIT 1');
        $s->execute([$userId]);
        $timezone = (string)($s->fetchColumn() ?: 'Asia/Kolkata');
        try {
            return new DateTimeZone($timezone);
        } catch (Exception) {
            return new DateTimeZone('Asia/Kolkata');
        }
    }

    private function selectFields(): string
    {
        return 'r.*, r.target_datetime AS due_at, (r.status = "completed") AS is_completed, '
            . 'CASE r.priority WHEN "normal" THEN "medium" ELSE r.priority END AS priority, '
            . '(SELECT rn.offset_seconds DIV 60 FROM reminder_notifications rn '
            . 'WHERE rn.reminder_id = r.id AND rn.channel = "browser" AND rn.status = "pending" '
            . 'ORDER BY rn.created_at DESC LIMIT 1) AS notification_minutes';
    }

    public function canAccess(string $id, string $userId, bool $write = false): ?array
    {
        $s = db()->prepare('SELECT ' . $this->selectFields() . ' FROM reminders r WHERE r.id = ? AND r.user_id = ? AND r.deleted_at IS NULL LIMIT 1');
        $s->execute([$id, $userId]);
        return $s->fetch() ?: null;
    }

    public function tags(string $reminderId): array
    {
        $s = db()->prepare('SELECT t.id, t.name FROM tags t JOIN reminder_tags rt ON rt.tag_id = t.id WHERE rt.reminder_id = ? ORDER BY t.name');
        $s->execute([$reminderId]);
        return $s->fetchAll();
    }

    public function list(string $userId, array $filters = []): array
    {
        $timezone = $this->userTimezone($userId);
        $now = (new DateTimeImmutable('now', $timezone))->format('Y-m-d H:i:s');
        $where = ['r.user_id = :user_id', 'r.deleted_at IS NULL'];
        $parameters = [':user_id' => $userId];
        if (!empty($filters['from'])) {$where[] = 'r.target_datetime >= :from'; $parameters[':from'] = $filters['from'] . ' 00:00:00';}
        if (!empty($filters['to'])) {$where[] = 'r.target_datetime <= :to'; $parameters[':to'] = $filters['to'] . ' 23:59:59';}
        switch ($filters['filter'] ?? 'all') {
            case 'today': $where[] = 'DATE(r.target_datetime) = :today'; $parameters[':today'] = substr($now, 0, 10); break;
            case 'upcoming': $where[] = 'r.target_datetime >= :now AND r.status = "active"'; $parameters[':now'] = $now; break;
            case 'overdue': $where[] = 'r.target_datetime < :now AND r.status = "active"'; $parameters[':now'] = $now; break;
            case 'completed': $where[] = 'r.status = "completed"'; break;
            case 'high': $where[] = 'r.priority = "high"'; break;
        }
        if (!empty($filters['category'])) {$where[] = 'r.category_id = :category'; $parameters[':category'] = $filters['category'];}
        if (!empty($filters['tag'])) {$where[] = 'EXISTS (SELECT 1 FROM reminder_tags rt WHERE rt.reminder_id = r.id AND rt.tag_id = :tag)'; $parameters[':tag'] = $filters['tag'];}
        if (!empty($filters['q'])) {$where[] = '(r.title LIKE :q_title OR r.description LIKE :q_description OR c.name LIKE :q_category OR EXISTS (SELECT 1 FROM reminder_tags rt JOIN tags t ON t.id = rt.tag_id WHERE rt.reminder_id = r.id AND t.name LIKE :q_tag))'; $query = '%' . $filters['q'] . '%'; $parameters[':q_title'] = $query; $parameters[':q_description'] = $query; $parameters[':q_category'] = $query; $parameters[':q_tag'] = $query;}
        $sorts = ['due_at' => 'r.target_datetime', 'created_at' => 'r.created_at', 'priority' => "FIELD(r.priority, 'none', 'low', 'normal', 'high', 'critical')", 'title' => 'r.title'];
        $sort = $sorts[$filters['sort'] ?? 'due_at'] ?? 'r.target_datetime';
        $direction = strtolower($filters['dir'] ?? 'asc') === 'desc' ? 'DESC' : 'ASC';
        $sql = 'SELECT ' . $this->selectFields() . ', c.name AS category_name, c.color AS category_color '
            . 'FROM reminders r LEFT JOIN categories c ON c.id = r.category_id '
            . 'WHERE ' . implode(' AND ', $where) . " ORDER BY $sort $direction LIMIT 250";
        $s = db()->prepare($sql);
        $s->execute($parameters);
        $items = $s->fetchAll();
        foreach ($items as &$item) {$item['tags'] = $this->tags($item['id']);}
        return $items;
    }
}
