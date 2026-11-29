// src/app/modules/other.mjs
export class OtherModule {
    constructor(app) {
        this.app = app;
        this.config = null;
        this.globalConfig = null;
        this.availableSites = [];
    }

    async initialize() {
        console.log('Initializing Other module');
        
        // Load site configuration first
        console.log('📍 OtherModule: Loading site config...');
        await this.loadSiteConfig();
        console.log('✅ OtherModule: Site config loaded');
        
        this.setupEventListeners();
        this.updatePageContent();
        this.initializeComments();
    }

    // No sub-navigation for Other page
    getSubNavigation() {
        return null;
    }

    updatePageContent() {
        // Update the page header content
        const pageHeader = document.querySelector('#other-page .page-header');
        if (pageHeader) {
            pageHeader.innerHTML = `
                <h2>Other</h2>
            `;
        }

        // Update the main content area
        this.renderMainContent();
    }

    renderMainContent() {
        const contentArea = document.querySelector('#other-page .content-area');
        if (!contentArea) return;

        const siteName = this.config?.siteName || 'River Traffic';
        const appTitle = window.appData?.title || siteName;
        const riverboatSiteLinks = this.buildRiverboatSiteLinks();

        const contentHtml = `
            <div class="other-content">
                <section class="about-section">
                    <h3>ABOUT</h3>
                    <div class="about-content">
                        <img src="/images/MDM-Logo.jpg" alt="Midnight Digital Media Logo" class="mdm-logo">
                        <div class="about-text">
                            <p>The ${appTitle} website is a creation of Midnight Digital Media. You may <a href="https://midnightdigitalmedia.com/contact.html" target="_blank">contact</a> the developer directly or use the comment section below to tell us what you think and offer suggestions for future elements. It is planned to improve the notification system soon to allow SMS text messages for watched vessels passing chosen waypoints. Read the <a href="https://www.midnightdigitalmedia.com/tos.html" target="_blank">privacy</a> and <a href="" target="_blank">terms of service</a> pages for details about how your information is used and what is expected of visitors who participate in comments.</p>
                        </div>
                    </div>
                </section>

                <section class="areas-section">
                    <h3>AREAS</h3>
                    <p>The domain you used to reach this site alters where the river map is centered and which miles of river are shown. The centered river town is listed after domain and /app followed by the range of miles up and downriver of the center spot. You can manually modify the URL in your browser to larger or smaller number to increase or reduce how many vessels are listed. Three varying URLs for this web app are below.</p>
                    <ul class="domain-list">
                        <li><a href="https://clintonrivertraffic.com" target="_blank">clintonrivertraffic.com</a></li>
                        <li>
                            <a href="https://dashboard.riverboattracker.com" target="_blank">riverboattracker.com</a>
                            ${riverboatSiteLinks}
                        </li>
                        <li><a href="https://qcrivertraffic.com" target="_blank">qcrivertraffic.com</a></li>
                    </ul>
                </section>

                <section class="comments-section">
                    <h3>COMMENTS</h3>
                    <p>Use an existing Google or Telegram account to login to leave a comment.</p>
                    <div id="remark42"></div>
                </section>
            </div>
        `;

        contentArea.innerHTML = contentHtml;
    }

    buildRiverboatSiteLinks() {
        if (!this.availableSites || this.availableSites.length === 0) {
            return '';
        }

        const linksHtml = this.availableSites.map(site => {
            const range = Number.isFinite(site.mapDefaultRange) ? site.mapDefaultRange : 20;
            const sitePath = `/app/${site.siteID}/${range}`;
            const siteUrl = `https://dashboard.riverboattracker.com${sitePath}`;
            return `
                <li>
                    <a href="${siteUrl}" target="_blank">${site.siteName} (${sitePath})</a>
                </li>
            `;
        }).join('');

        return `
            <ul class="domain-sub-list">
                ${linksHtml}
            </ul>
        `;
    }

    async loadSiteConfig() {
        try {
            const response = await fetch('/shared/site-config-new.json');
            if (!response.ok) {
                throw new Error(`Failed to fetch /shared/site-config-new.json (HTTP ${response.status})`);
            }

            const siteData = await response.json();
            
            // Store global config values
            this.globalConfig = {
                fetchLiveScanUrl: siteData.fetchLiveScanUrl,
                fetchPassagelogsUrl: siteData.fetchPassagelogsUrl,
                lab: siteData.lab,
                logoUrl: siteData.logoUrl ||
                "https://storage.googleapis.com/www.clintonrivertraffic.com/images/logo-towboat2.png"
            };
            
            // Get site-specific config
            this.config = siteData.sites[this.app.siteID];

            // Build available site list for dynamic links
            this.availableSites = Object.entries(siteData.sites || {}).map(([key, value]) => ({
                siteID: key,
                siteName: value?.siteName || key,
                mapDefaultRange: Number.parseInt(value?.mapDefaultRange, 10) || 20
            }));
            
            if (!this.config) {
                throw new Error(`Site configuration not found for: ${this.app.siteID}`);
            }
            
            console.log('📍 Other loaded site config:', this.config);
            console.log('🌐 Other global config:', this.globalConfig);
            
        } catch (error) {
            console.error('❌ Error loading site config in Other module:', error);
            // Fallback configuration
            this.config = {
                siteID: 'clinton',
                siteName: 'Clinton, IA'
            };
            this.availableSites = [
                { siteID: 'clinton', siteName: 'Clinton, IA' },
                { siteID: 'qc', siteName: 'Quad Cities' },
                { siteID: 'regional', siteName: 'Regional View' }
            ];
        }
    }

    initializeComments() {
        // Initialize Remark42 comments system
        if (typeof window !== 'undefined' && window.appData) {
            window.remark_config = {
                host: window.appData.rhost || 'https://comments.riverboattracker.com',
                site_id: `rbt-${window.appData.brand || 'default'}`,
                components: ['embed', 'last-comments'],
                max_shown_comments: 100,
                theme: 'dark',
                page_title: 'River Traffic Comments',
                locale: 'en',
                show_email_subscription: true,
                simple_view: true,
                no_footer: false
            };

            // Load Remark42 script
            this.loadRemark42Script();
        }
    }

    loadRemark42Script() {
        const components = window.remark_config?.components || ['embed'];
        const document = window.document;
        
        for (let i = 0; i < components.length; i++) {
            const script = document.createElement('script');
            let extension = '.js';
            const target = document.head || document.body;
            
            if ('noModule' in script) {
                script.type = 'module';
                extension = '.mjs';
            } else {
                script.async = true;
            }
            
            script.defer = true;
            script.src = window.remark_config.host + '/web/' + components[i] + extension;
            target.appendChild(script);
        }
    }

    setupEventListeners() {
        // No specific event listeners needed for Other page currently
        console.log('Other module event listeners set up');
    }

    onSiteChange(newSite) {
        console.log(`Other module: Site changed to ${newSite}`);
        // Reload configuration and update content
        this.loadSiteConfig().then(() => {
            this.updatePageContent();
        });
    }

    cleanup() {
        console.log('Cleaning up Other module');
        // Clean up Remark42 if needed
        const remark42Element = document.getElementById('remark42');
        if (remark42Element) {
            remark42Element.innerHTML = '';
        }
    }
}