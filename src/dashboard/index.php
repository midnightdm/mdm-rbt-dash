<?php
//Load configuration and classes
include_once('../../protected/config.php');
include_once('../../protected/helper_functions.php');


//Load Vendor dependencies
$autoload = $_SERVER['DOCUMENT_ROOT']."/../../vendor/autoload.php";
include_once($autoload);

//Load local classes
include_once('../../protected/Firestore.class.php');
include_once('../../protected/SitesListModel.class.php');


// Updated URL parsing for new structure
$requestUri = $_SERVER['REQUEST_URI'];
$path = parse_url($requestUri, PHP_URL_PATH);

// Remove /dashboard/ prefix if present
$path = preg_replace('#^/dashboard/?#', '', $path);

// Extract city and range from remaining path
$parts = array_filter(explode('/', trim($path, '/')));
$siteID = !empty($parts[0]) ? $parts[0] : null;
$range = !empty($parts[1]) ? intval($parts[1]) : 20;



//Load site configuration

$sitesListModel = new SitesListModel();

if ($siteID && $sitesListModel->siteIdIsValid($siteID)) {
    $popup = false;
    $data = $sitesListModel->getSiteData($siteID);
} else {
    // Show hero page with site selection
    $siteID = "regional";
    $list = $sitesListModel->getSitesList();
    $popup = true;
    $data = $sitesListModel->getSiteData($siteID);
}


$obj = array(
    'siteID' => $siteID,
    'siteName' => $data['siteName'],
    'mapZoomLevel' => $data['mapZoomLevel'],
    'siteCenter' => $data['siteCenter'],
    'siteIsListed' => $data['siteIsListed'],
    'range' => $range,
    'rangeCenter' => $data['siteMile'],
    'rangeUpper' => $data['siteMile'] + $range,
    'rangeLower' => $data['siteMile'] - $range,
    'tvMode' => $data['tvMode'],
    'privateMode' => $data['privateMode'],
    'version' => 'dashboard'
);
$json = json_encode($obj);

?>


<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta http-equiv="X-UA-Compatible" content="IE=edge">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="keywords" content="Mississippi River, Clinton IA, Clinton Iowa, Webcam, Transponder, Riverboat, Barge, Towing Vessel, Tow Boat">
  <link rel="shortcut icon" href="/images/favicon.ico" type="image/x-icon">
  <link href="https://vjs.zencdn.net/8.3.0/video-js.css" rel="stylesheet" />
  <link rel="stylesheet" href="/css/dashboard.css"> 
  <link rel="stylesheet" href="/css/highway-mile-marker.css">
  <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/animate.css/4.1.1/animate.min.css" />
  <style>
    @media (max-width: 767px) and (orientation: portrait) {
      #popup2 ul.site-select-list {
        columns: 1;
        column-gap: 0;
        width: min(90vw, 32rem);
        max-width: none;
        padding: 0;
      }

      #popup2 ul.site-select-list li {
        margin: 0 0 10px;
        border: 1px solid rgba(255, 248, 220, 0.45);
        border-radius: 10px;
        background: rgba(255, 255, 255, 0.08);
        text-align: left;
      }

      #popup2 ul.site-select-list li a {
        display: block;
        width: 100%;
        padding: 12px 16px;
        box-sizing: border-box;
      }
    }
  </style>
  <title>Riverboat Tracker Dashboard</title>
</head>
<body>

<div class="grid-container">

    <header class="grid-item" id="titlebar">
    <img id="logo-img" src="https://storage.googleapis.com/www.clintonrivertraffic.com/images/logo-towboat2.png">
      <div class="logo">
         <h1><a class="nounder" href="/"><span class="title">riverboat</span><span class="river" style="background-image: url(https://storage.googleapis.com/www.clintonrivertraffic.com/images/crushpixel-1625816-ID1625816-640x427.jpg)">tracker</span><span class="title">.com</span></a></h1>
      </div>
      <h1 id="headlineBtn"><?php echo $data['siteName'] ?></h1>
      <div style="text-align:center;padding:0 0; margin: 0px;"> <iframe id="clock" src="/shared/clock.html" width="300" height="240" frameborder="0" seamless></iframe></div>
    </header>
    
    <div class="grid-item" id="map1"></div>
    

    <div class="grid-item" id="vesslist"><h2 id="total-vessels">0 Vessels</h2>
      <section class="listMode">
        <ul id="all-vessels"></ul>
      </section>
    </div>
    

    <div class="grid-item" id="vessdata">
    <h2 id="data-title">DATA</h2>
      <div class="data-cont grid2-container">
        <div id="data-table">
          <ul id="selected-vessel"></ul>
        </div>
        <div id="img-frame"><img id="data-image" src="https://storage.googleapis.com/www.clintonrivertraffic.com/images/vessels/mmsi366917160.jpg"></div>&nbsp;&nbsp;&nbsp;<div id="map2" ></div>
      </div>
    </div>
    

    <div class="grid-item" id="vessevnt"><h2  id="quad3-label">EVENTS</h2>
      <div class="grid3-container">
        <div id="map3"></div>
        <div id="event-passenger">
          <ul id="passenger-ul">
            <!-- Block Updated by JavaScript -->
          </ul>  
        </div>
        <div id="event-other">
          <ul id="other-ul">
            <!-- Block Updated by JavaScript -->
          </ul> 
        </div>
      </div>
    </div>
    

    <div class="grid-item" id="waypoint"><h2 id="waypoint-label">WAYPOINT</h2>
      <video id="video">
        <source id="video-source" src="https://cabinur.clintonrivertraffic.com/stream/CabinUR.m3u8" type="application/x-mpegURL">
        <p class="vjs-no-js">
          To view this video please enable JavaScript, and consider upgrading to a web browser that
          <a href="https://videojs.com/html5-video-support/" target="_blank"
            >supports HTML5 video</a>
        </p>
      </video>
      <div id="waypoint-inner"></div>
    </div>
    
   

    <footer class="grid-item" id="newsbar"><p id="newstext"></p>
