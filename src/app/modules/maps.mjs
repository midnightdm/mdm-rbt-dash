import stateManager from '../../shared/StateManager.mjs';

// src/app/modules/maps.js
export class MapsModule {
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
        
        // Current map type for mobile cycling
        this.currentMapType = 'roadmap'; // Default map type
        
        // Track active map button and original map state
        this.activeMapButton = null;
        this.originalMapCenter = null;
        this.originalMapZoom = null;

        // Zoom diagnostics UI and expected configured zoom
        this.zoomLevelDisplay = null;
        this.configuredMapZoomLevel = null;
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
            const response = await fetch('/shared/site-config-new.json');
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
            this.configuredMapZoomLevel = this.getConfiguredMapZoomLevel();
            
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
            this.configuredMapZoomLevel = this.getConfiguredMapZoomLevel();
        }
    }

    getConfiguredMapZoomLevel() {
        const parsedZoom = Number(this.config?.mapZoomLevel);
        return Number.isFinite(parsedZoom) ? parsedZoom : 15;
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

    // Create simple label marker content for low zoom levels
    createSimpleLabelMarker = (vessel) => {
        const textColor = vessel.typeIsWatched ? 'yellow' : 'cyan'; // Gold for watched, cyan for normal
        const bgColor = '#000000'; // Black text
        
        const markerElement = document.createElement('div');
        markerElement.innerHTML = `
            <div class="vessel-simple-marker" style="
                background: ${bgColor};
                color: ${textColor};
                width: 18px;
                height: 18px;
                border-radius: 2px;
                display: flex;
                align-items: center;
                justify-content: center;
                font-size: 12px;
                font-weight: bold;
                border: 1px solid #000;
                box-shadow: 0 1px 2px rgba(0,0,0,0.3);
            ">${vessel.mapLabel}</div>
        `;
        return markerElement;
    }

    // Create detailed SVG marker content for high zoom levels
    createDetailedSVGMarker = (vessel) => {
        const fillColor = vessel.typeIsWatched ? 'yellow' : 'cyan';
        
        const markerElement = document.createElement('div');
        markerElement.innerHTML = `
            <div class="vessel-marker ${vessel.typeIsWatched ? 'watched' : 'normal'}">
                <div class="vessel-icon" style="transform: rotate(${vessel.course}deg); transform-origin: center;">
                    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="60" viewBox="10 0 20 60">
                        <polygon points="20,0 10,20 10,60 30,60 30,20" fill="${fillColor}" stroke="black" stroke-width="2"/>
                        <text x="20" y="40" text-anchor="middle" font-size="14" font-weight="bold" fill="black" transform="rotate(${360 - vessel.course}, 20, 35)">${vessel.mapLabel}</text>
                    </svg>
                </div>
            </div>
        `;
        return markerElement;
    }

    // Update all vessel markers based on current zoom level
    updateVesselMarkersForZoom = (zoom) => {
        const useDetailedMarkers = zoom >= 12;
        
        this.liveScans.forEach(vessel => {
            if (vessel.map1marker && vessel.map1marker.content) {
                // Update AdvancedMarkerElement content
                if (useDetailedMarkers) {
                    //console.log("Using detailed maker for zoom level", zoom);
                    vessel.map1marker.content = this.createDetailedSVGMarker(vessel);
                } else {
                    //console.log("Using simple maker for zoom level", zoom);
                    vessel.map1marker.content = this.createSimpleLabelMarker(vessel);
                }
            }
        });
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
            const configuredZoom = this.getConfiguredMapZoomLevel();
            this.configuredMapZoomLevel = configuredZoom;

            // Create the main map (equivalent to LiveScanModel.map1)
            this.map1 = new google.maps.Map(mapElement, {
                zoom: configuredZoom,
                center: mapCenter,
                mapTypeId: 'roadmap',
                disableDefaultUI: true,
                mapId: "639db763db0313ab8e4541c2" // Add your app Map ID here
            });

            this.infoWindow = new google.maps.InfoWindow();
            this.googleMapsLoaded = true;

            this.ensureZoomLevelDisplay();
            this.updateZoomLevelDisplay(this.map1.getZoom());

            this.map1.addListener('zoom_changed', () => {
                this.updateZoomLevelDisplay(this.map1.getZoom());
            });

            google.maps.event.addListenerOnce(this.map1, 'idle', () => {
                this.updateZoomLevelDisplay(this.map1.getZoom());
            });
            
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

    ensureZoomLevelDisplay() {
        if (!this.map1) return;

        const mapContainer = this.map1.getDiv();
        if (!mapContainer) return;

        if (this.zoomLevelDisplay && this.zoomLevelDisplay.isConnected) {
            return;
        }

        this.zoomLevelDisplay = document.createElement('div');
        this.zoomLevelDisplay.id = 'map-zoom-level-display';
        this.zoomLevelDisplay.style.position = 'absolute';
        this.zoomLevelDisplay.style.right = '10px';
        this.zoomLevelDisplay.style.bottom = '10px';
        this.zoomLevelDisplay.style.zIndex = '5';
        this.zoomLevelDisplay.style.padding = '6px 10px';
        this.zoomLevelDisplay.style.borderRadius = '4px';
        this.zoomLevelDisplay.style.background = 'rgba(0, 0, 0, 0.72)';
        this.zoomLevelDisplay.style.color = '#fff';
        this.zoomLevelDisplay.style.fontSize = '12px';
        this.zoomLevelDisplay.style.fontWeight = '600';
        this.zoomLevelDisplay.style.fontFamily = 'Arial, sans-serif';
        this.zoomLevelDisplay.style.pointerEvents = 'none';
        this.zoomLevelDisplay.textContent = 'Zoom cfg: -- | now: --';

        // Ensure absolute positioning anchors to the map container.
        const computedPosition = window.getComputedStyle(mapContainer).position;
        if (computedPosition === 'static') {
            mapContainer.style.position = 'relative';
        }

        mapContainer.appendChild(this.zoomLevelDisplay);
    }

    updateZoomLevelDisplay(zoom) {
        if (!this.googleMapsLoaded || !this.map1) return;

        this.ensureZoomLevelDisplay();
        if (!this.zoomLevelDisplay) return;

        const configuredZoom = this.configuredMapZoomLevel ?? this.getConfiguredMapZoomLevel();
        const currentZoom = Number.isFinite(zoom) ? zoom : this.map1.getZoom();
        const isMatch = configuredZoom === currentZoom;

        this.zoomLevelDisplay.style.background = isMatch
            ? 'rgba(0, 0, 0, 0.72)'
            : 'rgba(145, 24, 24, 0.86)';
        this.zoomLevelDisplay.textContent = `Zoom: ${currentZoom}`;

    }

    // Create mile markers from shared configuration
    createMileMarkers() {
        if (!this.mapMarkersConfig || !this.mapMarkersConfig.mileMarkers || !this.googleMapsLoaded) {
            return;
        }

        const mileMarkers = this.mapMarkersConfig.mileMarkers;
        const settings = this.mapMarkersConfig.markerSettings;
        
        //this.infoWindow = new google.maps.InfoWindow();
        
        for (let i = 0, len = mileMarkers.length; i < len; i++) {
            const marker = mileMarkers[i];
            //const label = "Mile " + marker.id;
            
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
            // polyline.addListener('mouseover', (e) => {
            //     this.infoWindow.setContent(label);
            //     this.infoWindow.setPosition(e.latLng);
            //     this.infoWindow.open(this.map1);
            // });
            
            // polyline.addListener('mouseout', () => {
            //     this.infoWindow.close();
            // });
            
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
            // Use requestAnimationFrame for immediate, smooth updates
            requestAnimationFrame(() => {
                const zoom = this.map1.getZoom();
                const threshold = settings.zoomThresholdForLabels;
                const isVisible = zoom >= threshold;
                
                // Update mile marker labels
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
                
                // Update vessel markers immediately on zoom change
                this.updateVesselMarkersForZoom(zoom);
            });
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
                    // Use new AdvancedMarkerElement with responsive content
                    const currentZoom = this.map1.getZoom();
                    const useDetailedMarkers = currentZoom >= 13;
                    
                    const markerElement = useDetailedMarkers 
                        ? this.createDetailedSVGMarker(o)
                        : this.createSimpleLabelMarker(o);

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
                        // AdvancedMarkerElement - update the content with responsive markers
                        const currentZoom = this.map1.getZoom();
                        const useDetailedMarkers = currentZoom >= 13;
                        
                        const markerElement = useDetailedMarkers 
                            ? this.createDetailedSVGMarker(o)
                            : this.createSimpleLabelMarker(o);
                        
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
        this.liveScanInterval = setInterval(() => {
            this.fetchLiveVessels();
        }, 20000);
        
        // Start movement prediction for smooth vessel animation (every 1 second)
        this.startMovementPrediction();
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
                stateManager.setState({ mapMode: 'roadmap' }); // Use state manager ✅
            });
            
            satelliteBtn.addEventListener('click', () => {
                stateManager.setState({ mapMode: 'satellite' }); // Use state manager ✅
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
               stateManager.setState({ viewMode: 'tiles' });
         });
         
         listViewBtn.addEventListener('click', () => {
               // Use state manager instead of direct DOM manipulation
               stateManager.setState({ viewMode: 'list' });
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
    const isMobile = this.detectMobileLayout();
    console.log('setupMobileLayout called, isMobile:', isMobile);
    
    if (isMobile) {
        console.log('Setting up mobile navigation...');
        this.setupMobileNavigation();
        console.log('Setting up mobile carousel...');
        this.setupMobileCarousel();
        console.log('Setting up mobile controls...');
        this.setupMobileControls();
        console.log('Showing mobile elements...');
        this.showMobileElements();
        console.log('Mobile layout setup complete');
    } else {
        console.log('Not mobile layout - skipping mobile setup');
    }
}

setupMobileNavigation() {
    // Existing mobile menu toggle functionality
    const hamburgerBtn = document.getElementById('mobile-menu-toggle');
    const mobileMenu = document.getElementById('mobile-menu');
    const overlay = document.getElementById('mobile-overlay');
    
    if (hamburgerBtn && mobileMenu && overlay) {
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
    
    // New hamburger slide menu functionality
    this.setupHamburgerMenu();
}

setupHamburgerMenu() {
    const hamburgerBtn = document.getElementById('mobile-hamburger');
    const slideMenu = document.getElementById('mobile-slide-menu');
    const slideOverlay = document.getElementById('mobile-slide-overlay');
    const closeBtn = document.getElementById('mobile-slide-close');
    
    if (!hamburgerBtn || !slideMenu || !slideOverlay || !closeBtn) {
        console.log('Hamburger menu elements not found');
        return;
    }
    
    console.log('Setting up hamburger slide menu');
    
    // Open menu function
    const openMenu = () => {
        slideMenu.classList.add('open');
        slideOverlay.classList.add('open');
        document.body.style.overflow = 'hidden'; // Prevent background scrolling
    };
    
    // Close menu function
    const closeMenu = () => {
        slideMenu.classList.remove('open');
        slideOverlay.classList.remove('open');
        document.body.style.overflow = ''; // Restore scrolling
    };
    
    // Hamburger button click
    hamburgerBtn.addEventListener('click', (e) => {
        e.preventDefault();
        console.log('Hamburger button clicked');
        openMenu();
    });
    
    // Close button click
    closeBtn.addEventListener('click', (e) => {
        e.preventDefault();
        console.log('Close button clicked');
        closeMenu();
    });
    
    // Overlay click
    slideOverlay.addEventListener('click', () => {
        console.log('Overlay clicked');
        closeMenu();
    });
    
    // Navigation button clicks
    document.querySelectorAll('.mobile-slide-nav-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const page = btn.getAttribute('data-page');
            console.log('Navigation clicked:', page);
            
            // Update active state
            document.querySelectorAll('.mobile-slide-nav-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            
            // Navigate to page (trigger the same navigation as main nav)
            if (window.app && window.app.showPage) {
                window.app.showPage(page);
            }
            
            // Close menu
            closeMenu();
        });
    });
    
    // Swipe to close functionality
    this.setupSwipeToClose(slideMenu, closeMenu);
}

setupSwipeToClose(slideMenu, closeMenu) {
    let startX = 0;
    let startTime = 0;
    
    const handleTouchStart = (e) => {
        if (e.touches.length !== 1) return;
        startX = e.touches[0].clientX;
        startTime = Date.now();
    };
    
    const handleTouchEnd = (e) => {
        if (e.changedTouches.length !== 1 || startX === 0) return;
        
        const endX = e.changedTouches[0].clientX;
        const endTime = Date.now();
        const deltaX = endX - startX;
        const deltaTime = endTime - startTime;
        
        // Reset values
        startX = 0;
        startTime = 0;
        
        // Check for left swipe (deltaX negative, fast, and significant distance)
        if (deltaX < -50 && deltaTime < 300) {
            console.log('Left swipe detected - closing menu');
            closeMenu();
        }
    };
    
    slideMenu.addEventListener('touchstart', handleTouchStart, { passive: true });
    slideMenu.addEventListener('touchend', handleTouchEnd, { passive: true });
}

setupMobileCarousel() {
    console.log('setupMobileCarousel called');
    
    // Add small delay to ensure DOM elements are available
    setTimeout(() => {
        const prevContainer = document.getElementById('mobile-carousel-prev'); // Target the container
        const nextContainer = document.getElementById('mobile-carousel-next'); // Target the container
        const prevBtn = document.getElementById('carousel-prev'); // For display check
        const nextBtn = document.getElementById('carousel-next'); // For display check
        
        console.log('Setting up mobile carousel (delayed), elements found:', {
            prevContainer: !!prevContainer,
            nextContainer: !!nextContainer,
            prevBtn: !!prevBtn,
            nextBtn: !!nextBtn
        });
        
        if (prevContainer) {
            console.log('Setting up prev container event handler');
            // Remove any existing event listeners to prevent duplicates
            if (this.handlePrevClick) {
                prevContainer.removeEventListener('click', this.handlePrevClick);
            }
            
            // Use a bound method to ensure 'this' context
            this.handlePrevClick = this.handlePrevButtonClick.bind(this);
            prevContainer.addEventListener('click', this.handlePrevClick);
            
            // Test element positioning
            const rect = prevContainer.getBoundingClientRect();
            console.log('Prev container position:', rect);
        }
        
        if (nextContainer) {
            console.log('Setting up next container event handler');
            // Remove any existing event listeners to prevent duplicates
            if (this.handleNextClick) {
                nextContainer.removeEventListener('click', this.handleNextClick);
            }
            
            // Use a bound method to ensure 'this' context
            this.handleNextClick = this.handleNextButtonClick.bind(this);
            nextContainer.addEventListener('click', this.handleNextClick);
            
            // Test element positioning
            const rect = nextContainer.getBoundingClientRect();
            console.log('Next container position:', rect);
        }
        
        // Set initial button visibility based on current state
        if (this.liveScans && this.liveScans.length > 0) {
            console.log('Calling updateMobileCarouselDisplay from setup');
            this.updateMobileCarouselDisplay();
        }
        
        console.log('Mobile carousel setup completed successfully');
        
        // Add a programmatic click test after a delay
        setTimeout(() => {
            const testPrevBtn = document.getElementById('mobile-carousel-prev');
            if (testPrevBtn) {
                console.log('Testing programmatic click on prev button...');
                testPrevBtn.click();
            }
        }, 2000);
    }, 100);
}

// Separate methods for button click handling to ensure proper context
handlePrevButtonClick(e) {
    console.log('Previous button clicked - event fired!');
    e.preventDefault();
    e.stopPropagation();
    this.previousCarouselVessel();
}

handleNextButtonClick(e) {
    console.log('Next button clicked - event fired!');
    e.preventDefault();
    e.stopPropagation();
    this.nextCarouselVessel();
}

// Backup method to ensure carousel setup happens after DOM is ready
ensureCarouselSetup() {
    console.log('ensureCarouselSetup called as backup');
    
    const prevBtn = document.getElementById('carousel-prev');
    const nextBtn = document.getElementById('carousel-next');
    
    if ((prevBtn || nextBtn) && !this.carouselSetupComplete) {
        console.log('Buttons found, running carousel setup');
        this.setupMobileCarousel();
        this.carouselSetupComplete = true;
    } else {
        console.log('Carousel setup not needed:', {
            buttonsExist: !!(prevBtn || nextBtn),
            alreadySetup: this.carouselSetupComplete
        });
    }
}

setupSwipeDetection() {
    const vesselTiles = document.getElementById('vessel-tiles');
    if (!vesselTiles) return;
    
    let startX = 0;
    let startY = 0;
    let startTime = 0;
    
    // Minimum swipe distance (in pixels)
    const minSwipeDistance = 50;
    // Maximum time for a swipe (in milliseconds)
    const maxSwipeTime = 300;
    // Maximum vertical movement to still count as horizontal swipe
    const maxVerticalMovement = 100;
    
    const handleTouchStart = (e) => {
        // Only handle single touches
        if (e.touches.length !== 1) return;
        
        const touch = e.touches[0];
        startX = touch.clientX;
        startY = touch.clientY;
        startTime = Date.now();
    };
    
    const handleTouchEnd = (e) => {
        // Only handle if we have a start point and it's a single touch
        if (e.changedTouches.length !== 1 || startX === 0) return;
        
        const touch = e.changedTouches[0];
        const endX = touch.clientX;
        const endY = touch.clientY;
        const endTime = Date.now();
        
        // Calculate distances and time
        const deltaX = endX - startX;
        const deltaY = endY - startY;
        const deltaTime = endTime - startTime;
        
        // Reset start values
        startX = 0;
        startY = 0;
        startTime = 0;
        
        // Check if this qualifies as a swipe
        const horizontalDistance = Math.abs(deltaX);
        const verticalDistance = Math.abs(deltaY);
        
        // Must be fast enough, far enough, and mostly horizontal
        if (deltaTime > maxSwipeTime || 
            horizontalDistance < minSwipeDistance || 
            verticalDistance > maxVerticalMovement) {
            return;
        }
        
        // Determine swipe direction and navigate
        if (deltaX > 0) {
            // Swipe right - go to next vessel (visual: swipe reveals next from right)
            console.log('Swipe right detected - next vessel');
            this.nextCarouselVessel('left'); // Animation direction: slide current left, new from right
            // Stop auto-advance temporarily on manual swipe
            if (this.carouselAutoEnabled) {
                this.stopCarouselAutoAdvance();
                // Restart auto-advance after a brief delay
                setTimeout(() => {
                    if (this.carouselAutoEnabled) {
                        this.startCarouselAutoAdvance();
                    }
                }, 2000);
            }
        } else {
            // Swipe left - go to previous vessel (visual: swipe reveals previous from left)
            console.log('Swipe left detected - previous vessel');
            this.previousCarouselVessel('right'); // Animation direction: slide current right, new from left
            // Stop auto-advance temporarily on manual swipe
            if (this.carouselAutoEnabled) {
                this.stopCarouselAutoAdvance();
                // Restart auto-advance after a brief delay
                setTimeout(() => {
                    if (this.carouselAutoEnabled) {
                        this.startCarouselAutoAdvance();
                    }
                }, 2000);
            }
        }
        
        // Prevent default to avoid any scrolling behavior
        e.preventDefault();
    };
    
    const handleTouchMove = (e) => {
        // Prevent default scrolling behavior during swipe detection
        // but only if we're in a potential swipe gesture
        if (startX !== 0 && e.touches.length === 1) {
            const touch = e.touches[0];
            const deltaX = Math.abs(touch.clientX - startX);
            const deltaY = Math.abs(touch.clientY - startY);
            
            // If it looks like a horizontal swipe, prevent scrolling
            if (deltaX > deltaY && deltaX > 10) {
                e.preventDefault();
            }
        }
    };
    
    // Add event listeners for touch events
    vesselTiles.addEventListener('touchstart', handleTouchStart, { passive: false });
    vesselTiles.addEventListener('touchend', handleTouchEnd, { passive: false });
    vesselTiles.addEventListener('touchmove', handleTouchMove, { passive: false });
    
    console.log('Swipe detection setup on vessel-tiles');
}

animateVesselTransition(vessel, direction) {
    const vesselTiles = document.getElementById('vessel-tiles');
    if (!vesselTiles) return;
    
    // Create the new content
    const newContent = this.createVesselTileHTML(vessel);
    
    // Get current content
    const currentContent = vesselTiles.innerHTML;
    
    // Don't animate if content is the same
    if (currentContent === newContent) return;
    
    // Create a temporary container for the new content
    const tempContainer = document.createElement('div');
    tempContainer.innerHTML = newContent;
    tempContainer.style.position = 'absolute';
    tempContainer.style.top = '0';
    tempContainer.style.left = '0';
    tempContainer.style.width = '100%';
    tempContainer.style.height = '100%';
    tempContainer.style.background = 'inherit';
    
    // Set initial position based on direction
    if (direction === 'right') {
        tempContainer.style.transform = 'translateX(100%)';
    } else {
        tempContainer.style.transform = 'translateX(-100%)';
    }
    
    // Ensure parent has relative positioning for animation
    const originalPosition = vesselTiles.style.position;
    vesselTiles.style.position = 'relative';
    vesselTiles.style.overflow = 'hidden';
    
    // Add the new content
    vesselTiles.appendChild(tempContainer);
    
    // Force a reflow
    tempContainer.offsetHeight;
    
    // Add transition to both containers
    const currentChildren = Array.from(vesselTiles.children).filter(child => child !== tempContainer);
    
    // Set up transitions
    tempContainer.style.transition = 'transform 0.3s ease-out';
    currentChildren.forEach(child => {
        child.style.transition = 'transform 0.3s ease-out';
    });
    
    // Start animation
    requestAnimationFrame(() => {
        // Move new content to center
        tempContainer.style.transform = 'translateX(0)';
        
        // Move old content out
        currentChildren.forEach(child => {
            if (direction === 'right') {
                child.style.transform = 'translateX(-100%)';
            } else {
                child.style.transform = 'translateX(100%)';
            }
        });
    });
    
    // Clean up after animation
    setTimeout(() => {
        vesselTiles.innerHTML = newContent;
        vesselTiles.style.position = originalPosition;
        vesselTiles.style.overflow = '';
    }, 300);
}

setupMobileControls() {
    // Auto/Scroll toggle with 3 states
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
    
    // List/View toggle
    const listBtn = document.getElementById('mobile-list-btn');
    if (listBtn) {
        listBtn.addEventListener('click', () => {
            this.toggleMobileListView();
        });
        // Initialize button text to show current state (starting in tile mode)
        listBtn.textContent = 'Tile';
    }
    
    // Satellite toggle
    const satelliteBtn = document.getElementById('mobile-satellite-btn');
    if (satelliteBtn) {
        satelliteBtn.addEventListener('click', () => {
            this.toggleMobileSatellite();
        });
        // Initialize button text to show current state (starting with roadmap)
        satelliteBtn.textContent = 'Roadmap';
        this.currentMapType = 'roadmap';
    }
    
    // Initialize button states
    this.updateMobileControlStates();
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
    console.log('previousCarouselVessel called, vessels:', this.liveScans.length);
    
    if (this.liveScans.length === 0) {
        console.log('No vessels available for navigation');
        return;
    }
    
    // Only navigate if we're in tile view (not list view)
    const listBtn = document.getElementById('mobile-list-btn');
    const isListActive = listBtn && listBtn.classList.contains('active');
    console.log('List button state - exists:', !!listBtn, 'active:', isListActive);
    
    if (isListActive) {
        console.log('Carousel navigation blocked: currently in list view');
        return;
    }
    
    const oldIndex = this.currentCarouselIndex;
    this.currentCarouselIndex = this.currentCarouselIndex > 0 
        ? this.currentCarouselIndex - 1 
        : this.liveScans.length - 1;
    
    console.log(`Carousel navigation: ${oldIndex} -> ${this.currentCarouselIndex}`);
    
    this.updateMobileCarouselDisplay();
    this.centerMapOnCurrentVessel();
}

nextCarouselVessel() {
    console.log('nextCarouselVessel called, vessels:', this.liveScans.length);
    
    if (this.liveScans.length === 0) {
        console.log('No vessels available for navigation');
        return;
    }
    
    // Only navigate if we're in tile view (not list view)
    const listBtn = document.getElementById('mobile-list-btn');
    const isListActive = listBtn && listBtn.classList.contains('active');
    console.log('List button state - exists:', !!listBtn, 'active:', isListActive);
    
    if (isListActive) {
        console.log('Carousel navigation blocked: currently in list view');
        return;
    }
    
    const oldIndex = this.currentCarouselIndex;
    this.currentCarouselIndex = this.currentCarouselIndex < this.liveScans.length - 1 
        ? this.currentCarouselIndex + 1 
        : 0;
    
    console.log(`Carousel navigation: ${oldIndex} -> ${this.currentCarouselIndex}`);
    
    this.updateMobileCarouselDisplay();
    this.centerMapOnCurrentVessel();
}

updateMobileCarouselDisplay() {
    if (!this.detectMobileLayout() || this.liveScans.length === 0) return;
    
    console.log('Updating mobile carousel with', this.liveScans.length, 'vessels');
    
    // Ensure carousel setup has happened
    this.ensureCarouselSetup();
    
    const currentVessel = this.liveScans[this.currentCarouselIndex];
    if (!currentVessel) return;
    
    // Update vessel tiles to show only current vessel
    const vesselTiles = document.getElementById('vessel-tiles');
    if (vesselTiles) {
        const newHTML = this.createVesselCard(currentVessel);
        // Only update DOM if content actually changed to prevent visual twitching
        if (vesselTiles.innerHTML !== newHTML) {
            vesselTiles.innerHTML = newHTML;
            this.setupVesselCardEvents();
        }
    }
    
    // Show/hide carousel buttons based on vessel count and current view mode
    const prevContainer = document.getElementById('mobile-carousel-prev');
    const nextContainer = document.getElementById('mobile-carousel-next');
    const listBtn = document.getElementById('mobile-list-btn');
    
    console.log('Button visibility check:', {
        prevContainer: !!prevContainer,
        nextContainer: !!nextContainer,
        listBtn: !!listBtn,
        listBtnActive: listBtn ? listBtn.classList.contains('active') : 'N/A',
        vesselCount: this.liveScans.length
    });
    
    if (prevContainer && nextContainer) {
        // Only show buttons if we have multiple vessels AND we're in tile view (not list view)
        const isInTileView = !listBtn || !listBtn.classList.contains('active');
        const showButtons = this.liveScans.length > 1 && isInTileView;
        
        console.log(`Button decision: tileView=${isInTileView}, multipleVessels=${this.liveScans.length > 1}, showing=${showButtons}`);
        
        // Use setProperty with !important to override CSS !important rules
        if (showButtons) {
            prevContainer.style.setProperty('display', 'block', 'important');
            nextContainer.style.setProperty('display', 'block', 'important');
        } else {
            prevContainer.style.setProperty('display', 'none', 'important');
            nextContainer.style.setProperty('display', 'none', 'important');
        }
        
        console.log(`Carousel buttons: vessels=${this.liveScans.length}, tileView=${isInTileView}, showing=${showButtons}`);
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
    const autoBtn = document.getElementById('mobile-auto-btn');
    const listBtn = document.getElementById('mobile-list-btn');
    
    if (!autoBtn || !listBtn) return;
    
    // Check if we're in list mode - if so, don't allow changes
    const isListMode = listBtn.classList.contains('active');
    if (isListMode) {
        return; // Don't allow scroll changes in list mode
    }
    
    // Cycle through Auto -> Manual -> Auto
    const currentText = autoBtn.textContent.trim();
    
    if (currentText === 'Auto') {
        // Switch to Manual
        this.carouselAutoEnabled = false;
        autoBtn.textContent = 'Manual';
        autoBtn.classList.remove('auto');
        autoBtn.classList.add('manual');
        this.stopCarouselAutoAdvance();
    } else {
        // Switch to Auto (from Manual or Off)
        this.carouselAutoEnabled = true;
        autoBtn.textContent = 'Auto';
        autoBtn.classList.remove('manual', 'off');
        autoBtn.classList.add('auto');
        this.startCarouselAutoAdvance();
    }
    
    this.updateMobileControlStates();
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
   const carouselPrev = document.getElementById('mobile-carousel-prev'); // Container div
   const carouselNext = document.getElementById('mobile-carousel-next'); // Container div
   
   if (!listBtn || !vesselTiles || !vesselListView) return;
   
   const isListActive = listBtn.classList.contains('active');
   
   if (isListActive) {
      // Switch back to tile view (mobile carousel)
      vesselTiles.style.display = 'block';
      vesselListView.style.display = 'none';
      listBtn.classList.remove('active');
      listBtn.textContent = 'Tile'; // Show current state (now in Tile mode)
      
      // Button visibility will be handled by updateMobileCarouselDisplay
      
      // Resume carousel if auto is enabled
      if (this.carouselAutoEnabled) {
         this.startCarouselAutoAdvance();
      }
      
      // Resume mobile carousel map centering
      this.centerMapOnCurrentVessel();
      
      // Update carousel display to set proper button visibility
      this.updateMobileCarouselDisplay();
      
      console.log('Mobile: Switched to tile view (carousel)');
   } else {
      // Switch to list view
      vesselTiles.style.display = 'none';
      vesselListView.style.display = 'block';
      listBtn.classList.add('active');
      listBtn.textContent = 'List'; // Show current state (now in List mode)
      
      // Hide carousel buttons in list view
      if (carouselPrev) {
         carouselPrev.style.setProperty('display', 'none', 'important');
         console.log('Hiding carousel prev button');
      }
      if (carouselNext) {
         carouselNext.style.setProperty('display', 'none', 'important');
         console.log('Hiding carousel next button');
      }
      
      // Stop carousel auto-advance in list view
      this.stopCarouselAutoAdvance();
      
      // Update list view with waypoints
      this.updateVesselListView();
      
      console.log('Mobile: Switched to list view');
   }
   
   // Update control states after view change
   this.updateMobileControlStates();
}

toggleMobileSatellite() {
    const satelliteBtn = document.getElementById('mobile-satellite-btn');
    
    if (!satelliteBtn || !this.map1) return;
    
    // Define the cycle order
    const mapTypes = ['roadmap', 'satellite', 'hybrid', 'terrain'];
    
    // Find current index and get next map type
    const currentIndex = mapTypes.indexOf(this.currentMapType);
    const nextIndex = (currentIndex + 1) % mapTypes.length;
    const nextMapType = mapTypes[nextIndex];
    
    // Apply the new map type
    this.map1.setMapTypeId(nextMapType);
    this.currentMapType = nextMapType;
    
    // Update button text to show current state
    switch (nextMapType) {
        case 'roadmap':
            satelliteBtn.textContent = 'Roadmap';
            satelliteBtn.classList.remove('active');
            break;
        case 'satellite':
            satelliteBtn.textContent = 'Satellite';
            satelliteBtn.classList.add('active');
            break;
        case 'hybrid':
            satelliteBtn.textContent = 'Hybrid';
            satelliteBtn.classList.add('active');
            break;
        case 'terrain':
            satelliteBtn.textContent = 'Terrain';
            satelliteBtn.classList.add('active');
            break;
    }
    
    console.log(`Map type changed to: ${nextMapType}`);
}

// New method to update mobile control states based on current view mode
updateMobileControlStates() {
    const listBtn = document.getElementById('mobile-list-btn');
    const autoBtn = document.getElementById('mobile-auto-btn');
    const delayFieldset = document.querySelector('.mobile-delay-control');
    
    if (!listBtn || !autoBtn || !delayFieldset) return;
    
    const isListMode = listBtn.classList.contains('active');
    
    // Remove all state classes
    autoBtn.classList.remove('off', 'auto', 'manual');
    delayFieldset.classList.remove('off', 'auto', 'manual');
    
    if (isListMode) {
        // List mode: Scroll button is disabled (gray/off), Delay is disabled
        autoBtn.textContent = 'Off';
        autoBtn.classList.add('off');
        autoBtn.disabled = true;
        delayFieldset.classList.add('off');
    } else {
        // Tile mode: Scroll button is active, enable based on auto state
        autoBtn.disabled = false;
        
        if (this.carouselAutoEnabled) {
            autoBtn.textContent = 'Auto';
            autoBtn.classList.add('auto');
            delayFieldset.classList.add('auto'); // Blue background when auto
        } else {
            autoBtn.textContent = 'Manual';
            autoBtn.classList.add('manual');
            delayFieldset.classList.add('manual'); // Gray when manual
        }
    }
}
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
        const viewMode = stateManager.getState('viewMode');
        this.setViewMode(viewMode);
    }

    // Movement prediction methods for smooth vessel animation
    startMovementPrediction() {
        // Start prediction interval (every 1 second for smooth animation)
        this.movementPredictionInterval = setInterval(() => {
            this.predictMovement();
        }, 250);
        console.log('Started movement prediction for smooth vessel animation');
    }

    stopMovementPrediction() {
        if (this.movementPredictionInterval) {
            clearInterval(this.movementPredictionInterval);
            this.movementPredictionInterval = null;
            console.log('Stopped movement prediction');
        }
    }

    predictMovement() {
        // Only predict movement if Google Maps is loaded and we have vessels
        if (!this.googleMapsLoaded || !this.liveScans.length) return;

        let speed, distance, bearing, point;

        // Loop through live vessels
        this.liveScans.forEach((vessel) => {
            // Skip if vessel not moving or has bogus position data
            if (vessel.isMoving && (vessel.lat > 1) && (-vessel.lng > 1)) {
                // Remove any non-numeric characters from speed & change to int
                speed = parseInt(vessel.speed) || 0;
                
                // Multiply knots by 1.852 to get KPH
                speed = speed * 1.852;
                
                // Ignore unrealistic speed reports
                if (speed > 50) {
                    return;
                }
                
                // Divide KPH by 3600 to get kilometers traveled in one second
                //distance = speed / 3600;

                // Divide KPH by 7200 to get kilometers traveled in half a second
                distance = speed / 7200;

                // Divide KPH by 14400 to get kilometers traveled in a quarter second
                distance = speed / 14400;
                
                // Clean course
                bearing = parseInt(vessel.course) || 0;
                
                // Predict next point
                point = this.calculateNewPositionFromBearingDistance(
                    vessel.lat, 
                    vessel.lng, 
                    bearing, 
                    distance
                );

                // Update map marker position (works for both AdvancedMarkerElement and legacy Marker)
                if (vessel.map1marker) {
                    const newPosition = new google.maps.LatLng(point[0], point[1]);
                    vessel.map1marker.position = newPosition;
                    
                    // Update vessel object coordinates for next prediction
                    vessel.lat = point[0];
                    vessel.lng = point[1];
                }
            }
        });
    }

    calculateNewPositionFromBearingDistance(lat, lng, bearing, distance) {
        const R = 6371; // Earth Radius in Km
        
        // Convert to radians
        const latRad = Math.PI / 180 * lat;
        const lngRad = Math.PI / 180 * lng;
        const bearingRad = Math.PI / 180 * bearing;
        
        // Calculate new latitude
        const lat2 = Math.asin(
            Math.sin(latRad) * Math.cos(distance / R) + 
            Math.cos(latRad) * Math.sin(distance / R) * Math.cos(bearingRad)
        );
        
        // Calculate new longitude
        const lng2 = lngRad + Math.atan2(
            Math.sin(bearingRad) * Math.sin(distance / R) * Math.cos(latRad),
            Math.cos(distance / R) - Math.sin(latRad) * Math.sin(lat2)
        );
        
        // Convert back to degrees
        const rLat = 180 / Math.PI * lat2;
        const rLng = 180 / Math.PI * lng2;
        
        return [parseFloat(rLat.toFixed(6)), parseFloat(rLng.toFixed(6))];
    }

}

