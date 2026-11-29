<?php
// src/app/index.php
// Similar structure but for the interactive app version
include_once('../../protected/config.php');
include_once('../../protected/helper_functions.php');
include_once('../../protected/SitesListModel.class.php');

// URL parsing logic
$requestUri = $_SERVER['REQUEST_URI'];
$path = parse_url($requestUri, PHP_URL_PATH);
$path = preg_replace('#^/app/?#', '', $path);

$parts = array_filter(explode('/', trim($path, '/')));
$siteID = !empty($parts[0]) ? $parts[0] : null;
$range = !empty($parts[1]) ? intval($parts[1]) : 20;
$page = !empty($parts[2]) ? $parts[2] : 'maps';

$sitesModel = new SitesListModel();
$showSiteSelectPopup = false;
$siteSelectList = '';

if (!$siteID || !$sitesModel->siteIdIsValid($siteID)) {
    $showSiteSelectPopup = true;
    $siteID = 'regional';
    $siteSelectList = $sitesModel->getSitesList('/app');
}

$siteData = $sitesModel->getSiteData($siteID);
$siteName = $siteData['siteName'] ?? 'Unknown Area';

// Guard: If the request path looks like an asset path accidentally routed through /app
// Example: /app/js/app/index.js causes siteID=js, page=index.js
if ($siteID === 'js' && ($page === 'index.js' || $page === 'index.php')) {
    header('Location: /app');
    exit; // Prevent rendering full app with broken context
}

$host = $_SERVER['HTTP_HOST'];

switch (true) {
    case (stripos($host, 'clintonrivertraffic.com') !== false):
        $brand = 'clinton';
        break;
    case (stripos($host, 'qcrivertraffic.com') !== false):
        $brand = 'qc';
        break;
    default:
        $brand = 'riverboat-tracker';
        break;
}

switch ($brand) {
    case 'clinton':
        $logo = '<h1><a class="nounder" href="/">clinton<span>river</span>traffic</a></h1>';
        $title = 'Clinton River Traffic';
        $rhost = 'https://www.clintonrivertraffic.com';
        break;
    case 'qc':
        $logo = '<h1><a class="nounder"   href="/">qc<span>river</span>traffic</a></h1>';
        $title = 'Quad Cities River Traffic';
        $rhost = 'https://www.qcrivertraffic.com';
        break;
    default:
        $logo = '<h1><a class="nounder" href="/">riverboat<span> tracker</span>.com</a></h1>';
        $title = 'Riverboat Tracker';
        $rhost = 'https://riverboattracker.com';
        break;
}

$obj = array(
    'siteID' => $siteID ?: 'regional',
    'siteName' => $siteName,
    'brand' => $brand,
    'title' => $title,
    'range' => $range,
    'rhost' => $rhost,
    'currentPage' => $page,
    'version' => 'app'
);
$json = json_encode($obj);
?>

<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <base href="/">
    <title><?= $title ?> Interactive</title>
    <link rel="stylesheet" href="/css/app.css">
    <link rel="stylesheet" href="/css/map.css">
    <link rel="stylesheet" href="/css/activity.css">
    <link rel="stylesheet" href="/css/history.css">
    <link rel="stylesheet" href="/css/other.css">
    <link rel="stylesheet" href="/css/highway-mile-marker.css">
    <link rel="stylesheet" href="/css/mapsmobile.css">

    <!-- Replace FontAwesome JS with CSS version -->
    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.1/css/all.min.css" integrity="sha512-DTOQO9RWCH3ppGqcWaEA1BIZOC6xxalwEsw9c2QQeAIftl+Vegovlnee1c9QX4TctnWMn13TZye+giMm8e2LwA==" crossorigin="anonymous" referrerpolicy="no-referrer" />
    

    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Merriweather+Sans:wght@400;600;700&family=Rubik:wght@400;500;600&display=swap" rel="stylesheet">
    <style>
        @media (max-width: 767px) and (orientation: portrait) {
            .app-site-popup ul.site-select-list {
                columns: 1;
                column-gap: 0;
                width: min(90vw, 32rem);
                max-width: none;
                padding: 0;
            }

            .app-site-popup ul.site-select-list li {
                margin: 0 0 10px;
                border: 1px solid rgba(255, 248, 220, 0.45);
                border-radius: 10px;
                background: rgba(255, 255, 255, 0.08);
                text-align: left;
            }

            .app-site-popup ul.site-select-list li a {
                display: block;
                width: 100%;
                padding: 12px 16px;
                box-sizing: border-box;
            }
        }
    </style>

