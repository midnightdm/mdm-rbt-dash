// src/app/index.js - Core navigation and routing only
class RiverboatApp {
    constructor() {
        this.currentPage = window.appData?.currentPage || 'maps';
        this.siteID = window.appData?.siteID || 'regional';
        this.range = window.appData?.range || 20;
        this.brand = window.appData?.brand || 'riverboat-tracker';
        
        // Module management
        this.loadedModules = new Map();
        this.currentModule = null;
        
        this.init();
    }

    init() {
        console.log('Initializing Riverboat App', {
            currentPage: this.currentPage,
            siteID: this.siteID,
            range: this.range,
            brand: this.brand
        });

        this.setupEventListeners();
        this.setupTooltips();
        this.updateSiteInfo();
        this.showPage(this.currentPage);
        this.updateActiveNavButton();
    }

    setupEventListeners() {
        // Navigation button clicks
        document.querySelectorAll('.nav-button').forEach(button => {
            button.addEventListener('click', (e) => {
                const page = e.target.dataset.page;
                this.navigateToPage(page);
            });
        });

        // Mobile menu toggle
        const mobileToggle = document.getElementById('mobile-toggle');
        const navMenu = document.getElementById('nav-menu');
        
        if (mobileToggle && navMenu) {
            mobileToggle.addEventListener('click', () => {
                navMenu.classList.toggle('mobile-open');
            });
        }

        // Handle browser back/forward
        window.addEventListener('popstate', (e) => {
            if (e.state && e.state.page) {
                this.showPage(e.state.page, false);
                this.updateActiveNavButton();
            }
        });

        // Settings dialog controls
        this.setupSettingsDialog();
    }

    setupTooltips() {
        const tooltip = document.getElementById('nav-tooltip');
        let tooltipTimeout;
        
        document.querySelectorAll('.nav-button').forEach(button => {
            button.addEventListener('mouseenter', (e) => {
                if (tooltipTimeout) {
                    clearTimeout(tooltipTimeout);
                }
                
                const tooltipText = e.target.dataset.tooltip;
                if (tooltipText && window.innerWidth > 768) {
                    tooltip.textContent = tooltipText;
                    tooltip.style.display = 'block';
                    
                    const rect = e.target.getBoundingClientRect();
                    tooltip.style.left = rect.left + (rect.width / 2) - (tooltip.offsetWidth / 2) + 'px';
                    tooltip.style.top = rect.bottom + 5 + 'px';
                    
                    setTimeout(() => tooltip.classList.add('show'), 10);
                }
            });
            
            button.addEventListener('mouseleave', () => {
                tooltipTimeout = setTimeout(() => {
                    tooltip.classList.remove('show');
                    setTimeout(() => {
                        tooltip.style.display = 'none';
                    }, 300);
                }, 500);
            });
        });
    }

    async navigateToPage(page) {
        // Cleanup current module
        if (this.currentModule && this.currentModule.cleanup) {
            this.currentModule.cleanup();
        }

        // Hide mobile live count when leaving Maps page
        const mobileLiveCount = document.getElementById('mobile-live-count');
        if (mobileLiveCount && this.currentPage === 'maps' && page !== 'maps') {
            mobileLiveCount.style.display = 'none';
        }

        this.currentPage = page;
        await this.showPage(page);
        this.updateActiveNavButton();
        this.updateURL();
        
        const navMenu = document.getElementById('nav-menu');
        if (navMenu) {
            navMenu.classList.remove('mobile-open');
        }
    }

    async showPage(page, pushState = true) {
        // Hide all pages
        document.querySelectorAll('.page-template').forEach(template => {
            template.style.display = 'none';
        });
        
        // Show loading indicator
        this.showLoadingIndicator(page);
        
        try {
            // Load page module
            await this.loadPageModule(page);
            
            // Show target page
            const targetPage = document.getElementById(`${page}-page`);
            if (targetPage) {
                targetPage.style.display = 'block';
            }
            
            this.hideLoadingIndicator();
            
        } catch (error) {
            console.error(`Failed to load page ${page}:`, error);
            this.showErrorMessage(page, error);
        }
        
        // Handle sub-navigation
        this.updateSubNavigation(page);
        
        // Push state to history
        if (pushState) {
            const url = this.buildURL(page);
            history.pushState({ page: page }, '', url);
        }
    }

