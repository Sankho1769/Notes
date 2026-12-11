<?php

declare(strict_types=1);

require_once dirname(__DIR__) . '/repositories/ReminderRepository.php';

class ReminderService
{
    private ReminderRepository $repo;

    public function __construct() {$this->repo = new ReminderRepository();}

    public function uuid(): string
    {
        $bytes = random_bytes(16);
        $bytes[6] = chr((ord($bytes[6]) & 15) | 64);
        $bytes[8] = chr((ord($bytes[8]) & 63) | 128);
        return vsprintf('%s%s-%s-%s-%s-%s%s%s', str_split(bin2hex($bytes), 4));
    }

    private function fields(array $data): array
    {
        $title = clean_text($data['title'] ?? '', 150);
        $description = clean_text($data['description'] ?? '', 5000);
        $priority = $data['priority'] ?? 'medium';
        $dueAt = clean_text($data['due_at'] ?? '', 25);
        if ($title === '') throw new InvalidArgumentException('A title is required.');
        if (!valid_priority($priority)) throw new InvalidArgumentException('Invalid priority.');
        $date = DateTime::createFromFormat('!Y-m-d\\TH:i', $dueAt);
        $errors = DateTime::getLastErrors();
        if (!$date || ($errors !== false && ($errors['warning_count'] || $errors['error_count']))) {
            $date = DateTime::createFromFormat('!Y-m-d H:i:s', $dueAt);
            $errors = DateTime::getLastErrors();
        }
        if (!$date || ($errors !== false && ($errors['warning_count'] || $errors['error_count']))) throw new InvalidArgumentException('Choose a valid date and time.');
        $minutesValue = $data['notification_minutes'] ?? '';
        if ($minutesValue !== '' && (!is_scalar($minutesValue) || !ctype_digit((string)$minutesValue))) {
            throw new InvalidArgumentException('Choose a valid notification time.');
        }
        $minutes = $minutesValue !== '' ? max(0, min(10080, (int)$minutesValue)) : null;
        $categoryId = clean_text($data['category_id'] ?? '', 36);
        $backgroundColor = clean_text($data['background_color'] ?? '', 7);
        if ($backgroundColor !== '' && !valid_hex_color($backgroundColor)) throw new InvalidArgumentException('Invalid note color.');
        $locationName = clean_text($data['location_name'] ?? '', 255);
        return [$title, $description === '' ? null : $description, $categoryId === '' ? null : $categoryId, $priority === 'medium' ? 'normal' : $priority, $date->format('Y-m-d H:i:s'), $minutes, $backgroundColor === '' ? null : $backgroundColor, $locationName === '' ? null : $locationName];
    }

    /**
     * Deterministic default placement for a brand-new sticky note, so new
     * reminders don't all land in an identical spot. This is only a
     * starting point -- the user is free to drag the note anywhere
     * afterwards, and its saved position then takes over completely.
     */
    private function nextPosition(string $userId): array
    {
        $s = db()->prepare('SELECT COUNT(*) FROM reminders WHERE user_id = ? AND deleted_at IS NULL');
        $s->execute([$userId]);
        $count = (int)$s->fetchColumn();
        $columns = 5;
        $col = $count % $columns;
        $row = intdiv($count, $columns) % 4;
        $x = 40 + ($col * 260) + (($row % 2) * 40);
        $y = 40 + ($row * 220);
        return [$x, $y, $count + 1];
    }

    private function validCategory(?string $categoryId, string $userId): bool
    {
        if ($categoryId === null) return true;
        $s = db()->prepare('SELECT 1 FROM categories WHERE id = ? AND (user_id IS NULL OR user_id = ?) LIMIT 1');
        $s->execute([$categoryId, $userId]);
        return (bool)$s->fetchColumn();
    }

    private function saveTags(string $reminderId, string $userId, mixed $tagIds): void
    {
        $tagIds = is_array($tagIds) ? $tagIds : [];
        db()->prepare('DELETE FROM reminder_tags WHERE reminder_id = ?')->execute([$reminderId]);
        foreach (array_unique($tagIds) as $tagId) {
            $s = db()->prepare('INSERT IGNORE INTO reminder_tags(reminder_id, tag_id) SELECT ?, id FROM tags WHERE id = ? AND user_id = ?');
            $s->execute([$reminderId, $tagId, $userId]);
        }
    }

    private function notificationEnabled(string $userId): bool
    {
        $s = db()->prepare('SELECT browser_enabled FROM notification_preferences WHERE user_id = ?');
        $s->execute([$userId]);
        $enabled = $s->fetchColumn();
        return $enabled === false || (int)$enabled === 1;
    }

    private function userTimezone(string $userId): string
    {
        $s = db()->prepare('SELECT timezone FROM users WHERE id = ? LIMIT 1');
        $s->execute([$userId]);
        $timezone = (string)($s->fetchColumn() ?: 'Asia/Kolkata');
        return in_array($timezone, DateTimeZone::listIdentifiers(), true) ? $timezone : 'Asia/Kolkata';
    }

    private function queueNotification(string $reminderId, string $dueAt, ?int $minutes): void
    {
        if ($minutes === null) return;
        $scheduledAt = (new DateTime($dueAt))->modify("-$minutes minutes")->format('Y-m-d H:i:s');
        $s = db()->prepare('INSERT INTO reminder_notifications(id, reminder_id, offset_seconds, channel, scheduled_at) VALUES (?, ?, ?, "browser", ?)');
        $s->execute([$this->uuid(), $reminderId, $minutes * 60, $scheduledAt]);
    }

