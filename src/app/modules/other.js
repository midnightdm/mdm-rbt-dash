// src/app/modules/other.js
export class OtherModule {
    constructor(app) {
        this.app = app;
    }

    async initialize() {
        console.log('Initializing Other module');
        this.setupEventListeners();
    }

    setupEventListeners() {
        document.querySelectorAll('.location-card').forEach(card => {
            card.addEventListener('click', (e) => {
                const site = e.currentTarget.dataset.site;
                this.app.changeSite(site);
            });
        });
    }

    onSiteChange(newSite) {
        console.log(`Other module: Site changed to ${newSite}`);
    }

    cleanup() {
        console.log('Cleaning up Other module');
    }
}