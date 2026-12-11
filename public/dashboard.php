<?php
$pageTitle='My Reminders';
$pageSubtitle='Plan Today, Succeed Tomorrow';
$active='dashboard';
$mainClass='reminders-page light-theme';
$topbarExtra='<div class="topbar-search"><span class="topbar-search-icon" aria-hidden="true">🔍</span><input id="board-search" type="search" placeholder="Search reminders..." aria-label="Search reminders"></div>';
require __DIR__.'/_layout.php';
?>
<section class="dashboard-grid"><section class="countdown-card"><p class="eyebrow">THE LONG VIEW</p><div class="countdown-card-head"><h2 data-countdown-label>16 October 2030</h2><button type="button" class="icon-btn countdown-edit-btn" data-countdown-edit title="Set your own countdown">✎ Edit</button></div><p class="muted" data-countdown-detail>09:00 · Asia/Kolkata</p><div class="countdown" data-countdown><span><b>—</b><small>Days</small></span><span><b>—</b><small>Hours</small></span><span><b>—</b><small>Minutes</small></span><span><b>—</b><small>Seconds</small></span></div></section><section class="overview"><div><p class="eyebrow">YOUR DAY</p><h2>Stay on course.</h2></div><button class="secondary" data-filter="today">Today’s schedule</button></section></section>
<section class="view-toggle-row"><div class="view-toggle" role="group" aria-label="Switch between board and list view"><button type="button" id="view-toggle-board" class="view-toggle-btn" aria-pressed="true">● Board</button><button type="button" id="view-toggle-list" class="view-toggle-btn" aria-pressed="false">List</button></div></section>
<section class="board-filters">
<div class="filter-group"><label for="board-filter-date">📅 Date</label><select id="board-filter-date"><option value="all">All Dates</option><option value="overdue">Overdue</option><option value="today">Today</option><option value="tomorrow">Tomorrow</option><option value="week">Next 7 Days</option></select></div>
<div class="filter-group"><label for="board-filter-remaining">🕐 Time Remaining</label><select id="board-filter-remaining"><option value="all">Any Time</option><option value="overdue">Overdue</option><option value="lt1">Less than 1 hour</option><option value="1to6">1 – 6 hours</option><option value="6to24">6 – 24 hours</option><option value="1to3d">1 – 3 days</option><option value="3plus">3+ days</option></select></div>
<div class="filter-group"><label for="board-filter-status">🚩 Status</label><select id="board-filter-status"><option value="all">All Status</option><option value="critical">Crucial</option><option value="high">High</option><option value="medium">Mid</option><option value="low">Low</option><option value="none">No Urgency</option></select></div>
<button class="secondary" id="board-clear-filters" type="button">↺ Clear Filters</button>
</section>
<section class="board-layout" id="board-layout">
<div id="reminder-board" class="reminder-board" aria-live="polite"></div>
<div id="reminder-list-view" class="reminder-list" aria-live="polite" hidden></div>
<aside id="board-details-panel" class="board-details-panel" aria-live="polite" hidden>
<div class="board-details-head"><h2 id="board-details-title">Reminder</h2><button class="icon-btn" type="button" data-close-details aria-label="Close">×</button></div>
<div class="board-details-body">
<p class="board-details-countdown" id="board-details-countdown"></p>
<dl id="board-details-fields" class="board-details-fields"></dl>
<p id="board-details-description" class="muted"></p>
</div>
<div class="form-actions"><button type="button" class="secondary" id="board-details-delete">🗑 Delete</button><button type="button" class="secondary" id="board-details-edit">✏️ Edit</button><button type="button" class="primary" data-close-details>Close</button></div>
</aside>
</section>
<script src="../assets/js/dashboard.js"></script>
<?php require __DIR__.'/_footer.php'; ?>