</head>
<body>
    <header>
        <div class="header-top">
            <div class="logo">
                <?= $logo ?>
                <img id="logo-img" src="https://storage.googleapis.com/www.clintonrivertraffic.com/images/logo-towboat2.png" 
                     alt="Towboat with 9 barges" title="The logo image shows a tow boat pushing 9 barges.">
            </div>
            
            <div class="site-info" id="site-info">
                <span id="site-label">Loading...</span>
            </div>
        </div>

        <nav class="main-nav" id="main-nav">
            <!-- Mobile site info in nav bar -->
            <div class="mobile-site-info" id="mobile-site-info">
                <button class="mobile-hamburger" id="mobile-hamburger">
                    <i class="fa-solid fa-bars"></i>
                </button>
                <span id="mobile-site-label">Loading...</span>
                <span id="mobile-range-display">Range: <span id="mobile-range-value">20</span> miles</span>
                <span class="mobile-live-count" id="mobile-live-count">0 LIVE</span>
            </div>

            <ul class="nav-menu" id="nav-menu">
                <li class="nav-item mobile-only">
                    <button class="nav-button mobile-menu-toggle" id="mobile-toggle">
                        <i class="fa-solid fa-bars"></i>
                        Menu
                    </button>
                </li>
                <li class="nav-item">
                    <button class="nav-button" data-page="activity" data-tooltip="What vessels have passed & where">
                        Activity
                    </button>
                </li>
                <li class="nav-item">
                    <button class="nav-button" data-page="history" data-tooltip="Pick a vessel. View its logs.">
                        History
                    </button>
                </li>
                <li class="nav-item">
                    <button class="nav-button" data-page="maps" data-tooltip="See live vessel positions">
                        Maps
                    </button>
                </li>
                <li class="nav-item">
                    <button class="nav-button" data-page="other" data-tooltip="More river cities and views">
                        Other
                    </button>
                </li>
                <li class="nav-item">
                    <button class="nav-button" data-page="waypoints" data-tooltip="All recent passages of a place">
                        Waypoints
                    </button>
                </li>
                <li class="nav-item">
                    <button class="nav-button settings-toggle" id="settings-toggle" data-tooltip="Map settings and controls">
                        <i class="fa-solid fa-gear"></i>
                        Settings
                    </button>
                </li>
            </ul>
        </nav>

        <!-- Sub-navigation (appears for some pages) -->
        <nav class="sub-nav" id="sub-nav" style="display: none;">
            <div class="sub-nav-content" id="sub-nav-content">
                <!-- Dynamic sub-menu buttons will be inserted here -->
            </div>
        </nav>
    </header>

    <!-- Mobile menu overlay -->
    <div class="mobile-menu-overlay" id="mobile-menu-overlay"></div>
    
    <!-- Mobile hamburger slide-out menu -->
    <div class="mobile-slide-overlay" id="mobile-slide-overlay"></div>
    <div class="mobile-slide-menu" id="mobile-slide-menu">
        <div class="mobile-slide-header">
            <h3>Navigation</h3>
            <button class="mobile-slide-close" id="mobile-slide-close">
                <i class="fa-solid fa-times"></i>
            </button>
        </div>
        <div class="mobile-slide-content">
            <button class="mobile-slide-nav-btn" data-page="activity">
                <i class="fa-solid fa-chart-line"></i>
                Activity
            </button>
            <button class="mobile-slide-nav-btn" data-page="history">
                <i class="fa-solid fa-clock"></i>
                History
            </button>
            <button class="mobile-slide-nav-btn" data-page="maps">
                <i class="fa-solid fa-map"></i>
                Maps
            </button>
            <button class="mobile-slide-nav-btn" data-page="other">
                <i class="fa-solid fa-globe"></i>
                Other
            </button>
            <button class="mobile-slide-nav-btn" data-page="waypoints">
                <i class="fa-solid fa-location-dot"></i>
                Waypoints
            </button>
        </div>
    </div>

    <!-- Settings popup dialog -->
    <div class="settings-overlay" id="settings-overlay">
        <div class="settings-dialog" id="settings-dialog">
            <div class="settings-header">
                <h3>Map Settings</h3>
                <button class="settings-close" id="settings-close">
                    <i class="fa-solid fa-times"></i>
                </button>
            </div>
            <div class="settings-content">
                <div class="setting-group">
                    <label>Map Type:</label>
                    <div class="setting-buttons">
                        <button id="settings-roadmap-btn" class="setting-btn active" data-map-mode="roadmap">Roadmap</button>
                        <button id="settings-satellite-btn" class="setting-btn" data-map-mode="satellite">Satellite</button>
                    </div>
                </div>
                
                <div class="setting-group">
                    <label>View Mode:</label>
                    <div class="setting-buttons">
                        <button id="settings-tile-view-btn" class="setting-btn active" data-view-mode="tiles">Tile</button>
                        <button id="settings-list-view-btn" class="setting-btn" data-view-mode="list">List</button>
                    </div>
                </div>
                
                <div class="setting-group">
                    <label>Audio Announcements:</label>
                    <div class="setting-buttons">
                        <button id="settings-toggle-announcements" class="setting-btn audio-toggle" data-announcements-toggle>
                            <span class="audio-led" data-announcements-led></span>
                            Announcements
                        </button>
                    </div>
                </div>
            </div>
        </div>
    </div>

    <main id="main-content">
        <!-- Activity Page Template -->
        <section id="activity-page" class="page-template" style="display: none;">
            <div class="page-header">
                <p>Recent vessel passages and movements in your selected area</p>
            </div>
            <div class="content-area">
                <div class="activity-filters">
                </div>
                <h1 id="activity-date-label"></h1>
                <div class="activity-list" id="activity-list">
                    <div class="loading">Loading vessel activity...</div>
                </div>
            </div>
        </section>

        <!-- History Page Template -->
        <section id="history-page" class="page-template" style="display: none;">
            <div class="page-header">
                <p>Search and view detailed logs for specific vessels</p>
            </div>
            <div class="content-area">
                <div class="search-area">
                    <input type="text" id="vessel-search" placeholder="Search vessel name or MMSI...">
                    <button id="search-btn">Search</button>
                </div>
                <div class="vessel-history" id="vessel-history">
                    <div class="placeholder">Select a vessel to view its history</div>
                </div>
            </div>
        </section>

        <!-- Maps Page Template -->
        <section id="maps-page" class="page-template">
            <div class="page-header">
                <div class="page-submenu">
                    <div class="submenu-left">
                        <div class="submenu-group">
                            <label>Map Type:</label>
                            <button id="roadmap-btn" class="submenu-btn active" data-map-mode="roadmap">Roadmap</button>
                            <button id="satellite-btn" class="submenu-btn" data-map-mode="satellite">Satellite</button>
                        </div>
                        <div class="submenu-group">
                            <label>View:</label>
                            <button id="tile-view-btn" class="submenu-btn active" data-view-mode="tiles">Tile</button>
                            <button id="list-view-btn" class="submenu-btn" data-view-mode="list">List</button>
                        </div>
                    </div>
                    <div class="submenu-right">
                        <button id="toggle-announcements" class="audio-toggle" data-announcements-toggle>
                            <span class="audio-led" data-announcements-led></span>
                            Announcements
                        </button>
                    </div>
                </div>
            </div>
            
            <div class="content-area maps-layout">
                <div class="map-container">
                    <div id="imap" class="widemap"></div>
                </div>
                
                <div class="vessel-sidebar">
                    <div class="sidebar-header">
                        <h3 id="vessel-count-title" class="vessel-count-title">0 LIVE</h3>
                    </div>
                    
                    <div class="vessel-display" id="vessel-display">
                        
                        <div id="vessel-tiles" class="vessel-tiles">
                            <div id="vessel-list" class="vessel-grid">
                                <!-- Vessel cards will be inserted here -->
                            </div>
                            <div id="no-vessels" class="no-vessels" style="display: none;">
                                <p>No vessels in range</p>
                            </div>
                        </div>
                        
                        <!-- Mobile carousel navigation (integrated with vessel tiles) -->
                        <div class="mobile-carousel-controls mobile-carousel-prev" id="mobile-carousel-prev" style="display: none;">
                            <button class="carousel-btn" id="carousel-prev">‹</button>
                        </div>
                        
                        <div class="mobile-carousel-controls mobile-carousel-next" id="mobile-carousel-next" style="display: none;">
                            <button class="carousel-btn" id="carousel-next">›</button>
                        </div>
                        
                        <div id="vessel-list-view" class="vessel-list-view" style="display: none;">
                            <!-- List view will be added here -->
                        </div>
                    </div>
                    
                    <!-- Mobile control buttons (hidden on desktop) -->
                    <div class="mobile-controls" id="mobile-controls" style="display: none;">
                        <fieldset>
                            <legend>View</legend>
                            <button class="mobile-control-btn" id="mobile-list-btn">
                                List
                            </button>
                        </fieldset>
                         
                        
                        <fieldset>
                            <legend>Advance</legend>
                            <button class="mobile-control-btn" id="mobile-auto-btn">
                                Off
                            </button>
                        </fieldset>

                        
                        <fieldset class="mobile-delay-control">
                            <legend>Delay</legend>
                            <div>
                                <input type="range" id="mobile-delay-slider" min="2" max="60" value="7">
                                <span id="mobile-delay-display">7s</span>
                            </div>
                        </fieldset>
                        
                        <fieldset>
                            <legend>Map</legend>
                            <button class="mobile-control-btn" id="mobile-satellite-btn">
                            Satellite
                            </button>
                        </fieldset>
                        
                    </div>
                </div>
            </div>
        </section>

        <!-- Other Page Template -->
        <section id="other-page" class="page-template" style="display: none;">
            <div class="page-header">
                <p>Explore river traffic in different cities and regions</p>
            </div>
            <div class="content-area">
                <div class="location-grid" id="location-grid">
                    <div class="location-card" data-site="clinton">
                        <h3>Clinton</h3>
                        <p>Lock & Dam 13</p>
                    </div>
                    <div class="location-card" data-site="qc">
                        <h3>Quad Cities</h3>
                        <p>Arsenal Bridge Area</p>
                    </div>
                    <div class="location-card" data-site="dubuque">
                        <h3>Dubuque</h3>
                        <p>Lock & Dam 11</p>
                    </div>
                    <div class="location-card" data-site="keokuk">
                        <h3>Keokuk</h3>
                        <p>Lock & Dam 19</p>
                    </div>
                </div>
            </div>
        </section>

        <!-- Waypoints Page Template -->
        <section id="waypoints-page" class="page-template" style="display: none;">
            <div class="page-header">
                <p>Recent vessel passages at key river waypoints</p>
            </div>
            <div class="content-area">
                <div class="waypoint-selector">
                    <select id="waypoint-select">
                        <option value="all">All Waypoints</option>
                        <option value="lock13">Lock & Dam 13</option>
                        <option value="arsenal">Arsenal Bridge</option>
                        <option value="bridge">I-80 Bridge</option>
                    </select>
                    <button id="refresh-waypoints">Refresh</button>
                </div>
                <div class="waypoint-passages" id="waypoint-passages">
                    <div class="loading">Loading waypoint data...</div>
                </div>
            </div>
        </section>
    </main>

    <div id="app-site-popup" class="app-site-popup<?php echo $showSiteSelectPopup ? ' dialog' : ''; ?>">
        <div class="content">
            <h1>Select View Area</h1>
            <p>Pick a valid river town to focus the map. Bookmark the URL to revisit quickly.</p>
            <div class="site-list-controls">
                <button id="toggle-site-sort" class="site-sort-button" type="button" data-sort="river">Sort: River Order</button>
            </div>
            <?php echo $siteSelectList; ?>
            <p>RBT tracks vessels by radio transponder. Adjust the final URL range value to expand or reduce miles shown.</p>
        </div>
    </div>

    <!-- Tooltip for navigation -->
    <div id="nav-tooltip" class="nav-tooltip" style="display: none;"></div>

        <script>window.appData = <?= $json ?>;</script>
        <script >
        window.initMap = function() {
            // The actual app initialization will be handled by index.js
            // index.js will check if window.initMap is called and then create RiverboatApp
            console.log('[Tracer] DUMMY window.initMap called from index.php')
        };
        </script>
        <script async defer src="https://maps.googleapis.com/maps/api/js?key=AIzaSyA6KlSt8IQBSm7TiDszs29bhKaVev-e1Tw&callback=initMap&loading=async&v=weekly&libraries=marker"></script>
        <?php $appJsMTime = @filemtime(__DIR__ . '/../../dist/html/js/app/index.js'); $v = $appJsMTime ?: time(); ?>
        <script type="module" src="/js/app/index.mjs?v=<?= $v ?>" crossorigin="anonymous"></script>
        <script src="https://cdnjs.cloudflare.com/ajax/libs/date-fns/4.1.0/cdn.min.js"></script>
        <script>
            const appSortButton = document.getElementById('toggle-site-sort');
            const appSiteList = document.getElementById('site-select-list');

            if (appSortButton && appSiteList) {
                const listItems = Array.from(appSiteList.querySelectorAll('li'));
                listItems.forEach((item, index) => {
                    item.dataset.riverIndex = String(index);
                });

                let sortMode = 'river';

                const applySort = () => {
                    const items = Array.from(appSiteList.querySelectorAll('li'));
                    items.sort((a, b) => {
                        if (sortMode === 'alpha') {
                            const nameA = (a.dataset.siteName || a.textContent || '').toLowerCase();
                            const nameB = (b.dataset.siteName || b.textContent || '').toLowerCase();
                            return nameA.localeCompare(nameB);
                        }

                        const indexA = Number(a.dataset.riverIndex || '0');
                        const indexB = Number(b.dataset.riverIndex || '0');
                        return indexA - indexB;
                    });

                    items.forEach(item => appSiteList.appendChild(item));
                    appSortButton.dataset.sort = sortMode;
                    appSortButton.textContent = sortMode === 'alpha' ? 'Sort: Alphabetical' : 'Sort: River Order';
                };

                appSortButton.addEventListener('click', () => {
                    sortMode = sortMode === 'river' ? 'alpha' : 'river';
                    applySort();
                });

                applySort();
            }
        </script>
</body>
</html>
