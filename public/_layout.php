<?php
require_once dirname(__DIR__).'/app/config/bootstrap.php';
require_auth();
$pageTitle=$pageTitle??'BOARDING';
$pageSubtitle=$pageSubtitle??'';
$active=$active??'';
$mainClass=$mainClass??'';
$topbarExtra=$topbarExtra??'';
$me=current_user();
$wallpaper='linear-gradient(135deg,#0b1020,#1e1b4b)';
$nameParts=array_values(array_filter(preg_split('/\s+/', trim((string)($me['full_name'] ?? '')))));
if (count($nameParts) >= 2) { $initials=mb_strtoupper(mb_substr($nameParts[0],0,1).mb_substr(end($nameParts),0,1)); }
elseif (count($nameParts) === 1) { $initials=mb_strtoupper(mb_substr($nameParts[0],0,2)); }
else { $initials='?'; }
$navIcons=['dashboard'=>'🗒️','calendar'=>'📅','timeline'=>'⏳','settings'=>'⚙️','fullscreen'=>'🖥️'];
?>
<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="csrf-token" content="<?= e(csrf_token()) ?>"><title><?= e($pageTitle) ?> · BOARDING</title><link rel="stylesheet" href="../assets/css/style.css"></head><body style="--wallpaper:<?= e($wallpaper) ?>"><div class="app-shell"><aside class="sidebar" id="sidebar"><a class="brand" href="dashboard.php">BOARD<span>ING</span></a><nav><?php foreach(['dashboard'=>'Reminders','calendar'=>'Calendar','timeline'=>'Timeline','settings'=>'Settings','fullscreen'=>'Focus mode'] as $slug=>$name): ?><a class="<?= $active===$slug?'active':'' ?>" href="<?= $slug ?>.php"><span class="nav-icon" aria-hidden="true"><?= $navIcons[$slug] ?? '•' ?></span><?= e($name) ?></a><?php endforeach; ?><a href="logout.php"><span class="nav-icon" aria-hidden="true">🚪</span>Log out</a></nav></aside><main class="<?= e($mainClass) ?>"><header class="topbar"><button class="menu-btn" data-menu aria-label="Open navigation">☰</button><div><p class="eyebrow">PERSONAL PRODUCTIVITY</p><h1><?= e($pageTitle) ?></h1><?php if($pageSubtitle!==''): ?><p class="page-subtitle"><?= e($pageSubtitle) ?></p><?php endif; ?></div><div class="topbar-right"><?php if($topbarExtra!=='') echo $topbarExtra; ?><button class="primary" data-open-reminder>＋ New reminder</button><div class="user-chip-top"><span class="avatar-circle"><?= e($initials) ?></span><span class="user-chip-name"><?= e($me['full_name']) ?></span><span class="chevron" aria-hidden="true">⌄</span></div></div></header>
<?php require __DIR__.'/_modal.php'; ?><script src="../assets/js/app.js"></script><script src="../assets/js/reminders.js"></script>


