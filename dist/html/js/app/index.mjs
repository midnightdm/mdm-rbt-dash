/******/ var __webpack_modules__ = ({

/***/ "./src/app/index.mjs":
/*!***************************!*\
  !*** ./src/app/index.mjs ***!
  \***************************/
/***/ ((__unused_webpack___webpack_module__, __webpack_exports__, __webpack_require__) => {

__webpack_require__.r(__webpack_exports__);
/* harmony import */ var _shared_StateManager_mjs__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! ../shared/StateManager.mjs */ "./src/shared/StateManager.mjs");
/* harmony import */ var _shared_ViewManager_mjs__WEBPACK_IMPORTED_MODULE_1__ = __webpack_require__(/*! ../shared/ViewManager.mjs */ "./src/shared/ViewManager.mjs");


console.log('[Tracer] index.mjs loaded');

// Lightweight boot marker (can be removed later)
window.__APP_BUILD_INFO = { startedAt: new Date().toISOString() };
console.log('[BOOT] app bundle start', window.__APP_BUILD_INFO.startedAt);

// src/app/index.mjs - Core navigation and routing only
class RiverboatApp {
    constructor() {
        console.log('[Tracer] RiverboatApp constructor called');
        this.currentPage = window.appData?.currentPage || 'maps';
        this.siteID = window.appData?.siteID || 'regional';
        this.range = window.appData?.range || 20;
        this.brand = window.appData?.brand || 'riverboat-tracker';
        
        // Module management
        this.loadedModules = new Map();
        this.currentModule = null;
        
        this.init();
    }

    async init() {
    console.log('🚀 STEP 1: Starting RiverboatApp initialization');
    
      try {
         console.log('🚀 STEP 2: Initializing state manager...');
         await this.initializeStateManager();
         console.log('✅ STEP 2: State manager initialized');

         console.log('🚀 STEP 3: Setting up event listeners...');
         this.setupEventListeners();
         console.log('✅ STEP 3: Event listeners setup');

         console.log('🚀 STEP 4: Setting up tooltips...');
         this.setupTooltips();
         console.log('✅ STEP 4: Tooltips setup');

         console.log('🚀 STEP 5: Updating site info...');
         this.updateSiteInfo();
         console.log('✅ STEP 5: Site info updated');

                 console.log('🚀 STEP 6: Showing page:', this.currentPage);
                 try {
                     await this.showPage(this.currentPage);
                     console.log('✅ STEP 6: Page shown');
                 } catch(e) {
                     console.error('❌ showPage failed at init', e);
                 }

         console.log('🚀 STEP 7: Updating navigation...');
         this.updateActiveNavButton();
         console.log('✅ STEP 7: Navigation updated');

         console.log('🎉 RiverboatApp initialization COMPLETE!');
      } catch (error) {
         console.error('💥 RiverboatApp initialization FAILED:', error);
      }
    }

async initializeStateManager() {
        try {
            // Initialize state manager with app data
            const initialState = {
                currentPage: this.currentPage,
                viewMode: 'tiles', // Default view mode
                mapMode: 'roadmap', // Default map mode
                mobileMenuOpen: false,
                announcementsEnabled: true // Default announcements on
            };
            
            // Set initial state if not already set
            Object.keys(initialState).forEach(key => {
                if (_shared_StateManager_mjs__WEBPACK_IMPORTED_MODULE_0__["default"].getState(key) === undefined) {
                    _shared_StateManager_mjs__WEBPACK_IMPORTED_MODULE_0__["default"].setState({ [key]: initialState[key] });
                }
            });
            
            // Initialize view manager
            _shared_ViewManager_mjs__WEBPACK_IMPORTED_MODULE_1__["default"].initialize();
            
            // Subscribe to state changes
            this.setupStateSubscriptions();
            
            console.log('State management initialized');
        } catch (error) {
            console.warn('Failed to initialize state management:', error);
        }
    }

    setupStateSubscriptions() {
        // Subscribe to view mode changes
        _shared_StateManager_mjs__WEBPACK_IMPORTED_MODULE_0__["default"].subscribe('viewMode', (viewMode) => {
            this.updateViewModeButtons(viewMode);
            if (this.currentModule && this.currentModule.setViewMode) {
                this.currentModule.setViewMode(viewMode);
            }
        });

        // Subscribe to map mode changes
        _shared_StateManager_mjs__WEBPACK_IMPORTED_MODULE_0__["default"].subscribe('mapMode', (mapMode) => {
            this.updateMapTypeButtons(mapMode);
            if (this.currentModule && this.currentModule.setMapType) {
                this.currentModule.setMapType(mapMode);
            }
        });

        // Subscribe to mobile menu changes
        _shared_StateManager_mjs__WEBPACK_IMPORTED_MODULE_0__["default"].subscribe('mobileMenuOpen', (isOpen) => {
            const navMenu = document.getElementById('nav-menu');
            if (navMenu) {
                navMenu.classList.toggle('mobile-open', isOpen);
            }
        });

        // Subscribe to announcements changes
        _shared_StateManager_mjs__WEBPACK_IMPORTED_MODULE_0__["default"].subscribe('announcementsEnabled', (isEnabled) => {
            this.updateAnnouncementButtons(isEnabled);
            // Notify current module if it handles announcements
            if (this.currentModule && this.currentModule.setAnnouncementsEnabled) {
                this.currentModule.setAnnouncementsEnabled(isEnabled);
            }
        });
    }

    setupEventListeners() {
        // Navigation button clicks
        document.querySelectorAll('.nav-button').forEach(button => {
            button.addEventListener('click', (e) => {
                const page = e.target.dataset.page;
                if (page) {
                    this.navigateToPage(page);
                }
            });
        });

        // Mobile menu toggle - updated to use state manager
        const mobileToggle = document.getElementById('mobile-toggle');
        
        if (mobileToggle) {
            mobileToggle.addEventListener('click', () => {
                const currentState = _shared_StateManager_mjs__WEBPACK_IMPORTED_MODULE_0__["default"].getState('mobileMenuOpen');
                _shared_StateManager_mjs__WEBPACK_IMPORTED_MODULE_0__["default"].setState({ mobileMenuOpen: !currentState });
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

    // Update the loadPageModule method to work with state management
    async loadPageModule(page) {
        // Check if module is already loaded
        if (this.loadedModules.has(page)) {
            this.currentModule = this.loadedModules.get(page);
            
            // Set the current view module for the view manager
            _shared_ViewManager_mjs__WEBPACK_IMPORTED_MODULE_1__["default"].setCurrentViewModule(this.currentModule);
            
            // Apply current state to the module
            this.applyCurrentStateToModule();
            return;
        }

        let ModuleClass;
        let ActivityClass; 
        
    // Dynamic import based on page - fix the paths
    switch(page) {
        case 'maps':
            console.log('[ModuleLoader] dynamic import maps module');
            // Dynamically import the maps module (enables code-splitting again)
            ({ MapsModule: ModuleClass } = await __webpack_require__.e(/*! import() */ "src_app_modules_maps_mjs").then(__webpack_require__.bind(__webpack_require__, /*! ./modules/maps.mjs */ "./src/app/modules/maps.mjs")));
            break;
        case 'activity':

            ({ ActivityModule: ModuleClass } = await __webpack_require__.e(/*! import() */ "src_app_modules_activity_mjs").then(__webpack_require__.bind(__webpack_require__, /*! ./modules/activity.mjs */ "./src/app/modules/activity.mjs")));
            break;
        case 'history':
            ({ HistoryModule: ModuleClass } = await __webpack_require__.e(/*! import() */ "src_app_modules_history_mjs").then(__webpack_require__.bind(__webpack_require__, /*! ./modules/history.mjs */ "./src/app/modules/history.mjs")));
            break;
        case 'waypoints':
            this.showPlaceholderPage('waypoints');
            return;
        case 'other':
            this.showPlaceholderPage('other');
            return;
        default:
            throw new Error(`Unknown page: ${page}`);
    }

        // Create and initialize module
        const moduleInstance = new ModuleClass(this);
        await moduleInstance.initialize();
        
        // Set the current view module for the view manager
        _shared_ViewManager_mjs__WEBPACK_IMPORTED_MODULE_1__["default"].setCurrentViewModule(moduleInstance);
        
        // Cache the module
        this.loadedModules.set(page, moduleInstance);
        this.currentModule = moduleInstance;
        
        // Apply current state to the newly loaded module
        this.applyCurrentStateToModule();
    }

    //New method to apply current state to the module
        applyCurrentStateToModule() {
        if (!this.currentModule) return;
        
        // Apply current view mode
        const viewMode = _shared_StateManager_mjs__WEBPACK_IMPORTED_MODULE_0__["default"].getState('viewMode');
        if (viewMode && this.currentModule.setViewMode) {
            this.currentModule.setViewMode(viewMode);
        }
        
        // Apply current map mode
        const mapMode = _shared_StateManager_mjs__WEBPACK_IMPORTED_MODULE_0__["default"].getState('mapMode');
        if (mapMode && this.currentModule.setMapType) {
            this.currentModule.setMapType(mapMode);
        }
    }

    // Update settings button methods to use state manager
    setupSettingsButtons() {
        // Generic listeners for any map/view mode buttons (settings dialog + inline submenu)
        document.querySelectorAll('[data-map-mode]').forEach(btn => {
            btn.addEventListener('click', () => {
                const mode = btn.getAttribute('data-map-mode');
                _shared_StateManager_mjs__WEBPACK_IMPORTED_MODULE_0__["default"].setState({ mapMode: mode });
            });
        });

        document.querySelectorAll('[data-view-mode]').forEach(btn => {
            btn.addEventListener('click', () => {
                const mode = btn.getAttribute('data-view-mode');
                _shared_StateManager_mjs__WEBPACK_IMPORTED_MODULE_0__["default"].setState({ viewMode: mode });
            });
        });
        
        // Announcements toggle
        const announcementsBtn = document.getElementById('toggle-announcements');
        if (announcementsBtn) {
            announcementsBtn.addEventListener('click', () => {
                this.toggleAnnouncements();
            });
        }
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

    showPlaceholderPage(pageName) {
      const targetPage = document.getElementById(`${pageName}-page`);
      if (targetPage) {
         targetPage.innerHTML = `
               <div class="placeholder-page">
                  <h2>${pageName.charAt(0).toUpperCase() + pageName.slice(1)} Page</h2>
                  <p>This page is under development.</p>
               </div>
         `;
         targetPage.style.display = 'block';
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
    
  
    
    setMapType(type) {
        _shared_StateManager_mjs__WEBPACK_IMPORTED_MODULE_0__["default"].setState({ mapMode: type });
    }
    
    setViewMode(mode) {
        _shared_StateManager_mjs__WEBPACK_IMPORTED_MODULE_0__["default"].setState({ viewMode: mode });
    }
    
    toggleAnnouncements() {
        const currentState = _shared_StateManager_mjs__WEBPACK_IMPORTED_MODULE_0__["default"].getState('announcementsEnabled');
        _shared_StateManager_mjs__WEBPACK_IMPORTED_MODULE_0__["default"].setState({ announcementsEnabled: !currentState });
    }
    
    updateMapTypeButtons(activeType = null) {
        const currentType = activeType || _shared_StateManager_mjs__WEBPACK_IMPORTED_MODULE_0__["default"].getState('mapMode');
        document.querySelectorAll('[data-map-mode]').forEach(btn => {
            const mode = btn.getAttribute('data-map-mode');
            btn.classList.toggle('active', mode === currentType);
        });
    }
    
    updateViewModeButtons(activeMode = null) {
        const currentMode = activeMode || _shared_StateManager_mjs__WEBPACK_IMPORTED_MODULE_0__["default"].getState('viewMode');
        document.querySelectorAll('[data-view-mode]').forEach(btn => {
            const mode = btn.getAttribute('data-view-mode');
            btn.classList.toggle('active', mode === currentMode);
        });
    }
    
    updateAnnouncementButtons(isEnabled = null) {
        const enabled = isEnabled !== null ? isEnabled : _shared_StateManager_mjs__WEBPACK_IMPORTED_MODULE_0__["default"].getState('announcementsEnabled');
        
        // Update desktop toggle
        const desktopToggle = document.getElementById('toggle-announcements');
        const desktopLed = document.getElementById('announcements-led');
        
        if (desktopToggle) {
            desktopToggle.classList.toggle('active', enabled);
        }
        if (desktopLed) {
            desktopLed.classList.toggle('active', enabled);
        }
        
        // Update mobile toggle
        const mobileToggle = document.getElementById('mobile-toggle-announcements');
        const mobileLed = document.getElementById('mobile-announcements-led');
        
        if (mobileToggle) {
            mobileToggle.classList.toggle('active', enabled);
        }
        if (mobileLed) {
            mobileLed.classList.toggle('active', enabled);
        }
    }

    // Cleanup
    destroy() {
        if (this.currentModule && this.currentModule.cleanup) {
            this.currentModule.cleanup();
        }
    }
}
//End of RiverboatApp class



// If Google Maps is already loaded (e.g., cached), initialize immediately
if (window.google && window.google.maps) {
    window.app = new RiverboatApp();
} else {
    window.initMap = function() {
        window.app = new RiverboatApp();
    };
}

// Cleanup on page unload
window.addEventListener('beforeunload', () => {
    if (window.app) {
        window.app.destroy();
    }
});

window.RiverboatApp = RiverboatApp;


/***/ }),

/***/ "./src/shared/StateManager.mjs":
/*!*************************************!*\
  !*** ./src/shared/StateManager.mjs ***!
  \*************************************/
/***/ ((__unused_webpack___webpack_module__, __webpack_exports__, __webpack_require__) => {

__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (__WEBPACK_DEFAULT_EXPORT__),
/* harmony export */   stateManager: () => (/* binding */ stateManager)
/* harmony export */ });
/* harmony import */ var firebase_firestore__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! firebase/firestore */ "./node_modules/firebase/firestore/dist/esm/index.esm.js");


class StateManager {
    constructor() {
        this.state = {
            viewMode: 'tiles', // 'tiles', 'list'
            mapMode: 'roadmap', // 'roadmap', 'satellite'
            currentPage: 'maps',
            mobileMenuOpen: false,
            mapPosition: {
                lat: 45.5017,
                lng: -122.6750,
                zoom: 10
            },
            selectedVessel: null,
            filters: {
                vesselType: 'all',
                status: 'all'
            }
        };
        
        this.listeners = new Map();
        this.userId = null;
        this.db = null;
        
        // Load initial state from localStorage
        this.loadFromLocalStorage();
    }

    // Initialize with user authentication
    async initialize(user, firestore) {
        this.userId = user?.uid;
        this.db = firestore;
        
        if (this.userId) {
            await this.loadFromFirestore();
        }
    }

    // Subscribe to state changes
    subscribe(key, callback) {
        if (!this.listeners.has(key)) {
            this.listeners.set(key, []);
        }
        this.listeners.get(key).push(callback);
        
        // Return unsubscribe function
        return () => {
            const callbacks = this.listeners.get(key);
            if (callbacks) {
                const index = callbacks.indexOf(callback);
                if (index > -1) {
                    callbacks.splice(index, 1);
                }
            }
        };
    }

    // Notify listeners of state changes
    notify(key, value) {
        const callbacks = this.listeners.get(key);
        if (callbacks) {
            callbacks.forEach(callback => callback(value, this.state));
        }
    }

    // Update state
    setState(updates) {
        const previousState = { ...this.state };
        
        Object.keys(updates).forEach(key => {
            if (this.state.hasOwnProperty(key)) {
                this.state[key] = updates[key];
                this.notify(key, this.state[key]);
            }
        });

        // Save to storage
        this.saveToLocalStorage();
        if (this.userId && this.db) {
            this.saveToFirestore();
        }
    }

    // Get current state
    getState(key = null) {
        return key ? this.state[key] : { ...this.state };
    }

    // Save to localStorage
    saveToLocalStorage() {
        try {
            localStorage.setItem('mdm-dashboard-state', JSON.stringify(this.state));
        } catch (error) {
            console.warn('Failed to save state to localStorage:', error);
        }
    }

    // Load from localStorage
    loadFromLocalStorage() {
        try {
            const saved = localStorage.getItem('mdm-dashboard-state');
            if (saved) {
                const parsedState = JSON.parse(saved);
                this.state = { ...this.state, ...parsedState };
            }
        } catch (error) {
            console.warn('Failed to load state from localStorage:', error);
        }
    }

    // Save to Firestore
    async saveToFirestore() {
        if (!this.userId || !this.db) return;
        
        try {
            const userPrefsRef = (0,firebase_firestore__WEBPACK_IMPORTED_MODULE_0__.doc)(this.db, 'userPreferences', this.userId);
            await (0,firebase_firestore__WEBPACK_IMPORTED_MODULE_0__.setDoc)(userPrefsRef, {
                ...this.state,
                lastUpdated: new Date()
            }, { merge: true });
        } catch (error) {
            console.warn('Failed to save state to Firestore:', error);
        }
    }

    // Load from Firestore
    async loadFromFirestore() {
        if (!this.userId || !this.db) return;
        
        try {
            const userPrefsRef = (0,firebase_firestore__WEBPACK_IMPORTED_MODULE_0__.doc)(this.db, 'userPreferences', this.userId);
            const docSnap = await (0,firebase_firestore__WEBPACK_IMPORTED_MODULE_0__.getDoc)(userPrefsRef);
            
            if (docSnap.exists()) {
                const data = docSnap.data();
                delete data.lastUpdated; // Remove metadata
                this.state = { ...this.state, ...data };
                
                // Notify all listeners of the loaded state
                Object.keys(this.state).forEach(key => {
                    this.notify(key, this.state[key]);
                });
            }
        } catch (error) {
            console.warn('Failed to load state from Firestore:', error);
        }
    }
}

// Create singleton instance
const stateManager = new StateManager();
/* harmony default export */ const __WEBPACK_DEFAULT_EXPORT__ = (stateManager);

/***/ }),

/***/ "./src/shared/ViewManager.mjs":
/*!************************************!*\
  !*** ./src/shared/ViewManager.mjs ***!
  \************************************/
/***/ ((__unused_webpack___webpack_module__, __webpack_exports__, __webpack_require__) => {

__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   "default": () => (__WEBPACK_DEFAULT_EXPORT__),
/* harmony export */   viewManager: () => (/* binding */ viewManager)
/* harmony export */ });
/* harmony import */ var _StateManager_mjs__WEBPACK_IMPORTED_MODULE_0__ = __webpack_require__(/*! ./StateManager.mjs */ "./src/shared/StateManager.mjs");


class ViewManager {
    constructor() {
        this.initialized = false;
        this.currentViewModule = null;
    }

    initialize() {
        if (this.initialized) return;
        
        this.setupEventListeners();
        this.setupStateSubscriptions();
        this.initialized = true;
        
        // Apply initial state
        this.applyViewMode();
        this.applyMapMode();
    }

    setupEventListeners() {
        // View mode buttons
        document.addEventListener('click', (e) => {
            if (e.target.matches('[data-view-mode]')) {
                e.preventDefault();
                const mode = e.target.dataset.viewMode;
                _StateManager_mjs__WEBPACK_IMPORTED_MODULE_0__["default"].setState({ viewMode: mode });
            }
            
            if (e.target.matches('[data-map-mode]')) {
                e.preventDefault();
                const mode = e.target.dataset.mapMode;
                _StateManager_mjs__WEBPACK_IMPORTED_MODULE_0__["default"].setState({ mapMode: mode });
            }
            
            if (e.target.matches('[data-mobile-toggle]')) {
                e.preventDefault();
                const currentState = _StateManager_mjs__WEBPACK_IMPORTED_MODULE_0__["default"].getState('mobileMenuOpen');
                _StateManager_mjs__WEBPACK_IMPORTED_MODULE_0__["default"].setState({ mobileMenuOpen: !currentState });
            }
        });
    }

    setupStateSubscriptions() {
        // Subscribe to view mode changes
        _StateManager_mjs__WEBPACK_IMPORTED_MODULE_0__["default"].subscribe('viewMode', (viewMode) => {
            this.applyViewMode();
            this.updateViewModeButtons();
        });

        // Subscribe to map mode changes
        _StateManager_mjs__WEBPACK_IMPORTED_MODULE_0__["default"].subscribe('mapMode', (mapMode) => {
            this.applyMapMode();
            this.updateMapModeButtons();
        });

        // Subscribe to mobile menu changes
        _StateManager_mjs__WEBPACK_IMPORTED_MODULE_0__["default"].subscribe('mobileMenuOpen', (isOpen) => {
            this.applyMobileMenuState();
        });
    }

    applyViewMode() {
        const viewMode = _StateManager_mjs__WEBPACK_IMPORTED_MODULE_0__["default"].getState('viewMode');
        const container = document.getElementById('vessel-display-container');
        
        if (!container) return;

        // Remove existing mode classes
        container.classList.remove('tiles-view', 'list-view');
        
        // Add current mode class
        container.classList.add(`${viewMode}-view`);
        
        // If we're on the maps page, re-render the vessel display
        if (_StateManager_mjs__WEBPACK_IMPORTED_MODULE_0__["default"].getState('currentPage') === 'maps') {
            this.refreshVesselDisplay();
        }
    }

    applyMapMode() {
        const mapMode = _StateManager_mjs__WEBPACK_IMPORTED_MODULE_0__["default"].getState('mapMode');
        
        // Trigger map mode change if map is available
        if (window.mapInstance && typeof window.mapInstance.setMapTypeId === 'function') {
            const googleMapType = mapMode === 'satellite' ? 'satellite' : 'roadmap';
            window.mapInstance.setMapTypeId(googleMapType);
        }
    }

    applyMobileMenuState() {
        const isOpen = _StateManager_mjs__WEBPACK_IMPORTED_MODULE_0__["default"].getState('mobileMenuOpen');
        const mobileMenu = document.getElementById('mobile-menu');
        const overlay = document.getElementById('mobile-menu-overlay');
        const toggleBtn = document.querySelector('[data-mobile-toggle]');
        
        if (mobileMenu) {
            mobileMenu.classList.toggle('active', isOpen);
        }
        
        if (overlay) {
            overlay.classList.toggle('active', isOpen);
        }
        
        if (toggleBtn) {
            toggleBtn.classList.toggle('active', isOpen);
            toggleBtn.setAttribute('aria-expanded', isOpen.toString());
        }
        
        // Prevent body scroll when menu is open
        document.body.classList.toggle('mobile-menu-open', isOpen);
    }

    updateViewModeButtons() {
        const viewMode = _StateManager_mjs__WEBPACK_IMPORTED_MODULE_0__["default"].getState('viewMode');
        
        document.querySelectorAll('[data-view-mode]').forEach(btn => {
            const btnMode = btn.dataset.viewMode;
            btn.classList.toggle('active', btnMode === viewMode);
        });
    }

    updateMapModeButtons() {
        const mapMode = _StateManager_mjs__WEBPACK_IMPORTED_MODULE_0__["default"].getState('mapMode');
        
        document.querySelectorAll('[data-map-mode]').forEach(btn => {
            const btnMode = btn.dataset.mapMode;
            btn.classList.toggle('active', btnMode === mapMode);
        });
    }

    refreshVesselDisplay() {
        // Re-trigger the vessel display rendering with current view mode
        if (this.currentViewModule && typeof this.currentViewModule.refreshDisplay === 'function') {
            this.currentViewModule.refreshDisplay();
        }
    }

    setCurrentViewModule(module) {
        this.currentViewModule = module;
    }
}

const viewManager = new ViewManager();
/* harmony default export */ const __WEBPACK_DEFAULT_EXPORT__ = (viewManager);

/***/ })

/******/ });
/************************************************************************/
/******/ // The module cache
/******/ var __webpack_module_cache__ = {};
/******/ 
/******/ // The require function
/******/ function __webpack_require__(moduleId) {
/******/ 	// Check if module is in cache
/******/ 	var cachedModule = __webpack_module_cache__[moduleId];
/******/ 	if (cachedModule !== undefined) {
/******/ 		return cachedModule.exports;
/******/ 	}
/******/ 	// Create a new module (and put it into the cache)
/******/ 	var module = __webpack_module_cache__[moduleId] = {
/******/ 		// no module.id needed
/******/ 		// no module.loaded needed
/******/ 		exports: {}
/******/ 	};
/******/ 
/******/ 	// Execute the module function
/******/ 	__webpack_modules__[moduleId](module, module.exports, __webpack_require__);
/******/ 
/******/ 	// Return the exports of the module
/******/ 	return module.exports;
/******/ }
/******/ 
/******/ // expose the modules object (__webpack_modules__)
/******/ __webpack_require__.m = __webpack_modules__;
/******/ 
/************************************************************************/
/******/ /* webpack/runtime/chunk loaded */
/******/ (() => {
/******/ 	var deferred = [];
/******/ 	__webpack_require__.O = (result, chunkIds, fn, priority) => {
/******/ 		if(chunkIds) {
/******/ 			priority = priority || 0;
/******/ 			for(var i = deferred.length; i > 0 && deferred[i - 1][2] > priority; i--) deferred[i] = deferred[i - 1];
/******/ 			deferred[i] = [chunkIds, fn, priority];
/******/ 			return;
/******/ 		}
/******/ 		var notFulfilled = Infinity;
/******/ 		for (var i = 0; i < deferred.length; i++) {
/******/ 			var [chunkIds, fn, priority] = deferred[i];
/******/ 			var fulfilled = true;
/******/ 			for (var j = 0; j < chunkIds.length; j++) {
/******/ 				if ((priority & 1 === 0 || notFulfilled >= priority) && Object.keys(__webpack_require__.O).every((key) => (__webpack_require__.O[key](chunkIds[j])))) {
/******/ 					chunkIds.splice(j--, 1);
/******/ 				} else {
/******/ 					fulfilled = false;
/******/ 					if(priority < notFulfilled) notFulfilled = priority;
/******/ 				}
/******/ 			}
/******/ 			if(fulfilled) {
/******/ 				deferred.splice(i--, 1)
/******/ 				var r = fn();
/******/ 				if (r !== undefined) result = r;
/******/ 			}
/******/ 		}
/******/ 		return result;
/******/ 	};
/******/ })();
/******/ 
/******/ /* webpack/runtime/define property getters */
/******/ (() => {
/******/ 	// define getter functions for harmony exports
/******/ 	__webpack_require__.d = (exports, definition) => {
/******/ 		for(var key in definition) {
/******/ 			if(__webpack_require__.o(definition, key) && !__webpack_require__.o(exports, key)) {
/******/ 				Object.defineProperty(exports, key, { enumerable: true, get: definition[key] });
/******/ 			}
/******/ 		}
/******/ 	};
/******/ })();
/******/ 
/******/ /* webpack/runtime/ensure chunk */
/******/ (() => {
/******/ 	__webpack_require__.f = {};
/******/ 	// This file contains only the entry chunk.
/******/ 	// The chunk loading function for additional chunks
/******/ 	__webpack_require__.e = (chunkId) => {
/******/ 		return Promise.all(Object.keys(__webpack_require__.f).reduce((promises, key) => {
/******/ 			__webpack_require__.f[key](chunkId, promises);
/******/ 			return promises;
/******/ 		}, []));
/******/ 	};
/******/ })();
/******/ 
/******/ /* webpack/runtime/get javascript chunk filename */
/******/ (() => {
/******/ 	// This function allow to reference async chunks
/******/ 	__webpack_require__.u = (chunkId) => {
/******/ 		// return url for filenames based on template
/******/ 		return "js/chunks/" + chunkId + "." + {"src_app_modules_maps_mjs":"19f41b95839a82b2f693","src_app_modules_activity_mjs":"fece8f7c644d245a5010","src_app_modules_history_mjs":"fab87d26bb055f34285f"}[chunkId] + ".mjs";
/******/ 	};
/******/ })();
/******/ 
/******/ /* webpack/runtime/global */
/******/ (() => {
/******/ 	__webpack_require__.g = (function() {
/******/ 		if (typeof globalThis === 'object') return globalThis;
/******/ 		try {
/******/ 			return this || new Function('return this')();
/******/ 		} catch (e) {
/******/ 			if (typeof window === 'object') return window;
/******/ 		}
/******/ 	})();
/******/ })();
/******/ 
/******/ /* webpack/runtime/hasOwnProperty shorthand */
/******/ (() => {
/******/ 	__webpack_require__.o = (obj, prop) => (Object.prototype.hasOwnProperty.call(obj, prop))
/******/ })();
/******/ 
/******/ /* webpack/runtime/make namespace object */
/******/ (() => {
/******/ 	// define __esModule on exports
/******/ 	__webpack_require__.r = (exports) => {
/******/ 		if(typeof Symbol !== 'undefined' && Symbol.toStringTag) {
/******/ 			Object.defineProperty(exports, Symbol.toStringTag, { value: 'Module' });
/******/ 		}
/******/ 		Object.defineProperty(exports, '__esModule', { value: true });
/******/ 	};
/******/ })();
/******/ 
/******/ /* webpack/runtime/publicPath */
/******/ (() => {
/******/ 	__webpack_require__.p = "/";
/******/ })();
/******/ 
/******/ /* webpack/runtime/export webpack runtime */
/******/ var __webpack_require_temp__ = __webpack_require__;
/******/ export { __webpack_require_temp__ as __webpack_require__ };
/******/ 
/******/ /* webpack/runtime/import chunk loading */
/******/ (() => {
/******/ 	// no baseURI
/******/ 	
/******/ 	// object to store loaded and loading chunks
/******/ 	// undefined = chunk not loaded, null = chunk preloaded/prefetched
/******/ 	// [resolve, Promise] = chunk loading, 0 = chunk loaded
/******/ 	var installedChunks = {
/******/ 		"app/index": 0
/******/ 	};
/******/ 	
/******/ 	var installChunk = (data) => {
/******/ 		var {__webpack_esm_ids__, __webpack_esm_modules__, __webpack_esm_runtime__} = data;
/******/ 		// add "modules" to the modules object,
/******/ 		// then flag all "ids" as loaded and fire callback
/******/ 		var moduleId, chunkId, i = 0;
/******/ 		for(moduleId in __webpack_esm_modules__) {
/******/ 			if(__webpack_require__.o(__webpack_esm_modules__, moduleId)) {
/******/ 				__webpack_require__.m[moduleId] = __webpack_esm_modules__[moduleId];
/******/ 			}
/******/ 		}
/******/ 		if(__webpack_esm_runtime__) __webpack_esm_runtime__(__webpack_require__);
/******/ 		for(;i < __webpack_esm_ids__.length; i++) {
/******/ 			chunkId = __webpack_esm_ids__[i];
/******/ 			if(__webpack_require__.o(installedChunks, chunkId) && installedChunks[chunkId]) {
/******/ 				installedChunks[chunkId][0]();
/******/ 			}
/******/ 			installedChunks[__webpack_esm_ids__[i]] = 0;
/******/ 		}
/******/ 		__webpack_require__.O();
/******/ 	}
/******/ 	
/******/ 	__webpack_require__.f.j = (chunkId, promises) => {
/******/ 			// import() chunk loading for javascript
/******/ 			var installedChunkData = __webpack_require__.o(installedChunks, chunkId) ? installedChunks[chunkId] : undefined;
/******/ 			if(installedChunkData !== 0) { // 0 means "already installed".
/******/ 	
/******/ 				// a Promise means "currently loading".
/******/ 				if(installedChunkData) {
/******/ 					promises.push(installedChunkData[1]);
/******/ 				} else {
/******/ 					if(true) { // all chunks have JS
/******/ 						// setup Promise in chunk cache
/******/ 						var promise = import(__webpack_require__.p + __webpack_require__.u(chunkId)).then(installChunk, (e) => {
/******/ 							if(installedChunks[chunkId] !== 0) installedChunks[chunkId] = undefined;
/******/ 							throw e;
/******/ 						});
/******/ 						var promise = Promise.race([promise, new Promise((resolve) => (installedChunkData = installedChunks[chunkId] = [resolve]))])
/******/ 						promises.push(installedChunkData[1] = promise);
/******/ 					}
/******/ 				}
/******/ 			}
/******/ 	};
/******/ 	
/******/ 	// no prefetching
/******/ 	
/******/ 	// no preloaded
/******/ 	
/******/ 	__webpack_require__.C = installChunk;
/******/ 	
/******/ 	__webpack_require__.O.j = (chunkId) => (installedChunks[chunkId] === 0);
/******/ 	// no HMR
/******/ 	
/******/ 	// no HMR manifest
/******/ })();
/******/ 
/************************************************************************/
/******/ 
/******/ import * as __webpack_chunk_1__ from "../vendors-node_modules_firebase_firestore_dist_esm_index_esm_js.mjs";
/******/ __webpack_require__.C(__webpack_chunk_1__);
/******/ 
/******/ // startup
/******/ // Load entry module and return exports
/******/ // This entry module depends on other loaded chunks and execution need to be delayed
/******/ var __webpack_exports__ = __webpack_require__.O(undefined, ["vendors-node_modules_firebase_firestore_dist_esm_index_esm_js"], () => (__webpack_require__("./src/app/index.mjs")))
/******/ __webpack_exports__ = __webpack_require__.O(__webpack_exports__);
/******/ 

//# sourceMappingURL=index.mjs.map