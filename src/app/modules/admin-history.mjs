// src/app/modules/admin-history.mjs
export class AdminHistoryModule {
    constructor() {
        this.vessels = {};
        this.sortedVessels = [];
        this.currentSort = { column: 'name', ascending: true };
        this.init();
    }

    async init() {
        const area = document.querySelector('#admin-history-page .content-area');
        if (area) area.innerHTML = '<div class="loading">Loading vessel data…</div>';

        await this.loadLastTable();
        this.applySortToArray();
        this.renderTable();
        this.setupEvents();
    }

    async loadLastTable() {
        const res = await fetch('https://mongorest.riverboattracker.com/passagelogs/last');
        this.vessels = await res.json();
    }

    applySortToArray() {
        this.sortedVessels = Object.entries(this.vessels).map(([mmsi, v]) => ({
            mmsi,
            name: v.name || '',
            type: v.type || '',
            date: v.date || '',
        }));

        const { column, ascending } = this.currentSort;

        this.sortedVessels.sort((a, b) => {
            let aVal = a[column];
            let bVal = b[column];

            if (column === 'mmsi') {
                aVal = parseInt(aVal) || 0;
                bVal = parseInt(bVal) || 0;
            } else if (column === 'date') {
                aVal = new Date(aVal);
                bVal = new Date(bVal);
            } else {
                aVal = String(aVal).toLowerCase();
                bVal = String(bVal).toLowerCase();
            }

            let cmp = 0;
            if (aVal < bVal) cmp = -1;
            if (aVal > bVal) cmp = 1;
            return ascending ? cmp : -cmp;
        });
    }

    sortBy(column) {
        if (this.currentSort.column === column) {
            this.currentSort.ascending = !this.currentSort.ascending;
        } else {
            this.currentSort.column = column;
            this.currentSort.ascending = true;
        }
        this.applySortToArray();
        this.renderTable();
    }

    getSortIndicator(column) {
        if (this.currentSort.column !== column) return '';
        return this.currentSort.ascending ? ' ▲' : ' ▼';
    }

    setupEvents() {
        document.addEventListener('click', (e) => {
            if (e.target.classList.contains('sortable-header')) {
                this.sortBy(e.target.dataset.column);
                return;
            }
            if (e.target.classList.contains('edit-btn')) {
                this.startEdit(e.target.dataset.mmsi);
                return;
            }
            if (e.target.classList.contains('save-btn')) {
                this.saveEdit(e.target.dataset.mmsi);
                return;
            }
            if (e.target.classList.contains('cancel-btn')) {
                this.renderTable();
                return;
            }
            if (e.target.classList.contains('delete-btn')) {
                this.deleteVessel(e.target.dataset.mmsi);
                return;
            }
        });
    }

    renderTable() {
        const area = document.querySelector('#admin-history-page .content-area');
        if (!area) return;

        const rows = this.sortedVessels.map((v, index) => `
            <tr class="${index % 2 === 0 ? 'even-row' : 'odd-row'}" data-mmsi="${v.mmsi}">
                <td class="mmsi-cell">${v.mmsi}</td>
                <td class="name-cell">${v.name}</td>
                <td class="type-cell">${v.type}</td>
                <td class="date-cell">${v.date}</td>
                <td class="action-cell">
                    <button class="edit-btn" data-mmsi="${v.mmsi}">Edit</button>
                    <button class="delete-btn" data-mmsi="${v.mmsi}">Delete</button>
                </td>

            </tr>
        `).join('');

        area.innerHTML = `
            <div class="vessels-table-container">
                <table class="vessels-table admin-table">
                    <thead>
                        <tr>
                            <th class="sortable-header" data-column="mmsi">MMSI${this.getSortIndicator('mmsi')}</th>
                            <th class="sortable-header" data-column="name">Name${this.getSortIndicator('name')}</th>
                            <th class="sortable-header" data-column="type">Type${this.getSortIndicator('type')}</th>
                            <th class="sortable-header" data-column="date">Last Passage${this.getSortIndicator('date')}</th>
                            <th class="action-header"></th>
                        </tr>
                    </thead>
                    <tbody>${rows}</tbody>
                </table>
            </div>
        `;
    }

    async startEdit(mmsi) {
        const v = this.vessels[mmsi];
        const row = document.querySelector(`tr[data-mmsi="${mmsi}"]`);
        if (!row || !v) return;

        // Fetch full vessel document for extra fields
        let vesselDoc = {};
        try {
            const res = await fetch(`https://mongorest.riverboattracker.com/vessels/${mmsi}`);
            if (res.ok) vesselDoc = await res.json();
        } catch {}

        row.innerHTML = `
            <td class="mmsi-cell">${mmsi}</td>
            <td class="name-cell"><input class="admin-input" id="name-${mmsi}" value="${v.name}"></td>
            <td class="type-cell"><input class="admin-input" id="type-${mmsi}" value="${v.type}"></td>
            <td class="date-cell"><input class="admin-input" id="date-${mmsi}" value="${v.date}"></td>
            <td class="action-cell">
                <button class="save-btn" data-mmsi="${mmsi}">Save</button>
                <button class="cancel-btn" data-mmsi="${mmsi}">Cancel</button>
            </td>
        `;

        const extraRow = document.createElement('tr');
        extraRow.className = 'extra-fields-row';
        extraRow.dataset.mmsi = mmsi;
        extraRow.innerHTML = `
            <td colspan="5" class="extra-fields-cell">
                <div class="extra-fields">
                    <label><input type="checkbox" id="hasImage-${mmsi}" ${vesselDoc.vesselHasImage ? 'checked' : ''}> Has Image</label>
                    <label>Image URL: <input class="admin-input url-input" id="imageUrl-${mmsi}" value="${vesselDoc.vesselImageUrl || ''}"></label>
                    <label><input type="checkbox" id="watchOn-${mmsi}" ${vesselDoc.vesselWatchOn ? 'checked' : ''}> Watch On</label>
                </div>
            </td>
        `;
        row.after(extraRow);
    }

    async saveEdit(mmsi) {
        const name = document.getElementById(`name-${mmsi}`).value.trim();
        const type = document.getElementById(`type-${mmsi}`).value.trim();
        const date = document.getElementById(`date-${mmsi}`).value.trim();
        const hasImage = document.getElementById(`hasImage-${mmsi}`).checked;
        const imageUrl = document.getElementById(`imageUrl-${mmsi}`).value.trim();
        const watchOn = document.getElementById(`watchOn-${mmsi}`).checked;

        // Update local cache
        this.vessels[mmsi] = { ...this.vessels[mmsi], name, type, date };

        // 1. Update passagelogs/last
        await fetch(`https://mongorest.riverboattracker.com/passagelogs/last/${mmsi}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(this.vessels[mmsi])
        });

        // 2. Update vessels table
        await fetch(`https://mongorest.riverboattracker.com/vessels/${mmsi}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                vesselName: name,
                vesselType: type,
                vesselHasImage: hasImage,
                vesselImageUrl: imageUrl,
                vesselWatchOn: watchOn,
                lastUpdated: new Date().toISOString()
            })
        });

        this.applySortToArray();
        this.renderTable();
    }

    async deleteVessel(mmsi) {
        if (!confirm(`Delete vessel ${mmsi} and its last passage entry?`)) return;

        // 1. Call REST delete
        await fetch(`https://mongorest.riverboattracker.com/admin/vessel/${mmsi}`, {
            method: 'DELETE'
        });

        // 2. Remove locally
        delete this.vessels[mmsi];

        // 3. Re-render
        this.applySortToArray();
        this.renderTable();
    }

}

// Auto‑start
new AdminHistoryModule();
