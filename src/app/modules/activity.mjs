// src/app/modules/activity.mjs
export class ActivityModule {
    constructor(app) {
        this.app = app;
        this.globalConfig = null;
        this.config = null;
        this.configLoaded = false;
        this.currentView = 'week'; // 'week', 'month', 'pick-month'
        this.currentMonthTag = null;
        this.currentData = null;
        this.monthPickerVisible = false;
        this.availableMonths = [];
        this.activityListSnapshot = null;
        this.showingVesselDetails = false;
    }

    async initialize() {
        console.log('Initializing Activity module');
        
        try {
            console.log('🗺️ ActivityModule: Loading site config...');
            await this.loadSiteConfig();
            console.log('✅ ActivityModule: Site config loaded');
            this.configLoaded = true;
            
            this.setupEventListeners();
            this.removeFilterButtons(); // Remove unnecessary filter buttons
            this.updatePageHeader(); // Add site passage point information
            this.setDefaultActiveButton(); // Set "This Week" as active
            this.loadWeekActivity(); // Default to This Week view
        } catch (error) {
            this.configLoaded = false;
            console.error('❌ ActivityModule: Failed to initialize', error);
            this.showConfigError(error.message);
        }
    }

    getSubNavigation() {
        const currentMonthName = new Date().toLocaleString('en-US', { month: 'long' });
        return [
            { label: 'This Week', action: 'week', active: true }, // Default active
            { label: currentMonthName, action: 'month' },
            { label: 'Pick Month', action: 'pick-month' }
        ];
    }

    handleSubNavAction(action) {
        if (!this.configLoaded || !this.config) {
            const message = `Activity config unavailable for site: ${this.app?.siteID}`;
            console.warn(message);
            this.showConfigError(message);
            return;
        }

        console.log(`Activity sub-nav action: ${action}`);
        this.currentView = action;
        
        switch(action) {
            case 'week':
                this.hideMonthPicker();
                this.loadWeekActivity();
                break;
            case 'month':
                this.hideMonthPicker();
                const currentMonth = this.getCurrentMonthTag();
                this.loadMonthlyActivity(currentMonth);
                break;
            case 'pick-month':
                this.showMonthPicker();
                break;
        }
    }

    setupEventListeners() {
        // Month picker modal events (will be created dynamically)
        document.addEventListener('click', (e) => {
            if (e.target.id === 'month-submit-btn') {
                this.handleMonthSelection();
            } else if (e.target.id === 'month-picker-close' || e.target.id === 'month-cancel-btn') {
                this.hideMonthPicker();
            } else if (e.target.id === 'month-picker-overlay') {
                this.hideMonthPicker();
            } else {
                const clickedRow = e.target.closest('.passage-item[data-mmsi]');
                if (clickedRow) {
                    const mmsi = clickedRow.dataset.mmsi;
                    if (mmsi) {
                        this.openVesselDetails(mmsi);
                    }
                    return;
                }

                const backButton = e.target.closest('.back-to-activity-btn');
                if (backButton) {
                    this.navigateBackToActivity();
                }
            }
        });
        
        // Escape key to close modal
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && this.monthPickerVisible) {
                this.hideMonthPicker();
                return;
            }

