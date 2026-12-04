// All accounts and commands are fictional and sandboxed inside the game.
const profiles = {
    student: { password: 'bruins', name: 'Campus Student', lost: false },
    lost: { password: '5249', name: 'Missing Student', lost: true },
};
const escape = (value) =>
    String(value).replace(
        /[&<>"']/g,
        (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]
    );
export class CampusOS {
    constructor(host) {
        this.host = host;
        this.accounts = new Map();
        this.account = null;
    }
    render(title, body) {
        this.host.render(title, body);
        const header = this.host.panel.querySelector('header');
        header.style.background = '#2774ae';
        header.querySelector('div > div').textContent = 'CAMPUS COMPUTING • SIMULATED NETWORK';
    }
    bind(action, callback) {
        this.host.bind(action, callback);
    }
    login() {
        this.render(
            'UCLA Logon',
            `<p>Fictional campus workstation. Use game credentials only.</p><form id="campus-login"><p><label>Logon ID <input id="campus-user" autocomplete="off"></label></p><p><label>Password <input id="campus-pass" type="password" autocomplete="off"></label></p><button type="submit">Log in</button></form><p id="campus-error"></p><small>Demo account: student / bruins</small>`
        );
        this.host.panel.querySelector('form').onsubmit = (event) => {
            event.preventDefault();
            const user = this.host.panel.querySelector('#campus-user').value.trim().toLowerCase();
            const profile = profiles[user];
            if (
                !Object.hasOwn(profiles, user) ||
                profile.password !== this.host.panel.querySelector('#campus-pass').value
            ) {
                this.host.panel.querySelector('#campus-error').textContent =
                    'Invalid game credentials.';
                return;
            }
            if (!this.accounts.has(user))
                this.accounts.set(user, {
                    user,
                    ...profile,
                    files: {
                        'Documents/notes.txt': profile.lost
                            ? 'The elevator never leaves. Someone keeps approving my login.'
                            : 'CS 174A demo: room 5249.',
                        'cs174a/main.js': 'console.log("Hello Boelter");',
                    },
                    history: [],
                    cwd: '',
                    authenticated: false,
                    recent: [],
                });
            this.account = this.accounts.get(user);
            this.desktop();
        };
    }
    nav() {
        return '<button data-action="desktop">Desktop</button><button data-action="browser">Browser</button>';
    }
    navigation() {
        this.bind('desktop', () => this.desktop());
        this.bind('browser', () => this.browser());
    }
    desktop() {
        this.render(
            `Desktop — ${this.account.name}`,
            `<div style="background:#263f54;padding:30px;color:white;min-height:220px"><p>Engineering Computing / ${this.account.user}</p>${['Browser', 'Terminal', 'VS Code', 'Files'].map((name, i) => `<button data-action="app${i}">${name}</button>`).join('')}<p><button data-action="logout">Sign out</button></p></div>`
        );
        [
            () => this.browser(),
            () => this.terminal(),
            () => this.editor(),
            () => this.editor(),
        ].forEach((fn, i) => this.bind('app' + i, fn));
        this.bind('logout', () => {
            this.account.authenticated = false;
            this.login();
        });
    }
    browser() {
        this.render(
            'Browser — New tab',
            `${this.nav()}<div style="padding:35px;text-align:center"><h1 style="color:#2774ae">UCLA</h1><input placeholder="Search simulated campus sites" id="campus-search" style="width:80%;padding:12px"><p>${['Gmail', 'Canvas', 'LinkedIn', 'GitHub'].map((name, i) => `<button data-action="site${i}">${name}</button>`).join('')}</p></div><h3>Recently visited</h3><p>${this.account.recent.map(escape).join(' · ') || 'CS 174A — Final project'}</p>`
        );
        this.navigation();
        ['Gmail', 'Canvas', 'LinkedIn', 'GitHub'].forEach((site, i) =>
            this.bind('site' + i, () => this.site(site))
        );
        this.host.panel.querySelector('#campus-search').onkeydown = (e) => {
            if (e.key === 'Enter') {
                this.account.recent.push(e.target.value);
                this.browser();
            }
        };
    }
    site(site) {
        if (!this.account.authenticated) {
            this.duo(site);
            return;
        }
        if (!this.account.recent.includes(site)) this.account.recent.push(site);
        const content = {
            Gmail: this.account.lost
                ? '<h3>Draft: Is anyone still here?</h3><p>Do not take the elevator back to five.</p>'
                : '<h3>CS 174A Course Staff</h3><p>Final demo: Boelter 5249.</p>',
            Canvas: '<h3>CS 174A — Computer Graphics</h3><p>Final project submission</p>',
            LinkedIn: `<h3>${escape(this.account.name)}</h3><p>UCLA · Undergraduate</p>`,
            GitHub: '<h3>cs174a</h3><p>Local student project</p>',
        };
        this.render(site, this.nav() + content[site]);
        this.navigation();
    }
    duo(site) {
        const account = this.account;
        const phone = this.host.phone;
        const finish = () => {
            if (!this.host.isOpen || this.account !== account) return;
            account.authenticated = true;
            this.site(site);
        };
        this.render(
            'Campus single sign-on',
            `
            <p>Confirm your fictional campus credentials.</p>
            <input id="sso-pass" type="password" autocomplete="off">
            <button data-action="push">Send Duo Push</button>
            <button data-action="code">Use passcode</button>
            <p id="duo-status"></p>${this.nav()}`
        );
        this.navigation();
        const valid = () => {
            if (this.host.panel.querySelector('#sso-pass').value === account.password) return true;
            this.host.panel.querySelector('#duo-status').textContent = 'Incorrect password';
            return false;
        };
        this.bind('push', () => {
            if (!valid()) return;
            this.render(
                'Duo — Waiting for approval',
                `<p>Authentication request sent.</p>
                <p id="duo-status">Waiting for authentication…</p>
                ${account.lost ? '' : '<button data-action="phone">Open phone</button>'}
                <button data-action="retry">Cancel / retry</button>`
            );
            this.bind('retry', () => {
                phone.duoRequest = null;
                this.duo(site);
            });
            if (account.lost) {
                const panel = this.host.panel.querySelector('#duo-status');
                setTimeout(() => {
                    if (panel.isConnected && this.host.isOpen) {
                        this.chime();
                        finish();
                    }
                }, 3000);
                return;
            }
            const status = this.host.panel.querySelector('#duo-status');
            phone.duoRequest = {
                expires: Date.now() + 60000,
                respond: (approved) => {
                    if (!status.isConnected) return;
                    if (approved) finish();
                    else status.textContent = 'Request denied or expired. Retry.';
                },
            };
            this.bind('phone', () => this.host.openDuoPhone());
        });
        this.bind('code', () => {
            if (!valid()) return;
            if (account.lost) {
                this.host.panel.querySelector('#duo-status').textContent =
                    'Device unavailable. Try push.';
                return;
            }
            this.render(
                'Duo — Passcode',
                `<p>Enter the six-digit code from your phone.</p>
                <input id="duo-code" inputmode="numeric" maxlength="6" autocomplete="off">
                <button data-action="verify">Verify</button><button data-action="phone">Open phone</button>
                <button data-action="retry">Back</button><p id="duo-status"></p>`
            );
            this.bind('phone', () => this.host.openDuoPhone());
            this.bind('retry', () => this.duo(site));
            this.bind('verify', () => {
                if (this.host.panel.querySelector('#duo-code').value.trim() === phone.duoCode())
                    finish();
                else
                    this.host.panel.querySelector('#duo-status').textContent =
                        'Invalid or expired passcode.';
            });
        });
    }
    chime() {
        try {
            const context = new AudioContext();
            const pan = context.createStereoPanner();
            pan.pan.value = -0.8;
            pan.connect(context.destination);
            [660, 880].forEach((hz, i) => {
                const oscillator = context.createOscillator(),
                    gain = context.createGain();
                oscillator.frequency.value = hz;
                gain.gain.value = 0.035;
                oscillator.connect(gain);
                gain.connect(pan);
                oscillator.start(context.currentTime + i * 0.15);
                oscillator.stop(context.currentTime + i * 0.15 + 0.12);
            });
            setTimeout(() => context.close(), 700);
        } catch {
            /* Audio unavailable. */
        }
    }
    terminal() {
        const a = this.account;
        this.render(
            'Terminal',
            `${this.nav()}<div style="background:#101714;color:#b4e6bf;padding:16px;font:14px monospace"><pre id="terminal-history" style="white-space:pre-wrap;max-height:260px;overflow:auto">${escape(a.history.join('\n'))}</pre><form id="terminal-form"><label>${escape(a.user)}@seas:~/${escape(a.cwd)} $ <input id="terminal-input" autocomplete="off" style="background:#101714;color:white;border:0;width:55%"></label></form></div>`
        );
        this.navigation();
        const input = this.host.panel.querySelector('#terminal-input');
        input.focus();
        const log = this.host.panel.querySelector('#terminal-history');
        log.scrollTop = log.scrollHeight;
        this.host.panel.querySelector('form').onsubmit = (e) => {
            e.preventDefault();
            const command = input.value.trim();
            if (command) {
                const result = this.execute(command);
                if (command === 'clear') a.history = [];
                else a.history.push('$ ' + command, result);
                this.terminal();
            }
        };
    }
    execute(command) {
        const a = this.account;
        const [op, ...args] = command.split(/\s+/);
        const arg = args.join(' ');
        const path = (a.cwd ? a.cwd + '/' : '') + arg;
        switch (op) {
            case 'help':
                return 'ls cd pwd cat echo touch whoami clear git status';
            case 'pwd':
                return '/home/' + a.user + '/' + a.cwd;
            case 'whoami':
                return a.user;
            case 'ls':
                return [
                    ...new Set(
                        Object.keys(a.files)
                            .filter((k) => k.startsWith(a.cwd ? a.cwd + '/' : ''))
                            .map((k) => k.slice(a.cwd ? a.cwd.length + 1 : 0).split('/')[0])
                    ),
                ].join('  ');
            case 'cd':
                if (!arg || arg === '~' || arg === '..') {
                    a.cwd = '';
                    return '';
                }
                if (Object.keys(a.files).some((k) => k.startsWith(path + '/'))) {
                    a.cwd = path;
                    return '';
                }
                return 'Directory not found';
            case 'cat':
                return Object.hasOwn(a.files, path) ? a.files[path] : 'File not found';
            case 'touch':
                if (arg && !Object.hasOwn(a.files, path))
                    Object.defineProperty(a.files, path, {
                        value: '',
                        writable: true,
                        enumerable: true,
                        configurable: true,
                    });
                return '';
            case 'echo': {
                const match = arg.match(/^(.*?)\s*>\s*(.+)$/);
                if (!match) return arg;
                Object.defineProperty(a.files, (a.cwd ? a.cwd + '/' : '') + match[2], {
                    value: match[1],
                    writable: true,
                    enumerable: true,
                    configurable: true,
                });
                return '';
            }
            case 'git':
                return arg === 'status'
                    ? 'On branch main\nLocal virtual project'
                    : 'Unsupported git command';
            case 'clear':
                return '';
            default:
                return 'Command not found: ' + op;
        }
    }
    editor(selected) {
        const a = this.account;
        const paths = Object.keys(a.files);
        const path = selected || paths[0];
        this.render(
            'VS Code — Virtual workspace',
            `${this.nav()}<div style="display:flex;gap:12px;background:#252526;color:white;padding:12px"><aside style="width:30%">${paths.map((p, i) => `<button data-action="file${i}">${escape(p)}</button>`).join('')}</aside><div style="flex:1"><p>${escape(path)}</p><textarea id="editor" style="width:95%;height:230px;background:#1e1e1e;color:#ddd;font:14px monospace">${escape(a.files[path])}</textarea><button data-action="save">Save file</button><span id="saved"></span></div></div>`
        );
        this.navigation();
        paths.forEach((p, i) => this.bind('file' + i, () => this.editor(p)));
        this.bind('save', () => {
            a.files[path] = this.host.panel.querySelector('#editor').value;
            this.host.panel.querySelector('#saved').textContent = 'Saved';
        });
    }
}
