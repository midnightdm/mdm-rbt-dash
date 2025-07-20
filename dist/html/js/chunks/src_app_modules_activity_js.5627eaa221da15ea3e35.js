"use strict";
(self["webpackChunkmdm_rbt_dash"] = self["webpackChunkmdm_rbt_dash"] || []).push([["src_app_modules_activity_js"],{

/***/ "./src/app/modules/activity.js":
/*!*************************************!*\
  !*** ./src/app/modules/activity.js ***!
  \*************************************/
/***/ ((__unused_webpack_module, __webpack_exports__, __webpack_require__) => {

__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   ActivityModule: () => (/* binding */ ActivityModule)
/* harmony export */ });
// src/app/modules/activity.js
class ActivityModule {
    constructor(app) {
        this.app = app;
        this.currentFilter = 'all';
    }

    async initialize() {
        console.log('Initializing Activity module');
        this.setupEventListeners();
        this.loadActivityData();
    }

    getSubNavigation() {
        return [
            { label: 'Recent', action: 'recent' },
            { label: 'Today', action: 'today' },
            { label: 'This Week', action: 'week' }
        ];
    }

    handleSubNavAction(action) {
        console.log(`Activity sub-nav action: ${action}`);
        switch(action) {
            case 'recent':
                this.loadRecentActivity();
                break;
            case 'today':
                this.loadTodayActivity();
                break;
            case 'week':
                this.loadWeekActivity();
                break;
        }
    }

    setupEventListeners() {
        document.querySelectorAll('.filter-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
                e.target.classList.add('active');
                
                const filter = e.target.dataset.filter;
                this.filterActivity(filter);
            });
        });
    }

    async loadActivityData() {
        const activityList = document.getElementById('activity-list');
        activityList.innerHTML = '<div class="loading">Loading vessel activity...</div>';
        
        try {
            const response = await fetch(`/cgi/activity.cgi?site=${this.app.siteID}&range=${this.app.range}`);
            const data = await response.json();
            
            this.displayActivityData(data);
        } catch (error) {
            console.error('Error loading activity:', error);
            activityList.innerHTML = '<div class="error">Failed to load activity data</div>';
        }
    }

    displayActivityData(data) {
        const activityList = document.getElementById('activity-list');
        
        if (!data || data.length === 0) {
            activityList.innerHTML = '<div class="placeholder">No activity data available</div>';
            return;
        }

        activityList.innerHTML = data.map(activity => `
            <div class="activity-item">
                <h4>${activity.vessel_name || 'Unknown Vessel'}</h4>
                <p>${activity.description || 'Activity recorded'}</p>
                <span class="timestamp">${this.formatTimestamp(activity.timestamp)}</span>
            </div>
        `).join('');
    }

    filterActivity(filter) {
        console.log(`Filtering activity by: ${filter}`);
        this.currentFilter = filter;
        this.loadActivityData();
    }

    loadRecentActivity() {
        this.filterActivity('recent');
    }

    loadTodayActivity() {
        this.filterActivity('today');
    }

    loadWeekActivity() {
        this.filterActivity('week');
    }

    formatTimestamp(timestamp) {
        const date = new Date(timestamp);
        const now = new Date();
        const diff = now - date;
        
        if (diff < 60000) return 'Just now';
        if (diff < 3600000) return `${Math.floor(diff / 60000)} minutes ago`;
        if (diff < 86400000) return `${Math.floor(diff / 3600000)} hours ago`;
        return date.toLocaleDateString();
    }

    onSiteChange(newSite) {
        console.log(`Activity module: Site changed to ${newSite}`);
        this.loadActivityData();
    }

    cleanup() {
        console.log('Cleaning up Activity module');
    }
}

/***/ })

}]);
//# sourceMappingURL=src_app_modules_activity_js.5627eaa221da15ea3e35.js.map