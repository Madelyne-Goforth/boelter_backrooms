import { CampusOS } from './campus_os.js';
export class Workstation {
    constructor({ player, inventory, phone, progression, accessControl }) {
        Object.assign(this, {
            player,
            inventory,
            phone,
            progression,
            accessControl,
        });

        this.isOpen = false;
        this.overlay = null;

        this.sciencePermissions = [
            { id: 'seas', name: 'SEAS Computer Lab', available: () => true },
        ];
        this.roofPermissions = [
            {
                id: 'stairwell_4',
                name: 'Floor 4 stairwell access',
                available: () => true,
            },
        ];
        this.permissions = this.sciencePermissions;

        this.maintenanceNote =
            'The spare storage locker key is underneath ' +
            'one of the blue storage drums near the ' +
            'courtyard doors. Please return it after use.';
    }

    open(mode = 'admin') {
        if (this.isOpen) return;

        this.isOpen = true;
        this.player.keys = {};

        if (document.pointerLockElement) {
            document.exitPointerLock();
        }

        this.overlay = document.createElement('div');

        Object.assign(this.overlay.style, {
            position: 'fixed',
            inset: '0',
            zIndex: '10000',
            background: 'rgba(0,0,0,.85)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontFamily: 'Arial, sans-serif',
        });

        this.panel = document.createElement('div');

        Object.assign(this.panel.style, {
            width: 'min(760px, 90vw)',
            minHeight: '420px',
            maxHeight: '85vh',
            overflow: 'auto',
            background: '#f5f6f8',
            color: '#243044',
            border: '1px solid #52647a',
            boxShadow: '0 20px 80px #000',
            borderRadius: '5px',
        });

        this.overlay.appendChild(this.panel);
        document.body.appendChild(this.overlay);

        this.keyHandler = (event) => {
            if (this.phone.isOpen) {
                if (
                    event.type === 'keydown' &&
                    (event.code === 'Escape' || event.code === 'KeyE')
                ) {
                    event.preventDefault();
                    event.stopImmediatePropagation();
                    this.phone.close();
                }
                return;
            }
            if (
                event.type === 'keydown' &&
                event.code === 'KeyE' &&
                !event.target.closest?.('input, textarea')
            ) {
                event.preventDefault();
                event.stopImmediatePropagation();
                this.openDuoPhone();
                return;
            }
            if (!event.target.closest?.('input, textarea, button, form'))
                event.stopImmediatePropagation();

            if (event.code === 'Escape') {
                event.preventDefault();
                this.close();
            }
        };

        window.addEventListener('keydown', this.keyHandler, true);

        window.addEventListener('keyup', this.keyHandler, true);

        this.profile = mode === 'roof-admin' ? 'roof' : 'science';
        this.permissions = this.profile === 'roof' ? this.roofPermissions : this.sciencePermissions;
        if (mode === 'admin' || mode === 'roof-admin') this.login();
        else {
            this.campusOS ??= new CampusOS(this);
            this.campusOS.login();
        }
    }

    render(title, content) {
        this.panel.innerHTML = `
            <header style="
                background:#173b61;
                color:white;
                padding:22px 28px;
                display:flex;
                justify-content:space-between;
                align-items:center
            ">
                <div>
                    <strong style="font-size:21px">
                        UCLA Engineering
                    </strong>
                    <div style="font-size:12px;margin-top:5px">
                        ${this.profile === 'roof' ? 'FACULTY ADMINISTRATION PORTAL' : 'SEAS ADMINISTRATION PORTAL'}
                    </div>
                </div>
                <button data-action="close">×</button>
            </header>

            <main style="padding:30px">
                <h2 style="margin-top:0">${title}</h2>
                ${content}
            </main>

            <footer style="
                padding:15px 28px;
                color:#687688;
                font-size:12px;
                border-top:1px solid #ddd
            ">
                Campus internal network · Authorized users only
            </footer>
        `;

        for (const button of this.panel.querySelectorAll('button')) {
            Object.assign(button.style, {
                background: '#245780',
                color: 'white',
                border: 'none',
                padding: '10px 18px',
                borderRadius: '3px',
                cursor: 'pointer',
                margin: '5px',
            });
        }

        this.bind('close', () => this.close());
    }

    bind(action, callback) {
        this.panel
            .querySelector('[data-action="' + action + '"]')
            ?.addEventListener('click', callback);
    }

    login() {
        this.render(
            'Administrator sign in',
            `
            <p>Sign in to access campus administrative services.</p>

            <label>Username</label>
            <input value="seas_admin" readonly
                style="display:block;padding:10px;margin:8px 0 20px">

            <label>Password</label>
            <input id="admin-password" type="password"
                autocomplete="off"
                style="display:block;padding:10px;margin:8px 0">

            <p id="login-error" style="color:#b42318"></p>

            <button data-action="login">Sign in</button>
        `
        );

        const input = this.panel.querySelector('#admin-password');

        const authenticate = () => {
            if (input.value.trim().toUpperCase() === '174A') {
                this.progression.completePuzzle('admin_login');
                this.home();
            } else {
                this.panel.querySelector('#login-error').textContent = 'Incorrect password.';
            }
        };

        this.bind('login', authenticate);
        input.focus();
    }

