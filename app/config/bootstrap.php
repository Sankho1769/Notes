<?php
declare(strict_types=1);
require_once __DIR__ . '/config.php';
require_once __DIR__ . '/database.php';
require_once __DIR__ . '/session.php';
foreach (glob(dirname(__DIR__) . '/helpers/*.php') as $helper) require_once $helper;
require_once dirname(__DIR__) . '/services/ReminderService.php';
