"use strict";
(self["webpackChunkmdm_rbt_dash"] = self["webpackChunkmdm_rbt_dash"] || []).push([["src_app_modules_waypoints_js"],{

/***/ "./src/app/modules/waypoints.js":
/*!**************************************!*\
  !*** ./src/app/modules/waypoints.js ***!
  \**************************************/
/***/ ((__unused_webpack_module, __webpack_exports__, __webpack_require__) => {

__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   WaypointsModule: () => (/* binding */ WaypointsModule)
/* harmony export */ });
// src/app/modules/waypoints.js
class WaypointsModule {
    constructor(app) {
        this.app = app;
    }

    async initialize() {
        console.log('Initializing Waypoints module');
        this.setupEventListeners();
        this.refreshWaypoints();
    }

    setupEventListeners() {
        const refreshBtn = document.getElementById('refresh-waypoints');
        const waypointSelect = document.getElementById('waypoint-select');
        
        if (refreshBtn) {
            refreshBtn.addEventListener('click', () => {
                this.refreshWaypoints();
            });
        }
        
        if (waypointSelect) {
            waypointSelect.addEventListener('change', (e) => {
                this.filterWaypoints(e.target.value);
            });
        }
    }

    async refreshWaypoints() {
        console.log('Refreshing waypoint data');
        const waypointPassages = document.getElementById('waypoint-passages');
        waypointPassages.innerHTML = '<div class="loading">Loading waypoint data...</div>';
        
        try {
            const response = await fetch(`/cgi/waypoints.cgi?site=${this.app.siteID}&range=${this.app.range}`);
            const data = await response.json();
            
            this.displayWaypointData(data);
        } catch (error) {
            console.error('Error loading waypoints:', error);
            waypointPassages.innerHTML = '<div class="error">Failed to load waypoint data</div>';
        }
    }

    displayWaypointData(data) {
        const waypointPassages = document.getElementById('waypoint-passages');
        
        if (!data || data.length === 0) {
            waypointPassages.innerHTML = '<div class="placeholder">No waypoint data available</div>';
            return;
        }

        waypointPassages.innerHTML = data.map(passage => `
            <div class="waypoint-passage">
                <h4>${passage.waypoint_name}</h4>
                <p>${passage.vessel_name} - Passed ${passage.direction} at ${this.formatTime(passage.timestamp)}</p>
                <span class="timestamp">${this.getRelativeTime(passage.timestamp)}</span>
            </div>
        `).join('');
    }

    filterWaypoints(waypoint) {
        console.log(`Filtering waypoints by: ${waypoint}`);
        this.refreshWaypoints();
    }

    formatTime(timestamp) {
        return new Date(timestamp).toLocaleTimeString();
    }

    getRelativeTime(timestamp) {
        const date = new Date(timestamp);
        const now = new Date();
        const diff = now - date;
        
        if (diff < 60000) return 'Just now';
        if (diff < 3600000) return `${Math.floor(diff / 60000)} minutes ago`;
        if (diff < 86400000) return `${Math.floor(diff / 3600000)} hours ago`;
        return date.toLocaleDateString();
    }

    onSiteChange(newSite) {
        console.log(`Waypoints module: Site changed to ${newSite}`);
        this.refreshWaypoints();
    }

    cleanup() {
        console.log('Cleaning up Waypoints module');
    }
}

/***/ })

}]);
//# sourceMappingURL=src_app_modules_waypoints_js.98e30ebac82bee4a4df5.js.map