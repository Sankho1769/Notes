<?php
declare(strict_types=1);
function json_response(bool $success, string $message, mixed $data = null, int $status = 200): never { http_response_code($status); header('Content-Type: application/json; charset=utf-8'); echo json_encode(array_filter(['success'=>$success,'message'=>$message,'data'=>$data], fn($v) => $v !== null), JSON_UNESCAPED_UNICODE); exit; }
function json_error(string $message, int $status = 400): never { json_response(false, $message, null, $status); }
function request_data(): array { $json = json_decode(file_get_contents('php://input'), true); return is_array($json) ? $json : $_POST; }