    home() {
        this.render(
            'Administration dashboard',
            `
            <p>Signed in as <strong>seas_admin</strong></p>

            <div style="display:grid;gap:15px;margin-top:25px">
                <button data-action="access">
                    BruinCard Access Management
                </button>

                <button data-action="maintenance">
                    Facilities & Maintenance Records
                </button>

                <button data-action="logout">Sign out</button>
            </div>
        `
        );

        this.bind('access', () => this.access());
        this.bind('maintenance', () => this.maintenance());
        this.bind('logout', () => this.login());
    }

    access() {
        const rows = this.permissions
            .filter((permission) => permission.available())
            .map((permission) => {
                const granted = this.accessControl.hasAccess(permission.id);

                const available = permission.available();

                return `
                <div style="
                    padding:16px 0;
                    border-bottom:1px solid #ddd;
                    display:flex;
                    justify-content:space-between;
                    align-items:center
                ">
                    <div>
                        <strong>${permission.name}</strong>
                        <div style="font-size:12px;color:#687688">
                            ${
                                granted
                                    ? 'Authorized'
                                    : available
                                      ? 'Available'
                                      : 'Authorization pending'
                            }
                        </div>
                    </div>

                    <button data-action="${permission.id}"
                        ${granted || !available ? 'disabled' : ''}>
                        ${granted ? 'Granted' : 'Grant access'}
                    </button>
                </div>
            `;
            })
            .join('');

        this.render(
            'BruinCard access management',
            `
            <p>Update access privileges for your BruinCard.</p>
            ${rows}
            <p id="access-message"></p>
            <button data-action="back">Back</button>
        `
        );

        for (const permission of this.permissions) {
            this.bind(permission.id, () => {
                if (!permission.available()) return;

                if (!this.inventory.hasItem('bruincard')) {
                    this.panel.querySelector('#access-message').textContent =
                        'No BruinCard detected.';
                    return;
                }

                this.accessControl.grantAccess(permission.id);

                if (permission.id === 'stairwell_4') {
                    this.progression.completePuzzle(
                        'stairwell_4_access'
                    );
                }

                this.access();
            });
        }

        for (const button of this.panel.querySelectorAll(':disabled')) {
            button.style.opacity = '0.4';
            button.style.cursor = 'default';
        }

        this.bind('back', () => this.home());
    }

    maintenance() {
        if (this.profile === 'roof') {
            this.render(
                'Facilities & maintenance',
                `
                <h3>Maintenance notice: Floor 4</h3>
                <p>Access to the fourth floor has been restricted
                until further notice.</p>

                <p>Several corridors remain obstructed by
                stacked storage boxes and wooden crates.</p>

                <p>Maintenance equipment is available in
                the second-floor storage area.</p>

                <hr>

                <p><strong>Unresolved report:</strong></p>
                <p>Personnel have reported movement in
                previously unoccupied corridors.</p>

                <p>Do not investigate alone.</p>

                <button data-action="back">Back</button>
                `
            );

            this.bind('back', () => this.home());
            return;
        }

        this.render(
            'Facilities & maintenance',
            `
            <div style="
                padding:20px;
                background:white;
                border:1px solid #ddd
            ">
                <small>INTERNAL MEMORANDUM</small>
                <h3>Storage Locker Spare Key</h3>
                <p>${this.maintenanceNote}</p>
                <p>— Laboratory staff</p>
            </div>

            <button data-action="save">Save to phone</button>
            <button data-action="back">Back</button>
            <p id="save-status"></p>
        `
        );

        this.bind('save', () => {
            const title = 'Storage Locker Spare Key';

            if (!this.phone.notes.some((n) => n.title === title)) {
                this.phone.notes.push({
                    title,
                    text: this.maintenanceNote,
                });
            }

            this.panel.querySelector('#save-status').textContent = 'Saved to Notes.';
        });

        this.bind('back', () => this.home());
    }

    openDuoPhone() {
        if (!this.isOpen) return;
        const container = this.phone.container;
        if (!this.phone.resumeWorkstation) {
            const previous = container.getAttribute('style');
            const panelStyle = this.panel.getAttribute('style');
            this.phone.resumeWorkstation = () => {
                if (previous === null) container.removeAttribute('style');
                else container.setAttribute('style', previous);
                if (panelStyle === null) this.panel.removeAttribute('style');
                else this.panel.setAttribute('style', panelStyle);
            };
        }
        this.phone.open();
        Object.assign(container.style, {
            zIndex: '10001',
            position: 'fixed',
            right: '12px',
            left: 'auto',
            transform: 'none',
        });
        Object.assign(this.panel.style, { width: 'min(760px, 58vw)', marginRight: '36vw' });
        this.phone.openApp('duo');
    }

    close() {
        if (this.phone.resumeWorkstation) this.phone.close();
        this.phone.duoRequest = null;
        window.removeEventListener('keydown', this.keyHandler, true);

        window.removeEventListener('keyup', this.keyHandler, true);

        this.overlay?.remove();
        this.overlay = null;
        this.isOpen = false;
        this.player.keys = {};
    }
}
