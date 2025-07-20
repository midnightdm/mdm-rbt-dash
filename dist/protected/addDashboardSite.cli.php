<?php


//Load configuration and initialize error handling
include_once('config.php');
include_once('helper_functions.php');
set_error_handler('errorHandler', E_ALL);

//Load Vendor dependencies
$autoload = "D:/dev/mdm-rbt-dash/local-scripts/vendor/autoload.php";
include_once($autoload);
$cli = true;

//Load local classes
include_once('Firestore.class.php');
include_once('DashboardSitesModel.class.php');

//Edit array data before running


$data = [
    'idTime' => [
        ['min' => 59, 'sec'=> 45, 'videoIsFull'=> true],
    ],
    'isDisabled' => false,
    'mapDefaultRange'=>100,
    'mapZoomLevel' => 9,
    'privateMode' => false,
    'promoSources' =>
        ['promo1-melody.m3u8', 'promo2-duchess.m3u8', 'promo3-queen.m3u8','promo-lock.m3u8' ],
    'resetTime' => [
        ['min'=>35, 'sec'=> 30]
    ],
    'showVideo' => true,
    'showVideoOn' => true,
    'siteCenter' => ['lat'=> 41.5350474, 'lng'=>-90.4997822],
    'siteID' => 'regional',
    'siteIsListed' => true,
    'siteMile' => 486,
    'siteName' => "Regional",
    'srcID' => 'PortByron',
    'tvMode' => true,
    'vesselsInRange' => ["None"],
    'videoIsFull' => false,
    'videoIsPassingCloseup'=> false,
    'videoProgram' => ['date'=>5, 'hour'=>2, 'min'=> 0, 'month'=> 11, 'sec'=> 0, 'source'=> 'waypoint-notifications.m3u8', 'title'=>'Waypoint Notifications', 'videoIsFull'=>false],
    'zoom'=> 0
];

$asm = new DashboardSitesModel();
$asm->saveDashboardSite($data);


echo "Added {$data['siteID']}";

?>