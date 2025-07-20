<?php
use Google\Cloud\Firestore\FieldValue;
/* * * * * *
 * MotionModel class
 * protected/MotionModel.class.php
 *
 */
class DashboardSitesModel extends Firestore {
  public $controlsRef;


  public function __construct() {
      parent::__construct(['name' => 'Controls']);
      $this->controlsRef  = $this->db->collection('Controls');
  }

  public function getDashboardSitesDocument($siteID) {
      $dashboardSites = $this->getDocument('dashboardSites');
      return $dashboardSites[$siteID];
  }

   public function getDashboardSitesList() :string {
      $list = "<ul>\n";
      $dashboardSites = $this->getDocument('dashboardSites');
      foreach($dashboardSites as $site) {
         $id    = $site['siteID'];
         $range = $site['mapDefaultRange'];
         $name  = $site['siteName'];
         //Skips private site names
         if($site['siteIsListed']) {
            $list .= "\t<li><a href=\"https://dashboard.riverboattracker.com/dashboard/$id/$range\">$name</a></li>\n" ;
         }
      }
      return $list."</ul>\n";
   }

   public function siteIdIsValid($siteID) :bool {
      $listArray = [];
      $dashboardSites = $this->getDocument('dashboardSites');
      foreach($dashboardSites as $site) {
         $listArray[] = $site['siteID'];
      }
      return in_array($siteID, $listArray);
   }

  public function saveDashboardSite(array $dashboardSiteArray) {
    $ref = $this->db->collection("Controls")->document('dashboardSites');
    $data = [ $dashboardSiteArray['siteID'] => $dashboardSiteArray ];
    $ref->set($data, ["merge"=>true]);
    
  }
}