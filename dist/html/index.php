<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title><?= $brand ?> - River Boat Tracker</title>
    <link rel="stylesheet" href="/css/hero.css">
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Merriweather+Sans:wght@400;600;700&display=swap" rel="stylesheet">
</head>
<body>
<?php
$host = $_SERVER['HTTP_HOST'];

switch (true) {
    case (stripos($host, 'clintonrivertraffic.com') !== false):
        $brand = 'clinton';
        break;
    case (stripos($host, 'qcrivertraffic.com') !== false):
        $brand = 'qc';
        break;
    default:
        $brand = 'Riverboat Tracker';
        break;
}

switch ($brand) {
    case 'Clinton':
        $logo = '<h1>clinton<span>river</span>traffic</h1>';
        break;
    case 'Quad Cities':
        $logo = '<h1>qc<span>river</span>traffic</h1>';
        break;
    default:
        $logo = '<h1>riverboat<span> tracker</span>.com</h1>';
        break;
}
?>

<video id="videoBG" autoplay muted loop playsinline>
    <source src="https://storage.googleapis.com/www.clintonrivertraffic.com/images/crt-background-vid.mp4" type="video/mp4">
</video>

<div class="hero-container">
    <div class="logo">
        <?= $logo ?>
    </div>

    <div class="content-card">
        <h1>Welcome</h1>
        <ul>
            <li>This website maps and logs the radio transponders of riverboats.</li>
            <li>Our network covers Iowa's Mississippi River border from Sabula to Muscatine</li>
        </ul>
    </div>

    <div class="content-card">
        <h1>Choose:</h1>
        <div class="choose-menu">
            <div class="menu-item">
                <a href="/dashboard" class="menu-button">Dashboard</a>
                <div class="tooltip">
                    Optimized for wide displays. Has vessel locations, live map and a webcam all on one screen.
                </div>
            </div>
            <div class="menu-item">
                <a href="https://www.clintonrivertraffic.com/live" class="menu-button">Interactive App</a>
                <div class="tooltip">
                    Best for mobile. Includes waypoint notices, passage logs and live vessel locations.
                </div>
            </div>
        </div>
    </div>
</div>

<!-- Debug info -->
<!-- Host: <?= $_SERVER['HTTP_HOST'] ?> -->
</body>
</html>