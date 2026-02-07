const app = {
    state: {
        auth: {
            isLoggedIn: false,
            username: null,
            role: null // 'manager' or 'tenant'
        },
        managers: [
            { username: 'admin', password: 'admin123', pgName: 'S3 PAIN GUST', mobile: '9876543210' }
        ],
        rooms: [],
        tenants: [],
        payments: [],
        settings: {
            pgName: "S3 PAIN GUST",
            currency: "₹",
            address: { text: "Not Set", link: "" },
            floorWiFi: {}, // { floorNumber: { ssid: "...", pass: "..." } }
            foodMenu: {}, // { day: { b: "", l: "", d: "" } }
            upiId: "s3paingust@upi",
            paymentQR: null // Base64 string of the uploaded QR image
        },
        requests: [], // { id, tenantId, type, description, status, createdAt }
        bookings: [], // { id, name, phone, email, joiningDate, bookingDate, amount, note }
    },

    init() {
        this.loadData();
        this.checkAuth();
        console.log("S3 PAIN GUST initialized");
    },

    // --- Authentication ---
    checkAuth() {
        if (this.state.auth && this.state.auth.isLoggedIn) {
            document.getElementById('login-screen').style.display = 'none';
            document.getElementById('app').style.display = 'flex';
            this.applyRolePermissions();
            this.renderAll();
        } else {
            document.getElementById('login-screen').style.display = 'flex';
            document.getElementById('app').style.display = 'none';
        }
    },

    updateLoginPresets(role) {
        const userField = document.getElementById('login-username');
        const passField = document.getElementById('login-password');
        const toggleLink = document.getElementById('auth-toggle-container');
        if (role === 'manager') {
            userField.value = 'admin';
            passField.value = 'admin123';
            if (toggleLink) toggleLink.style.display = 'block';
        } else {
            userField.value = 'tenant1';
            passField.value = 'tenant123';
            if (toggleLink) toggleLink.style.display = 'none';
        }
    },

    applyRolePermissions() {
        const role = this.state.auth.role;
        // Helper to show/hide role-based elements with correct display type
        const toggleVisibility = (selector, isVisible) => {
            document.querySelectorAll(selector).forEach(el => {
                if (!isVisible) {
                    el.style.display = 'none';
                } else {
                    // Determine correct display type
                    if (el.classList.contains('nav-item') || el.classList.contains('fab')) {
                        el.style.display = 'flex';
                    } else if (el.classList.contains('kpi-grid') || (el.tagName === 'DIV' && el.style.gridTemplateColumns)) {
                        el.style.display = 'grid';
                    } else {
                        el.style.display = 'block';
                    }
                }
            });
        };

        toggleVisibility('.manager-only', role === 'manager');
        toggleVisibility('.tenant-only', role === 'tenant');

        // Specific UI adjustments for Buttons/Actions
        const wifiActionBtn = document.querySelector('.badge-warning[onclick="app.openWiFiModal()"]');
        if (wifiActionBtn) {
            wifiActionBtn.style.display = role === 'manager' ? 'inline-block' : 'none';
        }

        const foodActionBtn = document.querySelector('button[onclick="app.showTab(\'food\')"]');
        if (foodActionBtn) {
            foodActionBtn.style.display = role === 'manager' ? 'inline-block' : 'none';
        }

        const foodNavTab = document.querySelector('.nav-item[onclick*="\'food\'"]');
        if (foodNavTab) {
            foodNavTab.style.display = role === 'manager' ? 'flex' : 'none';
        }

        const requestsNavTab = document.querySelector('.nav-item[onclick*="\'requests\'"]');
        if (requestsNavTab) {
            requestsNavTab.style.display = role === 'manager' ? 'flex' : 'none';
        }

        const mainContent = document.querySelector('.main-content');
        if (mainContent) {
            if (role === 'tenant') {
                mainContent.classList.add('full-display-fit');
                mainContent.classList.remove('flex-center-vertical');
            } else {
                mainContent.classList.remove('full-display-fit');
                mainContent.classList.remove('flex-center-vertical');
            }
        }
    },

    toggleAuthMode(e) {
        if (e) e.preventDefault();
        const link = document.getElementById('auth-toggle-link');
        const submitBtn = document.getElementById('auth-submit-btn');
        const roleGroup = document.querySelector('#login-form .form-group:first-child');
        const regFields = document.querySelectorAll('.registration-field');
        const title = document.getElementById('login-screen').querySelector('h1');
        const subtitle = document.getElementById('login-screen').querySelector('p');

        if (link.innerText.includes('Create Account')) {
            // Switch to Register
            link.innerText = 'Already have an account? Sign In';
            submitBtn.innerText = 'Create Manager Account';
            roleGroup.style.display = 'none'; // Only managers can register here
            document.querySelectorAll('.login-field').forEach(f => f.style.display = 'none');
            regFields.forEach(f => f.style.display = 'block');
            title.innerText = 'MANAGER SIGNUP';
            subtitle.innerText = 'Start managing your PG today';
            document.getElementById('login-username').value = '';
            document.getElementById('register-username').value = '';
            document.getElementById('login-password').value = '';
        } else {
            // Switch to Login
            link.innerText = 'New Manager? Create Account';
            submitBtn.innerText = 'Sign In';
            roleGroup.style.display = 'block';
            document.querySelectorAll('.login-field').forEach(f => f.style.display = 'block');
            regFields.forEach(f => f.style.display = 'none');
            title.innerText = 'S3 PAIN GUST';
            subtitle.innerText = 'Experience modern PG management';
            this.updateLoginPresets('manager');
        }
    },

    handleLogin(e) {
        e.preventDefault();
        const user = document.getElementById('login-username').value;
        const pass = document.getElementById('login-password').value;
        const role = document.getElementById('login-role').value;
        const isRegistering = document.getElementById('auth-submit-btn').innerText.includes('Create');

        if (isRegistering) {
            this.handleRegister();
            return;
        }

        // Check against state managers
        const managerAccount = this.state.managers.find(m => m.username === user && m.password === pass);
        const isValidManager = role === 'manager' && managerAccount;

        const tenant = this.state.tenants.find(t => t.username === user && t.password === pass);
        const isValidTenant = (role === 'tenant' && (tenant || (user === 'tenant1' && pass === 'tenant123')));

        if (isValidManager || isValidTenant) {
            this.state.auth = {
                isLoggedIn: true,
                username: user,
                role: role,
                tenantId: tenant ? tenant.id : (user === 'tenant1' ? this.state.tenants[0]?.id : null)
            };

            if (managerAccount) {
                this.state.settings.pgName = managerAccount.pgName || this.state.settings.pgName;
            }

            this.saveData();
            this.checkAuth();
        } else {
            alert("Invalid credentials. Please check your username and password.");
        }
    },

    async handleRegister() {
        const user = document.getElementById('register-username').value;
        const pass = document.getElementById('login-password-reg').value;
        const confirmPass = document.getElementById('register-confirm-password').value;
        const pgName = document.getElementById('register-pg-name').value;
        const pgAddress = document.getElementById('register-pg-address').value;
        const pgLicense = document.getElementById('register-pg-license').value;
        const mobile = document.getElementById('register-mobile').value;
        const idType = document.getElementById('register-id-type').value;
        const idNumber = document.getElementById('register-id-number').value;

        const idPhotoFile = document.getElementById('register-id-photo').files[0];
        const pgCertFile = document.getElementById('register-pg-cert').files[0];

        if (!user || !pass || !pgName || !mobile || !pgAddress || !pgLicense || !idNumber) {
            alert("Please fill all required fields (Address, License, and ID are now mandatory).");
            return;
        }

        if (pass !== confirmPass) {
            alert("Passwords do not match");
            return;
        }

        if (this.state.managers.some(m => m.username === user)) {
            alert("Username already exists");
            return;
        }

        const readFile = (file) => {
            return new Promise((resolve) => {
                if (!file) resolve(null);
                else {
                    const reader = new FileReader();
                    reader.onload = (e) => resolve(e.target.result);
                    reader.readAsDataURL(file);
                }
            });
        };

        const idPhoto = await readFile(idPhotoFile);
        const pgCert = await readFile(pgCertFile);

        const newManager = {
            username: user,
            password: pass,
            pgName,
            pgAddress,
            pgLicense,
            mobile,
            idType,
            idNumber,
            idPhoto,
            pgCert
        };

        this.state.managers.push(newManager);

        // Auto Login
        this.state.auth = {
            isLoggedIn: true,
            username: user,
            role: 'manager'
        };
        this.state.settings.pgName = pgName;

        this.saveData();
        this.checkAuth();
        alert(`Welcome, ${pgName} Manager! Your complete profile has been registered.`);
    },

    logout() {
        if (confirm("Are you sure you want to logout?")) {
            this.state.auth = {
                isLoggedIn: false,
                username: null
            };
            this.saveData();
            this.checkAuth();
        }
    },

    // --- Persistence ---
    loadData() {
        const savedData = localStorage.getItem('pg_master_data');
        if (savedData) {
            const parsedData = JSON.parse(savedData);
            this.state = {
                ...this.state,
                ...parsedData,
                auth: { ...this.state.auth, ...(parsedData.auth || {}) },
                settings: { ...this.state.settings, ...(parsedData.settings || {}) }
            };

            // Migration: Ensure all rooms have block and sharingType
            if (this.state.rooms) {
                this.state.rooms = this.state.rooms.map(r => ({
                    ...r,
                    block: r.block || 'Main Block',
                    sharingType: r.sharingType || r.beds || 3
                }));
            }

            // Migration: Ensure all tenants have a status
            if (this.state.tenants) {
                this.state.tenants = this.state.tenants.map(t => ({
                    ...t,
                    status: t.status || 'Active'
                }));
            }
        } else {
            this.seedInitialData();
        }
    },

    saveData() {
        localStorage.setItem('pg_master_data', JSON.stringify(this.state));
        this.renderAll();
    },

    seedInitialData() {
        this.state.rooms = [
            { id: 1, name: "A201", block: "Block A", floor: 2, beds: 3, sharingType: 3 },
            { id: 2, name: "D103", block: "Block D", floor: 1, beds: 2, sharingType: 2 },
            { id: 3, name: "D104-test", block: "Block D", floor: 1, beds: 2, sharingType: 2 },
            { id: 4, name: "G103", block: "Block G", floor: 1, beds: 2, sharingType: 2 }
        ];

        // Add a default tenant for testing the Tenant login
        this.state.tenants = [
            {
                id: 1,
                name: "Test Tenant (tenant1)",
                phone: "9876543210",
                roomId: 1, // Assigned to A201
                bedNumber: 1,
                rent: 5000,
                deposit: 2000,
                status: 'Active',
                joinedAt: new Date().toISOString(),
                username: "tenant1",
                password: "tenant123"
            },
            {
                id: 2,
                name: "John Doe",
                phone: "9988776655",
                roomId: 2,
                bedNumber: 1,
                rent: 6000,
                deposit: 3000,
                status: 'Notice',
                joinedAt: new Date().toISOString(),
                username: "johndoe",
                password: "password"
            }
        ];

        const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
        days.forEach(day => {
            this.state.settings.foodMenu[day] = { b: "Not Set", l: "Not Set", d: "Not Set" };
        });

        this.state.settings.address = {
            text: "Plot 123, Street 5, Near Tech Park, Bangalore, 560001",
            link: "https://maps.google.com"
        };

        this.state.bookings = [
            { id: 1, name: "Bhargav Ram", phone: "1234567890", email: "bhargav@pgcloud.in", joiningDate: "2025-09-30", bookingDate: "2025-09-22", amount: 5000, note: "", roomId: 1, bedNumber: 2 },
            { id: 2, name: "Anush Garg", phone: "1234567891", email: "anush@pgcloud.in", joiningDate: "2025-09-25", bookingDate: "2025-09-22", amount: 3000, note: "Joining with a friend", roomId: 2, bedNumber: 2 },
            { id: 3, name: "Priyaan", phone: "1234567892", email: "priyaan@pgcloud.in", joiningDate: "2025-10-04", bookingDate: "2025-09-22", amount: 4000, note: "", roomId: 3, bedNumber: 1 }
        ];

        this.saveData();
    },

    // --- Navigation ---
    showTab(tabId, el) {
        document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
        document.getElementById(tabId).classList.add('active');

        if (el) {
            document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
            el.classList.add('active');
        }
    },

    // --- Modals ---
    openModal(modalId) {
        document.getElementById('modal-overlay').classList.add('active');
        document.getElementById(modalId).classList.add('active');
    },

    closeModal() {
        document.getElementById('modal-overlay').classList.remove('active');
        document.querySelectorAll('.modal').forEach(m => m.classList.remove('active'));
    },

    openActionModal() {
        this.openModal('action-modal');
    },

    // --- Room Management ---
    openRoomModal(roomId = null) {
        const form = document.getElementById('room-form');
        form.reset();
        document.getElementById('room-id').value = roomId || '';
        document.getElementById('room-modal-title').innerText = roomId ? 'Edit Room' : 'Add New Room';

        if (roomId) {
            const room = this.state.rooms.find(r => r.id === parseInt(roomId));
            if (room) {
                document.getElementById('room-name').value = room.name;
                document.getElementById('room-block').value = room.block || '';
                document.getElementById('room-floor').value = room.floor || 0;
                document.getElementById('room-sharing').value = room.sharingType || room.beds || 3;
            }
        }
        this.openModal('room-modal');
    },

    handleRoomSubmit(e) {
        e.preventDefault();
        const id = document.getElementById('room-id').value;
        const sharingValue = parseInt(document.getElementById('room-sharing').value);
        const roomData = {
            id: id ? parseInt(id) : Date.now(),
            name: document.getElementById('room-name').value,
            block: document.getElementById('room-block').value,
            floor: parseInt(document.getElementById('room-floor').value),
            beds: sharingValue,
            sharingType: sharingValue
        };

        if (id) {
            const index = this.state.rooms.findIndex(r => r.id === parseInt(id));
            this.state.rooms[index] = roomData;
        } else {
            this.state.rooms.push(roomData);
        }

        this.saveData();
        this.closeModal();
        this.renderAvailability();
    },

    deleteRoom(id) {
        if (confirm("Delete this room?")) {
            this.state.rooms = this.state.rooms.filter(r => r.id !== id);
            this.saveData();
            this.renderAvailability();
        }
    },

    // --- Rendering ---
    renderAll() {
        this.renderDashboard();
        this.renderAvailability();
        this.renderTenants();
        this.renderLedger();
        this.renderWiFi();
        this.renderFoodMenu();
        this.renderAddressCard();
        this.renderRequests();
        this.renderBookings();
        this.populateRoomSelect();
        this.applyRolePermissions();
    },

    renderDashboard() {
        const totalBeds = this.state.rooms.reduce((acc, r) => acc + r.beds, 0);
        const occupiedBeds = this.state.tenants.length;
        const availableBeds = totalBeds - occupiedBeds;

        const role = this.state.auth.role;

        if (role === 'manager') {


            // Dues vs Collection
            const currentMonth = new Date().getMonth();
            const currentYear = new Date().getFullYear();

            const monthlyTarget = this.state.tenants.reduce((acc, t) => acc + (t.rent || 0), 0);
            const monthlyCollected = this.state.payments
                .filter(p => {
                    const d = new Date(p.date);
                    return d.getMonth() === currentMonth && d.getFullYear() === currentYear;
                })
                .reduce((acc, p) => acc + p.amount, 0);

            const totalDues = monthlyTarget - monthlyCollected;
            document.getElementById('dues-val').innerText = `₹${totalDues > 0 ? totalDues : 0}`;
            document.getElementById('collection-val').innerText = `₹${monthlyCollected}`;

            const progress = monthlyTarget > 0 ? (monthlyCollected / monthlyTarget) * 100 : 0;
            const progressEl = document.getElementById('collection-progress');
            if (progressEl) progressEl.style.width = `${Math.min(progress, 100)}%`;

            const pendingCount = this.state.tenants.filter(t => {
                const paid = this.state.payments.some(p => {
                    const d = new Date(p.date);
                    return p.tenantId === t.id && d.getMonth() === currentMonth && d.getFullYear() === currentYear;
                });
                return !paid;
            }).length;

            const duesSubtext = document.querySelector('#dues-val + .card-subtext');
            if (duesSubtext) duesSubtext.innerText = `${pendingCount} Pending`;
        } else {
            // Tenant View Dashboard
            const tenant = this.state.tenants.find(t => t.id === this.state.auth.tenantId);
            const mainContent = document.querySelector('.main-content');

            // Apply centering wrapper for tenant dashboard
            mainContent.classList.add('flex-center-vertical');

            // Calculate days remaining (until 1st of next month)
            const today = new Date();
            const nextMonth = new Date(today.getFullYear(), today.getMonth() + 1, 1);
            const diffTime = Math.abs(nextMonth - today);
            const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

            // Calculate month progress
            const totalDaysInMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate();
            const dayOfMonth = today.getDate();
            const progressPercent = (dayOfMonth / totalDaysInMonth) * 100;

            // 1. Payment Card
            const paymentContainer = document.querySelector('#tenant-payment-card-container .card');
            if (paymentContainer) {
                paymentContainer.innerHTML = `
                    <div class="tenant-payment-card" style="flex-direction: column; align-items: stretch; gap: 16px; padding: 0; border: none; box-shadow: none; background: transparent;">
                        <div style="display: flex; justify-content: space-between; align-items: center; width: 100%;">
                            <span class="card-label" style="font-size: 0.7rem; letter-spacing: 1.5px; opacity: 0.8; font-weight: 800;">PAYMENT STATUS</span>
                            <div style="display: flex; gap: 8px; align-items: center;">
                                <button class="primary-btn" onclick="app.openPaymentModal(${tenant ? tenant.id : 'null'})" style="margin: 0; min-width: 80px; padding: 8px 16px; font-size: 0.75rem; height: 36px; border-radius: 8px;">PAY NOW</button>
                                <button class="primary-btn" onclick="app.openPaymentModal(${tenant ? tenant.id : 'null'}, true)" style="margin: 0; min-width: 100px; padding: 8px 16px; font-size: 0.75rem; background: var(--bg-light); color: var(--primary); border: 1px solid var(--primary-light); height: 36px; border-radius: 8px;">ADVANCE</button>
                            </div>
                        </div>
                        
                        <div class="due-status" style="margin: 4px 0; display: flex; flex-direction: column; align-items: flex-start; gap: 4px;">
                            <span class="due-in" style="font-size: 0.8rem; color: var(--text-dim); font-weight: 700; letter-spacing: 0.3px;">Remaining days for Rent</span>
                            <div style="display: flex; align-items: baseline; gap: 8px;">
                                <span class="due-value" style="font-size: 2.6rem; font-weight: 900; line-height: 1; color: var(--primary);">${diffDays}</span>
                                <span class="due-unit" style="font-size: 0.9rem; font-weight: 800; opacity: 0.6;">Days</span>
                            </div>
                            
                            <!-- Monthly Progress Bar -->
                            <div style="width: 100%; height: 6px; background: rgba(0,0,0,0.05); border-radius: 3px; margin-top: 12px; overflow: hidden; position: relative; border: none;">
                                <div style="width: ${progressPercent}%; height: 100%; background: var(--primary); border-radius: 3px; box-shadow: 0 0 10px rgba(0, 102, 230, 0.1);"></div>
                            </div>
                            <div style="display: flex; justify-content: space-between; width: 100%; margin-top: 4px; font-size: 0.7rem; color: var(--text-dim); font-weight: 700;">
                                <span>Month Progress</span>
                                <span style="color: var(--primary);">${Math.round(progressPercent)}%</span>
                            </div>
                        </div>

                        <div style="margin-top: 4px; padding-top: 12px; border-top: 1px solid var(--bg-light); display: flex; justify-content: space-between; align-items: center;">
                            <div>
                                <div class="next-rent" style="font-size: 0.65rem; margin-bottom: 2px; font-weight: 900; color: var(--success); letter-spacing: 0.8px; text-transform: uppercase;">Next Rent Due</div>
                                <div style="font-size: 1.6rem; font-weight: 950; color: var(--text-main); line-height: 1;">₹${tenant ? tenant.rent : '0'}</div>
                            </div>
                            <div style="text-align: right;">
                                <span class="card-label" style="font-size: 0.6rem; display: block; margin-bottom: 1px;">ADVANCE PAID</span>
                                <b style="color: var(--text-main); font-weight: 900; font-size: 0.95rem;">₹${tenant ? (tenant.deposit || 0) : '0'}</b>
                            </div>
                        </div>
                    </div>
                `;
            }

            // 2. Requests Section (Moved here)
            const requestsContainer = document.getElementById('tenant-requests-container');
            if (requestsContainer) {
                requestsContainer.innerHTML = `
                    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px;">
                        <h2 style="font-size: 1.25rem; font-weight: 950; letter-spacing: -0.5px;">Recent Requests</h2>
                        <button class="btn-request" onclick="app.openRequestModal()" style="margin: 0; width: auto; padding: 8px 16px; font-size: 0.75rem; border-radius: 6px; font-weight: 900;">
                            Raise New Request
                        </button>
                    </div>
                    <div id="tenant-requests-list"></div>
                `;
            }

            this.renderRequests();
        }

        this.renderTodayMenu();
        this.renderAddressCard();
        this.renderWiFi();
    },

    renderTodayMenu() {
        const container = document.getElementById('today-menu-container');
        if (!container) return;

        const days = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
        const today = days[new Date().getDay()];
        const menu = this.state.settings.foodMenu[today] || { b: "Not Set", l: "Not Set", d: "Not Set" };
        const isManager = this.state.auth.role === 'manager';

        container.innerHTML = `
            <div class="card" style="border-left: 4px solid var(--accent); padding: 12px;">
                <div style="display: flex; justify-content: space-between; align-items: center;">
                    <span class="card-label" style="font-size: 0.75rem;">Today's Menu (${today})</span>
                    ${isManager ? `<button onclick="app.showTab('food')" style="background:none; border:none; color:var(--accent); cursor:pointer; font-size: 0.7rem;">Modify</button>` : ''}
                </div>
                <div style="display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 8px; margin-top: 8px;">
                    <div>
                        <div style="font-size: 0.6rem; color: var(--text-dim);">Breakfast</div>
                        <div style="font-weight: 600; font-size: 0.75rem;">${menu.b}</div>
                    </div>
                    <div>
                        <div style="font-size: 0.6rem; color: var(--text-dim);">Lunch</div>
                        <div style="font-weight: 600; font-size: 0.75rem;">${menu.l}</div>
                    </div>
                    <div>
                        <div style="font-size: 0.6rem; color: var(--text-dim);">Dinner</div>
                        <div style="font-weight: 600; font-size: 0.75rem;">${menu.d}</div>
                    </div>
                </div>
            </div>
        `;
    },

    renderFoodMenu() {
        const container = document.getElementById('food-menu-list');
        if (!container) return;

        const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
        container.innerHTML = days.map(day => {
            const menu = this.state.settings.foodMenu[day] || { b: "", l: "", d: "" };
            return `
                <div class="card">
                    <h3>${day}</h3>
                    <div style="display: grid; gap: 12px; margin-top: 12px;">
                        <div class="form-group" style="margin-bottom: 0;">
                            <label style="font-size: 0.75rem;">Breakfast</label>
                            <input type="text" value="${menu.b}" onchange="app.saveFoodMenu('${day}', 'b', this.value)" placeholder="e.g., Poha, Tea">
                        </div>
                        <div class="form-group" style="margin-bottom: 0;">
                            <label style="font-size: 0.75rem;">Lunch</label>
                            <input type="text" value="${menu.l}" onchange="app.saveFoodMenu('${day}', 'l', this.value)" placeholder="e.g., Dal, Rice, Sabzi">
                        </div>
                        <div class="form-group" style="margin-bottom: 0;">
                            <label style="font-size: 0.75rem;">Dinner</label>
                            <input type="text" value="${menu.d}" onchange="app.saveFoodMenu('${day}', 'd', this.value)" placeholder="e.g., Roti, Paneer">
                        </div>
                    </div>
                </div>
            `;
        }).join('');
    },

    saveFoodMenu(day, meal, value) {
        if (!this.state.settings.foodMenu[day]) {
            this.state.settings.foodMenu[day] = { b: "", l: "", d: "" };
        }
        this.state.settings.foodMenu[day][meal] = value;
        this.saveData();
    },

    renderWiFi() {
        const container = document.getElementById('wifi-container');
        if (!container) return;

        const floors = [...new Set(this.state.rooms.map(r => r.floor))].sort((a, b) => a - b);
        if (floors.length === 0) {
            container.innerHTML = '<div class="card"><div style="text-align: center; padding: 20px; color: var(--text-dim);">Add rooms to set floor WiFi.</div></div>';
            return;
        }

        container.innerHTML = floors.map(floor => {
            const wifi = this.state.settings.floorWiFi[floor] || { ssid: 'Not Set', pass: 'Not Set' };
            return `
                <div class="card" style="border: 1px solid var(--accent-glow);">
                    <div class="card-label">Floor ${floor} WiFi</div>
                    <div style="display: flex; align-items: center; gap: 12px; margin-top: 8px;">
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="color: var(--accent);">
                            <path d="M5 12.55a11 11 0 0 1 14.08 0"></path>
                            <path d="M1.42 9a16 16 0 0 1 21.16 0"></path>
                            <path d="M8.53 16.11a6 6 0 0 1 6.95 0"></path>
                            <line x1="12" y1="20" x2="12.01" y2="20"></line>
                        </svg>
                        <div>
                            <div style="font-weight: 700; font-size: 0.85rem;">${wifi.ssid}</div>
                            <div style="font-size: 0.7rem; color: var(--text-dim);">Pass: ${wifi.pass}</div>
                        </div>
                    </div>
                </div>
            `;
        }).join('');
    },

    // --- WiFi Management ---
    openWiFiModal() {
        const floorSelect = document.getElementById('setup-wifi-floor');
        const floors = [...new Set(this.state.rooms.map(r => r.floor))].sort((a, b) => a - b);

        if (floors.length === 0) {
            alert("Please add at least one room with a floor number first.");
            return;
        }

        floorSelect.innerHTML = floors.map(f => `<option value="${f}">Floor ${f}</option>`).join('');

        const updateFields = (f) => {
            const wifi = this.state.settings.floorWiFi[f] || { ssid: '', pass: '' };
            document.getElementById('setup-wifi-ssid').value = wifi.ssid;
            document.getElementById('setup-wifi-pass').value = wifi.pass;
        };

        updateFields(floors[0]);
        floorSelect.onchange = (e) => updateFields(e.target.value);
        this.openModal('wifi-modal');
    },

    handleWiFiSubmit(e) {
        e.preventDefault();
        const floor = document.getElementById('setup-wifi-floor').value;
        this.state.settings.floorWiFi[floor] = {
            ssid: document.getElementById('setup-wifi-ssid').value,
            pass: document.getElementById('setup-wifi-pass').value
        };
        this.saveData();
        this.closeModal();
    },

    renderAvailability() {
        const container = document.getElementById('availability-grid');
        if (!container) return;

        const sharingType = document.getElementById('sharing-type-selector')?.value || "3";
        const filterValue = document.querySelector('input[name="avail-filter"]:checked')?.value || "all";

        const filteredBySharing = this.state.rooms.filter(r => {
            const rSharing = r.sharingType || r.beds || 3;
            return rSharing == sharingType;
        });

        const finalRooms = filteredBySharing.filter(room => {
            if (filterValue === 'all') return true;

            const tenantsInRoom = this.state.tenants.filter(t => t.roomId === room.id);
            const bookingsInRoom = this.state.bookings.filter(b => b.roomId === room.id);

            for (let i = 1; i <= room.beds; i++) {
                const tenant = tenantsInRoom.find(t => t.bedNumber == i);
                const isBooked = bookingsInRoom.some(b => b.bedNumber == i);

                let status = 'available';
                if (tenant) {
                    status = tenant.status === 'Notice' ? 'notice' : 'occupied';
                } else if (isBooked) {
                    status = 'booked';
                }

                if (status === filterValue) return true;
            }
            return false;
        });

        if (finalRooms.length === 0) {
            container.innerHTML = `<div class="card"><div style="text-align: center; padding: 20px; color: var(--text-dim);">No rooms found matching "${filterValue}" in ${sharingType}-sharing.</div></div>`;
            return;
        }

        container.innerHTML = finalRooms.map(room => {
            const tenantsInRoom = this.state.tenants.filter(t => t.roomId === room.id);

            let bedsHtml = '';
            for (let i = 1; i <= room.beds; i++) {
                const tenant = tenantsInRoom.find(t => t.bedNumber == i);
                let statusClass = 'bed-available';

                if (tenant) {
                    statusClass = tenant.status === 'Notice' ? 'bed-notice' : 'bed-occupied';
                }

                // Interactive Selection & Actions
                let bedOnClick = '';
                let tooltip = '';
                const role = this.state.auth.role;

                if (tenant) {
                    bedOnClick = `app.openTenantModal(${tenant.id})`;
                    tooltip = `Occupant: ${tenant.name}${tenant.status === 'Notice' ? ' (On Notice)' : ''}. Click to view details.`;
                } else if (isBooked) {
                    const booking = this.state.bookings.find(b => b.roomId === room.id && b.bedNumber == i);
                    if (booking) {
                        bedOnClick = `app.openBookingModal(${booking.id})`;
                        tooltip = `Booked by: ${booking.name}. Click to view details.`;
                    }
                } else {
                    bedOnClick = `app.openBookingModal(null, ${room.id}, ${i})`;
                    tooltip = 'Bed is Available. Click to book.';
                }

                const isClickable = role === 'manager';

                bedsHtml += `
                    <div class="bed-status-item ${isClickable ? 'clickable' : ''}" 
                         ${isClickable ? `onclick="${bedOnClick}"` : ''}
                         title="${isClickable ? tooltip : ''}">
                        <svg class="bed-icon ${statusClass}" viewBox="0 0 24 24" fill="currentColor">
                            <path d="M7 13c1.66 0 3-1.34 3-3S8.66 7 7 7s-3 1.34-3 3 1.34 3 3 3zm12-6h-8v7H3V5H1v15h2v-3h18v3h2v-9c0-2.21-1.79-4-4-4z"></path>
                        </svg>
                        <span class="bed-status-num">${i}</span>
                    </div>
                `;
            }

            return `
                <div class="avail-room-card">
                    <div class="avail-room-header">
                        <svg viewBox="0 0 24 24" width="32" height="32" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                            <path d="M3 21h18"></path>
                            <path d="M5 21V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16"></path>
                            <line x1="15" y1="13" x2="15.01" y2="13"></line>
                        </svg>
                        <div class="avail-room-info">
                            <h4>${room.name}</h4>
                            <p>${room.block}, Floor ${room.floor}</p>
                        </div>
                        ${this.state.auth.role === 'manager' ? `
                        <div style="margin-left: auto; display: flex; gap: 8px;">
                            <button onclick="app.openRoomModal(${room.id})" style="background:none; border:none; color:var(--primary); cursor:pointer; padding: 4px;">
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
                            </button>
                            <button onclick="app.deleteRoom(${room.id})" style="background:none; border:none; color:var(--error); cursor:pointer; padding: 4px;">
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path><line x1="10" y1="11" x2="10" y2="17"></line><line x1="14" y1="11" x2="14" y2="17"></line></svg>
                            </button>
                        </div>
                        ` : ''}
                    </div>
                    <div class="beds-container">
                        ${bedsHtml}
                    </div>
                </div>
            `;
        }).join('');
    },

    renderTenants() {
        const container = document.getElementById('tenant-list');
        if (!container) return;

        const query = (document.getElementById('tenant-search')?.value || "").toLowerCase();
        const filteredTenants = this.state.tenants.filter(t =>
            t.name.toLowerCase().includes(query) ||
            (t.phone && t.phone.includes(query)) ||
            (this.state.rooms.find(r => r.id === t.roomId)?.name.toLowerCase().includes(query))
        );

        if (filteredTenants.length === 0) {
            container.innerHTML = `<div class="card"><div style="text-align: center; padding: 20px; color: var(--text-dim);">${this.state.tenants.length === 0 ? 'No tenants yet. Add one to get started!' : 'No matching tenants found.'}</div></div>`;
            return;
        }

        container.innerHTML = filteredTenants.map(t => {
            const room = this.state.rooms.find(r => r.id === t.roomId);
            const hasDoc = t.idDocument ? true : false;
            const bedInfo = t.bedNumber ? ` &bull; Bed: ${t.bedNumber}` : '';
            return `
                <div class="list-item" style="padding: 12px; margin-bottom: 8px;">
                    <div class="list-item-info">
                        <h4 style="font-size: 0.95rem;">${t.name}</h4>
                        <p style="font-size: 0.8rem; margin: 2px 0;">${t.phone || 'No Phone'}</p>
                        <p style="font-size: 0.7rem; opacity: 0.7;">Room: ${room ? room.name : 'N/A'}${bedInfo}</p>
                    </div>
                    <div style="text-align: right;">
                        <div style="font-weight: 700; font-size: 0.9rem; color: var(--text-main);">₹${t.rent}</div>
                        <div style="font-size: 0.65rem; color: var(--text-dim);">Dep: ₹${t.deposit || 0}</div>
                        <div style="display: flex; gap: 6px; margin-top: 6px; justify-content: flex-end; align-items: center;">
                            ${hasDoc ? `<button onclick="app.viewDocument(${t.id})" class="badge badge-success" style="border:none; cursor:pointer; font-size: 0.6rem; padding: 2px 6px;">ID</button>` : ''}
                            <button onclick="app.openPaymentModal(${t.id})" class="badge badge-warning" style="border:none; cursor:pointer; font-size: 0.6rem; padding: 2px 6px;">Rent</button>
                             <button onclick="app.openPaymentModal(${t.id}, true)" class="badge" style="background: var(--primary); color: white; border:none; cursor:pointer; font-size: 0.6rem; padding: 2px 6px; border-radius: 4px;">Adv</button>
                             <button onclick="app.vacateTenant(${t.id})" style="background:none; border:none; color:var(--success); cursor:pointer; font-size: 0.7rem; font-weight: 700;">Vacate</button>
                             <button onclick="app.openTenantModal(${t.id})" style="background:none; border:none; color:var(--primary); cursor:pointer; font-size: 0.7rem; font-weight: 700;">Edit</button>
                             <button onclick="app.deleteTenant(${t.id})" style="background:none; border:none; color:var(--error); cursor:pointer; font-size: 0.7rem; font-weight: 700;">Del</button>
                         </div>
                    </div>
                </div>
            `;
        }).join('');
    },

    filterTenants() {
        this.renderTenants();
    },

    // --- Document Viewer ---
    viewDocument(tenantId) {
        const tenant = this.state.tenants.find(t => t.id === tenantId);
        if (!tenant || !tenant.idDocument) return;

        const viewer = document.getElementById('doc-viewer-content');
        if (tenant.idDocument.startsWith('data:application/pdf')) {
            viewer.innerHTML = `<iframe src="${tenant.idDocument}" style="width:100%; height:500px; border:none;"></iframe>`;
        } else {
            viewer.innerHTML = `<img src="${tenant.idDocument}" alt="Tenant ID" style="max-width:100%; height:auto;">`;
        }

        this.openModal('view-doc-modal');
    },

    closeDocModal() {
        document.getElementById('view-doc-modal').classList.remove('active');
        if (!document.querySelector('.modal.active:not(#view-doc-modal)')) {
            document.getElementById('modal-overlay').classList.remove('active');
        }
    },

    renderLedger() {
        const container = document.getElementById('ledger-list-container');
        if (!container) return;

        const searchQuery = document.getElementById('ledger-search')?.value.toLowerCase() || '';

        const filteredPayments = this.state.payments.filter(p => {
            const tenant = this.state.tenants.find(t => t.id === p.tenantId);
            const tenantName = tenant ? tenant.name.toLowerCase() : 'unknown';
            const method = p.method.toLowerCase();
            return tenantName.includes(searchQuery) || method.includes(searchQuery);
        });

        if (filteredPayments.length === 0) {
            container.innerHTML = `
                <div class="card" style="text-align: center; padding: 40px; border-style: dashed; background: transparent;">
                    <div style="font-size: 2rem; margin-bottom: 12px; opacity: 0.5;">🔍</div>
                    <div style="color: var(--text-dim); font-weight: 600;">No transactions found matching "${searchQuery}"</div>
                </div>`;
            return;
        }

        const paymentsHtml = filteredPayments.slice().reverse().map(p => {
            const tenant = this.state.tenants.find(t => t.id === p.tenantId);
            const date = new Date(p.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
            return `
                <div class="list-item" style="padding: 10px 12px; margin-bottom: 8px;">
                    <div class="list-item-info">
                        <h4 style="font-size: 0.9rem;">${tenant ? tenant.name : 'Unknown'}</h4>
                        <p style="font-size: 0.7rem; opacity: 0.7;">${date} via ${p.method} • <span class="badge ${p.type === 'Advance' ? 'badge-warning' : 'badge-success'}" style="font-size: 0.55rem; padding: 1px 4px;">${p.type || 'Rent'}</span></p>
                    </div>
                    <div style="text-align: right;">
                        <div style="font-weight: 700; color: var(--success); font-size: 0.9rem;">+ ₹${p.amount}</div>
                    </div>
                </div>
            `;
        }).join('');

        container.innerHTML = paymentsHtml;
    },

    downloadStatement() {
        const sevenDaysAgo = new Date();
        sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

        const recentPayments = this.state.payments.filter(p => new Date(p.date) >= sevenDaysAgo);

        if (recentPayments.length === 0) {
            alert("No transactions found in the last 7 days to export.");
            return;
        }

        let csv = 'Date,Tenant,Amount,Method,Type\n';
        recentPayments.forEach(p => {
            const tenant = this.state.tenants.find(t => t.id === p.tenantId);
            const date = new Date(p.date).toLocaleDateString('en-IN');
            const name = tenant ? tenant.name : 'Unknown';
            csv += `"${date}","${name}","${p.amount}","${p.method}","${p.type || 'Rent'}"\n`;
        });

        const blob = new Blob([csv], { type: 'text/csv' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.setAttribute('hidden', '');
        a.setAttribute('href', url);
        a.setAttribute('download', `S3_Collection_Statement_${new Date().toISOString().split('T')[0]}.csv`);
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
    },

    populateRoomSelect() {
        const select = document.getElementById('tenant-room-id');
        if (!select) return;
        select.innerHTML = '<option value="">Select Room</option>' +
            this.state.rooms.map(r => `<option value="${r.id}">${r.name} (Floor ${r.floor})</option>`).join('');
    },

    // --- Payment Management ---
    openPaymentModal(tenantId, isAdvance = false) {
        const tenant = this.state.tenants.find(t => t.id === tenantId);
        if (!tenant) return;

        const role = this.state.auth.role;
        const inputSection = document.getElementById('payment-input-section');
        const successSection = document.getElementById('payment-success-section');

        // Reset sections
        if (inputSection) inputSection.style.display = 'block';
        if (successSection) successSection.style.display = 'none';

        document.getElementById('payment-tenant-id').value = tenant.id;
        document.getElementById('payment-tenant-name').value = tenant.name;
        document.getElementById('payment-type').value = isAdvance ? 'Advance' : 'Rent';
        document.getElementById('payment-amount').value = isAdvance ? '' : tenant.rent;
        document.getElementById('payment-amount').placeholder = isAdvance ? 'Enter Advance Amount' : '';

        // Default to UPI for tenants, keep current for managers
        if (role === 'tenant') {
            document.getElementById('payment-method').value = 'UPI';
        }

        // Refresh QR and Visibility
        this.updateQR();

        const title = document.querySelector('#payment-modal h2');
        if (title) title.innerText = isAdvance ? 'Advance Payment' : 'Record Payment';

        this.openModal('payment-modal');
    },

    updateQR() {
        const amount = document.getElementById('payment-amount').value || 0;
        const method = document.getElementById('payment-method').value;
        const upiId = this.state.settings.upiId || 's3paingust@upi';
        const name = encodeURIComponent(this.state.settings.pgName);
        const qrImg = document.getElementById('payment-qr');
        const upiSection = document.getElementById('upi-section');
        const upiIdDisplay = document.getElementById('upi-id');

        if (upiSection) {
            upiSection.style.display = method === 'UPI' ? 'block' : 'none';
        }

        if (upiIdDisplay) {
            upiIdDisplay.innerText = upiId;
        }

        if (qrImg && method === 'UPI') {
            if (this.state.settings.paymentQR) {
                // Use the custom uploaded QR code
                qrImg.src = this.state.settings.paymentQR;
            } else {
                // Generate a dynamic QR code based on UPI ID and amount
                const upiUrl = `upi://pay?pa=${upiId}&pn=${name}&am=${amount}&cu=INR`;
                qrImg.src = `https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${encodeURIComponent(upiUrl)}`;
            }
        }
    },

    handlePaymentSubmit(e) {
        e.preventDefault();
        const role = this.state.auth.role;
        const paymentData = {
            id: Date.now(),
            tenantId: parseInt(document.getElementById('payment-tenant-id').value),
            amount: parseInt(document.getElementById('payment-amount').value),
            type: document.getElementById('payment-type').value,
            method: document.getElementById('payment-method').value,
            date: new Date().toISOString()
        };

        this.state.payments.push(paymentData);
        this.saveData();

        if (role === 'tenant') {
            // Show success screen for all tenant payment methods
            document.getElementById('payment-input-section').style.display = 'none';
            document.getElementById('payment-success-section').style.display = 'block';
        } else {
            this.closeModal();
        }
    },

    shareReceipt() {
        const tenantId = parseInt(document.getElementById('payment-tenant-id').value);
        const tenant = this.state.tenants.find(t => t.id === tenantId);
        const amount = document.getElementById('payment-amount').value;
        const type = document.getElementById('payment-type').value;
        const method = document.getElementById('payment-method').value;
        const date = new Date().toLocaleDateString();

        const receiptText = `*Payment Receipt - ${this.state.settings.pgName}*\n\n` +
            `Tenant: ${tenant ? tenant.name : 'N/A'}\n` +
            `Amount: ₹${amount}\n` +
            `Type: ${type}\n` +
            `Date: ${date}\n` +
            `Status: Completed via ${method}\n\n` +
            `_Shared from S3 PAIN GUST App_`;

        // Share via Clipboard then notify
        navigator.clipboard.writeText(receiptText).then(() => {
            alert("Receipt copied to clipboard! You can now paste and share it with your manager on WhatsApp/SMS.");
        }).catch(err => {
            console.error('Sharing failed', err);
            alert("Receipt: \n\n" + receiptText);
        });
    },

    // --- Tenant Management ---
    openTenantModal(tenantId = null) {
        const modal = document.getElementById('tenant-modal');
        const title = document.getElementById('tenant-modal-title');
        const form = document.getElementById('tenant-form');
        const inputSection = document.getElementById('tenant-input-section');
        const successSection = document.getElementById('tenant-success-section');

        if (inputSection) inputSection.style.display = 'block';
        if (successSection) successSection.style.display = 'none';

        form.reset();
        this.populateRoomSelect();
        document.getElementById('tenant-id').value = tenantId || '';
        title.innerText = tenantId ? 'Edit Tenant' : 'Add Tenant';

        if (tenantId) {
            const tenant = this.state.tenants.find(t => t.id === tenantId);
            if (tenant) {
                document.getElementById('tenant-name').value = tenant.name;
                document.getElementById('tenant-phone').value = tenant.phone || '';
                document.getElementById('tenant-room-id').value = tenant.roomId;
                document.getElementById('tenant-bed').value = tenant.bedNumber || '';
                document.getElementById('tenant-rent').value = tenant.rent;
                document.getElementById('tenant-deposit').value = tenant.deposit || 0;
                document.getElementById('tenant-status').value = tenant.status || 'Active';
                document.getElementById('tenant-id-type').value = tenant.idType || 'Aadhaar';
                document.getElementById('tenant-id-number').value = tenant.idNumber || '';
            }
        }
        this.openModal('tenant-modal');
    },

    handleTenantSubmit(e) {
        e.preventDefault();
        const id = document.getElementById('tenant-id').value;
        const fileInput = document.getElementById('tenant-document');

        const joinedAt = id ? this.state.tenants.find(t => t.id === parseInt(id)).joinedAt : new Date().toISOString();
        const existingTenant = id ? this.state.tenants.find(t => t.id === parseInt(id)) : null;

        const tenantData = {
            id: id ? parseInt(id) : Date.now(),
            name: document.getElementById('tenant-name').value,
            phone: document.getElementById('tenant-phone').value,
            roomId: parseInt(document.getElementById('tenant-room-id').value),
            bedNumber: document.getElementById('tenant-bed').value,
            rent: parseInt(document.getElementById('tenant-rent').value),
            deposit: parseInt(document.getElementById('tenant-deposit').value),
            status: document.getElementById('tenant-status').value,
            idType: document.getElementById('tenant-id-type').value,
            idNumber: document.getElementById('tenant-id-number').value,
            username: existingTenant ? (existingTenant.username || null) : null,
            password: existingTenant ? (existingTenant.password || null) : null,
            joinedAt: joinedAt,
            idDocument: existingTenant ? (existingTenant.idDocument || null) : null
        };

        // Generate credentials for new tenants
        if (!id) {
            const cleanName = tenantData.name.toLowerCase().replace(/\s+/g, '');
            const last4 = tenantData.phone.slice(-4);
            tenantData.username = `${cleanName}${last4}`;
            tenantData.password = tenantData.phone;
        }

        const saveAndClose = () => {
            if (id) {
                const index = this.state.tenants.findIndex(t => t.id === parseInt(id));
                this.state.tenants[index] = tenantData;
                this.saveData();
                this.closeModal();
            } else {
                this.state.tenants.push(tenantData);
                this.saveData();

                // Show success screen with credentials
                document.getElementById('tenant-input-section').style.display = 'none';
                document.getElementById('tenant-success-section').style.display = 'block';
                document.getElementById('generated-username').innerText = tenantData.username;
                document.getElementById('generated-password').innerText = tenantData.password;
            }
            fileInput.value = ''; // Reset file input
            this.renderTenants();
        };

        if (fileInput.files.length > 0) {
            const reader = new FileReader();
            reader.onload = (event) => {
                tenantData.idDocument = event.target.result;
                saveAndClose();
            };
            reader.readAsDataURL(fileInput.files[0]);
        } else {
            saveAndClose();
        }
    },

    deleteTenant(id) {
        if (confirm("Are you sure you want to delete this tenant? This will permanently remove their records.")) {
            this.state.tenants = this.state.tenants.filter(t => t.id !== id);
            this.saveData();
        }
    },

    vacateTenant(id) {
        const tenant = this.state.tenants.find(t => t.id === id);
        if (!tenant) return;

        if (confirm(`Confirm check-out for ${tenant.name}? \n\nThis will free up the bed and room for new bookings.`)) {
            // In a full app, we'd archive. Here we remove to free the bed.
            this.state.tenants = this.state.tenants.filter(t => t.id !== id);
            this.saveData();
            alert(`${tenant.name} has checked out. Bed is now vacant.`);
            this.renderTenants(); // Re-render to reflect the change
        }
    },

    // --- Address Management ---
    renderAddressCard() {
        const container = document.getElementById('address-container');
        if (!container) return;

        const address = this.state.settings.address || { text: 'Not Set', link: '' };
        const role = this.state.auth.role;
        const isManager = role === 'manager';

        container.innerHTML = `
            <div class="card" style="border-left: 4px solid var(--primary); padding: 12px;">
                <div style="display: flex; justify-content: space-between; align-items: start;">
                    <div style="flex: 1;">
                        <span class="card-label" style="font-size: 0.75rem;">PG ADDRESS</span>
                        <div style="margin-top: 4px; font-size: 0.85rem; line-height: 1.3; color: var(--text-main);">
                            ${address.text}
                        </div>
                        ${address.link ? `<a href="${address.link}" target="_blank" style="display: inline-block; margin-top: 4px; font-size: 0.7rem; color: var(--primary); text-decoration: none; font-weight: 600;">View Map →</a>` : ''}
                    </div>
                    <div style="display: flex; flex-direction: column; gap: 6px; margin-left: 12px;">
                        <button onclick="app.shareAddress()" class="badge badge-success" style="border:none; cursor:pointer; display: flex; align-items: center; gap: 4px; padding: 4px 8px; font-size: 0.65rem;">
                            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"></circle><circle cx="6" cy="12" r="3"></circle><circle cx="18" cy="19" r="3"></circle><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"></line><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"></line></svg>
                            Share
                        </button>
                        ${isManager ? `
                        <button onclick="app.openAddressModal()" class="badge badge-warning" style="border:none; cursor:pointer; padding: 4px 8px; font-size: 0.65rem;">Edit</button>
                        ` : ''}
                    </div>
                </div>
            </div>
        `;
    },

    openAddressModal() {
        const address = this.state.settings.address || { text: '', link: '' };
        document.getElementById('setup-pg-address').value = address.text;
        document.getElementById('setup-pg-location').value = address.link;
        this.openModal('address-modal');
    },

    handleAddressSubmit(e) {
        e.preventDefault();
        this.state.settings.address = {
            text: document.getElementById('setup-pg-address').value,
            link: document.getElementById('setup-pg-location').value
        };
        this.saveData();
        this.closeModal();
    },

    shareAddress() {
        const address = this.state.settings.address || { text: 'Not Set', link: '' };
        const shareText = `PG Address: ${address.text} ${address.link ? `\nLocation: ${address.link}` : ''}`;

        if (navigator.share) {
            navigator.share({
                title: 'PG Address',
                text: shareText
            }).catch(console.error);
        } else {
            // Fallback: Copy to clipboard
            navigator.clipboard.writeText(shareText).then(() => {
                alert("Address copied to clipboard!");
            });
        }
    },

    // --- Payment Settings (Manager Only) ---
    openPaymentSettingsModal() {
        const upiField = document.getElementById('setup-upi-id');
        const qrPreview = document.getElementById('setup-qr-preview');
        const qrPreviewImg = document.getElementById('setup-qr-preview-img');

        if (upiField) upiField.value = this.state.settings.upiId || "";

        if (this.state.settings.paymentQR && qrPreview && qrPreviewImg) {
            qrPreview.style.display = 'block';
            qrPreviewImg.src = this.state.settings.paymentQR;
        } else if (qrPreview) {
            qrPreview.style.display = 'none';
        }

        this.openModal('payment-settings-modal');
    },

    handlePaymentSettingsSubmit(e) {
        e.preventDefault();
        const upiId = document.getElementById('setup-upi-id').value;
        const qrInput = document.getElementById('setup-payment-qr');
        const qrFile = qrInput ? qrInput.files[0] : null;

        this.state.settings.upiId = upiId;

        if (qrFile) {
            const reader = new FileReader();
            reader.onload = (event) => {
                this.state.settings.paymentQR = event.target.result;
                this.saveData();
                this.closeModal();
                alert("Payment settings saved successfully!");
            };
            reader.readAsDataURL(qrFile);
        } else {
            this.saveData();
            this.closeModal();
            alert("Payment settings saved successfully!");
        }
    },

    // --- Service Requests ---
    openRequestModal() {
        this.openModal('request-modal');
    },

    handleRequestSubmit(e) {
        e.preventDefault();
        const type = document.getElementById('request-type').value;
        const description = document.getElementById('request-description').value;
        const fileInput = document.getElementById('request-photo');

        if (!fileInput.files[0]) {
            alert("Please upload a photo as evidence.");
            return;
        }

        const reader = new FileReader();
        reader.onload = (event) => {
            const newRequest = {
                id: Date.now(),
                tenantId: this.state.auth.tenantId,
                type: type,
                description: description,
                photo: event.target.result,
                status: 'Pending',
                createdAt: new Date().toISOString()
            };

            this.state.requests.unshift(newRequest);
            this.saveData();
            this.closeModal();
            alert("Service request raised successfully!");
            this.renderRequests();
            fileInput.value = ''; // Reset
        };
        reader.readAsDataURL(fileInput.files[0]);
    },

    renderRequests() {
        const container = document.getElementById('requests-list');
        if (!container) return;

        const role = this.state.auth.role;
        let filteredRequests = this.state.requests;

        if (role === 'tenant') {
            filteredRequests = filteredRequests.filter(r => r.tenantId === this.state.auth.tenantId);
        }

        if (filteredRequests.length === 0) {
            container.innerHTML = '<p style="text-align: center; color: var(--text-dim); padding: 20px;">No requests found.</p>';
            return;
        }

        container.innerHTML = filteredRequests.map(r => {
            const tenant = this.state.tenants.find(t => t.id === r.tenantId);
            const date = new Date(r.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
            const statusClass = r.status.toLowerCase();

            return `
                <div class="list-item" style="flex-direction: column; align-items: start; gap: 6px; padding: 10px;">
                    <div style="display: flex; justify-content: space-between; width: 100%; align-items: center;">
                        <span class="badge badge-warning" style="font-size: 0.65rem;">${r.type}</span>
                        <span class="badge status-${statusClass}" style="font-size: 0.6rem;">${r.status}</span>
                    </div>
                    <div style="display: flex; gap: 10px; align-items: start; width: 100%;">
                        ${r.photo ? `<img src="${r.photo}" onclick="app.viewRequestPhoto(${r.id})" style="width: 40px; height: 40px; border-radius: 4px; object-fit: cover; cursor: pointer;">` : ''}
                        <div style="flex: 1;">
                            <div style="font-size: 0.8rem; color: var(--text-main); margin-bottom: 2px; line-height: 1.2;">${r.description}</div>
                            <div style="font-size: 0.65rem; color: var(--text-dim);">
                                ${tenant ? tenant.name : 'Unknown'} • ${date}
                            </div>
                        </div>
                    </div>
                    ${role === 'manager' && r.status !== 'Completed' ? `
                    <div style="display: flex; gap: 8px; margin-top: 4px; width: 100%;">
                        ${r.status === 'Pending' ? `
                            <button onclick="app.updateRequestStatus(${r.id}, 'Ongoing')" class="primary-btn" style="padding: 4px 12px; font-size: 0.7rem; border-radius: 4px;">Start</button>
                        ` : ''}
                        <button onclick="app.updateRequestStatus(${r.id}, 'Completed')" class="badge-success" style="border:none; cursor:pointer; padding: 4px 12px; font-size: 0.7rem; border-radius: 4px; color: white;">Complete</button>
                    </div>
                    ` : ''}
                </div>
            `;
        }).join('');
    },

    viewRequestPhoto(id) {
        const req = this.state.requests.find(r => r.id === id);
        if (req && req.photo) {
            document.getElementById('view-request-img').src = req.photo;
            document.getElementById('view-request-desc').innerText = req.description;
            this.openModal('request-photo-modal');
        }
    },

    updateRequestStatus(requestId, newStatus) {
        const index = this.state.requests.findIndex(r => r.id === requestId);
        if (index !== -1) {
            this.state.requests[index].status = newStatus;
            this.saveData();
            this.renderRequests();
        }
    },

    // --- Booking Management ---
    openBookingModal(bookingId = null, roomId = null, bedNumber = null) {
        const form = document.getElementById('booking-form');
        form.reset();

        // Populate rooms for booking
        const roomSelect = document.getElementById('booking-room-id');
        roomSelect.innerHTML = '<option value="">Select Room</option>' +
            this.state.rooms.map(r => `<option value="${r.id}">${r.name} (${r.block})</option>`).join('');

        document.getElementById('booking-id').value = bookingId || '';
        document.getElementById('booking-modal-title').innerText = bookingId ? 'Edit Booking' : 'New Booking';

        if (bookingId) {
            const b = this.state.bookings.find(x => x.id === bookingId);
            if (b) {
                document.getElementById('booking-name').value = b.name;
                document.getElementById('booking-phone').value = b.phone;
                document.getElementById('booking-room-id').value = b.roomId;
                this.updateBookingBeds();
                document.getElementById('booking-bed-number').value = b.bedNumber;
                document.getElementById('booking-joining').value = b.joiningDate;
                document.getElementById('booking-date').value = b.bookingDate;
                document.getElementById('booking-amount').value = b.amount;
                document.getElementById('booking-email').value = b.email || '';
                document.getElementById('booking-note').value = b.note || '';
            }
        } else {
            document.getElementById('booking-date').value = new Date().toISOString().split('T')[0];
            if (roomId) {
                document.getElementById('booking-room-id').value = roomId;
                this.updateBookingBeds();
                if (bedNumber) {
                    document.getElementById('booking-bed-number').value = bedNumber;
                }
            }
        }

        this.openModal('booking-modal');
    },

    updateBookingBeds() {
        const roomId = parseInt(document.getElementById('booking-room-id').value);
        const bedSelect = document.getElementById('booking-bed-number');
        if (!roomId) {
            bedSelect.innerHTML = '<option value="">Select Room First</option>';
            return;
        }

        const room = this.state.rooms.find(r => r.id === roomId);
        let options = '';
        for (let i = 1; i <= room.beds; i++) {
            const occupant = this.state.tenants.find(t => t.roomId === roomId && t.bedNumber == i);
            const booking = this.state.bookings.find(b => b.roomId === roomId && b.bedNumber == i && b.id != document.getElementById('booking-id').value);

            let status = 'Available';
            if (occupant) status = occupant.status === 'Notice' ? 'Notice' : 'Occupied';
            else if (booking) status = 'Booked';

            options += `<option value="${i}" ${status !== 'Available' ? 'disabled' : ''}>Bed ${i} (${status})</option>`;
        }
        bedSelect.innerHTML = options;
    },

    handleBookingSubmit(e) {
        e.preventDefault();
        const id = document.getElementById('booking-id').value;
        const bookingData = {
            id: id ? parseInt(id) : Date.now(),
            name: document.getElementById('booking-name').value,
            phone: document.getElementById('booking-phone').value,
            roomId: parseInt(document.getElementById('booking-room-id').value),
            bedNumber: document.getElementById('booking-bed-number').value,
            joiningDate: document.getElementById('booking-joining').value,
            bookingDate: document.getElementById('booking-date').value,
            amount: parseInt(document.getElementById('booking-amount').value),
            email: document.getElementById('booking-email').value,
            note: document.getElementById('booking-note').value
        };

        if (id) {
            const idx = this.state.bookings.findIndex(b => b.id === parseInt(id));
            this.state.bookings[idx] = bookingData;
        } else {
            this.state.bookings.push(bookingData);
        }

        this.saveData();
        this.closeModal();
        this.renderBookings();
    },

    deleteBooking(id) {
        if (confirm("Cancel this booking?")) {
            this.state.bookings = this.state.bookings.filter(b => b.id !== id);
            this.saveData();
            this.renderBookings();
        }
    },

    checkInBooking(id) {
        const booking = this.state.bookings.find(b => b.id === id);
        if (!booking) return;

        if (confirm(`Check-in ${booking.name}? This will create a new Tenant record.`)) {
            const room = this.state.rooms.find(r => r.id === booking.roomId);
            const tenantData = {
                id: Date.now(),
                name: booking.name,
                phone: booking.phone,
                roomId: booking.roomId,
                bedNumber: booking.bedNumber,
                rent: 10000, // Default rent, can be edited later
                deposit: booking.amount,
                status: 'Active',
                joinedAt: new Date().toISOString(),
                username: booking.name.toLowerCase().replace(/\s+/g, '') + booking.phone.slice(-4),
                password: booking.phone
            };

            this.state.tenants.push(tenantData);
            this.state.bookings = this.state.bookings.filter(b => b.id !== id);
            this.saveData();
            this.renderTenants();
            this.renderBookings();
            alert(`Check-in complete! ${booking.name} is now a tenant.`);
        }
    },

    renderBookings() {
        const container = document.getElementById('booking-list');
        if (!container) return;

        const query = (document.getElementById('booking-search')?.value || "").toLowerCase();
        const filteredBookings = this.state.bookings.filter(b =>
            b.name.toLowerCase().includes(query) ||
            b.phone.includes(query)
        );

        if (filteredBookings.length === 0) {
            container.innerHTML = `<div class="card"><div style="text-align: center; padding: 20px; color: var(--text-dim);">No bookings found.</div></div>`;
            return;
        }

        container.innerHTML = filteredBookings.map(b => {
            const room = this.state.rooms.find(r => r.id === b.roomId);
            return `
            <div class="booking-card">
                <div class="booking-header">
                    <span class="booking-name">${b.name}</span>
                    <span class="booking-date">
                        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                            <rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect>
                            <line x1="16" y1="2" x2="16" y2="6"></line>
                            <line x1="8" y1="2" x2="8" y2="6"></line>
                            <line x1="3" y1="10" x2="21" y2="10"></line>
                        </svg>
                        ${b.bookingDate.split('-').reverse().join('-')}
                    </span>
                </div>
                <div class="booking-info">${b.phone} | ${room ? `${room.name} (Bed ${b.bedNumber})` : 'No Room Assigned'}</div>
                <div class="booking-joining">Joining on ${b.joiningDate.split('-').reverse().join('-')}</div>
                ${b.note ? `<div class="booking-note">${b.note}</div>` : ''}
                <div class="booking-amount">Rs.${b.amount.toFixed(2)}</div>
                <div class="booking-actions">
                    <button class="booking-action-btn" title="Edit" onclick="app.openBookingModal(${b.id})">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
                    </button>
                    <button class="booking-action-btn" title="Check-in" onclick="app.checkInBooking(${b.id})">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"></path><polyline points="10 17 15 12 10 7"></polyline><line x1="15" y1="12" x2="3" y2="12"></line></svg>
                    </button>
                    <button class="booking-action-btn" title="Delete" onclick="app.deleteBooking(${b.id})">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path><line x1="10" y1="11" x2="10" y2="17"></line><line x1="14" y1="11" x2="14" y2="17"></line></svg>
                    </button>
                </div>
            </div>
        `;
        }).join('');
    },

    filterBookings() {
        this.renderBookings();
    }
};

window.app = app;
window.onload = () => app.init();
