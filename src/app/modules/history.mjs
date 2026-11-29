// src/app/modules/history.mjs
export class HistoryModule {
    constructor(app) {
        this.app = app;
        this.vesselsData = new Map();
        this.sortedVessels = [];
        this.currentSort = { column: null, ascending: true };
        this.config = null;
        this.globalConfig = null;
    }

    async initialize() {
        console.log('Initializing History module');
        
        // Load site configuration first
        console.log('📍 HistoryModule: Loading site config...');
        const loadedFromFile = await this.loadSiteConfig();
        if (loadedFromFile) {
            console.log('✅ HistoryModule: Site config loaded');
        } else {
            console.warn('⚠️ HistoryModule: Using fallback site config');
        }
        
        this.setupEventListeners();
        this.updatePageContent();
        
        // Check if we have a vessel MMSI in the URL
        const urlParams = new URLSearchParams(window.location.search);
        const mmsi = urlParams.get('mmsi');
        
        if (mmsi) {
            console.log('🔗 Loading vessel details from URL:', mmsi);
            await this.showVesselDetails(mmsi);
        } else {
            await this.loadVesselData();
        }
    }

    // No sub-navigation for History page
    getSubNavigation() {
        return null;
    }

    updatePageContent() {
        // Update the page header content
        const pageHeader = document.querySelector('#history-page .page-header');
        if (pageHeader) {
            pageHeader.innerHTML = `
                <p>The transponder-equipped vessels below passed through the region most recently on the date shown. Select a name to view its passage history.</p>
            `;
        }
    }

    setupEventListeners() {
        // Event delegation for sortable table headers and vessel name links
        document.addEventListener('click', (e) => {
            if (e.target.classList.contains('sortable-header')) {
                const column = e.target.dataset.column;
                this.sortTable(column);
            } else if (e.target.classList.contains('vessel-name-link')) {
                e.preventDefault();
                const mmsi = e.target.dataset.mmsi;
                this.navigateToVesselDetails(mmsi);
            }
        });
        
        // Handle History button clicks when on vessel detail view
        document.addEventListener('click', (e) => {
            if (e.target.matches('[data-page="history"]') && this.isShowingVesselDetails()) {
                e.preventDefault();
                e.stopPropagation();
                this.navigateToVesselList();
            }
        });
    }

    async loadVesselData() {
        const contentArea = document.querySelector('#history-page .content-area');
        if (!contentArea) return;

        // Show loading state
        contentArea.innerHTML = '<div class="loading">Loading vessel data...</div>';

        try {
            const response = await fetch('https://mongorest.riverboattracker.com/passagelogs/last');
            if (!response.ok) {
                throw new Error(`HTTP ${response.status}: ${response.statusText}`);
            }
            
            const data = await response.json();
            this.processVesselData(data);
            this.renderTable();
            
        } catch (error) {
            console.error('Error loading vessel data:', error);
            contentArea.innerHTML = '<div class="error">Failed to load vessel data. Please try again later.</div>';
        }
    }

    processVesselData(data) {
        this.vesselsData.clear();
        this.sortedVessels = [];

        for (const [mmsi, vessel] of Object.entries(data)) {
            const vesselInfo = {
                mmsi: vessel.id || mmsi,
                type: vessel.type || 'Unknown',
                name: vessel.name || 'Unknown Vessel',
                date: vessel.date || 'Unknown',
                image: vessel.image || ''
            };
            
            this.vesselsData.set(mmsi, vesselInfo);
            this.sortedVessels.push(vesselInfo);
        }

        // Set default sort to Name (ascending)
        this.currentSort = { column: 'name', ascending: true };
        
        // Sort by name ascending
        this.sortedVessels.sort((a, b) => {
            const aValue = String(a.name).toLowerCase();
            const bValue = String(b.name).toLowerCase();
            
            if (aValue < bValue) return -1;
            if (aValue > bValue) return 1;
            return 0;
        });

        console.log(`Loaded ${this.sortedVessels.length} vessels, sorted by name (ascending)`);
    }

