"use strict";
(self["webpackChunkmdm_rbt_dash"] = self["webpackChunkmdm_rbt_dash"] || []).push([["src_app_modules_maps_js"],{

/***/ "./src/app/modules/maps.js":
/*!*********************************!*\
  !*** ./src/app/modules/maps.js ***!
  \*********************************/
/***/ ((__unused_webpack_module, __webpack_exports__, __webpack_require__) => {

__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   MapsModule: () => (/* binding */ MapsModule)
/* harmony export */ });
// src/app/modules/maps.js
class MapsModule {
    constructor(app) {
        this.app = app;
        this.config = null;
        this.globalConfig = null;
        this.liveScans = [];
        this.listViewScans = [];
        this.liveScanInterval = null;
        this.announcementsEnabled = false;
        
        // Track which vessel details are currently open
        this.openDetailUnits = new Set();
        
        // Preserve LiveScanModel essential properties
        this.labelIndex = 0;
        this.lab = null; // Will load from config
        this.map1 = null;
        this.infoWindow = null;
        this.googleMapsLoaded = false;
        
        // Map markers configuration and storage
        this.mapMarkersConfig = null;
        this.polylines = {};
        this.mileMarkersList = [];
        this.mileMarkerLabels = [];
        
        // Mobile carousel state
        this.currentCarouselIndex = 0;
        this.carouselAutoEnabled = true;
        this.carouselDelay = 7; // seconds
        this.carouselInterval = null;
    }

    async initialize() {
        console.log('Initializing Maps module');
        
        // Load site configuration first
        await this.loadSiteConfig();
        
        // Load map markers configuration (needed for List View even without Google Maps)
        await this.loadMapMarkersConfig();
        
        // Add delay before trying to initialize Google Maps
        console.log('Waiting for Google Maps API...');
        await new Promise(resolve => setTimeout(resolve, 2000));
        
        // Now try to initialize Google Maps
        await this.initializeGoogleMap();
        
        this.setupAnnouncementsToggle();
        this.setupResponsiveUpdates();
        this.startLiveScan();
        
        // Setup mobile-specific layout and behavior
        this.setupMobileLayout();
    }

    async loadSiteConfig() {
        try {
            const response = await fetch('/shared/site-config.json');
            const siteData = await response.json();
            
            // Store global config values
            this.globalConfig = {
                fetchLiveScanUrl: siteData.fetchLiveScanUrl,
                lab: siteData.lab,
                logoUrl: "https://storage.googleapis.com/www.clintonrivertraffic.com/images/logo-towboat2.png"
            };
            
            // Get site-specific config
            this.config = siteData.sites[this.app.siteID];
            
            if (!this.config) {
                throw new Error(`Site configuration not found for: ${this.app.siteID}`);
            }
            
            // Use the global lab string
            this.lab = this.globalConfig.lab;
            
            console.log('Loaded site config:', this.config);
            console.log('Global config:', this.globalConfig);
            
        } catch (error) {
            console.error('Error loading site config:', error);
            // Fallback configuration
            this.globalConfig = {
                fetchLiveScanUrl: "https://mongorest.riverboattracker.com/live/json",
                lab: "_ABCDEFGHIJKLMNOPQRSTUVWXYZ*#@&~1234567890abcdefghijklmnopqrstuvwxyz",
                logoUrl: "https://storage.googleapis.com/www.clintonrivertraffic.com/images/logo-towboat2.png"
            };
            this.config = {
                mapZoomLevel: 15,
                siteName: "Unknown Area",
                mapDefaultRange: 20,
                siteCenter: {
                    lat: 41.8709102,
                    lng: -90.184084
                }
            };
            this.lab = this.globalConfig.lab;
        }
    }

    // Load shared marker configuration from JSON file
    async loadMapMarkersConfig() {
        if (!this.mapMarkersConfig) {
            try {
                const response = await fetch('/shared/map-markers.json');
                if (!response.ok) {
                    throw new Error(`HTTP error! status: ${response.status}`);
                }
                this.mapMarkersConfig = await response.json();
            } catch (error) {
                console.error('Error loading map markers config:', error);
                // Fallback to empty config if loading fails
                this.mapMarkersConfig = {
                    waypointLines: [],
                    mileMarkers: [],
                    markerSettings: {
                        mileMarkerStrokeColor: "#34A16B",
                        mileMarkerStrokeWeight: 2,
                        zoomThresholdForLabels: 12
                    }
                };
            }
        }
        return this.mapMarkersConfig;
    }

    // Create waypoint lines from shared configuration
    createWaypointLines() {
        if (!this.mapMarkersConfig || !this.mapMarkersConfig.waypointLines) {
            return {};
        }
        
        const polylines = {};
        
        this.mapMarkersConfig.waypointLines.forEach(line => {
            // Create polyline for the single map (app only has one map)
            polylines[line.name] = new google.maps.Polyline({
                path: line.path,
                strokeColor: line.strokeColor,
                strokeWeight: line.strokeWeight,
                map: this.map1
            });
        });
        
        return polylines;
    }

    // Toggle marker labels based on zoom level
    toggleMarkerLabels() {
        if (!this.map1 || !this.mapMarkersConfig) return;
        
        const zoom = this.map1.getZoom();
        const threshold = this.mapMarkersConfig.markerSettings?.zoomThresholdForLabels || 12;
        
        console.log("app map zoom is now", zoom);
        
        // Toggle visibility of mile marker labels
        for (let i = 0; i < this.mileMarkerLabels.length; i++) {
            this.mileMarkerLabels[i].setVisible(zoom >= threshold);
        }
    }

    async initializeGoogleMap() {
        if (!window.google || !window.google.maps) {
            console.warn('Google Maps not loaded - will display vessel list only');
            this.googleMapsLoaded = false;
            
            // Show message in map area
            const mapContainer = document.getElementById("imap");
            if (mapContainer) {
                mapContainer.innerHTML = `
                    <div style="display: flex; align-items: center; justify-content: center; height: 100%; background: #f0f0f0; color: #666;">
                        <div style="text-align: center;">
                            <h3>Map Loading...</h3>
                            <p>Google Maps API not available<br>Vessel data will still update</p>
                        </div>
                    </div>
                `;
            }
            return;
        }

        console.log('Google Maps API is available, initializing map...');

        // Use site-specific center and zoom from config
        const mapCenter = {
            lat: this.config.siteCenter?.lat || 41.8709102,
            lng: this.config.siteCenter?.lng || -90.184084
        };

        // Find the map container
        const mapElement = document.getElementById("imap");
        
        if (!mapElement) {
            console.error('Map container #imap not found');
            return;
        }

        console.log('Found map container:', mapElement.id);

        try {
            // Create the main map (equivalent to LiveScanModel.map1)
            this.map1 = new google.maps.Map(mapElement, {
                zoom: this.config.mapZoomLevel || 15,
                center: mapCenter,
                mapTypeId: 'roadmap',
                disableDefaultUI: true
            });

            this.infoWindow = new google.maps.InfoWindow();
            this.googleMapsLoaded = true;
            
            console.log('Google Map initialized successfully');
            
            // Create waypoint lines on the map
            this.polylines = this.createWaypointLines();
            
            // Create mile markers from shared configuration
            this.createMileMarkers();
            
        } catch (error) {
            console.error('Error creating Google Map:', error);
            this.googleMapsLoaded = false;
        }
    }

    // Create mile markers from shared configuration
    createMileMarkers() {
        if (!this.mapMarkersConfig || !this.mapMarkersConfig.mileMarkers || !this.googleMapsLoaded) {
            return;
        }

        const mileMarkers = this.mapMarkersConfig.mileMarkers;
        const settings = this.mapMarkersConfig.markerSettings;
        
        this.infoWindow = new google.maps.InfoWindow();
        
        for (let i = 0, len = mileMarkers.length; i < len; i++) {
            const marker = mileMarkers[i];
            const label = "Mile " + marker.id;
            
            // Create mile marker polyline
            const polyline = new google.maps.Polyline({
                name: "Mile " + marker.id,
                path: [
                    {lat: marker.latA, lng: marker.lngA},
                    {lat: marker.latB, lng: marker.lngB}
                ],
                strokeColor: settings.mileMarkerStrokeColor,
                strokeWeight: settings.mileMarkerStrokeWeight,
                map: this.map1
            });
            
            // Add mouseover/mouseout event listeners for info window
            polyline.addListener('mouseover', (e) => {
                this.infoWindow.setContent(label);
                this.infoWindow.setPosition(e.latLng);
                this.infoWindow.open(this.map1);
            });
            
            polyline.addListener('mouseout', () => {
                this.infoWindow.close();
            });
            
            this.mileMarkersList.push(polyline);
            
            // Create mile marker label
            const markerLabel = new google.maps.Marker({
                position: {lat: marker.latA, lng: marker.lngA},
                title: "Mile " + marker.id,
                visible: this.map1.getZoom() >= settings.zoomThresholdForLabels,
                label: String(marker.id),
                icon: {
                    url: "https://storage.googleapis.com/www.clintonrivertraffic.com/images/green.png",
                    labelOrigin: {x: 24, y: 15},
                    scaledSize: {width: 50, height: 50}
                },
                map: this.map1
            });
            
            this.mileMarkerLabels.push(markerLabel);
        }
        
        // Add zoom listener for toggling marker label visibility
        this.map1.addListener('zoom_changed', () => {
            const zoom = this.map1.getZoom();
            const threshold = settings.zoomThresholdForLabels;
            
            for (let i = 0, len = this.mileMarkerLabels.length; i < len; i++) {
                this.mileMarkerLabels[i].setVisible(zoom >= threshold);
            }
        });
        
        // Style the info window to look like a mile marker sign
        google.maps.event.addListener(this.infoWindow, 'domready', () => {
            const iw = document.querySelector('.gm-style-iw');
            if (iw) {
                iw.style.backgroundColor = '#2e7d32';
                iw.style.border = '2px solid white';
                iw.style.borderRadius = '8px';
                iw.style.color = '#fff';
                iw.style.padding = '6px 12px';
                iw.style.fontWeight = 'bold';
                iw.style.textAlign = 'center';
                iw.style.fontFamily = 'sans-serif';
            }
            
            // Hide the default close button
            const closeBtn = iw?.nextSibling;
            if (closeBtn && closeBtn.tagName === 'BUTTON') {
                closeBtn.style.display = 'none';
            }
        });
    }

    // Modified mapper method - only use Google Maps if available
    mapper(o, dat, isNew) {
        // Basic data processing (works without Google Maps)
        o.transponderTS = parseInt(dat.transponderTS);
        o.lat = parseFloat(dat.liveLastLat);
        o.lng = parseFloat(dat.liveLastLon);
        o.id = dat.liveVesselID || dat.mmsi; // Keep original ID format
        o.name = dat.liveName;
        o.liveLocation = dat.liveLocation || "Not Calculated";
        
        // Keep your original upriver/downriver logic
        o.dir = dat.liveDirection;
        o.dirImg = this.setDirectionImage(dat.liveDirection);
        
        o.speed = dat.liveSpeed;
        o.course = dat.liveCourse;
        o.type = dat.type;
        o.vesselWatchOn = dat.vesselWatchOn;
        o.inCameraRange = dat.inCameraRange;
        o.isInCameraRange = dat.isInCameraRange;

        // Only process Google Maps stuff if available
        if (this.googleMapsLoaded && window.google && window.google.maps) {
            o.position = new google.maps.LatLng(dat.liveLastLat, dat.liveLastLon);

            // Preserve ship sprite coordinate logic
            let coords = this.getShipSpriteCoords(o.course);
            let icon;
            
            if (dat.vesselWatchOn == true) {
                o.typeIsWatched = true;
                icon = {
                    url: "https://storage.googleapis.com/www.clintonrivertraffic.com/images/ship-icon-sprite-yellow.png",
                    origin: { x: coords[0], y: coords[1] },
                    size: { width: 55, height: 55 }
                };
            } else {
                o.typeIsWatched = false;
                icon = {
                    url: "https://storage.googleapis.com/www.clintonrivertraffic.com/images/ship-icon-sprite-cyan.png",
                    origin: { x: coords[0], y: coords[1] },
                    size: { width: 55, height: 55 }
                };
            }

            if (isNew) {
                // Create new marker for new vessel (mapLabel already assigned)
                o.map1marker = new google.maps.Marker({
                    position: o.position,
                    title: o.name,
                    label: o.mapLabel,
                    icon: icon,
                    map: this.map1
                });
                
                o.lastMovementTS = new Date();
                o.liveLastScanTS = new Date(dat.liveLastTS * 1000);
                o.lastPassageTS = new Date(parseInt(dat.liveLastTS) * 1000);
            } else {
                // Update existing marker (don't create new one)
                if (o.map1marker) {
                    o.map1marker.setPosition(o.position);
                    o.map1marker.setIcon(icon);
                    o.map1marker.setTitle(o.name); // Update title in case name changed
                }
                
                // Preserve movement tracking logic
                if (o.speed > 1.9) {
                    if ((o.lng != o.prevLng) || (o.lat != o.prevLat)) {
                        let now = Date.now();
                        if (o.lastMovementTS) {
                            o.lastMovementTS.setTime(now);
                        } else {
                            o.lastMovementTS = new Date(now);
                        }
                        o.isMoving = true;
                    } else {
                        o.isMoving = false;
                    }
                }
                o.prevLat = o.lat;
                o.prevLng = o.lng;
            }
        } else {
            // Fallback for when Google Maps isn't available
            if (isNew) {
                // mapLabel already assigned in processLiveScanData
                o.lastMovementTS = new Date();
                o.liveLastScanTS = new Date(dat.liveLastTS * 1000);
                o.lastPassageTS = new Date(parseInt(dat.liveLastTS) * 1000);
            }
        }

        return new Promise((resolve, reject) => {
            resolve(o);
        });
    }

    // Add window resize listener for responsive label updates
    setupResponsiveUpdates() {
        let resizeTimeout;
        window.addEventListener('resize', () => {
            clearTimeout(resizeTimeout);
            resizeTimeout = setTimeout(() => {
                // Update vessel list to apply responsive labels
                this.updateVesselList();
                
                // Update list view if currently active
                const listViewBtn = document.getElementById('list-view-btn');
                if (listViewBtn && listViewBtn.classList.contains('active')) {
                    this.updateVesselListView();
                }
                
                // Handle mobile/desktop layout changes
                if (this.detectMobileLayout()) {
                    this.setupMobileLayout();
                } else {
                    // Cleanup mobile-specific behavior when switching to desktop
                    this.stopCarouselAutoAdvance();
                }
            }, 250); // Debounce resize events
        });
    }

    startLiveScan() {
        console.log('Starting live vessel scan');
        this.fetchLiveVessels();
        
        // Use 20 second interval (20000ms) for 3 updates per minute
        // TEMPORARY 180000 TO ALLOW CSS REVIEW WITHOUT UPDATE INTERRUPTION
        this.liveScanInterval = setInterval(() => {
            this.fetchLiveVessels();
        }, 20000);
    }

    async fetchLiveVessels() {
        try {
            // Use fetch URL from global config
            const fetchUrl = this.globalConfig.fetchLiveScanUrl;
            const response = await fetch(fetchUrl);
            const data = await response.json();
            
            this.liveScans = await this.processLiveScanData(data);
            this.updateVesselList();
            this.updateVesselCount();
            
            // Update list view if currently active
            const listViewBtn = document.getElementById('list-view-btn');
            if (listViewBtn && listViewBtn.classList.contains('active')) {
                this.updateVesselListView();
            }
            
        } catch (error) {
            console.error('Error fetching live vessels:', error);
            this.showNoVesselsMessage();
        }
    }

    async processLiveScanData(rawData) {
        if (!rawData || !Array.isArray(rawData)) {
            return this.liveScans; // Return existing array instead of empty
        }

        console.log(`Processing ${rawData.length} vessels from API`);
        
        const incomingVesselIds = new Set();
        const updatedVessels = [];
        
        // Calculate range boundaries using same logic as dashboard
        const rangeUpper = this.config.siteMile + this.app.range;
        const rangeLower = this.config.siteMile - this.app.range;
        
        // Process each incoming vessel
        for (let i = 0; i < rawData.length; i++) {
            const dat = rawData[i];
            
            // Skip control data entries that aren't actual vessels
            if (dat._id === 'mmsiControlData' || dat.liveVesselID === 'ControlData') {
                console.log("Skipping control data entry:", dat._id);
                continue;
            }
            
            // Skip vessels with invalid coordinate data
            if(!dat.liveLastLat || !dat.liveLastLon || isNaN(dat.liveLastLat) || isNaN(dat.liveLastLon)) {
                console.log("Skipping vessel with invalid coordinates:", dat.liveName, "lat:", dat.liveLastLat, "lon:", dat.liveLastLon);
                continue;
            }
            
            // Skip out-of-range vessels [mile test] - same logic as dashboard
            if(dat?.rangeMile > rangeUpper || dat?.rangeMile < rangeLower) {
                console.log("Skipping "+dat.liveName+" out of range at mile "+dat.rangeMile+" (range: "+rangeLower+" to "+rangeUpper+")");
                continue;
            }
            
            const vesselId = dat.liveVesselID || dat.mmsi; // Keep as string/number from API
            incomingVesselIds.add(vesselId);
            
            // Find existing vessel by exact ID match
            let vessel = this.liveScans.find(existing => existing.id == vesselId); // Use == for flexible comparison
            const isNew = !vessel;
            
            if (isNew) {
                //console.log(`New vessel: ${dat.liveName} (ID: ${vesselId})`);
                
                // Create new vessel object
                vessel = {
                    id: vesselId,
                    name: dat.liveName || 'Unknown Vessel',
                    mapLabel: this.lab[++this.labelIndex] || '?',
                    type: dat.type || 'Unknown',
                    course: dat.liveCourse || 0,
                    speed: dat.liveSpeed || 0,
                    spd: dat.liveSpeed ? `${Math.round(dat.liveSpeed)}` : '0',
                    dir: dat.liveDirection || 'unknown',
                    dirImg: this.setDirectionImage(dat.liveDirection),
                    lat: dat.liveLastLat || 0,
                    lng: dat.liveLastLon || 0,
                    mile: dat.rangeMile || 0,
                    rndLat: dat.liveLastLat ? dat.liveLastLat.toFixed(4) : '0.0000',
                    rndLng: dat.liveLastLon ? dat.liveLastLon.toFixed(4) : '0.0000',
                    liveLocation: dat.liveLocation || 'Location updating...',
                    vesselWatchOn: dat.vesselWatchOn || false,
                    lastUpdate: dat.liveLastTS ? new Date(dat.liveLastTS * 1000) : new Date()
                };
                
                //console.log(`Assigned label: ${vessel.mapLabel} to vessel ${vesselId}`);
            } else {
                //console.log(`Updating vessel: ${vessel.name} (ID: ${vessel.id}) - keeping label: ${vessel.mapLabel}`);
                
                // Update existing vessel data (preserve mapLabel and marker)
                vessel.name = dat.liveName || vessel.name;
                vessel.type = dat.type || vessel.type;
                vessel.course = dat.liveCourse || vessel.course;
                vessel.speed = dat.liveSpeed || vessel.speed;
                vessel.spd = dat.liveSpeed ? `${Math.round(dat.liveSpeed)}` : '0';
                vessel.dir = dat.liveDirection || vessel.dir;
                vessel.dirImg = this.setDirectionImage(dat.liveDirection);
                vessel.lat = dat.liveLastLat || vessel.lat;
                vessel.lng = dat.liveLastLon || vessel.lng;
                vessel.mile = dat.rangeMile || vessel.mile;
                vessel.rndLat = dat.liveLastLat ? dat.liveLastLat.toFixed(4) : vessel.rndLat;
                vessel.rndLng = dat.liveLastLon ? dat.liveLastLon.toFixed(4) : vessel.rndLng;
                vessel.liveLocation = dat.liveLocation || vessel.liveLocation;
                vessel.vesselWatchOn = dat.vesselWatchOn || false;
                vessel.lastUpdate = dat.liveLastTS ? new Date(dat.liveLastTS * 1000) : vessel.lastUpdate;
            }

            // Apply mapper logic for Google Maps integration
            await this.mapper(vessel, dat, isNew);
            
            updatedVessels.push(vessel);
        }

        // Remove vessels that are no longer in the incoming data
        const vesselsToRemove = this.liveScans.filter(vessel => 
            !incomingVesselIds.has(vessel.id)
        );
        
        vesselsToRemove.forEach(vessel => {
            //console.log(`Removing vessel: ${vessel.name} (ID: ${vessel.id})`);
            if (vessel.map1marker) {
                vessel.map1marker.setMap(null);
            }
            // Clean up open detail states for removed vessels
            this.openDetailUnits.delete(vessel.id);
        });

        //console.log(`Final result: ${updatedVessels.length} vessels (${vesselsToRemove.length} removed)`);
        return updatedVessels;
    }

    // Use upriver/downriver instead of compass directions
    setDirectionImage(direction) {
        const baseUrl = 'https://storage.googleapis.com/www.clintonrivertraffic.com/images/';
        
        switch (direction?.toLowerCase()) {
            case 'upriver':
                return `${baseUrl}uparr.png`;
            case 'downriver':
                return `${baseUrl}dwnarr.png`;
            default:
                return `${baseUrl}qmark.png`;
        }
    }

    // Preserve original ship sprite coordinate method
    getShipSpriteCoords(course) {
        if (course >= 0 && course <= 15) return [0, 0];
        if (course >= 16 && course <= 30) return [55, 0];
        if (course >= 31 && course <= 45) return [110, 0];
        if (course >= 46 && course <= 60) return [165, 0];
        if (course >= 61 && course <= 75) return [220, 0];
        if (course >= 76 && course <= 90) return [275, 0];
        if (course >= 91 && course <= 105) return [0, 55];
        if (course >= 106 && course <= 120) return [55, 55];
        if (course >= 121 && course <= 135) return [110, 55];
        if (course >= 136 && course <= 150) return [165, 55];
        if (course >= 151 && course <= 165) return [220, 55];
        if (course >= 166 && course <= 180) return [275, 55];
        if (course >= 181 && course <= 195) return [0, 110];
        if (course >= 196 && course <= 210) return [55, 110];
        if (course >= 211 && course <= 225) return [110, 110];
        if (course >= 226 && course <= 240) return [165, 110];
        if (course >= 241 && course <= 255) return [220, 110];
        if (course >= 256 && course <= 270) return [275, 110];
        if (course >= 271 && course <= 285) return [0, 165];
        if (course >= 286 && course <= 300) return [55, 165];
        if (course >= 301 && course <= 315) return [110, 165];
        if (course >= 316 && course <= 330) return [165, 165];
        if (course >= 331 && course <= 345) return [220, 165];
        if (course >= 346) return [275, 165];
        else return [0, 0];
    }

    setupAnnouncementsToggle() {
        // Desktop announcements toggle
        const toggleBtn = document.getElementById('toggle-announcements');
        const led = document.getElementById('announcements-led');
        
        // Mobile announcements toggle
        const mobileToggleBtn = document.getElementById('mobile-toggle-announcements');
        const mobileLed = document.getElementById('mobile-announcements-led');
        
        // Handler function for both toggles
        const handleToggle = () => {
            this.announcementsEnabled = !this.announcementsEnabled;
            
            // Update desktop toggle
            if (led) {
                led.classList.toggle('on', this.announcementsEnabled);
            }
            if (toggleBtn) {
                toggleBtn.classList.toggle('active', this.announcementsEnabled);
            }
            
            // Update mobile toggle
            if (mobileLed) {
                mobileLed.classList.toggle('on', this.announcementsEnabled);
            }
            if (mobileToggleBtn) {
                mobileToggleBtn.classList.toggle('active', this.announcementsEnabled);
            }
            
            console.log('Announcements:', this.announcementsEnabled ? 'ON' : 'OFF');
        };
        
        // Attach handlers to both toggles
        if (toggleBtn) {
            toggleBtn.addEventListener('click', handleToggle);
        }
        
        if (mobileToggleBtn) {
            mobileToggleBtn.addEventListener('click', handleToggle);
        }
        
        // Setup map type controls
        this.setupMapControls();
        
        // Setup view controls  
        this.setupViewControls();
    }

    setupMapControls() {
        const roadmapBtn = document.getElementById('roadmap-btn');
        const satelliteBtn = document.getElementById('satellite-btn');
        
        if (roadmapBtn && satelliteBtn) {
            roadmapBtn.addEventListener('click', () => {
                if (this.map1) {
                    this.map1.setMapTypeId('roadmap');
                    roadmapBtn.classList.add('active');
                    satelliteBtn.classList.remove('active');
                }
            });
            
            satelliteBtn.addEventListener('click', () => {
                if (this.map1) {
                    this.map1.setMapTypeId('satellite');
                    satelliteBtn.classList.add('active');
                    roadmapBtn.classList.remove('active');
                }
            });
        }
    }

    setupViewControls() {
        const tileViewBtn = document.getElementById('tile-view-btn');
        const listViewBtn = document.getElementById('list-view-btn');
        const vesselTiles = document.getElementById('vessel-tiles');
        const vesselListView = document.getElementById('vessel-list-view');
        
        if (tileViewBtn && listViewBtn && vesselTiles && vesselListView) {
            tileViewBtn.addEventListener('click', () => {
                vesselTiles.style.display = 'block';
                vesselListView.style.display = 'none';
                tileViewBtn.classList.add('active');
                listViewBtn.classList.remove('active');
            });
            
            listViewBtn.addEventListener('click', () => {
                vesselTiles.style.display = 'none';
                vesselListView.style.display = 'block';
                listViewBtn.classList.add('active');
                tileViewBtn.classList.remove('active');
                this.updateVesselListView();
            });
        }
    }

    // Organize vessels by mile for list view
    organizeVesselsForListView() {
        if (!this.mapMarkersConfig || !this.mapMarkersConfig.waypointLines) {
            this.listViewScans = [...this.liveScans];
            return;
        }
        
        console.log('=== Organizing vessels for List View ===');
        
        // Use the rangeMile directly from the API data
        this.listViewScans = [...this.liveScans];
        
        // Sort by mile (descending - higher miles upriver/north appear first)
        this.listViewScans.sort((a, b) => (b.mile || 0) - (a.mile || 0));
        
        console.log('Sorted vessels by mile:');
        this.listViewScans.forEach(v => {
            console.log(`  ${v.name}: Mile ${v.mile}`);
        });
        
        console.log('Waypoints sorted by mile:');
        const sortedWaypoints = [...this.mapMarkersConfig.waypointLines].sort((a, b) => b.mile - a.mile);
        sortedWaypoints.forEach(w => {
            console.log(`  ${w.label}: Mile ${w.mile}`);
        });
    }
    
    // Calculate distance between two coordinates (simple Euclidean)
    calculateDistance(lat1, lng1, lat2, lng2) {
        const dlat = lat1 - lat2;
        const dlng = lng1 - lng2;
        return Math.sqrt(dlat * dlat + dlng * dlng);
    }
    
    // Create waypoint band HTML
    createWaypointBand(waypoint) {
        return `
            <div class="waypoint-band">
                <div class="waypoint-label">${waypoint.label} (Mile ${waypoint.mile})</div>
            </div>
        `;
    }
    
    // Get vessels between two waypoints
    getVesselsBetweenWaypoints(waypoint1, waypoint2) {
        if (!waypoint2) {
            // No next waypoint - get all vessels at or below this waypoint
            return this.listViewScans.filter(vessel => (vessel.mile || 0) <= waypoint1.mile);
        }
        
        const mile1 = waypoint1.mile;
        const mile2 = waypoint2.mile;
        const minMile = Math.min(mile1, mile2);
        const maxMile = Math.max(mile1, mile2);
        
        const vesselsInSection = this.listViewScans.filter(vessel => {
            const vesselMile = vessel.mile || 0;
            return vesselMile > minMile && vesselMile <= maxMile;
        });
        
        console.log(`Vessels between ${waypoint1.label} (${mile1}) and ${waypoint2?.label || 'END'} (${mile2 || 'N/A'}):`, 
                   vesselsInSection.map(v => `${v.name}(${v.mile})`));
        
        return vesselsInSection;
    }
    
    // Get vessels beyond a waypoint
    getVesselsBeyondWaypoint(waypoint, direction = 'after') {
        const mile = waypoint.mile;
        
        if (direction === 'after') {
            return this.listViewScans.filter(vessel => (vessel.mile || 0) < mile);
        } else {
            return this.listViewScans.filter(vessel => (vessel.mile || 0) > mile);
        }
    }
    
    // Create list view unit (vessel rectangle)
    createListViewUnit(vessel) {
        const unitId = `unit-${vessel.id}`;
        
        // Use responsive labels based on viewport width
        const isMobile = window.innerWidth <= 768;
        const isTablet = window.innerWidth <= 1024 && window.innerWidth > 768;
        
        // Define responsive labels
        const labels = {
            type: isMobile ? "TYPE:" : "TYPE:",
            mmsi: isMobile ? "MMSI:" : "MMSI #:",
            course: isMobile ? "COURSE:" : "COURSE:",
            speed: isMobile ? "SPEED:" : "SPEED:",
            direction: isMobile ? "DIR:" : "DIRECTION:",
            coordinates: isMobile ? "COORDS:" : "COORDINATES:"
        };
        
        return `
            <div class="list-view-unit" id="${unitId}">
                <!-- Dark blue list-wrap with detail button -->
                <div class="list-wrap">
                    <h4 class="map-label${vessel.vesselWatchOn ? ' type-watched' : ''}">${vessel.mapLabel}</h4>
                    <button class="detail-btn" data-vessel-id="${vessel.id}">Detail</button>
                    <div class="tile-title">${vessel.name}</div>
                    <div class="dir-container">
                        <img src="${vessel.dirImg}" class="dir-img" alt="Direction">
                        <span class="speed">${vessel.spd}</span>
                    </div>
                </div>
                
                <!-- Data table (initially hidden) -->
                <div class="data-cont grid2-container" style="display: none;">
                    <div id="data-table">
                        <ul id="selected-vessel">
                            <li class="dataPoint"><span class="th">${labels.type}</span> <span class="td">${vessel.type}</span></li>
                            <li class="dataPoint"><span class="th">${labels.mmsi}</span> <span class="td">${vessel.id}</span></li>
                            <li class="dataPoint"><span class="th">${labels.course}</span> <span class="td">${vessel.course}°</span></li>
                            <li class="dataPoint"><span class="th">${labels.speed}</span> <span class="td">${vessel.speed} Knots</span></li>
                            <li class="dataPoint"><span class="th">${labels.direction}</span> <span class="td dir">${vessel.dir}</span></li>
                            <li class="dataPoint"><span class="th">${labels.coordinates}</span> <span class="td dir">${vessel.rndLat}, ${vessel.rndLng}</span><li>
                        </ul>
                    </div>
                </div>
                
                <!-- Gold location description -->
                <h5>${vessel.liveLocation}</h5>
            </div>
        `;
    }
    
    // Setup event listeners for list view
    setupListViewEvents() {
        // Detail button toggle functionality
        document.querySelectorAll('.detail-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.preventDefault();
                const vesselId = e.target.dataset.vesselId;
                this.toggleUnitDetail(vesselId);
            });
        });
        
        // Restore previously open detail states
        this.restoreDetailStates();
    }
    
    // Restore detail view states after HTML regeneration
    restoreDetailStates() {
        this.openDetailUnits.forEach(vesselId => {
            const unit = document.getElementById(`unit-${vesselId}`);
            if (unit) {
                const dataTable = unit.querySelector('.data-cont');
                const detailBtn = unit.querySelector('.detail-btn');
                
                if (dataTable && detailBtn) {
                    dataTable.style.display = 'block';
                    detailBtn.textContent = 'Hide';
                    detailBtn.classList.add('active');
                }
            }
        });
    }
    
    // Toggle detail view for a specific unit
    toggleUnitDetail(vesselId) {
        const unit = document.getElementById(`unit-${vesselId}`);
        if (!unit) return;
        
        const dataTable = unit.querySelector('.data-cont');
        const detailBtn = unit.querySelector('.detail-btn');
        
        if (dataTable.style.display === 'none' || !dataTable.style.display) {
            // Show details
            dataTable.style.display = 'block';
            detailBtn.textContent = 'Hide';
            detailBtn.classList.add('active');
            this.openDetailUnits.add(vesselId);
        } else {
            // Hide details
            dataTable.style.display = 'none';
            detailBtn.textContent = 'Detail';
            detailBtn.classList.remove('active');
            this.openDetailUnits.delete(vesselId);
        }
    }

    updateVesselListView() {
        const listView = document.getElementById('vessel-list-view');
        if (!listView) return;

        // Ensure map markers config is loaded
        if (!this.mapMarkersConfig || !this.mapMarkersConfig.waypointLines) {
            listView.innerHTML = '<p>Loading waypoint data...</p>';
            return;
        }

        // Organize vessels by mile markers and waypoint lines
        this.organizeVesselsForListView();
        
        // Build the list view HTML
        let html = '';
        
        // Sort waypoint lines by mile (descending - higher miles upriver/north appear first)
        const sortedWaypoints = [...this.mapMarkersConfig.waypointLines].sort((a, b) => b.mile - a.mile);
        
        // Add vessels before the first waypoint (highest mile)
        if (sortedWaypoints.length > 0) {
            const firstWaypoint = sortedWaypoints[0];
            const vesselsBeforeFirst = this.getVesselsBeyondWaypoint(firstWaypoint, 'before');
            vesselsBeforeFirst.forEach(vessel => {
                html += this.createListViewUnit(vessel);
            });
        }
        
        for (let i = 0; i < sortedWaypoints.length; i++) {
            const waypoint = sortedWaypoints[i];
            const nextWaypoint = sortedWaypoints[i + 1];
            
            // Add waypoint line band
            html += this.createWaypointBand(waypoint);
            
            // Add vessels between this waypoint and the next
            const vesselsInSection = this.getVesselsBetweenWaypoints(waypoint, nextWaypoint);
            vesselsInSection.forEach(vessel => {
                html += this.createListViewUnit(vessel);
            });
        }
        
        // Add vessels beyond the last waypoint
        if (sortedWaypoints.length > 0) {
            const lastWaypoint = sortedWaypoints[sortedWaypoints.length - 1];
            const vesselsAfterLast = this.getVesselsBeyondWaypoint(lastWaypoint, 'after');
            vesselsAfterLast.forEach(vessel => {
                html += this.createListViewUnit(vessel);
            });
        }
        
        // If no waypoints, just show all vessels
        if (sortedWaypoints.length === 0) {
            this.listViewScans.forEach(vessel => {
                html += this.createListViewUnit(vessel);
            });
        }
        
        listView.innerHTML = html || '<p>No vessels in range</p>';
        this.setupListViewEvents();
    }

    updateVesselList() {
        const vesselList = document.getElementById('vessel-list');
        const noVessels = document.getElementById('no-vessels');
        
        if (!vesselList) return;

        if (this.liveScans.length === 0) {
            vesselList.style.display = 'none';
            if (noVessels) noVessels.style.display = 'block';
            this.updateVesselCount(); // Update count
            return;
        }

        vesselList.style.display = 'block';
        if (noVessels) noVessels.style.display = 'none';

        vesselList.innerHTML = this.liveScans.map(vessel => this.createVesselCard(vessel)).join('');
        this.setupVesselCardEvents();
        this.updateVesselCount(); // Update count
        
        // Update mobile carousel display if in mobile view
        if (this.detectMobileLayout()) {
            this.updateMobileCarouselDisplay();
        }
    }

    updateVesselCount() {
        const vesselCountTitle = document.getElementById('vessel-count-title');
        const mobileLiveCount = document.getElementById('mobile-live-count');
        
        if (vesselCountTitle) {
            const count = this.liveScans.length;
            vesselCountTitle.textContent = `${count} LIVE`;
        }
        
        // Update mobile live count in nav bar
        if (mobileLiveCount) {
            const count = this.liveScans.length;
            mobileLiveCount.textContent = `${count} LIVE`;
        }
    }

    // Update your vessel card generation to match your original structure:
    createVesselCard(vessel) {
        // Use responsive labels based on viewport width
        const isMobile = window.innerWidth <= 768;
        const isTablet = window.innerWidth <= 1024 && window.innerWidth > 768;
        
        // Define responsive labels
        const labels = {
            type: isMobile ? "TYPE:" : "TYPE:",
            mmsi: isMobile ? "MMSI:" : "MMSI #:",
            course: isMobile ? "COURSE:" : "COURSE:",
            speed: isMobile ? "SPEED:" : "SPEED:",
            direction: isMobile ? "DIR:" : "DIRECTION:",
            coordinates: isMobile ? "COORDS:" : "COORDINATES:"
        };
        
        return `
            <div class="vessel-card listMode">
                <!-- Card Title (dark blue band) -->
                <div class="list-wrap">
                    <h4 class="map-label${vessel.vesselWatchOn ? ' type-watched' : ''}">${vessel.mapLabel}</h4>
                    <div class="tile-title">${vessel.name}</div>
                    <div class="dir-container">
                        <img src="${vessel.dirImg}" class="dir-img" alt="Direction">
                        <span class="speed">${vessel.spd}</span>
                    </div>
                </div>
                <!-- Data (black band) -->
                <div class="data-cont grid2-container">
                  <div id="data-table">
                     <ul id="selected-vessel">
                     <li class="dataPoint"><span class="th">${labels.type}</span> <span class="td">${vessel.type}</span></li>
                     <li class="dataPoint"><span class="th">${labels.mmsi}</span> <span class="td">${vessel.id}</span></li>
                     <li class="dataPoint"><span class="th">${labels.course}</span> <span class="td">${vessel.course}°</span></li>
                     <li class=dataPoint><span class=th>${labels.speed}</span> <span class=td>${vessel.speed} Knots</span></li>
                     <li class="dataPoint"><span class="th">${labels.direction}</span> <span class="td dir">${vessel.dir}</span>  </li>
                     <li class="dataPoint"><span class="th">${labels.coordinates}</span> <span class="td dir">${vessel.rndLat}, ${vessel.rndLng}</span>  
                     </li>
                     </ul>
                  </div>
                </div>
                <!-- Position (gold band) -->
                <h5>${vessel.liveLocation}</h5>
            </div>
        `;
    }

    setupVesselCardEvents() {
        document.querySelectorAll('.history-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const vesselId = e.target.dataset.vesselId;
                this.showVesselHistory(vesselId);
            });
        });
    }

    showVesselHistory(vesselId) {
        console.log(`Showing history for vessel: ${vesselId}`);
        this.app.navigateToPage('history');
        
        setTimeout(() => {
            const searchInput = document.getElementById('vessel-search');
            if (searchInput) {
                searchInput.value = vesselId;
                if (this.app.currentModule && this.app.currentModule.searchVessel) {
                    this.app.currentModule.searchVessel(vesselId);
                }
            }
        }, 100);
    }

    showNoVesselsMessage() {
        const vesselList = document.getElementById('vessel-list');
        const noVessels = document.getElementById('no-vessels');
        
        if (vesselList && noVessels) {
            vesselList.style.display = 'none';
            noVessels.style.display = 'block';
        }
    }

    onSiteChange(newSite) {
        console.log(`Maps module: Site changed to ${newSite}`);
        this.loadSiteConfig().then(() => {
            this.fetchLiveVessels();
        });
    }

    cleanup() {
        console.log('Cleaning up Maps module');
        if (this.liveScanInterval) {
            clearInterval(this.liveScanInterval);
            this.liveScanInterval = null;
        }
    }

    // Mobile responsive detection and management
    detectMobileLayout() {
        return window.innerWidth <= 768;
    }
    
    detectTabletLayout() {
        return window.innerWidth <= 1280 && window.innerWidth > 768;
    }
    
    // Setup mobile-specific layout and behavior
    setupMobileLayout() {
        if (!this.detectMobileLayout()) return;
        
        console.log('Setting up mobile layout');
        
        // Show mobile-specific UI elements
        this.showMobileElements();
        
        // Setup mobile carousel navigation
        this.setupMobileCarouselNavigation();
        
        // Setup mobile control buttons
        this.setupMobileControls();
        
        // Initialize mobile carousel if we have vessels
        if (this.liveScans.length > 0) {
            this.initMobileCarousel();
        }
        
        // Setup mobile navigation (hamburger menu)
        this.setupMobileNavigation();
    }
    
    showMobileElements() {
        // Hide old carousel nav bar
        const oldCarouselNav = document.getElementById('mobile-carousel-nav');
        if (oldCarouselNav) {
            oldCarouselNav.style.display = 'none';
        }
        
        // Show new integrated carousel controls (but hide indicator)
        const carouselPrev = document.getElementById('mobile-carousel-prev');
        const carouselNext = document.getElementById('mobile-carousel-next-ctrl');
        const carouselIndicator = document.getElementById('mobile-carousel-indicator');
        const mobileControls = document.getElementById('mobile-controls');
        const mobileLiveCount = document.getElementById('mobile-live-count');
        
        if (carouselPrev) {
            carouselPrev.style.display = 'block';
        }
        
        if (carouselNext) {
            carouselNext.style.display = 'block';
        }
        
        // Hide carousel indicator on mobile (as requested)
        if (carouselIndicator) {
            carouselIndicator.style.display = 'none';
        }
        
        if (mobileControls) {
            mobileControls.style.display = 'flex';
        }
        
        // Show mobile live count in nav bar when on Maps page and mobile
        if (mobileLiveCount && this.detectMobileLayout()) {
            mobileLiveCount.style.display = 'inline-block';
        }
    }
    
    setupMobileCarouselNavigation() {
        const prevBtn = document.getElementById('carousel-prev');
        const nextBtn = document.getElementById('carousel-next');
        
        if (prevBtn) {
            prevBtn.addEventListener('click', () => {
                this.carouselPrevious();
            });
        }
        
        if (nextBtn) {
            nextBtn.addEventListener('click', () => {
                this.carouselNext();
            });
        }
    }
    
    setupMobileControls() {
        // Auto button
        const autoBtn = document.getElementById('mobile-auto-btn');
        if (autoBtn) {
            autoBtn.addEventListener('click', () => {
                this.toggleCarouselAuto();
            });
        }
        
        // Delay slider
        const delaySlider = document.getElementById('mobile-delay-slider');
        const delayDisplay = document.getElementById('mobile-delay-display');
        if (delaySlider && delayDisplay) {
            delaySlider.addEventListener('input', (e) => {
                const value = parseInt(e.target.value);
                this.setCarouselDelay(value);
                delayDisplay.textContent = `${value}s`;
            });
        }
        
        // List button
        const listBtn = document.getElementById('mobile-list-btn');
        if (listBtn) {
            listBtn.addEventListener('click', () => {
                this.toggleMobileListView();
            });
        }
        
        // Satellite button
        const satelliteBtn = document.getElementById('mobile-satellite-btn');
        if (satelliteBtn) {
            satelliteBtn.addEventListener('click', () => {
                this.toggleMobileSatellite();
            });
        }
        
        // Update initial button states
        this.updateMobileControlButtons();
    }
    
    // Initialize mobile carousel functionality
    initMobileCarousel() {
        if (!this.detectMobileLayout()) return;
        
        console.log('Initializing mobile carousel');
        this.currentCarouselIndex = 0;
        
        // Show only the current vessel in mobile view
        this.updateMobileCarouselDisplay();
        
        // Start auto-advance if enabled
        if (this.carouselAutoEnabled) {
            this.startCarouselAutoAdvance();
        }
    }
    
    // Update mobile carousel display
    updateMobileCarouselDisplay() {
        if (!this.detectMobileLayout() || this.liveScans.length === 0) return;
        
        console.log(`Mobile carousel: showing vessel ${this.currentCarouselIndex + 1} of ${this.liveScans.length}`);
        
        // Hide all vessel cards
        const vesselCards = document.querySelectorAll('.vessel-card');
        vesselCards.forEach(card => {
            card.classList.remove('mobile-active');
        });
        
        // Show only the current vessel
        if (vesselCards[this.currentCarouselIndex]) {
            vesselCards[this.currentCarouselIndex].classList.add('mobile-active');
        }
        
        // Update carousel indicator
        const indicator = document.getElementById('carousel-indicator');
        if (indicator) {
            indicator.textContent = `${this.currentCarouselIndex + 1} of ${this.liveScans.length}`;
        }
        
        // Update navigation button states
        const prevBtn = document.getElementById('carousel-prev');
        const nextBtn = document.getElementById('carousel-next');
        const prevContainer = document.getElementById('mobile-carousel-prev');
        const nextContainer = document.getElementById('mobile-carousel-next-ctrl');
        
        if (prevBtn) {
            prevBtn.disabled = this.liveScans.length <= 1;
        }
        
        if (nextBtn) {
            nextBtn.disabled = this.liveScans.length <= 1;
        }
        
        // Show/hide carousel controls based on vessel count
        if (prevContainer) {
            prevContainer.style.display = this.liveScans.length > 1 ? 'block' : 'none';
        }
        
        if (nextContainer) {
            nextContainer.style.display = this.liveScans.length > 1 ? 'block' : 'none';
        }
        
        // Center map on current vessel
        this.centerMapOnCurrentVessel();
    }
    
    // Center map on current carousel vessel
    centerMapOnCurrentVessel() {
        if (!this.detectMobileLayout() || this.liveScans.length === 0) return;
        
        const currentVessel = this.liveScans[this.currentCarouselIndex];
        if (!currentVessel || !this.map1) return;
        
        const position = new google.maps.LatLng(currentVessel.lat, currentVessel.lng);
        this.map1.setCenter(position);
        this.map1.setZoom(14); // Close zoom for mobile
        
        console.log(`Centered map on vessel: ${currentVessel.name}`);
    }
    
    // Carousel navigation methods
    carouselNext() {
        if (this.liveScans.length === 0) return;
        
        this.currentCarouselIndex = (this.currentCarouselIndex + 1) % this.liveScans.length;
        this.updateMobileCarouselDisplay();
    }
    
    carouselPrevious() {
        if (this.liveScans.length === 0) return;
        
        this.currentCarouselIndex = this.currentCarouselIndex === 0 
            ? this.liveScans.length - 1 
            : this.currentCarouselIndex - 1;
        this.updateMobileCarouselDisplay();
    }
    
    // Auto-advance functionality
    startCarouselAutoAdvance() {
        if (this.carouselInterval) {
            clearInterval(this.carouselInterval);
        }
        
        this.carouselInterval = setInterval(() => {
            this.carouselNext();
        }, this.carouselDelay * 1000);
        
        console.log(`Started carousel auto-advance: ${this.carouselDelay}s`);
    }
    
    stopCarouselAutoAdvance() {
        if (this.carouselInterval) {
            clearInterval(this.carouselInterval);
            this.carouselInterval = null;
        }
        console.log('Stopped carousel auto-advance');
    }
    
    // Toggle auto-advance
    toggleCarouselAuto() {
        this.carouselAutoEnabled = !this.carouselAutoEnabled;
        
        if (this.carouselAutoEnabled) {
            this.startCarouselAutoAdvance();
        } else {
            this.stopCarouselAutoAdvance();
        }
        
        // Update button state (will implement UI in next step)
        this.updateMobileControlButtons();
    }
    
    // Set carousel delay
    setCarouselDelay(seconds) {
        this.carouselDelay = Math.max(2, Math.min(60, seconds)); // Clamp between 2-60
        
        if (this.carouselAutoEnabled) {
            this.startCarouselAutoAdvance(); // Restart with new delay
        }
        
        // Update UI (will implement in next step)
        this.updateMobileControlButtons();
    }
    
    // Setup mobile navigation - hamburger menu and mobile controls
    setupMobileNavigation() {
        const mobileToggle = document.getElementById('mobile-toggle');
        const navMenu = document.getElementById('nav-menu');
        const mobileOverlay = document.getElementById('mobile-menu-overlay');
        const mainContent = document.getElementById('main-content');
        
        if (!mobileToggle || !navMenu || !mobileOverlay) {
            console.warn('Mobile navigation elements not found');
            return;
        }
        
        // Hamburger menu toggle
        mobileToggle.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            
            const isOpen = navMenu.classList.contains('mobile-open');
            
            if (isOpen) {
                this.closeMobileMenu();
            } else {
                this.openMobileMenu();
            }
        });
        
        // Close mobile menu when clicking on overlay
        mobileOverlay.addEventListener('click', () => {
            this.closeMobileMenu();
        });
        
        // Close mobile menu when clicking on nav items
        const navButtons = navMenu.querySelectorAll('.nav-button');
        navButtons.forEach(button => {
            button.addEventListener('click', () => {
                this.closeMobileMenu();
            });
        });
        
        console.log('Mobile navigation setup complete');
    }
    
    openMobileMenu() {
        const navMenu = document.getElementById('nav-menu');
        const mobileToggle = document.getElementById('mobile-toggle');
        const mobileOverlay = document.getElementById('mobile-menu-overlay');
        
        if (navMenu) {
            navMenu.classList.add('mobile-open');
        }
        
        if (mobileOverlay) {
            mobileOverlay.classList.add('active');
        }
        
        if (mobileToggle) {
            mobileToggle.innerHTML = '<i class="fa-solid fa-times"></i>';
        }
        
        // Prevent body scrolling when menu is open
        document.body.style.overflow = 'hidden';
        
        console.log('Mobile menu opened');
    }
    
    closeMobileMenu() {
        const navMenu = document.getElementById('nav-menu');
        const mobileToggle = document.getElementById('mobile-toggle');
        const mobileOverlay = document.getElementById('mobile-menu-overlay');
        
        if (navMenu) {
            navMenu.classList.remove('mobile-open');
        }
        
        if (mobileOverlay) {
            mobileOverlay.classList.remove('active');
        }
        
        if (mobileToggle) {
            mobileToggle.innerHTML = '<i class="fa-solid fa-bars"></i>';
        }
        
        // Restore body scrolling
        document.body.style.overflow = '';
        
        console.log('Mobile menu closed');
    }
    
    // Mobile list view toggle
    toggleMobileListView() {
        const listBtn = document.getElementById('mobile-list-btn');
        const vesselTiles = document.getElementById('vessel-tiles');
        const vesselListView = document.getElementById('vessel-list-view');
        
        if (!listBtn || !vesselTiles || !vesselListView) return;
        
        const isListActive = listBtn.classList.contains('active');
        
        if (isListActive) {
            // Switch back to tile view
            vesselTiles.style.display = 'block';
            vesselListView.style.display = 'none';
            listBtn.classList.remove('active');
            listBtn.innerHTML = '<span class="led"></span>List';
            
            // Resume carousel if auto is enabled
            if (this.carouselAutoEnabled) {
                this.startCarouselAutoAdvance();
            }
        } else {
            // Switch to list view
            vesselTiles.style.display = 'none';
            vesselListView.style.display = 'block';
            listBtn.classList.add('active');
            listBtn.innerHTML = '<span class="led on"></span>Tile';
            
            // Stop carousel in list view
            this.stopCarouselAutoAdvance();
            
            // Update list view
            this.updateVesselListView();
        }
    }
    
    // Mobile satellite toggle
    toggleMobileSatellite() {
        const satelliteBtn = document.getElementById('mobile-satellite-btn');
        
        if (!satelliteBtn || !this.map1) return;
        
        const isSatelliteActive = satelliteBtn.classList.contains('active');
        
        if (isSatelliteActive) {
            // Switch to roadmap
            this.map1.setMapTypeId('roadmap');
            satelliteBtn.classList.remove('active');
            satelliteBtn.innerHTML = '<span class="led"></span>Satellite';
        } else {
            // Switch to satellite
            this.map1.setMapTypeId('satellite');
            satelliteBtn.classList.add('active');
            satelliteBtn.innerHTML = '<span class="led on"></span>Map';
        }
    }
    
    // Update mobile control button states
    updateMobileControlButtons() {
        if (!this.detectMobileLayout()) return;
        
        // Update auto button
        const autoBtn = document.getElementById('mobile-auto-btn');
        if (autoBtn) {
            autoBtn.classList.toggle('active', this.carouselAutoEnabled);
            const led = autoBtn.querySelector('.led');
            if (led) {
                led.classList.toggle('on', this.carouselAutoEnabled);
            }
        }
        
        // Update delay display
        const delayDisplay = document.getElementById('mobile-delay-display');
        const delaySlider = document.getElementById('mobile-delay-slider');
        if (delayDisplay) {
            delayDisplay.textContent = `${this.carouselDelay}s`;
        }
        if (delaySlider) {
            delaySlider.value = this.carouselDelay;
        }
        
        console.log('Mobile control buttons updated');
    }
}

/***/ })

}]);
//# sourceMappingURL=src_app_modules_maps_js.eaa2ee0ea6653da52363.js.map