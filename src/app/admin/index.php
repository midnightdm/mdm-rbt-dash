<?php
// /app/admin/index.php
// Private admin page — not part of the OPA router

// Simple HTTP Basic Auth for admin section

$valid_users = [
    'mikew' => 'TidalWave360',
    // 'otheruser' => 'otherPass',
];

$realm = 'Vessel Admin';

if (!isset($_SERVER['PHP_AUTH_USER'], $_SERVER['PHP_AUTH_PW']) ||
    !array_key_exists($_SERVER['PHP_AUTH_USER'], $valid_users) ||
    $valid_users[$_SERVER['PHP_AUTH_USER']] !== $_SERVER['PHP_AUTH_PW']) {

    header('WWW-Authenticate: Basic realm="'.$realm.'"');
    header('HTTP/1.0 401 Unauthorized');
    echo 'Authorization required.';
    exit;
}

?>
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <title>Admin - Last Vessel Editor</title>

    <link rel="stylesheet" href="/css/app.css">
    <link rel="stylesheet" href="/css/history.css">
    <style>
        body { padding: 1.5rem 2rem; }

        h1 { color: #2c3e50; margin-bottom: 0.4rem; }
        h1 + p { color: #666; margin-bottom: 1rem; }

        /* Column widths for admin variant */
        .admin-table .mmsi-cell  { width: 130px; }
        .admin-table .name-cell  { width: 280px; }
        .admin-table .type-cell  { width: 160px; }
        .admin-table .date-cell  { width: 160px; }
        .admin-table .action-cell,
        .admin-table .action-header { width: 130px; text-align: center; }

        /* Inline edit inputs */
        .admin-input {
            width: 95%;
            padding: 4px 6px;
            font-size: 0.9rem;
            border: 1px solid #aab;
            border-radius: 3px;
        }

        /* Action buttons */
        .edit-btn, .save-btn, .cancel-btn {
            padding: 4px 12px;
            border: none;
            border-radius: 4px;
            cursor: pointer;
            font-size: 0.85rem;
            font-weight: 600;
            margin: 0 2px;
        }
        .edit-btn   { background: #3498db; color: white; }
        .edit-btn:hover { background: #2980b9; }
        .save-btn   { background: #27ae60; color: white; }
        .save-btn:hover { background: #219a52; }
        .cancel-btn { background: #95a5a6; color: white; }
        .cancel-btn:hover { background: #7f8c8d; }

        /* Extra vessel fields row */
        .extra-fields-cell { background: #f0f4f8; padding: 0.5rem 1rem; border-top: none; }
        .extra-fields { display: flex; gap: 1.5rem; align-items: center; flex-wrap: wrap; }
        .extra-fields label { display: flex; align-items: center; gap: 0.4rem; font-size: 0.9rem; color: #444; }
        .url-input { width: 340px; }
    </style>
</head>

<body>
    <h1>Admin Vessel Editor</h1>
    <p>This page allows editing of the “last” passage list and vessel metadata.</p>

    <div id="admin-history-page">
        <div class="content-area">Loading…</div>
    </div>

    <script type="module" src="/js/app/modules/admin-history.mjs"></script>
</body>
</html>
