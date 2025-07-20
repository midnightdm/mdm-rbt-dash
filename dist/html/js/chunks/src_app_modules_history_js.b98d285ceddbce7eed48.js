"use strict";
(self["webpackChunkmdm_rbt_dash"] = self["webpackChunkmdm_rbt_dash"] || []).push([["src_app_modules_history_js"],{

/***/ "./src/app/modules/history.js":
/*!************************************!*\
  !*** ./src/app/modules/history.js ***!
  \************************************/
/***/ ((__unused_webpack_module, __webpack_exports__, __webpack_require__) => {

__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   HistoryModule: () => (/* binding */ HistoryModule)
/* harmony export */ });
// src/app/modules/history.js
class HistoryModule {
    constructor(app) {
        this.app = app;
    }

    async initialize() {
        console.log('Initializing History module');
        this.setupEventListeners();
    }

    getSubNavigation() {
        return [
            { label: 'Search', action: 'search' },
            { label: 'Favorites', action: 'favorites' },
            { label: 'Recent', action: 'recent' }
        ];
    }

    handleSubNavAction(action) {
        console.log(`History sub-nav action: ${action}`);
        // Handle sub-navigation actions
    }

    setupEventListeners() {
        const searchBtn = document.getElementById('search-btn');
        const vesselSearch = document.getElementById('vessel-search');
        
        if (searchBtn && vesselSearch) {
            searchBtn.addEventListener('click', () => {
                this.searchVessel(vesselSearch.value);
            });
            
            vesselSearch.addEventListener('keypress', (e) => {
                if (e.key === 'Enter') {
                    this.searchVessel(vesselSearch.value);
                }
            });
        }
    }

    async searchVessel(query) {
        console.log(`Searching for vessel: ${query}`);
        const vesselHistory = document.getElementById('vessel-history');
        
        if (!query.trim()) {
            vesselHistory.innerHTML = '<div class="placeholder">Enter a vessel name or MMSI to search</div>';
            return;
        }
        
        vesselHistory.innerHTML = '<div class="loading">Searching...</div>';
        
        try {
            const response = await fetch(`/cgi/vessel-history.cgi?query=${encodeURIComponent(query)}&site=${this.app.siteID}`);
            const data = await response.json();
            
            this.displaySearchResults(query, data);
        } catch (error) {
            console.error('Search error:', error);
            vesselHistory.innerHTML = '<div class="error">Search failed. Please try again.</div>';
        }
    }

    displaySearchResults(query, data) {
        const vesselHistory = document.getElementById('vessel-history');
        
        if (!data || data.length === 0) {
            vesselHistory.innerHTML = `
                <div class="search-results">
                    <h4>No results found for: "${query}"</h4>
                    <p>Try searching with a different vessel name or MMSI number.</p>
                </div>
            `;
            return;
        }

        vesselHistory.innerHTML = `
            <div class="search-results">
                <h4>Search Results for: "${query}"</h4>
                ${data.map(vessel => `
                    <div class="vessel-result">
                        <h5>${vessel.name || vessel.mmsi}</h5>
                        <p>Last seen: ${this.formatTimestamp(vessel.last_seen)} at river mile ${vessel.location}</p>
                        <button onclick="window.app.currentModule.loadVesselDetails('${vessel.mmsi}')">View Details</button>
                    </div>
                `).join('')}
            </div>
        `;
    }

    async loadVesselDetails(vesselId) {
        console.log(`Loading details for vessel: ${vesselId}`);
        // Implement detailed vessel view
    }

    formatTimestamp(timestamp) {
        const date = new Date(timestamp);
        return date.toLocaleString();
    }

    onSiteChange(newSite) {
        console.log(`History module: Site changed to ${newSite}`);
    }

    cleanup() {
        console.log('Cleaning up History module');
    }
}

/***/ })

}]);
//# sourceMappingURL=src_app_modules_history_js.b98d285ceddbce7eed48.js.map