    async loadPageModule(page) {
        // Check if module is already loaded
        if (this.loadedModules.has(page)) {
            this.currentModule = this.loadedModules.get(page);
            return;
        }

        let ModuleClass;
        
        // Dynamic import based on page
        switch(page) {
            case 'maps':
                const mapsModule = await import('./modules/maps.js');
                ModuleClass = mapsModule.MapsModule;
                break;
            case 'activity':
                const activityModule = await import('./modules/activity.js');
                ModuleClass = activityModule.ActivityModule;
                break;
            case 'history':
                const historyModule = await import('./modules/history.js');
                ModuleClass = historyModule.HistoryModule;
                break;
            case 'waypoints':
                const waypointsModule = await import('./modules/waypoints.js');
                ModuleClass = waypointsModule.WaypointsModule;
                break;
            case 'other':
                const otherModule = await import('./modules/other.js');
                ModuleClass = otherModule.OtherModule;
                break;
            default:
                throw new Error(`Unknown page: ${page}`);
        }

        // Create and initialize module
        const moduleInstance = new ModuleClass(this);
        await moduleInstance.initialize();
        
        // Cache the module
        this.loadedModules.set(page, moduleInstance);
        this.currentModule = moduleInstance;
    }

    showLoadingIndicator(page) {
        const targetPage = document.getElementById(`${page}-page`);
        if (targetPage) {
            const loadingDiv = document.createElement('div');
            loadingDiv.className = 'page-loading';
            loadingDiv.innerHTML = `
                <div class="loading-spinner"></div>
                <p>Loading ${page}...</p>
            `;
            targetPage.appendChild(loadingDiv);
        }
    }

    hideLoadingIndicator() {
        document.querySelectorAll('.page-loading').forEach(el => el.remove());
    }

    showErrorMessage(page, error) {
        const targetPage = document.getElementById(`${page}-page`);
        if (targetPage) {
            targetPage.innerHTML = `
                <div class="error-message">
                    <h3>Failed to load ${page}</h3>
                    <p>Error: ${error.message}</p>
                    <button onclick="location.reload()">Retry</button>
                </div>
            `;
            targetPage.style.display = 'block';
        }
    }

    updateSubNavigation(page) {
        const subNav = document.getElementById('sub-nav');
        const subNavContent = document.getElementById('sub-nav-content');
        
        if (this.currentModule && this.currentModule.getSubNavigation) {
            const subMenuItems = this.currentModule.getSubNavigation();
            
            if (subMenuItems && subMenuItems.length > 0) {
                subNavContent.innerHTML = '';
                subMenuItems.forEach(item => {
                    const button = document.createElement('button');
                    button.className = 'sub-nav-button';
                    button.textContent = item.label;
                    button.dataset.action = item.action;
                    button.addEventListener('click', () => {
                        this.handleSubNavAction(item.action);
                    });
                    subNavContent.appendChild(button);
                });
                subNav.style.display = 'block';
                return;
            }
        }
        
        subNav.style.display = 'none';
    }

    handleSubNavAction(action) {
        // Remove active class from all sub-nav buttons
        document.querySelectorAll('.sub-nav-button').forEach(btn => {
            btn.classList.remove('active');
        });
        
        // Add active class to clicked button
        event.target.classList.add('active');
        
        // Delegate to current module
        if (this.currentModule && this.currentModule.handleSubNavAction) {
            this.currentModule.handleSubNavAction(action);
        }
    }

    updateActiveNavButton() {
        document.querySelectorAll('.nav-button').forEach(btn => {
            btn.classList.remove('active');
        });
        
        const activeBtn = document.querySelector(`[data-page="${this.currentPage}"]`);
        if (activeBtn) {
            activeBtn.classList.add('active');
        }
    }

    // Utility methods
    updateSiteInfo() {
        const siteLabel = document.getElementById('site-label');
        const rangeValue = document.getElementById('range-value');
        
        // Mobile versions
        const mobileSiteLabel = document.getElementById('mobile-site-label');
        const mobileRangeValue = document.getElementById('mobile-range-value');
        
        const siteNames = {
            'clinton': 'Clinton Area',
            'qc': 'Quad Cities Area',
            'dubuque': 'Dubuque Area',
            'keokuk': 'Keokuk Area',
            'regional': 'Regional View'
        };
        
        const siteName = siteNames[this.siteID] || 'Unknown Area';
        
        // Update desktop version
        if (siteLabel) {
            siteLabel.textContent = siteName;
        }
        
        if (rangeValue) {
            rangeValue.textContent = this.range;
        }
        
        // Update mobile version
        if (mobileSiteLabel) {
            mobileSiteLabel.textContent = siteName;
        }
        
        if (mobileRangeValue) {
            mobileRangeValue.textContent = this.range;
        }
    }

    buildURL(page = this.currentPage) {
        const basePath = '/app';
        const parts = [basePath];
        
        if (this.siteID && this.siteID !== 'regional') {
            parts.push(this.siteID);
        }
        
        if (this.range && this.range !== 20) {
            parts.push(this.range.toString());
        }
        
        if (page && page !== 'maps') {
            parts.push(page);
        }
        
        return parts.join('/');
    }

