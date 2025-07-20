<?php
use Google\Cloud\Firestore\FieldValue;
/* * * * * *
 * MotionModel class
 * protected/MotionModel.class.php
 *
 */
class AisStationsModel extends Firestore {
  public $controlsRef;


  public function __construct() {
      parent::__construct(['name' => 'Controls']);
      $this->controlsRef  = $this->db->collection('Controls');
  }

  public function getAisStationsDocument() {
      return $this->getDocument('AisStations');
  }

  public function saveAisStations(array $aisStationArray) {
    $ref = $this->db->collection("Controls")->document('AisStations');
    $data = [$aisStationArray['id'] => $aisStationArray];
    $ref->set($data, ["merge"=>true]);
  }

   
}