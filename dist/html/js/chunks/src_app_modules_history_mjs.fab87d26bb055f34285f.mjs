export const __webpack_esm_id__ = "src_app_modules_history_mjs";
export const __webpack_esm_ids__ = ["src_app_modules_history_mjs"];
export const __webpack_esm_modules__ = {

/***/ "./src/app/modules/history.mjs":
/*!*************************************!*\
  !*** ./src/app/modules/history.mjs ***!
  \*************************************/
/***/ ((__unused_webpack___webpack_module__, __webpack_exports__, __webpack_require__) => {

__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   HistoryModule: () => (/* binding */ HistoryModule)
/* harmony export */ });
// src/app/modules/history.mjs
class HistoryModule {
    constructor(app) {
        this.app = app;
        this.vesselsData = new Map();
        this.sortedVessels = [];
        this.currentSort = { column: null, ascending: true };
    }

    async initialize() {
        console.log('Initializing History module');
        this.setupEventListeners();
        this.updatePageContent();
        await this.loadVesselData();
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
        // Event delegation for sortable table headers
        document.addEventListener('click', (e) => {
            if (e.target.classList.contains('sortable-header')) {
                const column = e.target.dataset.column;
                this.sortTable(column);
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
                                    <a href="#" class="vessel-name-link" data-mmsi="${vessel.mmsi}">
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

    cleanup() {
        console.log('Cleaning up History module');
        this.vesselsData.clear();
        this.sortedVessels = [];
    }
}

/***/ })

};

//# sourceMappingURL=src_app_modules_history_mjs.fab87d26bb055f34285f.mjs.map