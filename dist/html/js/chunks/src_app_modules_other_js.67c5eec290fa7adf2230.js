"use strict";
(self["webpackChunkmdm_rbt_dash"] = self["webpackChunkmdm_rbt_dash"] || []).push([["src_app_modules_other_js"],{

/***/ "./src/app/modules/other.js":
/*!**********************************!*\
  !*** ./src/app/modules/other.js ***!
  \**********************************/
/***/ ((__unused_webpack_module, __webpack_exports__, __webpack_require__) => {

__webpack_require__.r(__webpack_exports__);
/* harmony export */ __webpack_require__.d(__webpack_exports__, {
/* harmony export */   OtherModule: () => (/* binding */ OtherModule)
/* harmony export */ });
// src/app/modules/other.js
class OtherModule {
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

/***/ })

}]);
//# sourceMappingURL=src_app_modules_other_js.67c5eec290fa7adf2230.js.map