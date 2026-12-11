<?php
declare(strict_types=1);
require_once dirname(__DIR__).'/app/config/bootstrap.php';
require_auth();
function api_run(callable $fn): never { try {$fn();} catch (InvalidArgumentException $e) { json_error($e->getMessage(),422); } catch (RuntimeException $e) { json_error($e->getMessage(),403); } catch (Throwable $e) { error_log($e->getMessage()); json_error('Unable to process your request.',500); } }