    updateURL() {
        const url = this.buildURL();
        history.replaceState({ page: this.currentPage }, '', url);
    }

    changeSite(site) {
        console.log(`Changing to site: ${site}`);
        this.siteID = site;
        this.updateSiteInfo();
        this.updateURL();
        
        // Refresh current module with new site
        if (this.currentModule && this.currentModule.onSiteChange) {
            this.currentModule.onSiteChange(site);
        }
    }

    // Settings dialog functionality
    setupSettingsDialog() {
        const settingsToggle = document.getElementById('settings-toggle');
        const settingsOverlay = document.getElementById('settings-overlay');
        const settingsClose = document.getElementById('settings-close');
        
        if (settingsToggle && settingsOverlay) {
            // Open settings dialog
            settingsToggle.addEventListener('click', (e) => {
                e.preventDefault();
                settingsOverlay.classList.add('active');
                document.body.style.overflow = 'hidden'; // Prevent background scrolling
            });
            
            // Close settings dialog
            const closeDialog = () => {
                settingsOverlay.classList.remove('active');
                document.body.style.overflow = ''; // Restore scrolling
            };
            
            if (settingsClose) {
                settingsClose.addEventListener('click', closeDialog);
            }
            
            // Close on overlay click (outside dialog)
            settingsOverlay.addEventListener('click', (e) => {
                if (e.target === settingsOverlay) {
                    closeDialog();
                }
            });
            
            // Close on Escape key
            document.addEventListener('keydown', (e) => {
                if (e.key === 'Escape' && settingsOverlay.classList.contains('active')) {
                    closeDialog();
                }
            });
        }
        
        // Setup settings button event listeners
        this.setupSettingsButtons();
    }
    
    setupSettingsButtons() {
        // Map type buttons
        const roadmapBtn = document.getElementById('roadmap-btn');
        const satelliteBtn = document.getElementById('satellite-btn');
        
        if (roadmapBtn && satelliteBtn) {
            roadmapBtn.addEventListener('click', () => {
                this.setMapType('roadmap');
                this.updateMapTypeButtons('roadmap');
            });
            
            satelliteBtn.addEventListener('click', () => {
                this.setMapType('satellite');
                this.updateMapTypeButtons('satellite');
            });
        }
        
        // View mode buttons
        const tileViewBtn = document.getElementById('tile-view-btn');
        const listViewBtn = document.getElementById('list-view-btn');
        
        if (tileViewBtn && listViewBtn) {
            tileViewBtn.addEventListener('click', () => {
                this.setViewMode('tile');
                this.updateViewModeButtons('tile');
            });
            
            listViewBtn.addEventListener('click', () => {
                this.setViewMode('list');
                this.updateViewModeButtons('list');
            });
        }
        
        // Announcements toggle
        const announcementsBtn = document.getElementById('toggle-announcements');
        if (announcementsBtn) {
            announcementsBtn.addEventListener('click', () => {
                this.toggleAnnouncements();
            });
        }
    }
    
    setMapType(type) {
        // Delegate to current module if it handles map types
        if (this.currentModule && this.currentModule.setMapType) {
            this.currentModule.setMapType(type);
        }
    }
    
    setViewMode(mode) {
        // Delegate to current module if it handles view modes
        if (this.currentModule && this.currentModule.setViewMode) {
            this.currentModule.setViewMode(mode);
        }
    }
    
    toggleAnnouncements() {
        // Delegate to current module if it handles announcements
        if (this.currentModule && this.currentModule.toggleAnnouncements) {
            this.currentModule.toggleAnnouncements();
        }
    }
    
    updateMapTypeButtons(activeType) {
        const roadmapBtn = document.getElementById('roadmap-btn');
        const satelliteBtn = document.getElementById('satellite-btn');
        
        if (roadmapBtn && satelliteBtn) {
            roadmapBtn.classList.toggle('active', activeType === 'roadmap');
            satelliteBtn.classList.toggle('active', activeType === 'satellite');
        }
    }
    
    updateViewModeButtons(activeMode) {
        const tileViewBtn = document.getElementById('tile-view-btn');
        const listViewBtn = document.getElementById('list-view-btn');
        
        if (tileViewBtn && listViewBtn) {
            tileViewBtn.classList.toggle('active', activeMode === 'tile');
            listViewBtn.classList.toggle('active', activeMode === 'list');
        }
    }

    // Cleanup
    destroy() {
        if (this.currentModule && this.currentModule.cleanup) {
            this.currentModule.cleanup();
        }
    }
}

// Initialize the app when the DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    window.app = new RiverboatApp();
});

// Cleanup on page unload
window.addEventListener('beforeunload', () => {
    if (window.app) {
        window.app.destroy();
    }
});

window.RiverboatApp = RiverboatApp;