    sortTable(column) {
        if (this.currentSort.column === column) {
            // Same column clicked, reverse the order
            this.currentSort.ascending = !this.currentSort.ascending;
        } else {
            // New column clicked, default to ascending
            this.currentSort.column = column;
            this.currentSort.ascending = true;
        }

        this.sortedVessels.sort((a, b) => {
            let aValue = a[column];
            let bValue = b[column];

            // Handle different data types
            if (column === 'mmsi') {
                aValue = parseInt(aValue) || 0;
                bValue = parseInt(bValue) || 0;
            } else if (column === 'date') {
                aValue = new Date(aValue);
                bValue = new Date(bValue);
            } else {
                aValue = String(aValue).toLowerCase();
                bValue = String(bValue).toLowerCase();
            }

            let comparison = 0;
            if (aValue < bValue) comparison = -1;
            if (aValue > bValue) comparison = 1;

            return this.currentSort.ascending ? comparison : -comparison;
        });

        this.renderTable();
    }

    renderTable() {
        const contentArea = document.querySelector('#history-page .content-area');
        if (!contentArea) return;

        const tableHtml = `
            <div class="vessels-table-container">
                <table class="vessels-table">
                    <thead>
                        <tr>
                            <th class="index-header">Index</th>
                            <th class="sortable-header" data-column="type">
                                Type ${this.getSortIndicator('type')}
                            </th>
                            <th class="sortable-header" data-column="name">
                                Name ${this.getSortIndicator('name')}
                            </th>
                            <th class="sortable-header" data-column="mmsi">
                                MMSI ${this.getSortIndicator('mmsi')}
                            </th>
                            <th class="sortable-header" data-column="date">
                                Last Passage ${this.getSortIndicator('date')}
                            </th>
                        </tr>
                    </thead>
                    <tbody>
                        ${this.sortedVessels.map((vessel, index) => `
                            <tr class="${index % 2 === 0 ? 'even-row' : 'odd-row'}">
                                <td class="index-cell">${index + 1}</td>
                                <td class="type-cell">${vessel.type}</td>
                                <td class="name-cell">
                                    <a href="${this.buildVesselURL(vessel.mmsi)}" class="vessel-name-link" data-mmsi="${vessel.mmsi}">
                                        ${vessel.name}
                                    </a>
                                </td>
                                <td class="mmsi-cell">${vessel.mmsi}</td>
                                <td class="date-cell">${vessel.date}</td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            </div>
        `;

        contentArea.innerHTML = tableHtml;
    }

    getSortIndicator(column) {
        if (this.currentSort.column !== column) {
            return '';
        }
        return this.currentSort.ascending ? ' ▲' : ' ▼';
    }

    onSiteChange(newSite) {
        console.log(`History module: Site changed to ${newSite}`);
        // Reload data for new site if needed
    }

    async loadSiteConfig() {
        try {
            const response = await fetch('/shared/site-config-new.json');
            if (!response.ok) {
                throw new Error(`Failed to fetch /shared/site-config-new.json (HTTP ${response.status})`);
            }

            const siteData = await response.json();
            const siteIdRaw = this.app?.siteID;
            const siteIdNormalized = String(siteIdRaw || '').trim().toLowerCase();
            
            // Store global config values
            this.globalConfig = {
                fetchLiveScanUrl: siteData.fetchLiveScanUrl,
                fetchPassagelogsUrl: siteData.fetchPassagelogsUrl,
                lab: siteData.lab,
                logoUrl: siteData.logoUrl ||
                "https://storage.googleapis.com/www.clintonrivertraffic.com/images/logo-towboat2.png"
            };
            
            // Get site-specific config
            const sites = siteData?.sites || {};
            this.config = sites[siteIdRaw] || sites[siteIdNormalized];
            
            if (!this.config) {
                const keys = Object.keys(sites).join(', ');
                throw new Error(`Site configuration not found for: ${siteIdRaw}. Available sites: ${keys}`);
            }
            
            console.log(`📍 History site config resolved: requested="${siteIdRaw}" normalized="${siteIdNormalized}" matched="${this.config.siteID}"`);
            console.log('🌐 History global config:', this.globalConfig);
            return true;
            
        } catch (error) {
            console.error('❌ Error loading site config in History module:', error);
            // Fallback configuration - use default clinton waypoints
            this.config = {
                siteID: 'clinton',
                siteName: 'Clinton, IA',
                siteWaypoints: [
                    {"name": "m535",    "label": "Mile 535"},
                    {"name": "alpha",   "label": "3 Miles Above Lock 13"},
                    {"name": "bravo",   "label": "Lock 13"},
                    {"name": "charlie", "label": "Clinton Drawbridge"},
                    {"name": "delta",   "label": "3 Miles Below Clinton Drawbridge"},
                    {"name": "m506",    "label": "Mile 506"}
                ]
            };
            return false;
        }
    }

    async showVesselDetails(mmsi) {
        const contentArea = document.querySelector('#history-page .content-area');
        if (!contentArea) return;

        // Show loading state
        contentArea.innerHTML = '<div class="loading">Loading vessel details...</div>';

        try {
            const response = await fetch(`https://mongorest.riverboattracker.com/vessels/${mmsi}`);
            if (!response.ok) {
                throw new Error(`HTTP ${response.status}: ${response.statusText}`);
            }
            
            const vesselData = await response.json();
            this.renderVesselDetails(vesselData);
            
        } catch (error) {
            console.error('Error loading vessel details:', error);
            contentArea.innerHTML = `
                <div class="error">
                    Failed to load vessel details. 
                    <button class="back-to-list-btn">Back to List</button>
                </div>
            `;
            this.setupBackToListHandler();
        }
    }

    renderVesselDetails(vesselData) {
        console.log('🚢 Rendering vessel details for:', vesselData.vesselName);
        
        const contentArea = document.querySelector('#history-page .content-area');
        if (!contentArea) return;

        // Use directly loaded site configuration
        const siteWaypoints = this.config?.siteWaypoints || [];
        const siteName = this.config?.siteName || 'Current';

        // Process passage data for the current site
        const processedPassages = this.processPassageData(vesselData.vesselPassages, siteWaypoints);

        const detailsHtml = `
            <div class="vessel-details">
                <div class="vessel-header">
                    <button class="back-to-list-btn">← Back to List</button>
                    <h2>${vesselData.vesselName} Passages</h2>
                </div>
                
                <div class="vessel-info">
                    ${vesselData.vesselHasImage ? `
                        <img src="${vesselData.vesselImageUrl}" alt="${vesselData.vesselName}" class="vessel-image">
                    ` : ''}
                    <div class="vessel-specs">
                        <p><strong>MMSI:</strong> ${vesselData.vesselID}</p>
                        <p><strong>Type:</strong> ${vesselData.vesselType}</p>
                    </div>
                </div>

                <div class="passage-info">
                    <p>This log shows the direction and time this vessel passed the waypoints listed below for the <strong>${siteName}</strong> view. 
                    You may pick a different view area for other waypoints.</p>
                </div>

                ${processedPassages.length > 0 ? `
                    <div class="passages-table-container">
                        <table class="passages-table">
                            <thead>
                                <tr>
                                    <th>Date</th>
                                    ${siteWaypoints.map(wp => `<th>${wp.label}</th>`).join('')}
                                </tr>
                            </thead>
                            <tbody>
                                ${processedPassages.map(passage => `
                                    <tr>
                                        <td class="date-cell">${passage.formattedDate}</td>
                                        ${siteWaypoints.map(wp => `
                                            <td class="waypoint-cell">
                                                ${passage.waypoints[wp.name] || '---'}
                                            </td>
                                        `).join('')}
                                    </tr>
                                `).join('')}
                            </tbody>
                        </table>
                    </div>
                ` : `
                    <div class="no-passages">
                        <p>No passage data available for the ${siteName} waypoints.</p>
                    </div>
                `}
            </div>
        `;

        contentArea.innerHTML = detailsHtml;
        this.setupBackToListHandler();
    }

    processPassageData(vesselPassages, siteWaypoints) {
        console.log('🔍 Processing passage data for', siteWaypoints.length, 'waypoints...');
        
        const processedPassages = [];
        const waypointNames = siteWaypoints.map(wp => wp.name);

        // Sort dates in descending order (most recent first)
        const sortedDates = Object.keys(vesselPassages || {}).sort((a, b) => new Date(b) - new Date(a));

        for (const date of sortedDates) {
            const passage = vesselPassages[date];
            const waypoints = {};
            let hasDataForSite = false;

            // Check each waypoint for this site
            for (const waypointName of waypointNames) {
                const waypointData = this.findWaypointData(passage.passageEvents, waypointName);
                if (waypointData) {
                    waypoints[waypointName] = this.formatWaypointTime(waypointData, passage.passageDirection);
                    hasDataForSite = true;
                } else {
                    waypoints[waypointName] = '---';
                }
            }

            // Only include this date if there's data for at least one waypoint
            if (hasDataForSite) {
                processedPassages.push({
                    date: date,
                    formattedDate: this.formatDate(date),
                    waypoints: waypoints,
                    direction: passage.passageDirection
                });
            }
        }

        console.log('✅ Processed', processedPassages.length, 'passages with relevant waypoint data');
        return processedPassages;
    }

    findWaypointData(passageEvents, waypointName) {
        if (!passageEvents) return null;

        // Check for exact match first
        if (passageEvents[waypointName]) {
            return passageEvents[waypointName];
        }

        // Check variations with suffixes (da, ua, a, p, dp, up)
        const variations = ['dp', 'up', 'da', 'ua', 'a', 'p'];
        for (const variation of variations) {
            const key = waypointName + variation;
            if (passageEvents[key]) {
                return passageEvents[key];
            }
        }

        return null;
    }

    formatWaypointTime(timestamp, direction) {
        const date = new Date(timestamp * 1000);
        const timeString = date.toLocaleTimeString('en-US', {
            hour: 'numeric',
            minute: '2-digit',
            second: '2-digit',
            hour12: true
        });

        const directionIcon = direction === 'upriver' 
            ? '<img src="https://storage.googleapis.com/www.clintonrivertraffic.com/images/uparr.png" alt="↑" class="direction-icon">'
            : '<img src="https://storage.googleapis.com/www.clintonrivertraffic.com/images/dwnarr.png" alt="↓" class="direction-icon">';

        return `${timeString} ${directionIcon}`;
    }

    formatDate(dateString) {
        const date = new Date(dateString);
        return `${date.getMonth() + 1}/${date.getDate()}/${date.getFullYear()}`;
    }

    setupBackToListHandler() {
        const backBtn = document.querySelector('.back-to-list-btn');
        if (backBtn) {
            backBtn.addEventListener('click', () => {
                this.navigateToVesselList();
            });
        }
    }
    
    navigateToVesselDetails(mmsi) {
        // Update URL with vessel MMSI parameter
        const basePath = this.app.buildURL('history');
        const newUrl = `${basePath}?mmsi=${mmsi}`;
        history.pushState({ page: 'history', mmsi: mmsi }, '', newUrl);
        
        // Show vessel details
        this.showVesselDetails(mmsi);
    }
    
    navigateToVesselList() {
        // Clear vessel parameter and return to vessel list
        const basePath = this.app.buildURL('history');
        history.pushState({ page: 'history' }, '', basePath);
        
        // Show vessel list - reload data if needed
        if (this.sortedVessels.length === 0) {
            this.loadVesselData();
        } else {
            this.renderTable();
        }
    }
    
    isShowingVesselDetails() {
        // Check if we're currently showing vessel details
        const contentArea = document.querySelector('#history-page .content-area');
        return contentArea && contentArea.querySelector('.vessel-details') !== null;
    }
    
    buildVesselURL(mmsi) {
        // Build the proper URL for a vessel detail page
        const basePath = this.app.buildURL('history');
        return `${basePath}?mmsi=${mmsi}`;
    }

    cleanup() {
        console.log('Cleaning up History module');
        this.vesselsData.clear();
        this.sortedVessels = [];
    }
}