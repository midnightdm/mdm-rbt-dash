<?php

//handler to receive GET request of ip and site from AIS stations and save them to firestore


// INCLUDE FILE for all trigger alarm START locations

//Load configuration and initialize error handling
include_once('../../protected/config.php');
include_once('../../protected/helper_functions.php');


//Load Vendor dependencies
$autoload = $_SERVER['DOCUMENT_ROOT']."/../../vendor/autoload.php";
include_once($autoload);

//Load local classes
include_once('../../protected/Firestore.class.php');
include_once('../../protected/AisStationsModel.class.php');

//Load objects and get time
$asm  = new AisStationsModel();
$now  = new DateTime('now', new DateTimeZone('America/Chicago'));
$day  = $now->format("Ymd");
$msTs = $now->getTimestamp()*1000; //millisecond Timestamp
$when = $now->format(DateTime::ATOM);


//Grab parameters
if(isset($_GET['site']) && isset($_GET['ip'])) {
    $id = $_GET['site'];
    $ip = $_GET['ip'];

    //Bundle data in array
    $stationUpdate = [
        'checkInTs' => $msTs,
        'id' => $id,
        'ipAddress' => $ip,
        'when' => $when
    ];
    //Write updated to db  
    $asm->saveAisStations($stationUpdate);
    //Output to page
    $output = "<html><h1>$when -> $id-> $ip</h1></html>";
    echo $output;
} else {
    $theArray = var_dump($_GET);
    exit("<html><h1>The submitted URL was missing the paramaters neccessary to use this API.</h1>
    <pre>$theArray</pre>
    </html>");
}

    
?>