<?php if (getenv('HTACCESS_ACTIVE') === 'true') echo '<!-- .htaccess is active -->'; ?>
    </footer>  

</div>

<h2 id="overlay">MAP</h2>
  <div id="overlay2">
    <h3>VESSELS IN CAMERA RANGE</h3>
    <ul id="overlay-list">
    </ul>
  </div>
  <div id="overlay3"></div>
  
  
  
  <div id="popup1" class="popup">
    <div class="content">
      
       
      <h1>Tracker Mode</h1> 
      <p>Enable to follow a single vessel of your choice on the map.</p>
      <select id="tracker-options" class="input-field">
        <option value="null"></option>
      </select>
      <div class="input-field"><input type="radio" id="tracker-on" name="tracker-mode-switch" value="on">On</div>
      <div class="input-field"><input type="radio" id="tracker-off" name="tracker-mode-switch" default value="off">Off</div>
      <button id="sb1" class="second-button">Close</button>
      
     </div>
    </div>
  </div>

  <div id="popup2" class="popup<?php echo $popup ? " dialog": "" ?>">
    <div class="content">
      
       
      <h1>Select View Area</h1> 
      <p>Pick a valid river town on which to focus the map .  Bookmark the URL with whatever name you'd like to revisit. </p>
      <div class="site-list-controls">
        <button id="toggle-site-sort" class="second-button" type="button" data-sort="river">Sort: River Order</button>
      </div>
      <?php echo $list ?>
      <p>RBT tracks vessels by radio transponder. Our current receiving range is between Bellevue and Bettendorf. The URL ends with a mile range number you can change.</p>
      <ul>
      </ul>
      
     </div>
    </div>
  </div>

  <div id="popup3" class="popup">
    <div class="content">  
      <h1>Keyboard Shortcuts</h1> 
          <ul>
        <li><strong>CTRL+SPACE</strong> Last Vessel Announcement</li>
        <li><strong>SHIFT+SPACE</strong> Last Watched Vessel</li>
        <li><strong>SHIFT+HOME</strong> Reset Map Defaults</li>
        <li><strong>SHIFT+L</strong> List These Shortcuts</li>  
        <li><strong>SHIFT+T</strong> TV Promo Mode</li>  
        <li><strong>SHIFT+V</strong> Play Video Stream</li>
        <li><strong>SHIFT+F</strong> Video Full Window</li>
      </ul>
      <button id="sb3" class="second-button">Close</button>
      
     </div>
    </div>
  </div>


<script type="text/JavaScript">
  window.starterData = <?php echo $json ?>;
  console.log('Dashboard JSON content:', starterData);
</script>


   
   <!-- Load compiled dashboard script -->
   <script src="/js/dashboard/index.mjs"></script>
   
   <!-- Load Google Maps with callback -->
   <script async="async" defer="defer"
      src="https://maps.googleapis.com/maps/api/js?key=AIzaSyA6KlSt8IQBSm7TiDszs29bhKaVev-e1Tw&callback=initMap&libraries=marker">
   </script>  

   <script src="https://vjs.zencdn.net/8.3.0/video.min.js"></script>

   <!-- script src="https://cdnjs.cloudflare.com/ajax/libs/videojs-youtube/3.0.1/Youtube.js"></script -->
   <script src="https://cdnjs.cloudflare.com/ajax/libs/videojs-youtube/3.0.2/Youtube.min.js"></script> 

  <script type="text/JavaScript">
    //Detect screen resolution and adjust clock size
    const iframe = document.getElementById("clock");
    function resizeClock() {

      if(window.innerWidth < 1900) {
        iframe.attributes["src"].nodeValue = "/shared/clock720.html";
      } else if(window.innerWidth > 2200) {
        iframe.attributes["src"].nodeValue = "/shared/clock4k.html";
        iframe.attributes["width"].nodeValue = "400";
      } else {
        iframe.attributes["src"].nodeValue = "/shared/clock.html";
      }
      
    }
    window.addEventListener('resize', resizeClock);
    resizeClock();

    // Toggle Select View Area list sorting between source order and alphabetical.
    const sortButton = document.getElementById('toggle-site-sort');
    const siteList = document.getElementById('site-select-list');

    if (sortButton && siteList) {
      const listItems = Array.from(siteList.querySelectorAll('li'));
      listItems.forEach((item, index) => {
        item.dataset.riverIndex = String(index);
      });

      let sortMode = 'river';

      const applySort = () => {
        const items = Array.from(siteList.querySelectorAll('li'));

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

        items.forEach(item => siteList.appendChild(item));

        sortButton.dataset.sort = sortMode;
        sortButton.textContent = sortMode === 'alpha' ? 'Sort: Alphabetical' : 'Sort: River Order';
      };

      sortButton.addEventListener('click', () => {
        sortMode = sortMode === 'river' ? 'alpha' : 'river';
        applySort();
      });

      applySort();
    }
  </script>
</body>