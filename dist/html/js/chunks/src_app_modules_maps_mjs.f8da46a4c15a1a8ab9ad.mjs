export const __webpack_esm_id__ = "src_app_modules_maps_mjs";
export const __webpack_esm_ids__ = ["src_app_modules_maps_mjs"];
export const __webpack_esm_modules__ = {

/***/ "./src/app/modules/maps.mjs":
/*!**********************************!*\
  !*** ./src/app/modules/maps.mjs ***!
  \**********************************/
/***/ ((__unused_webpack___webpack_module__, __webpack_exports__, __webpack_require__) => {

__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   MapsModule: () => (/* binding */ MapsModule)
/* harmony export */ });
/* harmony import */ var _shared_StateManager_mjs__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! ../../shared/StateManager.mjs */ "./src/shared/StateManager.mjs");


// src/app/modules/maps.js
class MapsModule {
    constructor(app) {
        this.app = app;
        this.config = null;
        this.globalConfig = null;
        this.liveScans = [];
        this.listViewScans = [];
        this.liveScanInterval = null;
        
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
        
        // Track active map button and original map state
        this.activeMapButton = null;
        this.originalMapCenter = null;
        this.originalMapZoom = null;
    }

    async initialize() {
      console.log('🗺️ MapsModule: Starting initialization...');
      
      try {
         console.log('🗺️ MapsModule: Loading site config...');
         await this.loadSiteConfig();
         console.log('✅ MapsModule: Site config loaded');

         console.log('🗺️ MapsModule: Loading map markers...');
         await this.loadMapMarkersConfig();
         console.log('✅ MapsModule: Map markers loaded');

         console.log('🗺️ MapsModule: Waiting for Google Maps...');
         await new Promise(resolve => setTimeout(resolve, 2000));
         console.log('✅ MapsModule: Wait complete');

         console.log('🗺️ MapsModule: Initializing Google Map...');
         await this.initializeGoogleMap();
         console.log('✅ MapsModule: Google Map initialized');

         console.log('🗺️ MapsModule: Setting up map and view controls...');
         this.setupMapControls();
         this.setupViewControls();
         console.log('✅ MapsModule: Controls setup');

         console.log('🗺️ MapsModule: Setting up responsive updates...');
         this.setupResponsiveUpdates();
         console.log('✅ MapsModule: Responsive updates setup');

         console.log('🗺️ MapsModule: Starting live scan...');
         this.startLiveScan();
         console.log('✅ MapsModule: Live scan started');

         console.log('🗺️ MapsModule: Setting up mobile layout...');
         this.setupMobileLayout();
         console.log('✅ MapsModule: Mobile layout setup');

         console.log('🎉 MapsModule initialization COMPLETE!');
      } catch (error) {
         console.error('💥 MapsModule initialization FAILED:', error);
         throw error;
      }
    }

