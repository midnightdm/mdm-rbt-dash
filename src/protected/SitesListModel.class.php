<?php
/* * * * * *
 * SitesListModel class
 * protected/SitesListModel.class.php
 *
 */
class SitesListModel {
    private function getConfigPath() :string {
        $candidates = [];

        if (!empty($_SERVER['DOCUMENT_ROOT'])) {
            $candidates[] = rtrim($_SERVER['DOCUMENT_ROOT'], '/\\') . '/shared/site-config-new.json';
            $candidates[] = rtrim($_SERVER['DOCUMENT_ROOT'], '/\\') . '/../shared/site-config-new.json';
        }

        $candidates[] = __DIR__ . '/../html/shared/site-config-new.json';
        $candidates[] = __DIR__ . '/../shared/site-config-new.json';

        foreach ($candidates as $path) {
            if (is_readable($path)) {
                return $path;
            }
        }

        throw new RuntimeException(
            'Config file not readable. Tried: ' . implode(', ', $candidates) . ' | cwd=' . getcwd()
        );
    }

    private function getSitesMap() :array {
        $path = $this->getConfigPath();
        $raw = file_get_contents($path);
        $data = json_decode($raw, true);

        if (!is_array($data)) {
            throw new RuntimeException('Invalid JSON in: ' . $path);
        }

        $sites = $data['sites'] ?? [];
        if (!is_array($sites)) {
            throw new RuntimeException('Missing or invalid sites object in: ' . $path);
        }

        return $sites;
    }

    public function getSitesList(string $basePath = '/dashboard') :string {
        $list = "<ul class=\"site-select-list\" id=\"site-select-list\">\n";
        $basePath = rtrim($basePath, '/');
        $sites = $this->getSitesMap();

        foreach($sites as $site) {
                 $id    = $site['siteID'];
                 $range = $site['mapDefaultRange'];
                 $name  = $site['siteName'];
                 $state = (string)($site['siteState'] ?? '');
                 $stateLower = strtolower($state);
                 $stateClass = trim($state . ' ' . $stateLower);
                 $safeStateClass = htmlspecialchars($stateClass, ENT_QUOTES, 'UTF-8');
                 $safeName = htmlspecialchars($name, ENT_QUOTES, 'UTF-8');
                 $safeId = htmlspecialchars($id, ENT_QUOTES, 'UTF-8');
                 $safeState = htmlspecialchars($stateLower, ENT_QUOTES, 'UTF-8');
                 $rangeValue = (int)$range;
             //Skips private site names
             if($site['siteIsListed']) {
                     $href = $basePath . '/' . rawurlencode($id) . '/' . $rangeValue;
                     $list .= "\t<li class=\"$safeStateClass\" data-site-id=\"$safeId\" data-site-name=\"$safeName\" data-site-state=\"$safeState\"><a href=\"$href\">$safeName</a></li>\n" ;
             }
        }
        return $list."</ul>\n";
     }

    public function getSiteData($siteID) :array {
        $sites = $this->getSitesMap();
        foreach($sites as $site) {
            if($site['siteID'] === $siteID) {
                return $site;
            }
        }
        return [];
     }

    public function siteIdIsValid($siteID) :bool {
        $listArray = [];
        $sites = $this->getSitesMap();
        foreach($sites as $site) {
            $listArray[] = $site['siteID'];
        }
        return in_array($siteID, $listArray);
     }
}