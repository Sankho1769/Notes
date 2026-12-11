<?php require_once dirname(__DIR__).'/_bootstrap.php'; validate_csrf(); json_response(false,'Template storage is not available in the current database.',null,501);