    public function create(string $userId, array $data): string
    {
        [$title, $description, $categoryId, $priority, $dueAt, $minutes, $backgroundColor, $locationName] = $this->fields($data);
        if (!$this->validCategory($categoryId, $userId)) throw new InvalidArgumentException('Invalid category.');
        $id = $this->uuid();
        $enabled = $minutes !== null && $this->notificationEnabled($userId);
        [$posX, $posY, $zIndex] = $this->nextPosition($userId);
        db()->beginTransaction();
        try {
            $s = db()->prepare('INSERT INTO reminders(id, user_id, title, description, category_id, priority, target_datetime, timezone, notify_enabled, position_x, position_y, z_index, background_color, location_name) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
            $s->execute([$id, $userId, $title, $description, $categoryId, $priority, $dueAt, $this->userTimezone($userId), $enabled ? 1 : 0, $posX, $posY, $zIndex, $backgroundColor, $locationName]);
            $this->saveTags($id, $userId, $data['tag_ids'] ?? []);
            if ($enabled) $this->queueNotification($id, $dueAt, $minutes);
            db()->commit();
        } catch (Throwable $e) {
            db()->rollBack();
            throw $e;
        }
        audit('reminder.created', 'reminder', $id);
        return $id;
    }

    public function update(string $id, string $userId, array $data): void
    {
        if (!$this->repo->canAccess($id, $userId, true)) throw new RuntimeException('You do not have permission to update this reminder.');
        [$title, $description, $categoryId, $priority, $dueAt, $minutes, $backgroundColor, $locationName] = $this->fields($data);
        if (!$this->validCategory($categoryId, $userId)) throw new InvalidArgumentException('Invalid category.');
        $enabled = $minutes !== null && $this->notificationEnabled($userId);
        db()->beginTransaction();
        try {
            $s = db()->prepare('UPDATE reminders SET title = ?, description = ?, category_id = ?, priority = ?, target_datetime = ?, timezone = ?, notify_enabled = ?, background_color = ?, location_name = ? WHERE id = ? AND user_id = ? AND deleted_at IS NULL');
            $s->execute([$title, $description, $categoryId, $priority, $dueAt, $this->userTimezone($userId), $enabled ? 1 : 0, $backgroundColor, $locationName, $id, $userId]);
            $this->saveTags($id, $userId, $data['tag_ids'] ?? []);
            db()->prepare('DELETE FROM reminder_notifications WHERE reminder_id = ? AND status = "pending"')->execute([$id]);
            if ($enabled) $this->queueNotification($id, $dueAt, $minutes);
            db()->commit();
        } catch (Throwable $e) {
            db()->rollBack();
            throw $e;
        }
        audit('reminder.updated', 'reminder', $id);
    }

    /**
     * Persist a sticky note's board coordinates and stacking order. Called
     * once, when a drag ends -- never on every pointer-move.
     */
    public function updatePosition(string $id, string $userId, int $x, int $y, int $z): void
    {
        if (!$this->repo->canAccess($id, $userId, true)) throw new RuntimeException('You do not have permission to move this reminder.');
        $x = max(-20000, min(20000, $x));
        $y = max(-20000, min(20000, $y));
        $z = max(0, min(1000000, $z));
        $s = db()->prepare('UPDATE reminders SET position_x = ?, position_y = ?, z_index = ? WHERE id = ? AND user_id = ? AND deleted_at IS NULL');
        $s->execute([$x, $y, $z, $id, $userId]);
    }

    /**
     * Persist a sticky note's chosen color. Reuses the existing (previously
     * unused) reminders.background_color column rather than adding a new
     * one. Pass null to clear a custom color and fall back to the
     * frontend's automatic per-reminder color.
     */
    public function updateColor(string $id, string $userId, ?string $color): void
    {
        if (!$this->repo->canAccess($id, $userId, true)) throw new RuntimeException('You do not have permission to update this reminder.');
        if ($color !== null && !valid_hex_color($color)) throw new InvalidArgumentException('Invalid color.');
        $s = db()->prepare('UPDATE reminders SET background_color = ? WHERE id = ? AND user_id = ? AND deleted_at IS NULL');
        $s->execute([$color, $id, $userId]);
    }

    public function delete(string $id, string $userId): void
    {
        if (!$this->repo->canAccess($id, $userId, true)) throw new RuntimeException('You do not have permission to delete this reminder.');
        db()->prepare('UPDATE reminders SET deleted_at = NOW() WHERE id = ? AND user_id = ?')->execute([$id, $userId]);
        audit('reminder.deleted', 'reminder', $id);
    }

    public function complete(string $id, string $userId, bool $completed): void
    {
        if (!$this->repo->canAccess($id, $userId, true)) throw new RuntimeException('You do not have permission to update this reminder.');
        db()->prepare('UPDATE reminders SET status = ?, completed_at = ? WHERE id = ? AND user_id = ?')->execute([$completed ? 'completed' : 'active', $completed ? date('Y-m-d H:i:s') : null, $id, $userId]);
        audit($completed ? 'reminder.completed' : 'reminder.reopened', 'reminder', $id);
    }

    public function duplicate(string $id, string $userId): string
    {
        $reminder = $this->repo->canAccess($id, $userId);
        if (!$reminder) throw new RuntimeException('Reminder not found.');
        return $this->create($userId, ['title' => $reminder['title'] . ' (copy)', 'description' => $reminder['description'], 'category_id' => $reminder['category_id'], 'priority' => $reminder['priority'], 'due_at' => date('Y-m-d\\TH:i', strtotime('+1 day', strtotime($reminder['due_at']))), 'notification_minutes' => $reminder['notification_minutes'], 'background_color' => $reminder['background_color'] ?? '', 'location_name' => $reminder['location_name'] ?? '', 'tag_ids' => array_column($this->repo->tags($id), 'id')]);
    }
}