            if ((e.key === 'Enter' || e.key === ' ') && e.target?.classList?.contains('passage-item')) {
                const mmsi = e.target.dataset?.mmsi;
                if (mmsi) {
                    e.preventDefault();
                    this.openVesselDetails(mmsi);
                }
            }
        });
    }

    removeFilterButtons() {
        const filterContainer = document.querySelector('.activity-filters');
        if (filterContainer) {
            filterContainer.remove();
        }
    }

    updatePageHeader() {
        // Update the page header paragraph to include site passage point information
        const pageHeader = document.querySelector('#activity-page .page-header p');
        if (pageHeader && this.config && this.config.sitePassagePointName) {
            pageHeader.innerHTML = `
                Recent vessel passages and movements in your selected area<br>
                <small style="color: #6c757d; font-size: 0.9em;">
                    Records are when each vessel passed ${this.config.sitePassagePointName}
                </small>
            `;
        }
    }

    setDefaultActiveButton() {
        // Wait a brief moment for sub-nav buttons to be created, then set "This Week" as active
        setTimeout(() => {
            const weekButton = document.querySelector('.sub-nav-button[data-action="week"]');
            if (weekButton) {
                // Remove active from all sub-nav buttons first
                document.querySelectorAll('.sub-nav-button').forEach(btn => {
                    btn.classList.remove('active');
                });
                // Set This Week as active
                weekButton.classList.add('active');
                console.log('Set "This Week" button as active by default');
            }
        }, 100); // Small delay to ensure buttons are created
    }

    async loadSiteConfig() {     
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

        console.log(`📍 Activity site config resolved: requested="${siteIdRaw}" normalized="${siteIdNormalized}" matched="${this.config.siteID}"`);
    }

    // Helper function to fetch monthly data from API
    async fetchMonthlyData(monthTag) {
        try {
            const url = `https://mongorest.riverboattracker.com/passagelogs/month/${monthTag}`;
            console.log(`Fetching data from: ${url}`);
            const response = await fetch(url);
            if (!response.ok) {
                throw new Error(`HTTP ${response.status}: ${response.statusText}`);
            }
            return await response.json();
        } catch (error) {
            console.error(`Error fetching data for ${monthTag}:`, error);
            throw error;
        }
    }

    // Main function to load weekly activity
    async loadWeekActivity() {
        const activityList = document.getElementById('activity-list');
        activityList.innerHTML = '<div class="loading">Loading weekly vessel activity...</div>';
        this.showingVesselDetails = false;
        this.currentMonthTag = null;

        if (!this.config || !this.config.sitePassagePoint) {
            this.showConfigError('Site passage point configuration is missing.');
            return;
        }
        
        try {
            const now = new Date();
            const dayOfMonth = now.getDate();
            
            let monthsToFetch = [];
            
            if (dayOfMonth < 7) {
                // Need current and previous month data
                const currentMonth = this.getCurrentMonthTag();
                const previousMonth = this.getPreviousMonthTag();
                monthsToFetch = [currentMonth, previousMonth];
            } else {
                // Only need current month
                monthsToFetch = [this.getCurrentMonthTag()];
            }
            
            // Fetch required month data
            const monthDataPromises = monthsToFetch.map(month => this.fetchMonthlyData(month));
            const monthDataResults = await Promise.all(monthDataPromises);
            
            // Merge data if multiple months
            let combinedData = {};
            monthDataResults.forEach(monthData => {
                Object.assign(combinedData, monthData);
            });
            
            // Filter to last 7 days and extract passages
            const passages = this.extractPassagesForDateRange(combinedData, 7);
            
            // Update header and display
            this.updateActivityHeader(passages.length, 'week');
            this.displayPassages(passages);
            
        } catch (error) {
            console.error('Error loading weekly activity:', error);
            activityList.innerHTML = '<div class="error">Failed to load weekly activity data</div>';
        }
    }

    // Function to load monthly activity  
    async loadMonthlyActivity(monthTag) {
        const activityList = document.getElementById('activity-list');
        activityList.innerHTML = '<div class="loading">Loading monthly vessel activity...</div>';
        this.showingVesselDetails = false;
        this.currentMonthTag = monthTag;
        this.currentView = 'month';

        if (!this.config || !this.config.sitePassagePoint) {
            this.showConfigError('Site passage point configuration is missing.');
            return;
        }
        
        try {
            const monthData = await this.fetchMonthlyData(monthTag);
            const passages = this.extractPassagesForMonth(monthData);
            
            // Update header and display
            this.updateActivityHeader(passages.length, 'month', monthTag);
            this.displayPassages(passages);
            
        } catch (error) {
            console.error('Error loading monthly activity:', error);
            activityList.innerHTML = '<div class="error">Failed to load monthly activity data</div>';
        }
    }

    // Extract passages for a specific date range (last N days)
    extractPassagesForDateRange(data, days) {
        if (!this.config || !this.config.sitePassagePoint) {
            return [];
        }

        const now = new Date();
        const startDate = new Date(now.getTime() - (days * 24 * 60 * 60 * 1000));
        const results = [];
        const passagePoint = this.config.sitePassagePoint;
        
        for (const day in data) {
            for (const mmsi in data[day]) {
                const vessel = data[day][mmsi];
                const events = vessel.passageEvents || {};
                
                // Find matching passage point (checks exact match, then variations with suffixes)
                const waypointData = this.findWaypointData(events, passagePoint);
                if (waypointData) {
                    const timestamp = waypointData * 1000;
                    const passageDate = new Date(timestamp);
                    
                    if (passageDate >= startDate && passageDate <= now) {
                        results.push({
                            vesselName: vessel.vesselName || 'Unknown Vessel',
                            direction: vessel.passageDirection || 'Unknown',
                            time: passageDate,
                            mmsi: this.normalizeVesselMmsi(mmsi, vessel),
                            type: vessel.vesselType || 'Unknown'
                        });
                    }
                }
            }
        }
        
        return results.sort((a, b) => b.time - a.time); // newest first
    }

    // Extract passages for a specific date range, with optional date bounds
    extractPassagesForDateRangeInMonth(data, days, monthStart, monthEnd) {
        if (!this.config || !this.config.sitePassagePoint) {
            return [];
        }

        // Use month boundaries instead of "now" for historical data
        const startDate = new Date(monthStart.getTime() - (days * 24 * 60 * 60 * 1000));
        const endDate = monthEnd;
        const results = [];
        const passagePoint = this.config.sitePassagePoint;
        
        for (const day in data) {
            for (const mmsi in data[day]) {
                const vessel = data[day][mmsi];
                const events = vessel.passageEvents || {};
                
                // Find matching passage point (checks exact match, then variations with suffixes)
                const waypointData = this.findWaypointData(events, passagePoint);
                if (waypointData) {
                    const timestamp = waypointData * 1000;
                    const passageDate = new Date(timestamp);
                    
                    if (passageDate >= startDate && passageDate <= endDate) {
                        results.push({
                            vesselName: vessel.vesselName || 'Unknown Vessel',
                            direction: vessel.passageDirection || 'Unknown',
                            time: passageDate,
                            mmsi: this.normalizeVesselMmsi(mmsi, vessel),
                            type: vessel.vesselType || 'Unknown'
                        });
                    }
                }
            }
        }
        
        return results.sort((a, b) => b.time - a.time); // newest first
    }

    // Extract all passages for a full month
    extractPassagesForMonth(data) {
        if (!this.config || !this.config.sitePassagePoint) {
            return [];
        }

        const results = [];
        const passagePoint = this.config.sitePassagePoint;
        
        for (const day in data) {
            for (const mmsi in data[day]) {
                const vessel = data[day][mmsi];
                const events = vessel.passageEvents || {};
                
                // Find matching passage point (checks exact match, then variations with suffixes)
                const waypointData = this.findWaypointData(events, passagePoint);
                if (waypointData) {
                    const timestamp = waypointData * 1000;
                    const passageDate = new Date(timestamp);
                    
                    results.push({
                        vesselName: vessel.vesselName || 'Unknown Vessel',
                        direction: vessel.passageDirection || 'Unknown',
                        time: passageDate,
                        mmsi: this.normalizeVesselMmsi(mmsi, vessel),
                        type: vessel.vesselType || 'Unknown'
                    });
                }
            }
        }
        
        return results.sort((a, b) => b.time - a.time); // newest first
    }

    // Generate current month tag (YYYYMM format)
    getCurrentMonthTag() {
        const now = new Date();
        const year = now.getFullYear();
        const month = String(now.getMonth() + 1).padStart(2, '0');
        return `${year}${month}`;
    }

    // Generate previous month tag
    getPreviousMonthTag() {
        const now = new Date();
        const prevMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
        const year = prevMonth.getFullYear();
        const month = String(prevMonth.getMonth() + 1).padStart(2, '0');
        return `${year}${month}`;
    }

    // Update the activity header with count and date range
    updateActivityHeader(count, type, monthTag = null) {
        const header = document.getElementById('activity-date-label');
        if (!header) return;
        
        const now = new Date();
        let headerText = '';
        
        if (type === 'week') {
            const endDate = now;
            const startDate = new Date(now.getTime() - (6 * 24 * 60 * 60 * 1000));
            const startStr = this.formatDateForHeader(startDate);
            const endStr = this.formatDateForHeader(endDate);
            headerText = `${count} Vessel Passage${count !== 1 ? 's' : ''} ${startStr} - ${endStr}`;
        } else if (type === 'month') {
            if (monthTag) {
                const year = parseInt(monthTag.substring(0, 4));
                const month = parseInt(monthTag.substring(4, 6)) - 1;
                const monthDate = new Date(year, month, 1);
                const lastDay = new Date(year, month + 1, 0).getDate();
                
                const monthName = monthDate.toLocaleString('en-US', { month: 'short' });
                headerText = `${count} Vessel Passage${count !== 1 ? 's' : ''} ${monthName} 1 - ${monthName} ${lastDay}, ${year}`;
            } else {
                headerText = `${count} Vessel Passage${count !== 1 ? 's' : ''} This Month`;
            }
        }
        
        header.textContent = headerText;
    }

    // Format date for header display (e.g., "Sept 22")
    formatDateForHeader(date) {
        const month = date.toLocaleString('en-US', { month: 'short' });
        const day = date.getDate();
        return `${month} ${day}`;
    }

    // Display passages in the activity list
    displayPassages(passages) {
        const activityList = document.getElementById('activity-list');
        this.showingVesselDetails = false;
        this.activityListSnapshot = null;
        
        if (!passages || passages.length === 0) {
            activityList.innerHTML = '<div class="placeholder">No vessel passages found for this period</div>';
            return;
        }
        
        const passagesHtml = passages.map(passage => {
            const formattedTime = this.formatPassageTime(passage.time);
            const isPassenger = this.isPassengerVessel(passage.type);
            const labelClass = isPassenger ? 'passenger-vessel' : 'commercial-vessel';
            const mmsi = passage.mmsi ? String(passage.mmsi) : '';
            const mmsiAttr = mmsi ? ` data-mmsi="${mmsi}"` : '';
            const accessibilityAttr = mmsi ? ' role="button" tabindex="0" aria-label="Open vessel history"' : '';
            
            return `
                <div class="passage-item"${mmsiAttr}${accessibilityAttr}>
                    <div class="passage-time">${formattedTime}</div>
                    <div class="passage-vessel ${labelClass}">${passage.vesselName}</div>
                    <div class="passage-direction">${this.capitalizeFirst(passage.direction)}</div>
                </div>
            `;
        }).join('');
        
        activityList.innerHTML = passagesHtml;
    }

    // Format passage time for display
    formatPassageTime(date) {
        return date.toLocaleString('en-US', {
            weekday: 'long',
            month: 'numeric',
            day: 'numeric',
            hour: 'numeric',
            minute: '2-digit',
            hour12: true
        });
    }

    // Check if vessel is passenger type
    isPassengerVessel(type) {
        const passengerTypes = ['passenger', 'ferry', 'cruise', 'excursion', 'tour'];
        return passengerTypes.some(pType => 
            type?.toLowerCase().includes(pType)
        );
    }

    // Capitalize first letter
    capitalizeFirst(str) {
        if (!str) return str;
        return str.charAt(0).toUpperCase() + str.slice(1).toLowerCase();
    }

    normalizeVesselMmsi(rawKey, vessel) {
        const fromPayload = vessel?.passageVesselID;
        if (fromPayload !== undefined && fromPayload !== null && String(fromPayload).trim() !== '') {
            return String(fromPayload);
        }

        const raw = String(rawKey || '');
        const digits = raw.match(/(\d{6,10})$/);
        return digits ? digits[1] : raw;
    }

    async openVesselDetails(mmsi) {
        if (!mmsi) return;

        const activityList = document.getElementById('activity-list');
        const activityHeader = document.getElementById('activity-date-label');
        if (!activityList) return;

        if (!this.showingVesselDetails) {
            this.activityListSnapshot = {
                html: activityList.innerHTML,
                headerText: activityHeader ? activityHeader.textContent : ''
            };
        }

        activityList.innerHTML = '<div class="loading">Loading vessel details...</div>';

        try {
            const response = await fetch(`https://mongorest.riverboattracker.com/vessels/${mmsi}`);
            if (!response.ok) {
                throw new Error(`HTTP ${response.status}: ${response.statusText}`);
            }

            const vesselData = await response.json();
            this.renderVesselDetails(vesselData);
            this.showingVesselDetails = true;
        } catch (error) {
            console.error('Error loading activity vessel details:', error);
            activityList.innerHTML = `
                <div class="error">
                    Failed to load vessel details.
                    <button class="back-to-list-btn back-to-activity-btn">Back to Activity</button>
                </div>
            `;
            this.showingVesselDetails = true;
        }
    }

    renderVesselDetails(vesselData) {
        const activityList = document.getElementById('activity-list');
        if (!activityList) return;

        const siteWaypoints = this.config?.siteWaypoints || [];
        const siteName = this.config?.siteName || 'Current';
        const processedPassages = this.processPassageData(vesselData.vesselPassages, siteWaypoints);

        activityList.innerHTML = `
            <div class="vessel-details">
                <div class="vessel-header">
                    <button class="back-to-list-btn back-to-activity-btn">Back to Activity</button>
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
                    <p>This log shows the direction and time this vessel passed the waypoints listed below for the <strong>${siteName}</strong> view.</p>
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
    }

    navigateBackToActivity() {
        const activityList = document.getElementById('activity-list');
        const activityHeader = document.getElementById('activity-date-label');
        if (!activityList) return;

        if (this.activityListSnapshot?.html) {
            activityList.innerHTML = this.activityListSnapshot.html;
            if (activityHeader && this.activityListSnapshot.headerText !== undefined) {
                activityHeader.textContent = this.activityListSnapshot.headerText;
            }
        } else if (this.currentView === 'month' && this.currentMonthTag) {
            this.loadMonthlyActivity(this.currentMonthTag);
        } else {
            this.loadWeekActivity();
        }

        this.showingVesselDetails = false;
    }

    processPassageData(vesselPassages, siteWaypoints) {
        const processedPassages = [];
        const waypointNames = siteWaypoints.map(wp => wp.name);
        const sortedDates = Object.keys(vesselPassages || {}).sort((a, b) => new Date(b) - new Date(a));

        for (const date of sortedDates) {
            const passage = vesselPassages[date];
            const waypoints = {};
            let hasDataForSite = false;

            for (const waypointName of waypointNames) {
                const waypointData = this.findWaypointData(passage.passageEvents, waypointName);
                if (waypointData) {
                    waypoints[waypointName] = this.formatWaypointTime(waypointData, passage.passageDirection);
                    hasDataForSite = true;
                } else {
                    waypoints[waypointName] = '---';
                }
            }

            if (hasDataForSite) {
                processedPassages.push({
                    date,
                    formattedDate: this.formatDate(date),
                    waypoints,
                    direction: passage.passageDirection
                });
            }
        }

        return processedPassages;
    }

    findWaypointData(passageEvents, waypointName) {
        if (!passageEvents) return null;

        if (passageEvents[waypointName]) {
            return passageEvents[waypointName];
        }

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

    showConfigError(message) {
        const activityList = document.getElementById('activity-list');
        if (activityList) {
            activityList.innerHTML = `<div class="error">${message}</div>`;
        }
    }

    // Show month picker interface as modal
    showMonthPicker() {
        this.hideMonthPicker(); // Clear any existing picker
        
        const months = this.getAvailableMonths();
        
        // Create modal HTML
        const modalHtml = `
            <div class="month-picker-overlay" id="month-picker-overlay">
                <div class="month-picker-modal">
                    <div class="month-picker-header">
                        <h3>Select a Month to View</h3>
                        <button class="month-picker-close" id="month-picker-close">
                            <i class="fa-solid fa-times"></i>
                        </button>
                    </div>
                    <div class="month-picker-content">
                        <label for="month-select">Choose a month:</label>
                        <select id="month-select" class="month-select">
                            ${months.map(month => 
                                `<option value="${month.key}">${month.name}</option>`
                            ).join('')}
                        </select>
                        <div class="month-picker-buttons">
                            <button id="month-submit-btn" class="month-submit-btn">Load Month</button>
                            <button id="month-cancel-btn" class="month-cancel-btn">Cancel</button>
                        </div>
                    </div>
                </div>
            </div>
        `;
        
        // Add modal to body
        document.body.insertAdjacentHTML('beforeend', modalHtml);
        this.monthPickerVisible = true;
        
        // Prevent body scroll
        document.body.style.overflow = 'hidden';
    }

    // Hide month picker modal
    hideMonthPicker() {
        const modal = document.getElementById('month-picker-overlay');
        if (modal) {
            modal.remove();
        }
        this.monthPickerVisible = false;
        
        // Restore body scroll
        document.body.style.overflow = '';
    }

    // Handle month selection from picker
    handleMonthSelection() {
        const monthSelect = document.getElementById('month-select');
        if (!monthSelect) return;
        
        const selectedMonth = monthSelect.value;
        if (selectedMonth) {
            this.hideMonthPicker();
            this.currentView = 'month';
            this.loadMonthlyActivity(selectedMonth);
        }
    }

    // Generate available months from January 2022 to last month
    getAvailableMonths() {
        if (this.availableMonths.length > 0) {
            return this.availableMonths;
        }
        
        const months = [];
        const now = new Date();
        const currentYear = now.getFullYear();
        const currentMonth = now.getMonth();
        
        // Start from January 2022
        const startYear = 2022;
        const startMonth = 0; // January (0-based)
        
        for (let year = currentYear; year >= startYear; year--) {
            const endMonth = (year === currentYear) ? currentMonth - 1 : 11; // Exclude current month
            const beginMonth = (year === startYear) ? startMonth : 0;
            
            for (let month = endMonth; month >= beginMonth; month--) {
                const date = new Date(year, month, 1);
                const key = `${year}${String(month + 1).padStart(2, '0')}`;
                const name = date.toLocaleString('en-US', { 
                    month: 'long', 
                    year: 'numeric' 
                });
                
                months.push({ key, name });
            }
        }
        
        this.availableMonths = months;
        return months;
    }

    onSiteChange(newSite) {
        console.log(`Activity module: Site changed to ${newSite}`);
        // Reload current view with new site
        if (this.currentView === 'week') {
            this.loadWeekActivity();
        } else if (this.currentView === 'month') {
            this.loadMonthlyActivity(this.getCurrentMonthTag());
        }
    }

    cleanup() {
        console.log('Cleaning up Activity module');
        this.hideMonthPicker();
    }

    findWaypointData(passageEvents, waypointName) {
        if (!passageEvents) return null;

        // Check for exact match first
        if (passageEvents[waypointName]) {
            return passageEvents[waypointName];
        }

        // Check variations with suffixes (da, ua, dp, up, a, p)
        const variations = ['dp', 'up', 'da', 'ua', 'a', 'p'];
        for (const variation of variations) {
            const key = waypointName + variation;
            if (passageEvents[key]) {
                return passageEvents[key];
            }
        }

        return null;
    }
}