    async loadSiteConfig() {
        try {
            const response = await fetch('/shared/site-config.json');
            const siteData = await response.json();
            
            // Store global config values
            this.globalConfig = {
                fetchLiveScanUrl: siteData.fetchLiveScanUrl,
                fetchPassagelogsUrl: siteData.fetchPassagelogsUrl,
                lab: siteData.lab,
                logoUrl: siteData.logoUrl ||
                "https://storage.googleapis.com/www.clintonrivertraffic.com/images/logo-towboat2.png"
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
        const isVisible = zoom >= threshold;
        
        console.log("app map zoom is now", zoom);
        
        // Toggle visibility of mile marker labels
        for (let i = 0; i < this.mileMarkerLabels.length; i++) {
            const marker = this.mileMarkerLabels[i];
            if (marker.setVisible) {
                // Legacy Marker API
                marker.setVisible(isVisible);
            } else {
                // AdvancedMarkerElement API
                marker.map = isVisible ? this.map1 : null;
            }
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
                disableDefaultUI: true,
                mapId: "639db763db0313ab8e4541c2" // Add your app Map ID here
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
            
            // Create mile marker label with fallback to legacy marker
            let markerLabel;
            
            if (google.maps.marker && google.maps.marker.AdvancedMarkerElement) {
                // Use new AdvancedMarkerElement
                const markerElement = document.createElement('div');
                const markerString = marker.id.toString();
                markerElement.innerHTML = `
                    <div class="mile-marker-label" data-mile="${marker.id}">
                        ${markerString[0]}
                        ${markerString[1]}
                        ${markerString[2]}
                    </div>
                `;
                
                markerLabel = new google.maps.marker.AdvancedMarkerElement({
                    position: {lat: marker.latA, lng: marker.lngA},
                    title: "Mile " + marker.id,
                    content: markerElement,
                    map: this.map1
                });
            } else {
                // Fallback to legacy Marker
                markerLabel = new google.maps.Marker({
                    position: {lat: marker.latA, lng: marker.lngA},
                    title: "Mile " + marker.id,
                    icon: {
                        url: "https://storage.googleapis.com/www.clintonrivertraffic.com/images/green.png",
                        labelOrigin: new google.maps.Point(24, 15),
                        scaledSize: new google.maps.Size(50, 50)
                    },
                    label: {
                        text: String(marker.id),
                        color: 'white',
                        fontSize: '12px',
                        fontWeight: 'bold'
                    },
                    map: this.map1
                });
            }
            
            // Set initial visibility based on zoom
            const isVisible = this.map1.getZoom() >= settings.zoomThresholdForLabels;
            if (markerLabel.setVisible) {
                markerLabel.setVisible(isVisible);
            } else {
                markerLabel.setMap(isVisible ? this.map1 : null);
            }
            
            this.mileMarkerLabels.push(markerLabel);
        }
        
        // Add zoom listener for toggling marker label visibility
        this.map1.addListener('zoom_changed', () => {
            const zoom = this.map1.getZoom();
            const threshold = settings.zoomThresholdForLabels;
            const isVisible = zoom >= threshold;
            
            for (let i = 0, len = this.mileMarkerLabels.length; i < len; i++) {
                const marker = this.mileMarkerLabels[i];
                if (marker.setVisible) {
                    // Legacy Marker API
                    marker.setVisible(isVisible);
                } else {
                    // AdvancedMarkerElement API
                    marker.map = isVisible ? this.map1 : null;
                }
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
                if (google.maps.marker && google.maps.marker.AdvancedMarkerElement) {
                    // Use new AdvancedMarkerElement
                    const markerElement = document.createElement('div');
                    markerElement.innerHTML = `
                        <div class="vessel-marker ${o.typeIsWatched ? 'watched' : 'normal'}">
                            <div class="vessel-icon" style="background-image: url('${icon.url}'); background-position: ${-icon.origin.x}px ${-icon.origin.y}px;"></div>
                            <div class="vessel-label">${o.mapLabel}</div>
                        </div>
                    `;
                    
                    o.map1marker = new google.maps.marker.AdvancedMarkerElement({
                        position: o.position,
                        title: o.name,
                        content: markerElement,
                        map: this.map1
                    });
                } else {
                    // Fallback to legacy Marker
                    o.map1marker = new google.maps.Marker({
                        position: o.position,
                        title: o.name,
                        icon: {
                            url: icon.url,
                            origin: new google.maps.Point(icon.origin.x, icon.origin.y),
                            size: new google.maps.Size(icon.size.width, icon.size.height)
                        },
                        label: {
                            text: o.mapLabel,
                            color: 'white',
                            fontSize: '12px',
                            fontWeight: 'bold'
                        },
                        map: this.map1
                    });
                }
                
                o.lastMovementTS = new Date();
                o.liveLastScanTS = new Date(dat.liveLastTS * 1000);
                o.lastPassageTS = new Date(parseInt(dat.liveLastTS) * 1000);
            } else {
                // Update existing marker (don't create new one)
                if (o.map1marker) {
                    // Update position (works for both AdvancedMarkerElement and legacy Marker)
                    o.map1marker.position = o.position;
                    
                    // Update title
                    o.map1marker.title = o.name;
                    
                    // Update icon/content based on marker type
                    if (o.map1marker.content) {
                        // AdvancedMarkerElement - update the content
                        const markerElement = document.createElement('div');
                        markerElement.innerHTML = `
                            <div class="vessel-marker ${o.typeIsWatched ? 'watched' : 'normal'}">
                                <div class="vessel-icon" style="background-image: url('${icon.url}'); background-position: ${-icon.origin.x}px ${-icon.origin.y}px;"></div>
                                <div class="vessel-label">${o.mapLabel}</div>
                            </div>
                        `;
                        o.map1marker.content = markerElement;
                    } else {
                        // Legacy Marker - update icon
                        o.map1marker.setIcon({
                            url: icon.url,
                            origin: new google.maps.Point(icon.origin.x, icon.origin.y),
                            size: new google.maps.Size(icon.size.width, icon.size.height)
                        });
                    }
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
        }, 300000);
    }

   async fetchLiveVessels() {
      try {
         // Use fetch URL from global config
         const fetchUrl = this.globalConfig.fetchLiveScanUrl;
         const response = await fetch(fetchUrl);
         const data = await response.json();
         
         console.log('Raw API data length:', data.length);
         
         this.liveScans = await this.processLiveScanData(data);
         
         console.log('Processed liveScans length:', this.liveScans.length);
         console.log('Live scans:', this.liveScans.map(v => v.name));
         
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

    // Method to receive announcements state from main app
    setAnnouncementsEnabled(enabled) {
        // Update any module-specific announcement behavior here
        console.log('MapsModule: Announcements', enabled ? 'enabled' : 'disabled');
        // You can add module-specific announcement logic here if needed
    }

    setupMapControls() {
        const roadmapBtn = document.getElementById('roadmap-btn');
        const satelliteBtn = document.getElementById('satellite-btn');
        
        if (roadmapBtn && satelliteBtn) {
            roadmapBtn.addEventListener('click', () => {
                _shared_StateManager_mjs__WEBPACK_IMPORTED_MODULE_0__["default"].setState({ mapMode: 'roadmap' }); // Use state manager ✅
            });
            
            satelliteBtn.addEventListener('click', () => {
                _shared_StateManager_mjs__WEBPACK_IMPORTED_MODULE_0__["default"].setState({ mapMode: 'satellite' }); // Use state manager ✅
            });
            
            console.log('Map controls setup with state manager');
        }
    }

   setupViewControls() {
      const tileViewBtn = document.getElementById('tile-view-btn');
      const listViewBtn = document.getElementById('list-view-btn');
      
      if (tileViewBtn && listViewBtn) {
         tileViewBtn.addEventListener('click', () => {
               // Use state manager instead of direct DOM manipulation
               _shared_StateManager_mjs__WEBPACK_IMPORTED_MODULE_0__["default"].setState({ viewMode: 'tiles' });
         });
         
         listViewBtn.addEventListener('click', () => {
               // Use state manager instead of direct DOM manipulation
               _shared_StateManager_mjs__WEBPACK_IMPORTED_MODULE_0__["default"].setState({ viewMode: 'list' });
         });
         
         console.log('View controls setup with state manager');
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
                    <button class="detail-btn" data-vessel-id="${vessel.id}">˅</button>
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
                <h5><button class="map-btn hidden" data-map-id="${vessel.id}">Map</button> ${vessel.liveLocation}</h5>
            </div>
        `;
    }
    

    // Enhanced map button handler with toggle functionality
    handleMapButtonClick(vesselId, buttonElement) {
        // Store original map state if not already stored
        if (!this.originalMapCenter && this.map1) {
            this.originalMapCenter = this.map1.getCenter();
            this.originalMapZoom = this.map1.getZoom();
        }
        
        // If clicking the same button that's already active, toggle off
        if (this.activeMapButton === buttonElement) {
            this.deactivateMapButton();
            this.restoreOriginalMapView();
            return;
        }
        
        // If there's another active button, deactivate it
        if (this.activeMapButton) {
            this.deactivateMapButton();
        }
        
        // Activate the new button and center on vessel
        this.activateMapButton(buttonElement);
        this.centerMapOnVessel(vesselId);
    }

    // Activate map button visual state
    activateMapButton(buttonElement) {
        this.activeMapButton = buttonElement;
        buttonElement.style.background = '#f39c12';
        buttonElement.style.color = '#2c3e50';
        buttonElement.classList.add('active');
    }

    // Deactivate map button visual state
    deactivateMapButton() {
        if (this.activeMapButton) {
            this.activeMapButton.style.background = '#2c3e50';
            this.activeMapButton.style.color = '#f39c12';
            this.activeMapButton.classList.remove('active');
            this.activeMapButton = null;
        }
    }

    // Restore original map view
    restoreOriginalMapView() {
        if (this.map1 && this.originalMapCenter && this.originalMapZoom) {
            this.map1.setCenter(this.originalMapCenter);
            this.map1.setZoom(this.originalMapZoom);
        }
    }

    // Update the centerMapOnVessel method to remove info window
    centerMapOnVessel(vesselId) {
        if (!this.map1 || !this.googleMapsLoaded) {
            console.warn('Map not available for centering');
            return;
        }
        
        // Find vessel by ID
        const vessel = this.liveScans.find(v => v.id == vesselId);
        if (!vessel) {
            console.warn(`Vessel not found: ${vesselId}`);
            return;
        }
        
        // Center map on vessel location
        const position = new google.maps.LatLng(vessel.lat, vessel.lng);
        this.map1.setCenter(position);
        
        // Set appropriate zoom level based on view type
        if (this.detectMobileLayout()) {
            this.map1.setZoom(14); // Close zoom for mobile
        } else {
            this.map1.setZoom(16); // Closer zoom for desktop
        }
        
        console.log(`Centered map on vessel: ${vessel.name} at ${vessel.lat}, ${vessel.lng}`);
    }

    setupSettingsDialog() {
        const settingsBtn = document.getElementById('settings-btn');
        const settingsDialog = document.getElementById('settings-dialog');
        const settingsOverlay = document.getElementById('settings-overlay');
        const closeBtn = document.querySelector('.settings-close');
        
        if (!settingsBtn || !settingsDialog || !settingsOverlay) return;
        
        // Open settings dialog
        settingsBtn.addEventListener('click', (e) => {
            e.preventDefault();
            settingsDialog.style.display = 'block';
            settingsOverlay.style.display = 'block';
            document.body.style.overflow = 'hidden';
        });
        
        // Close settings dialog
        const closeDialog = () => {
            settingsDialog.style.display = 'none';
            settingsOverlay.style.display = 'none';
            document.body.style.overflow = '';
        };
        
        closeBtn.addEventListener('click', closeDialog);
        settingsOverlay.addEventListener('click', closeDialog);
        
        // Handle settings changes without affecting page navigation
        this.setupSettingsControls();
        
        // Escape key to close
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && settingsDialog.style.display === 'block') {
                closeDialog();
            }
        });
    }

    setupSettingsControls() {
        // Map type controls
        const roadmapBtn = document.getElementById('settings-roadmap');
        const satelliteBtn = document.getElementById('settings-satellite');
        
        // View controls
        const tileViewBtn = document.getElementById('settings-tile');
        const listViewBtn = document.getElementById('settings-list');
        
        // Announcements control
        const announcementsBtn = document.getElementById('settings-announcements');
        
        if (roadmapBtn && satelliteBtn) {
            roadmapBtn.addEventListener('click', () => {
                this.handleMapTypeChange('roadmap');
                roadmapBtn.classList.add('active');
                satelliteBtn.classList.remove('active');
            });
            
            satelliteBtn.addEventListener('click', () => {
                this.handleMapTypeChange('satellite');
                satelliteBtn.classList.add('active');
                roadmapBtn.classList.remove('active');
            });
        }
        
        if (tileViewBtn && listViewBtn) {
            tileViewBtn.addEventListener('click', () => {
                this.handleViewChange('tile');
                tileViewBtn.classList.add('active');
                listViewBtn.classList.remove('active');
            });
            
            listViewBtn.addEventListener('click', () => {
                this.handleViewChange('list');
                listViewBtn.classList.add('active');
                tileViewBtn.classList.remove('active');
            });
        }
        
        if (announcementsBtn) {
            announcementsBtn.addEventListener('click', () => {
                this.toggleAnnouncements();
                announcementsBtn.classList.toggle('active');
            });
        }
    }

    // Handle view changes from settings dialog
handleViewChange(viewType) {
    // Don't trigger page navigation, just change the view
    if (viewType === 'tile') {
        this.switchToTileView();
    } else if (viewType === 'list') {
        this.switchToListView();
    }
    
    // Ensure Maps page stays active
    const mapsNavBtn = document.querySelector('[data-page="maps"]');
    if (mapsNavBtn && !mapsNavBtn.classList.contains('active')) {
        // Re-activate maps navigation without triggering page change
        document.querySelectorAll('.nav-btn').forEach(btn => btn.classList.remove('active'));
        mapsNavBtn.classList.add('active');
    }
}

// Switch to tile view without page navigation
switchToTileView() {
    const vesselTiles = document.getElementById('vessel-tiles');
    const vesselListView = document.getElementById('vessel-list-view');
    
    if (vesselTiles && vesselListView) {
        vesselTiles.style.display = 'block';
        vesselListView.style.display = 'none';
    }
    
    // Update desktop view buttons if they exist
    const tileViewBtn = document.getElementById('tile-view-btn');
    const listViewBtn = document.getElementById('list-view-btn');
    
    if (tileViewBtn && listViewBtn) {
        tileViewBtn.classList.add('active');
        listViewBtn.classList.remove('active');
    }
}

// Switch to list view without page navigation
switchToListView() {
    const vesselTiles = document.getElementById('vessel-tiles');
    const vesselListView = document.getElementById('vessel-list-view');
    
    if (vesselTiles && vesselListView) {
        vesselTiles.style.display = 'none';
        vesselListView.style.display = 'block';
        this.updateVesselListView(); // Regenerate list view content
    }
    
    // Update desktop view buttons if they exist
    const tileViewBtn = document.getElementById('tile-view-btn');
    const listViewBtn = document.getElementById('list-view-btn');
    
    if (tileViewBtn && listViewBtn) {
        tileViewBtn.classList.remove('active');
        listViewBtn.classList.add('active');
    }
}

setupVesselCardEvents() {
    // Clear any existing active map button when regenerating content
    this.activeMapButton = null;
    
    // History button events (if they exist)
    document.querySelectorAll('.history-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const vesselId = e.target.dataset.vesselId;
            this.showVesselHistory(vesselId);
        });
    });
    
    // Map button events - use new toggle functionality
    document.querySelectorAll('.map-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.preventDefault();
            const vesselId = e.target.dataset.mapId;
            this.handleMapButtonClick(vesselId, e.target);
        });
    });
}

setupListViewEvents() {
    // Handle map buttons
    document.querySelectorAll('.list-view-unit .map-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.preventDefault();
            const vesselId = btn.dataset.mapId;
            this.handleMapButtonClick(vesselId, btn);
        });
    });
    
    // Handle detail toggle buttons
    document.querySelectorAll('.list-view-unit .detail-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.preventDefault();
            const vesselId = btn.dataset.vesselId;
            this.toggleUnitDetail(vesselId);
        });
    });
    
    console.log('List view events setup complete');
}

// Mobile layout detection and setup
detectMobileLayout() {
    return window.innerWidth <= 768;
}

setupMobileLayout() {
    if (this.detectMobileLayout()) {
        this.setupMobileNavigation();
        this.setupMobileCarousel();
        this.setupMobileControls();
        this.showMobileElements();
    }
}

setupMobileNavigation() {
    const hamburgerBtn = document.getElementById('mobile-menu-toggle');
    const mobileMenu = document.getElementById('mobile-menu');
    const overlay = document.getElementById('mobile-overlay');
    
    if (!hamburgerBtn || !mobileMenu || !overlay) return;
    
    hamburgerBtn.addEventListener('click', () => {
        mobileMenu.classList.toggle('open');
        overlay.style.display = mobileMenu.classList.contains('open') ? 'block' : 'none';
    });
    
    overlay.addEventListener('click', () => {
        mobileMenu.classList.remove('open');
        overlay.style.display = 'none';
    });
    
    // Close menu when nav items are clicked
    document.querySelectorAll('#mobile-menu .nav-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            mobileMenu.classList.remove('open');
            overlay.style.display = 'none';
        });
    });
}

setupMobileCarousel() {
    const prevBtn = document.getElementById('mobile-carousel-prev');
    const nextBtn = document.getElementById('mobile-carousel-next');
    
    if (prevBtn) {
        prevBtn.addEventListener('click', () => {
            this.previousCarouselVessel();
        });
    }
    
    if (nextBtn) {
        nextBtn.addEventListener('click', () => {
            this.nextCarouselVessel();
        });
    }
}

setupMobileControls() {
    // Auto toggle
    const autoBtn = document.getElementById('mobile-auto-btn');
    if (autoBtn) {
        autoBtn.addEventListener('click', () => {
            this.toggleCarouselAuto();
        });
    }
    
    // Delay control
    const delaySlider = document.getElementById('mobile-delay-slider');
    if (delaySlider) {
        delaySlider.addEventListener('input', (e) => {
            this.updateCarouselDelay(parseInt(e.target.value));
        });
    }
    
    // List toggle
    const listBtn = document.getElementById('mobile-list-btn');
    if (listBtn) {
        listBtn.addEventListener('click', () => {
            this.toggleMobileListView();
        });
    }
    
    // Satellite toggle
    const satelliteBtn = document.getElementById('mobile-satellite-btn');
    if (satelliteBtn) {
        satelliteBtn.addEventListener('click', () => {
            this.toggleMobileSatellite();
        });
    }
}

showMobileElements() {
    if (!this.detectMobileLayout()) return;
    
    const mobileInfo = document.getElementById('mobile-site-info');
    const mobileLiveCount = document.getElementById('mobile-live-count');
    
    if (mobileInfo) {
        mobileInfo.style.display = 'block';
    }
    
    // Only show live count on Maps page
    if (mobileLiveCount && window.location.hash === '#maps') {
        mobileLiveCount.style.display = 'inline-block';
    }
}

// Carousel methods
previousCarouselVessel() {
    if (this.liveScans.length === 0) return;
    
    this.currentCarouselIndex = this.currentCarouselIndex > 0 
        ? this.currentCarouselIndex - 1 
        : this.liveScans.length - 1;
    
    this.updateMobileCarouselDisplay();
    this.centerMapOnCurrentVessel();
}

nextCarouselVessel() {
    if (this.liveScans.length === 0) return;
    
    this.currentCarouselIndex = this.currentCarouselIndex < this.liveScans.length - 1 
        ? this.currentCarouselIndex + 1 
        : 0;
    
    this.updateMobileCarouselDisplay();
    this.centerMapOnCurrentVessel();
}

updateMobileCarouselDisplay() {
    if (!this.detectMobileLayout() || this.liveScans.length === 0) return;
    
    const currentVessel = this.liveScans[this.currentCarouselIndex];
    if (!currentVessel) return;
    
    // Update vessel tiles to show only current vessel
    const vesselTiles = document.getElementById('vessel-tiles');
    if (vesselTiles) {
        vesselTiles.innerHTML = this.createVesselCard(currentVessel);
        this.setupVesselCardEvents();
    }
    
    // Show/hide carousel buttons based on vessel count
    const prevBtn = document.getElementById('mobile-carousel-prev');
    const nextBtn = document.getElementById('mobile-carousel-next');
    
    if (prevBtn && nextBtn) {
        const showButtons = this.liveScans.length > 1;
        prevBtn.style.display = showButtons ? 'block' : 'none';
        nextBtn.style.display = showButtons ? 'block' : 'none';
    }
}

centerMapOnCurrentVessel() {
    if (!this.detectMobileLayout() || this.liveScans.length === 0) return;
    
    const currentVessel = this.liveScans[this.currentCarouselIndex];
    if (currentVessel) {
        this.centerMapOnVessel(currentVessel.id);
    }
}

toggleCarouselAuto() {
    this.carouselAutoEnabled = !this.carouselAutoEnabled;
    
    const autoBtn = document.getElementById('mobile-auto-btn');
    if (autoBtn) {
        autoBtn.classList.toggle('active', this.carouselAutoEnabled);
        const led = autoBtn.querySelector('.led');
        if (led) {
            led.classList.toggle('on', this.carouselAutoEnabled);
        }
    }
    
    if (this.carouselAutoEnabled) {
        this.startCarouselAutoAdvance();
    } else {
        this.stopCarouselAutoAdvance();
    }
}

updateCarouselDelay(seconds) {
    this.carouselDelay = seconds;
    
    const delayDisplay = document.getElementById('mobile-delay-display');
    if (delayDisplay) {
        delayDisplay.textContent = `${seconds} Sec`;
    }
    
    // Restart auto-advance with new delay if it's enabled
    if (this.carouselAutoEnabled) {
        this.stopCarouselAutoAdvance();
        this.startCarouselAutoAdvance();
    }
}

startCarouselAutoAdvance() {
    this.stopCarouselAutoAdvance(); // Clear any existing interval
    
    if (this.carouselAutoEnabled && this.liveScans.length > 1) {
        this.carouselInterval = setInterval(() => {
            this.nextCarouselVessel();
        }, this.carouselDelay * 1000);
    }
}

stopCarouselAutoAdvance() {
    if (this.carouselInterval) {
        clearInterval(this.carouselInterval);
        this.carouselInterval = null;
    }
}

toggleMobileListView() {
   const listBtn = document.getElementById('mobile-list-btn');
   const vesselTiles = document.getElementById('vessel-tiles');
   const vesselListView = document.getElementById('vessel-list-view');
   const carouselPrev = document.getElementById('mobile-carousel-prev'); // Fixed selector
   const carouselNext = document.getElementById('mobile-carousel-next'); // Fixed selector (removed -ctrl)
   
   if (!listBtn || !vesselTiles || !vesselListView) return;
   
   const isListActive = listBtn.classList.contains('active');
   
   if (isListActive) {
      // Switch back to tile view (mobile carousel)
      vesselTiles.style.display = 'block';
      vesselListView.style.display = 'none';
      listBtn.classList.remove('active');
      listBtn.innerHTML = '<span class="led"></span>List';
      
      // Show carousel buttons
      if (carouselPrev) carouselPrev.style.display = 'block';
      if (carouselNext) carouselNext.style.display = 'block';
      
      // Resume carousel if auto is enabled
      if (this.carouselAutoEnabled) {
         this.startCarouselAutoAdvance();
      }
      
      // Resume mobile carousel map centering
      this.centerMapOnCurrentVessel();
      
      console.log('Mobile: Switched to tile view (carousel)');
   } else {
      // Switch to list view
      vesselTiles.style.display = 'none';
      vesselListView.style.display = 'block';
      listBtn.classList.add('active');
      listBtn.innerHTML = '<span class="led on"></span>Tile';
      
      // Hide carousel buttons in list view
      if (carouselPrev) {
         carouselPrev.style.display = 'none';
         console.log('Hiding carousel prev button');
      }
      if (carouselNext) {
         carouselNext.style.display = 'none';
         console.log('Hiding carousel next button');
      }
      
      // Stop carousel auto-advance in list view
      this.stopCarouselAutoAdvance();
      
      // Update list view with waypoints
      this.updateVesselListView();
      
      console.log('Mobile: Switched to list view');
   }
}

toggleMobileSatellite() {
    const satelliteBtn = document.getElementById('mobile-satellite-btn');
    
    if (!satelliteBtn || !this.map1) return;
    
    const isActive = satelliteBtn.classList.contains('active');
    
    if (isActive) {
        // Switch to roadmap
        this.map1.setMapTypeId('roadmap');
        satelliteBtn.classList.remove('active');
        satelliteBtn.innerHTML = '<span class="led"></span>Satellite';
    } else {
        // Switch to satellite
        this.map1.setMapTypeId('satellite');
        satelliteBtn.classList.add('active');
        satelliteBtn.innerHTML = '<span class="led on"></span>Satellite';
    }
}


// New method to generate list view with waypoint bands
generateListViewWithWaypoints() {
    if (!this.mapMarkersConfig || !this.mapMarkersConfig.waypointLines) {
        // Fallback: just show vessels without waypoint organization
        return this.listViewScans.map(vessel => this.createListViewUnit(vessel)).join('');
    }
    
    const waypoints = [...this.mapMarkersConfig.waypointLines].sort((a, b) => b.mile - a.mile);
    let html = '';
    
    console.log('Generating list view with waypoints...');
    
    for (let i = 0; i < waypoints.length; i++) {
        const currentWaypoint = waypoints[i];
        const nextWaypoint = waypoints[i + 1];
        
        // Add waypoint band
        html += this.createWaypointBand(currentWaypoint);
        
        // Get vessels in this section
        const vesselsInSection = this.getVesselsBetweenWaypoints(currentWaypoint, nextWaypoint);
        
        // Add vessels for this section - USE createListViewUnit consistently
        vesselsInSection.forEach(vessel => {
            html += this.createListViewUnit(vessel);
        });
        
        console.log(`Added ${vesselsInSection.length} vessels to section: ${currentWaypoint.label}`);
    }
    
    // Add any remaining vessels that might be beyond the last waypoint
    const lastWaypoint = waypoints[waypoints.length - 1];
    if (lastWaypoint) {
        const remainingVessels = this.getVesselsBeyondWaypoint(lastWaypoint, 'after');
        if (remainingVessels.length > 0) {
            html += `
                <div class="waypoint-band">
                    <div class="waypoint-label">Below Mile ${lastWaypoint.mile}</div>
                </div>
            `;
            // FIX: Use createListViewUnit for remaining vessels too
            remainingVessels.forEach(vessel => {
                html += this.createListViewUnit(vessel);
            });
            console.log(`Added ${remainingVessels.length} vessels below last waypoint`);
        }
    }
    
    return html;
}




showNoVesselsMessage() {
    const vesselTiles = document.getElementById('vessel-tiles');
    const vesselListView = document.getElementById('vessel-list-view');
    
    const noVesselsHTML = `
        <div class="no-vessels-message">
            <h3>No Vessels Currently in Range</h3>
            <p>Vessels will appear here when they enter the selected area.</p>
        </div>
    `;
    
    if (vesselTiles) {
        vesselTiles.innerHTML = noVesselsHTML;
    }
    if (vesselListView) {
        vesselListView.innerHTML = noVesselsHTML;
    }
}

updateVesselCount() {
    const vesselCount = this.liveScans.length;
    
    // Update desktop title
    const vesselCountTitle = document.getElementById('vessel-count-title');
    if (vesselCountTitle) {
        vesselCountTitle.textContent = `${vesselCount} LIVE`;
    }
    
    // Update mobile live count
    const mobileLiveCount = document.getElementById('mobile-live-count');
    if (mobileLiveCount && this.detectMobileLayout()) {
        mobileLiveCount.textContent = `${vesselCount} LIVE`;
        mobileLiveCount.style.display = 'inline-block';
    }
}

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
            <!-- Position (gold band) with map button -->
            <h5><button class="map-btn" data-map-id="${vessel.id}">Map</button> ${vessel.liveLocation}</h5>
        </div>
    `;
   }

   updateVesselList() {
      const vesselTiles = document.getElementById('vessel-tiles');
      if (!vesselTiles) return;
      
      if (this.liveScans.length === 0) {
         this.showNoVesselsMessage();
         return;
      }
      
      // Check if list view is currently active
      const vesselListView = document.getElementById('vessel-list-view');
      const isListViewActive = vesselListView && vesselListView.style.display === 'block';
      
      // Only update tiles if list view is not active
      if (!isListViewActive) {
         if (this.detectMobileLayout()) {
               // Mobile: show only current carousel vessel
               console.log('Updating mobile carousel with', this.liveScans.length, 'vessels');
               this.updateMobileCarouselDisplay();
         } else {
               // Desktop: show all vessels as tiles with proper flexbox
               vesselTiles.style.display = 'flex';
               vesselTiles.style.flexWrap = 'wrap';
               const vesselHTML = this.liveScans.map(vessel => this.createVesselCard(vessel)).join('');
               vesselTiles.innerHTML = vesselHTML;
               this.setupVesselCardEvents();
               
               console.log('Updated desktop tiles with', this.liveScans.length, 'vessels');
         }
      }
      
      // Update list view if it's currently active
      if (isListViewActive) {
         this.updateVesselListView();
      }
   }

updateVesselListView() {
    this.organizeVesselsForListView();
    
    const vesselListView = document.getElementById('vessel-list-view');
    if (!vesselListView) return;
    
    if (this.listViewScans.length === 0) {
        vesselListView.innerHTML = `
            <div class="no-vessels-message">
                <h3>No Vessels Currently in Range</h3>
                <p>Vessels will appear here when they enter the selected area.</p>
            </div>
        `;
        return;
    }
    
    // Use your existing waypoint generation method
    const listHTML = this.generateListViewWithWaypoints();
    vesselListView.innerHTML = listHTML;
    
    // Make sure this line is present - it sets up the expand/collapse events
    this.setupListViewEvents();
}

   toggleUnitDetail(vesselId) {
      const unit = document.getElementById(`unit-${vesselId}`);
      const detailBtn = unit?.querySelector('.detail-btn');
      const dataCont = unit?.querySelector('.data-cont');
      
      if (!unit || !detailBtn || !dataCont) return;
      
      const isOpen = this.openDetailUnits.has(vesselId);
      
      if (isOpen) {
         // Close detail
         dataCont.style.display = 'none';
         detailBtn.textContent = '˅';
         this.openDetailUnits.delete(vesselId);
      } else {
         // Open detail
         dataCont.style.display = 'block';
         detailBtn.textContent = '˄';
         this.openDetailUnits.add(vesselId);
      }
   }

   restoreDetailStates() {
      this.openDetailUnits.forEach(vesselId => {
         const unit = document.getElementById(`unit-${vesselId}`);
         const detailBtn = unit?.querySelector('.detail-btn');
         const dataCont = unit?.querySelector('.data-cont');
         
         if (dataCont && detailBtn) {
               dataCont.style.display = 'block';
               detailBtn.textContent = '˄';
         }
      });
   }

   // Map type change handler
   handleMapTypeChange(mapType) {
      if (this.map1) {
         this.map1.setMapTypeId(mapType);
      }
   }

   // Announcements toggle handler - now handled by main app
   toggleAnnouncements() {
       // This is now handled centrally by the main app
       console.log('MapsModule: Announcements toggle called (handled by main app)');
   }

   setViewMode(mode) {
        console.log('Maps module: Setting view mode to', mode);
        if (mode === 'list') {
            this.switchToListView(); // This method exists
        } else {
            this.switchToTileView(); // This method exists
        }
    }
    
    setMapType(type) {
        console.log('Maps module: Setting map type to', type);
        if (this.map1) { // Use map1, not map
            this.map1.setMapTypeId(type);
        }
    }
    
    // Add refresh method for view manager
    refreshDisplay() {
        const viewMode = _shared_StateManager_mjs__WEBPACK_IMPORTED_MODULE_0__["default"].getState('viewMode');
        this.setViewMode(viewMode);
    }

}



/***/ })

};

//# sourceMappingURL=src_app_modules_maps_mjs.f8da46a4c15a1a8ab9ad.mjs.map