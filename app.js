// CHAS Claim Portal - State & Interactivity Engine
// Implements simulated Power Fx variables, OCR scans, and dashboard analytics

// 1. Core State variables
let currentRole = "user"; // "user" or "admin"
let currentNav = "dashboard"; // "dashboard" or "claims-list"
let selectedClinicCode = "GP003"; // Default Jurong East
let currentClaim = null; // Currently editing/creating claim
let currentStep = 1;
let apiLatency = 150;
let isOffline = false;
let offlineQueue = [];
let DEFAULT_MOH_POLICY_RATES = [];
let activeImportFile = null;
let recognition = null;


// 2. Initialize Application on Load
window.addEventListener("DOMContentLoaded", () => {
    populateClinicSelector();
    setupOcrSimulationButtons();
    
    // Initialize app sidebar collapse state
    const sidebar = document.getElementById("appSidebar");
    if (sidebar) {
        const isCollapsed = localStorage.getItem("app_sidebar_collapsed") === "true";
        if (isCollapsed) {
            sidebar.classList.add("collapsed");
        } else {
            sidebar.classList.remove("collapsed");
        }
    }
    
    setRole("user");
    refreshClinicDashboard();
    refreshAdminDashboard();
    renderNotifications();
    
    // Seed default policy rates copy
    if (typeof MOH_POLICY_RATES !== 'undefined') {
        DEFAULT_MOH_POLICY_RATES = JSON.parse(JSON.stringify(MOH_POLICY_RATES));
    }
    
    // Render initial tables/logs
    renderPolicyRatesTable();
    renderFlowLogs();
    loadOfflineQueueFromStorage();
    
    // Global keyboard listeners for command palette and escaping overlays
    document.addEventListener("keydown", (e) => {
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
            e.preventDefault();
            toggleCommandPalette();
        }
        if (e.key === 'Escape') {
            // Close active dropdowns and overlays
            const notificationDropdown = document.getElementById("notificationDropdown");
            if (notificationDropdown) notificationDropdown.classList.remove("active");
            
            const commandPalette = document.getElementById("commandPalette");
            if (commandPalette) commandPalette.style.display = "none";
            
            const excelImportWizard = document.getElementById("excelImportWizard");
            if (excelImportWizard) excelImportWizard.style.display = "none";
            
            const circularSelector = document.getElementById("circularSelector");
            if (circularSelector) circularSelector.style.display = "none";
            
            const profileDropdown = document.getElementById("profileDropdown");
            if (profileDropdown) profileDropdown.classList.remove("active");
            
            const speechPanel = document.getElementById("speechDictationPanel");
            if (speechPanel && speechPanel.style.display === "block") {
                toggleSpeechDictation();
            }
        }
    });

    // Close notification dropdown when clicking outside
    document.addEventListener("click", (e) => {
        const dropdown = document.getElementById("notificationDropdown");
        const container = document.getElementById("notificationContainer");
        if (dropdown && container && dropdown.classList.contains("active") && !container.contains(e.target)) {
            dropdown.classList.remove("active");
        }
    });
});

// Device Simulation switcher
function setDevice(device) {
    const frame = document.getElementById("canvasAppFrame");
    const buttons = document.querySelectorAll(".device-btn");
    
    if (!frame) return;
    
    frame.classList.remove("tablet", "mobile");
    buttons.forEach(b => b.classList.remove("active"));
    
    if (device === "tablet") {
        frame.classList.add("tablet");
        const btn = document.getElementById("devBtnTablet");
        if (btn) btn.classList.add("active");
    } else if (device === "mobile") {
        frame.classList.add("mobile");
        const btn = document.getElementById("devBtnMobile");
        if (btn) btn.classList.add("active");
    } else {
        const btn = document.getElementById("devBtnDesktop");
        if (btn) btn.classList.add("active");
    }
}

// Role Switcher
function setRole(role) {
    currentRole = role;
    
    // Select active role buttons across DOM
    document.querySelectorAll("#roleUserBtn").forEach(btn => btn.classList.add("active"));
    document.querySelectorAll("#roleAdminBtn").forEach(btn => btn.classList.remove("active"));
    
    if (role === "admin") {
        document.querySelectorAll("#roleUserBtn").forEach(btn => btn.classList.remove("active"));
        document.querySelectorAll("#roleAdminBtn").forEach(btn => btn.classList.add("active"));
    }
    
    const avatar = document.getElementById("portalAvatar");
    const nameLabel = document.getElementById("portalProfileName");
    const subLabel = document.getElementById("portalClinicCodeText");
    const dropName = document.getElementById("dropName");
    const dropCode = document.getElementById("dropCode");
    
    if (role === "user") {
        if (avatar) {
            avatar.textContent = "CS";
            avatar.style.backgroundColor = "var(--primary)";
        }
        if (nameLabel) nameLabel.textContent = "Clinic Frontdesk";
        const clinicObj = CLINICS.find(c => c.code === selectedClinicCode);
        if (subLabel) subLabel.textContent = clinicObj.code;
        if (dropName) dropName.textContent = clinicObj.name;
        if (dropCode) dropCode.textContent = `Clinic Code: ${clinicObj.code}`;
        
        // Hide claims and list for user unless selected, default to Home Tab
        const activeTab = document.querySelector(".sidebar-nav-tab.active");
        if (activeTab && activeTab.id === "tabHome") {
            switchPortalTab('home');
        } else if (activeTab && activeTab.id === "tabClaims") {
            document.getElementById("userView").style.display = "block";
            document.getElementById("adminView").style.display = "none";
        }
    } else {
        if (avatar) {
            avatar.textContent = "HQ";
            avatar.style.backgroundColor = "var(--secondary)";
        }
        if (nameLabel) nameLabel.textContent = "MOH HQ Admin";
        if (subLabel) subLabel.textContent = "HQ";
        if (dropName) dropName.textContent = "MOH HQ";
        if (dropCode) dropCode.textContent = "Role: HQ Administrator";
        
        // HQ Admin Home Dashboard shows HQ Admin View inside pageClaims
        switchPortalTab('home');
    }
}

// Sidebar View Navigation
function switchNav(nav) {
    currentNav = nav;
    const navDashboard = document.getElementById("navDashboard");
    const navClaims = document.getElementById("navClaims");
    const claimsListView = document.getElementById("claimsListView");
    const userView = document.getElementById("userView");
    const adminView = document.getElementById("adminView");
    
    if (navDashboard) navDashboard.classList.remove("active");
    if (navClaims) navClaims.classList.remove("active");
    if (claimsListView) claimsListView.style.display = "none";
    
    // Hide standard views when showing claims database
    if (nav === "dashboard") {
        if (navDashboard) navDashboard.classList.add("active");
        if (currentRole === "user") {
            if (userView) userView.style.display = "block";
        } else {
            if (adminView) adminView.style.display = "block";
        }
    } else if (nav === "claims-list") {
        if (navClaims) navClaims.classList.add("active");
        if (userView) userView.style.display = "none";
        if (adminView) adminView.style.display = "none";
        if (claimsListView) claimsListView.style.display = "block";
        renderGlobalClaimsTable();
    }
}

// Clinic Account Dropdown Populater (130 Clinics)
function populateClinicSelector() {
    const select = document.getElementById("clinicSelect");
    select.innerHTML = "";
    
    // Populate dropdown sorted alphabetically
    const sortedClinics = [...CLINICS].sort((a,b) => a.name.localeCompare(b.name));
    
    sortedClinics.forEach(c => {
        const opt = document.createElement("option");
        opt.value = c.code;
        opt.textContent = `${c.code} - ${c.name}`;
        if (c.code === selectedClinicCode) opt.selected = true;
        select.appendChild(opt);
    });
}

function onClinicChange(code) {
    selectedClinicCode = code;
    const clinicObj = CLINICS.find(c => c.code === selectedClinicCode);
    
    // Update headers if elements exist
    const clinicTitleEl = document.getElementById("clinicTitle");
    const clinicCodeTextEl = document.getElementById("clinicCodeText");
    if (clinicTitleEl) clinicTitleEl.textContent = clinicObj.name;
    if (clinicCodeTextEl) clinicCodeTextEl.textContent = clinicObj.code;
    
    // Update welcome banner on home page
    const welcomeName = document.getElementById("welcomeClinicName");
    const welcomeCode = document.getElementById("welcomeClinicCode");
    const welcomeRegion = document.getElementById("welcomeClinicRegion");
    if (welcomeName) welcomeName.textContent = clinicObj.name;
    if (welcomeCode) welcomeCode.textContent = clinicObj.code;
    if (welcomeRegion) welcomeRegion.textContent = clinicObj.region || "West";
    
    if (currentRole === "user") {
        const subLabel = document.getElementById("portalClinicCodeText");
        const dropName = document.getElementById("dropName");
        const dropCode = document.getElementById("dropCode");
        if (subLabel) subLabel.textContent = clinicObj.code;
        if (dropName) dropName.textContent = clinicObj.name;
        if (dropCode) dropCode.textContent = `Clinic Code: ${clinicObj.code}`;
    }
    
    refreshClinicDashboard();
}

// Seed OCR Simulation buttons
function setupOcrSimulationButtons() {
    const container = document.getElementById("patientScanButtons");
    container.innerHTML = "";
    
    PATIENTS.forEach(p => {
        const btn = document.createElement("button");
        btn.className = "btn btn-secondary";
        btn.style.fontSize = "11px";
        btn.style.padding = "5px 10px";
        btn.textContent = `${p.name} (${p.cardType})`;
        btn.onclick = () => simulateOcrScan(p.nric);
        container.appendChild(btn);
    });
}

// Clinic Dashboard Metrics calculation
function refreshClinicDashboard() {
    // Filter claims for active clinic
    const clinicClaims = HISTORICAL_CLAIMS.filter(c => c.clinicCode === selectedClinicCode);
    
    // Recalc metrics
    const claimCount = clinicClaims.length;
    const totalSubsidies = clinicClaims.reduce((sum, c) => sum + (c.submissionStatus === "Flagged/Error" ? 0 : c.subsidyApplied), 0);
    const reimbursedCount = clinicClaims.filter(c => c.submissionStatus === "Reimbursed").length;
    const flaggedCount = clinicClaims.filter(c => c.submissionStatus === "Flagged/Error").length;
    
    // Update UI if elements exist
    const valClaimCount = document.getElementById("valClinicClaimCount");
    const valSubsidyAmount = document.getElementById("valClinicSubsidyAmount");
    const valReimbursedCount = document.getElementById("valClinicReimbursedCount");
    const valFlaggedCount = document.getElementById("valClinicFlaggedCount");
    if (valClaimCount) valClaimCount.textContent = claimCount;
    if (valSubsidyAmount) valSubsidyAmount.textContent = "$" + totalSubsidies.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2});
    if (valReimbursedCount) valReimbursedCount.textContent = reimbursedCount;
    if (valFlaggedCount) valFlaggedCount.textContent = flaggedCount;
    
    // Update Home page widgets if they exist
    const quickValClaims = document.getElementById("quickValClaims");
    const quickValSubsidies = document.getElementById("quickValSubsidies");
    const quickValReimbursed = document.getElementById("quickValReimbursed");
    const quickValFlagged = document.getElementById("quickValFlagged");
    if (quickValClaims) quickValClaims.textContent = claimCount;
    if (quickValSubsidies) quickValSubsidies.textContent = "$" + totalSubsidies.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2});
    if (quickValReimbursed) quickValReimbursed.textContent = reimbursedCount;
    if (quickValFlagged) quickValFlagged.textContent = flaggedCount;

    // Update welcome banner clinic info
    const clinicObj = CLINICS.find(c => c.code === selectedClinicCode);
    if (clinicObj) {
        const welcomeName = document.getElementById("welcomeClinicName");
        const welcomeCode = document.getElementById("welcomeClinicCode");
        const welcomeRegion = document.getElementById("welcomeClinicRegion");
        if (welcomeName) welcomeName.textContent = clinicObj.name;
        if (welcomeCode) welcomeCode.textContent = clinicObj.code;
        if (welcomeRegion) welcomeRegion.textContent = clinicObj.region || "West";
    }
    
    // Populate Recent Claims Table
    const tableBody = document.getElementById("clinicClaimsTableBody");
    tableBody.innerHTML = "";
    
    // Show top 5 recent claims
    const recentClaims = clinicClaims.slice(0, 8);
    
    if (recentClaims.length === 0) {
        tableBody.innerHTML = `<tr><td colspan="9" style="text-align:center; color:var(--text-muted);">No recent claims logged in Dataverse.</td></tr>`;
        return;
    }
    
    recentClaims.forEach(c => {
        const tr = document.createElement("tr");
        tr.innerHTML = `
            <td style="text-align: center;"><input type="checkbox" class="claim-checkbox clinic-claim-checkbox" data-id="${c.claimID}" onchange="updateBatchBanner()"></td>
            <td><strong>${c.claimID}</strong></td>
            <td>${c.patientName} <br><small style="color:var(--text-muted);">${c.patientNRIC}</small></td>
            <td>${c.visitDate}</td>
            <td>${c.visitType}</td>
            <td style="color:var(--accent-green); font-weight:600;">$${c.subsidyApplied.toFixed(2)}</td>
            <td>$${c.patientPaid.toFixed(2)}</td>
            <td><span class="badge ${getStatusClass(c.submissionStatus)}">${c.submissionStatus}</span></td>
            <td>
                <button class="btn btn-secondary" style="font-size:11px; padding:4px 8px;" onclick="loadExistingClaim('${c.claimID}')">
                    Open Flow
                </button>
            </td>
        `;
        tableBody.appendChild(tr);
    });
}

function getStatusClass(status) {
    switch (status) {
        case "Draft": return "status-draft";
        case "Pending Submission": return "status-pending";
        case "Submitted": return "status-submitted";
        case "Approved": return "status-approved";
        case "Flagged/Error": return "status-flagged";
        case "Reimbursed": return "status-reimbursed";
        default: return "badge-gray";
    }
}

// Initiates dynamic Workflow Form for a new claim
function initiateNewClaim() {
    // Generate new claim state object (Simulated Dataverse record initialization)
    const nextIdNum = HISTORICAL_CLAIMS.length + 1;
    currentClaim = {
        claimID: `CLM-${String(nextIdNum).padStart(5, '0')}`,
        clinicCode: selectedClinicCode,
        clinicName: CLINICS.find(c => c.code === selectedClinicCode).name,
        patientNRIC: "",
        patientName: "",
        patientCardType: "",
        visitDate: new Date().toISOString().split('T')[0],
        visitType: "",
        totalFee: 0,
        subsidyApplied: 0,
        patientPaid: 0,
        currentStep: 1,
        submissionStatus: "Draft",
        txID: "",
        auditScore: 0.0,
        auditFlags: ""
    };
    
    currentStep = 1;
    
    // Clear forms
    document.getElementById("nricInput").value = "";
    document.getElementById("nameInput").value = "";
    document.getElementById("cardTypeInput").value = "None";
    document.getElementById("balanceInput").value = "";
    document.getElementById("visitTypeSelect").value = "";
    document.getElementById("feeConsultation").value = "0.00";
    document.getElementById("feeTreatment").value = "0.00";
    document.getElementById("feeGross").value = "$0.00";
    document.getElementById("feeSubsidy").value = "-$0.00";
    document.getElementById("feePatientPaid").value = "$0.00";
    document.getElementById("btnNext1").disabled = true;
    document.getElementById("btnNext2").disabled = true;
    
    // Visual Cards reset
    const cardPreview = document.getElementById("chasCardPreview");
    cardPreview.className = "chas-card-preview empty";
    cardPreview.innerHTML = `<span>No Card Scanned</span>`;
    
    const ocrStatus = document.getElementById("step1AiStatus");
    ocrStatus.style.display = "none";
    
    // Toggle subviews
    const dashboardSubView = document.getElementById("clinicDashboardSubView");
    if (dashboardSubView) dashboardSubView.style.display = "none";
    document.getElementById("workflowSubView").style.display = "block";
    
    renderStep(1);
}

// Load existing claim into workflow to view progress steps
function loadExistingClaim(claimID) {
    const claim = HISTORICAL_CLAIMS.find(c => c.claimID === claimID);
    if (!claim) return;
    
    currentClaim = { ...claim };
    currentStep = claim.currentStep;
    
    // Fill step 1 form
    document.getElementById("nricInput").value = currentClaim.patientNRIC;
    document.getElementById("nameInput").value = currentClaim.patientName;
    document.getElementById("cardTypeInput").value = currentClaim.patientCardType;
    
    const patientObj = PATIENTS.find(p => p.nric === currentClaim.patientNRIC);
    if (patientObj) {
        document.getElementById("balanceInput").value = "$" + patientObj.remainingBalance.toFixed(2);
        updateChasCardPreview(patientObj);
    }
    
    // Fill step 2 & 3 forms
    document.getElementById("visitTypeSelect").value = currentClaim.visitType;
    
    // split fees
    const grossVal = currentClaim.totalFee;
    document.getElementById("feeGross").value = "$" + grossVal.toFixed(2);
    document.getElementById("feeSubsidy").value = "-$" + currentClaim.subsidyApplied.toFixed(2);
    document.getElementById("feePatientPaid").value = "$" + currentClaim.patientPaid.toFixed(2);
    
    // Distribute into arbitrary elements
    document.getElementById("feeConsultation").value = (grossVal * 0.3).toFixed(2);
    document.getElementById("feeTreatment").value = (grossVal * 0.7).toFixed(2);
    
    // Configure buttons
    document.getElementById("btnNext1").disabled = false;
    document.getElementById("btnNext2").disabled = false;
    
    // Toggle views
    const dashboardSubView = document.getElementById("clinicDashboardSubView");
    if (dashboardSubView) dashboardSubView.style.display = "none";
    document.getElementById("workflowSubView").style.display = "block";
    
    renderStep(currentStep);
}

function exitWorkflow() {
    document.getElementById("workflowSubView").style.display = "none";
    currentClaim = null;
    currentStep = 1;
    switchPortalTab('home');
}

// Step Navigation State Machine
function jumpToStep(step) {
    // Only allow jumping up to the claim's logged step (compliance constraint)
    if (currentClaim && step <= currentClaim.currentStep + 1) {
        currentStep = step;
        renderStep(step);
    } else {
        alert("Steps must be executed sequentially. Complete previous steps to unlock.");
    }
}

function nextStep(step) {
    if (currentClaim) {
        // Save current variables into mock claim state
        if (currentStep === 1) {
            currentClaim.patientNRIC = document.getElementById("nricInput").value;
            currentClaim.patientName = document.getElementById("nameInput").value;
            currentClaim.patientCardType = document.getElementById("cardTypeInput").value;
        } else if (currentStep === 2) {
            currentClaim.visitType = document.getElementById("visitTypeSelect").value;
        } else if (currentStep === 3) {
            const consFee = parseFloat(document.getElementById("feeConsultation").value) || 0;
            const treatFee = parseFloat(document.getElementById("feeTreatment").value) || 0;
            currentClaim.totalFee = consFee + treatFee;
            currentClaim.subsidyApplied = parseFloat(document.getElementById("feeSubsidy").value.replace(/[-\$]/g, '')) || 0;
            currentClaim.patientPaid = parseFloat(document.getElementById("feePatientPaid").value.replace('$', '')) || 0;
        }
        
        // Advance progress
        if (step > currentClaim.currentStep) {
            currentClaim.currentStep = Math.min(8, step);
            // Write update to local claims array simulating patching a row in Dataverse
            const idx = HISTORICAL_CLAIMS.findIndex(c => c.claimID === currentClaim.claimID);
            if (idx >= 0) {
                HISTORICAL_CLAIMS[idx] = { ...currentClaim };
            } else {
                HISTORICAL_CLAIMS.push({ ...currentClaim });
            }
        }
    }
    
    currentStep = step;
    renderStep(step);
}

function prevStep(step) {
    currentStep = step;
    renderStep(step);
}

// Step visual render updates
function renderStep(step) {
    // 1. Toggle panels
    const panels = document.querySelectorAll(".panel");
    panels.forEach(p => p.classList.remove("active"));
    
    const targetPanel = document.getElementById(`panel${step === 6 ? 5 : step}`);
    if (targetPanel) targetPanel.classList.add("active");
    
    // 2. Update Progress Stepper UI
    const nodes = document.querySelectorAll(".step-node");
    nodes.forEach(n => {
        n.classList.remove("active", "completed");
        const nodeStep = parseInt(n.id.replace("node", ""));
        
        if (nodeStep < step) {
            n.classList.add("completed");
            n.querySelector(".step-circle").textContent = "✓";
        } else if (nodeStep === step) {
            n.classList.add("active");
            n.querySelector(".step-circle").textContent = String(nodeStep);
        } else {
            n.querySelector(".step-circle").textContent = String(nodeStep);
        }
    });
    
    // Stepper Line Fill percentage
    const fillPercent = ((step - 1) / 7) * 100;
    const stepperLineFill = document.getElementById("stepperLineFill");
    if (stepperLineFill) {
        stepperLineFill.style.width = `${fillPercent}%`;
    }
    
    // Update active step title display text
    const activeStepTitleDisplay = document.getElementById("activeStepTitleDisplay");
    if (activeStepTitleDisplay) {
        const stepTitles = {
            1: "Step 1: Patient Visit & Eligibility Verification",
            2: "Step 2: Consultation & Treatment Recording",
            3: "Step 3: Billing & Subsidy Deductions",
            4: "Step 4: Claim Preparation & Pre-Audit Check",
            5: "Step 5: Claim Submission to MOH",
            6: "Step 6: MOH Automated Claim Audit & Approval",
            7: "Step 7: Reimbursement Settlement & Reconciliation",
            8: "Step 8: Compliance Auditing & Record Archival"
        };
        activeStepTitleDisplay.textContent = stepTitles[step] || `Step ${step}`;
    }
    
    // 3. Step Specific Custom Logic Hooks
    if (step === 4) {
        runPreAuditCheck();
    } else if (step === 5 || step === 6) {
        setupSubmissionStepView();
    } else if (step === 7) {
        setupReimbursementStepView();
    }
}

// STEP 1: OCR Card scanning simulation
function triggerCardScan() {
    const selector = document.getElementById("cardSelector");
    selector.style.display = selector.style.display === "none" ? "block" : "none";
}

function simulateOcrScan(nric) {
    const ocrStatus = document.getElementById("step1AiStatus");
    const ocrTitle = document.getElementById("step1AiTitle");
    const ocrText = document.getElementById("step1AiText");
    
    document.getElementById("cardSelector").style.display = "none";
    ocrStatus.style.display = "flex";
    ocrStatus.className = "ai-audit-box scanning";
    
    ocrTitle.textContent = "AI OCR Card Reader running...";
    ocrText.textContent = "Uploading image and extracting demographic parameters via Cloud API...";
    
    setTimeout(() => {
        const patient = PATIENTS.find(p => p.nric === nric);
        if (patient) {
            document.getElementById("nricInput").value = patient.nric;
            document.getElementById("nameInput").value = patient.name;
            document.getElementById("cardTypeInput").value = patient.cardType;
            document.getElementById("balanceInput").value = "$" + patient.remainingBalance.toFixed(2);
            
            // Render card preview
            updateChasCardPreview(patient);
            
            ocrStatus.className = "ai-audit-box pass";
            ocrTitle.textContent = "OCR extraction completed successfully";
            ocrText.innerHTML = `<strong>Extracted Details:</strong> NRIC: ${patient.nric} | Name: ${patient.name} | Card: ${patient.cardType} <br><small>Confidence: 99.4% &bull; Validated against national registry</small>`;
            
            document.getElementById("btnNext1").disabled = false;
        }
    }, 1500);
}

function onNricInput(val) {
    if (val.length >= 9) {
        // Trigger manual lookup simulation
        const patient = PATIENTS.find(p => p.nric.toUpperCase() === val.toUpperCase());
        if (patient) {
            document.getElementById("nameInput").value = patient.name;
            document.getElementById("cardTypeInput").value = patient.cardType;
            document.getElementById("balanceInput").value = "$" + patient.remainingBalance.toFixed(2);
            updateChasCardPreview(patient);
            document.getElementById("btnNext1").disabled = false;
        } else {
            document.getElementById("nameInput").value = "Manual Input Patient";
            document.getElementById("cardTypeInput").value = "Blue";
            document.getElementById("balanceInput").value = "$500.00";
            document.getElementById("btnNext1").disabled = false;
        }
    } else {
        document.getElementById("btnNext1").disabled = true;
    }
}

function updateChasCardPreview(patient) {
    const preview = document.getElementById("chasCardPreview");
    let cardClass = "blue";
    if (patient.cardType.includes("Orange")) cardClass = "orange";
    if (patient.cardType.includes("Green")) cardClass = "green";
    if (patient.cardType.includes("Pioneer")) cardClass = "pg";
    if (patient.cardType.includes("Merdeka")) cardClass = "mg";
    
    preview.className = `chas-card-preview ${cardClass}`;
    preview.innerHTML = `
        <div class="card-gov-text">Republic of Singapore MOH</div>
        <div class="card-nric">${patient.nric}</div>
        <div style="display:flex; justify-content:space-between; align-items:flex-end;">
            <div class="card-name">${patient.name}</div>
            <div class="card-type-label">${patient.cardType.split(" ")[0]}</div>
        </div>
    `;
}

// STEP 2 & 3: Subsidy Auto-calculations simulating Power Fx formulas
function calculateSubsidy() {
    const visitType = document.getElementById("visitTypeSelect").value;
    const consFee = parseFloat(document.getElementById("feeConsultation").value) || 0;
    const treatFee = parseFloat(document.getElementById("feeTreatment").value) || 0;
    const cardType = document.getElementById("cardTypeInput").value;
    
    // Unlock Next Button for step 2 if visit type selected
    if (visitType) {
        document.getElementById("btnNext2").disabled = false;
    }
    
    const grossBill = consFee + treatFee;
    document.getElementById("feeGross").value = "$" + grossBill.toFixed(2);
    
    // Query Patient remaining limit
    const nric = document.getElementById("nricInput").value;
    const patientObj = PATIENTS.find(p => p.nric === nric);
    const balance = patientObj ? patientObj.remainingBalance : 500.00;
    
    // 1. Subsidy Table rules matching guidelines (dynamic Dataverse lookups)
    const rateRecord = MOH_POLICY_RATES.find(r => r.cardType === cardType && r.visitType === visitType);
    const standardSubsidyRate = rateRecord ? rateRecord.maxSubsidyLimit : 0;
    
    // 2. Power Fx Math logic: Applied = Min(GrossBill, StandardSubsidyRate, RemainingBalance)
    const appliedSubsidy = Math.min(grossBill, standardSubsidyRate, balance);
    const coPay = Math.max(0, grossBill - appliedSubsidy);
    
    document.getElementById("feeSubsidy").value = "-$" + appliedSubsidy.toFixed(2);
    document.getElementById("feePatientPaid").value = "$" + coPay.toFixed(2);
    
    // Display Power Fx source code formula for explanation
    const formulaLbl = document.getElementById("powerFxFormulaLabel");
    if (appliedSubsidy === balance && balance < standardSubsidyRate) {
        formulaLbl.innerHTML = `<strong>Power Fx Applied (CAP REACHED):</strong><br><code>Min(${grossBill.toFixed(2)}, Rate: ${standardSubsidyRate.toFixed(2)}, Balance: ${balance.toFixed(2)}) = $${appliedSubsidy.toFixed(2)}</code>`;
        formulaLbl.style.color = "var(--accent-orange)";
    } else {
        formulaLbl.innerHTML = `<strong>Power Fx Applied:</strong><br><code>Min(Gross: ${grossBill.toFixed(2)}, Guideline Rate: ${standardSubsidyRate.toFixed(2)}, Balance: ${balance.toFixed(2)}) = $${appliedSubsidy.toFixed(2)}</code>`;
        formulaLbl.style.color = "var(--text-muted)";
    }
}

// STEP 4: AI Pre-Audit Check execution
function runPreAuditCheck() {
    // Collect UI details
    const nric = document.getElementById("nricInput").value;
    const name = document.getElementById("nameInput").value;
    const cardType = document.getElementById("cardTypeInput").value;
    const visitType = document.getElementById("visitTypeSelect").value;
    const gross = document.getElementById("feeGross").value;
    const subsidy = document.getElementById("feeSubsidy").value;
    const copay = document.getElementById("feePatientPaid").value;
    
    // Render summaries
    document.getElementById("summaryPatientName").textContent = name;
    document.getElementById("summaryPatientNric").textContent = nric;
    document.getElementById("summaryCardType").textContent = cardType;
    document.getElementById("summaryVisitType").textContent = visitType;
    document.getElementById("summaryGross").textContent = gross;
    document.getElementById("summarySubsidy").textContent = subsidy;
    document.getElementById("summaryCopay").textContent = copay;
    
    // Run Simulated AI Pre-audit check rules
    const auditBox = document.getElementById("aiAuditStatusBox");
    const auditIcon = document.getElementById("aiAuditIcon");
    const auditTitle = document.getElementById("aiAuditTitle");
    const auditText = document.getElementById("aiAuditText");
    const riskContainer = document.getElementById("aiRiskScoreContainer");
    const riskVal = document.getElementById("aiRiskScoreVal");
    
    auditBox.className = "ai-audit-box scanning";
    auditIcon.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="animation: spin 4s linear infinite;"><circle cx="12" cy="12" r="3"></circle><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"></path></svg>';
    auditTitle.textContent = "AI Pre-Audit Engine Running...";
    auditText.textContent = "Analysing Claim constraints in Dataverse schema against MOH rules...";
    riskContainer.style.display = "none";
    
    const autoFixContainer = document.getElementById("autoFixContainer");
    if (autoFixContainer) autoFixContainer.style.display = "none";
    
    const appliedSubsidyAmount = parseFloat(subsidy.replace(/[-\$]/g, '')) || 0;
    
    setTimeout(() => {
        // Rule checks
        const patient = PATIENTS.find(p => p.nric === nric);
        const todayStr = new Date().toISOString().split('T')[0];
        
        // 1. Relational Duplicate check in Dataverse (claims in last 24h)
        const isDuplicate = HISTORICAL_CLAIMS.some(c => 
            c.patientNRIC === nric && 
            c.visitDate === todayStr && 
            c.visitType === visitType && 
            c.claimID !== currentClaim.claimID &&
            c.submissionStatus !== "Flagged/Error"
        );
        
        if (isDuplicate) {
            const dupClaim = HISTORICAL_CLAIMS.find(c => 
                c.patientNRIC === nric && 
                c.visitDate === todayStr && 
                c.visitType === visitType && 
                c.claimID !== currentClaim.claimID &&
                c.submissionStatus !== "Flagged/Error"
            );
            auditBox.className = "ai-audit-box flagged";
            auditIcon.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>';
            auditTitle.textContent = "CRITICAL AUDIT EXCEPTION: DUPLICATE CLAIM";
            auditText.innerHTML = `<strong>Duplicate Claim In Dataverse:</strong> Patient has an active claim <strong>${dupClaim.claimID}</strong> for a <strong>${visitType}</strong> visit today at <strong>${dupClaim.clinicName.split(" (")[0]}</strong>.<br><small>MOH systems reject multiple claims for the same visit type within 24 hours.</small>`;
            riskContainer.style.display = "block";
            riskVal.textContent = "99% Risk of MOH rejection";
            riskVal.style.color = "var(--accent-red)";
            currentClaim.auditScore = 0.99;
            currentClaim.auditFlags = `CRITICAL: Duplicate claim detected at clinic ${dupClaim.clinicName} (Claim ID: ${dupClaim.claimID}).`;
            if (autoFixContainer) autoFixContainer.style.display = "block";
        } else if (patient && patient.expiryDate !== "LIFETIME" && new Date(patient.expiryDate) < new Date()) {
            // Flag expired card
            auditBox.className = "ai-audit-box flagged";
            auditIcon.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>';
            auditTitle.textContent = "CRITICAL AUDIT EXCEPTION: EXPIRY";
            auditText.innerHTML = `<strong>Claim Rejected by Pre-Audit:</strong> Patient's CHAS card (${patient.cardNumber}) expired on <strong>${patient.expiryDate}</strong>.<br><small>Actions required: Request patient's updated card or bill standard rates.</small>`;
            riskContainer.style.display = "block";
            riskVal.textContent = "98% Risk of MOH rejection";
            riskVal.style.color = "var(--accent-red)";
            currentClaim.auditScore = 0.98;
            currentClaim.auditFlags = "CRITICAL: Expired card exception.";
            if (autoFixContainer) autoFixContainer.style.display = "block";
        } else if (patient && appliedSubsidyAmount > 0 && patient.remainingBalance <= 0) {
            // Flag subsidy limit breached
            auditBox.className = "ai-audit-box flagged";
            auditIcon.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>';
            auditTitle.textContent = "CRITICAL AUDIT EXCEPTION: BALANCE";
            auditText.innerHTML = `<strong>Subsidy Balance Breached:</strong> Patient's remaining CHAS balance is <strong>$${patient.remainingBalance.toFixed(2)}</strong>, but clinic attempted to claim <strong>${subsidy}</strong>.<br><small>Adjustment: Subsidy capped in Billing step.</small>`;
            riskContainer.style.display = "block";
            riskVal.textContent = "85% Risk of MOH rejection";
            riskVal.style.color = "var(--accent-red)";
            currentClaim.auditScore = 0.85;
            currentClaim.auditFlags = "CRITICAL: Limit breached.";
            if (autoFixContainer) autoFixContainer.style.display = "block";
        } else if (currentClaim.submissionStatus === "Flagged/Error" || (currentClaim.auditFlags && currentClaim.auditFlags.includes("CRITICAL"))) {
            // Flagged/Error claim from Dataverse
            auditBox.className = "ai-audit-box flagged";
            auditIcon.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>';
            auditTitle.textContent = "CRITICAL AUDIT EXCEPTION: DATAVERSE VALIDATION";
            auditText.innerHTML = `<strong>Audit Exception:</strong> ${currentClaim.auditFlags || "MOH rejected claim validation."}<br><small>Adjustment or metadata correction required.</small>`;
            riskContainer.style.display = "block";
            riskVal.textContent = "85% Risk of MOH rejection";
            riskVal.style.color = "var(--accent-red)";
            if (autoFixContainer) autoFixContainer.style.display = "block";
        } else if (appliedSubsidyAmount > 150.00 && visitType.includes("Acute")) {
            // Flag unusually high acute billing as a warning
            auditBox.className = "ai-audit-box warning";
            auditIcon.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path><line x1="12" y1="9" x2="12" y2="13"></line><line x1="12" y1="17" x2="12.01" y2="17"></line></svg>';
            auditTitle.textContent = "WARNING: HIGH BILLING VALUE";
            auditText.innerHTML = `<strong>Manual Review Suggested:</strong> Applied acute subsidy is high ($${appliedSubsidyAmount.toFixed(2)}). MOH algorithms often flag acute values > $135 for structural auditing.<br><small>Confirm if invoice contains multiple complex treatments.</small>`;
            riskContainer.style.display = "block";
            riskVal.textContent = "32% Risk of Audit Hold";
            riskVal.style.color = "var(--accent-orange)";
            currentClaim.auditScore = 0.32;
            currentClaim.auditFlags = "WARNING: Anomalous acute bill value.";
            if (autoFixContainer) autoFixContainer.style.display = "none";
        } else {
            // Clean pass
            auditBox.className = "ai-audit-box pass";
            auditIcon.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>';
            auditTitle.textContent = "Passed AI Pre-Audit Audit Check";
            auditText.innerHTML = `<strong>Analysis Complete:</strong> No discrepancies or guideline deviations found. Payload complies fully with MOH/CHAS requirements.<br><small>Database Transaction is ready for clean lodgement.</small>`;
            riskContainer.style.display = "block";
            riskVal.textContent = "1.5% Risk of Rejection (Low Risk)";
            riskVal.style.color = "var(--accent-green)";
            currentClaim.auditScore = 0.015;
            currentClaim.auditFlags = "";
            if (autoFixContainer) autoFixContainer.style.display = "none";
        }
        
    }, 1500);
}

// STEP 5 & 6: Power Automate Cloud Flow submission simulator
function setupSubmissionStepView() {
    const btnNext = document.getElementById("btnNext5");
    const flowTitle = document.getElementById("submitFlowTitle");
    const statusText = document.getElementById("submitStatusText");
    const loader = document.getElementById("submissionLoader");
    const runBtn = document.getElementById("btnRunFlow");
    const txRow = document.getElementById("transactionSummaryRow");
    
    // If already submitted in historical claim, load states
    if (currentClaim.submissionStatus === "Submitted" || currentClaim.submissionStatus === "Approved" || currentClaim.submissionStatus === "Reimbursed") {
        flowTitle.textContent = "MOH Claim Submitted";
        statusText.innerHTML = `✓ Claim successfully processed by Power Automate.<br>Response payload written back to Dataverse database.`;
        loader.style.display = "none";
        runBtn.style.display = "none";
        txRow.style.display = "flex";
        document.getElementById("mohStatusBadge").className = "badge badge-blue";
        document.getElementById("mohStatusBadge").textContent = currentClaim.submissionStatus;
        document.getElementById("corppassTxText").textContent = currentClaim.txID;
        btnNext.disabled = false;
    } else {
        flowTitle.textContent = "Cloud Submission Flow Status";
        statusText.textContent = "Ready to execute cloud pipeline `MOH-Claim-Lodgement-Flow` via custom API connector";
        loader.style.display = "none";
        runBtn.style.display = "inline-flex";
        txRow.style.display = "none";
        btnNext.disabled = true;
    }
}

function runAutomateSubmissionFlow() {
    const btnNext = document.getElementById("btnNext5");
    const flowTitle = document.getElementById("submitFlowTitle");
    const statusText = document.getElementById("submitStatusText");
    const loader = document.getElementById("submissionLoader");
    const loaderBar = document.getElementById("submissionLoaderBar");
    const runBtn = document.getElementById("btnRunFlow");
    const txRow = document.getElementById("transactionSummaryRow");
    const backBtn = document.getElementById("btnBack5");
    
    runBtn.style.display = "none";
    backBtn.style.display = "none";
    
    if (isOffline) {
        // Offline Submission Override
        loader.style.display = "block";
        loaderBar.style.width = "0%";
        flowTitle.textContent = "Offline Queue Intercepted";
        statusText.innerHTML = `<strong>Step 5 (Submission):</strong> Device is offline. Queueing record locally in Canvas App...`;
        
        setTimeout(() => {
            loaderBar.style.width = "100%";
            
            // Queue claim locally
            currentClaim.submissionStatus = "Pending Submission";
            currentClaim.currentStep = 5;
            currentClaim.txID = "PENDING_OFFLINE_SYNC";
            
            // Add to offline queue array and save to local storage
            offlineQueue.push({ ...currentClaim });
            localStorage.setItem("chas_offline_queue", JSON.stringify(offlineQueue));
            
            // Update local claims array
            const idx = HISTORICAL_CLAIMS.findIndex(c => c.claimID === currentClaim.claimID);
            if (idx >= 0) {
                HISTORICAL_CLAIMS[idx] = { ...currentClaim };
            } else {
                HISTORICAL_CLAIMS.push({ ...currentClaim });
            }
            
            flowTitle.textContent = "Claim Queued Locally";
            statusText.innerHTML = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="color:var(--accent-orange); margin-right: 4px; vertical-align: middle; display: inline-block;"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path><line x1="12" y1="9" x2="12" y2="13"></line><line x1="12" y1="17" x2="12.01" y2="17"></line></svg> <strong>Connection Lost:</strong> Claim CLM-${currentClaim.claimID.split('-')[1]} saved in Canvas offline cache. Will submit once connection is restored.`;
            
            txRow.style.display = "flex";
            document.getElementById("mohStatusBadge").className = "badge badge-orange";
            document.getElementById("mohStatusBadge").textContent = "QUEUED";
            document.getElementById("corppassTxText").textContent = "LOCAL_QUEUE";
            
            btnNext.disabled = false; // Allow proceeding through step
            
            logCloudFlow('MOH-Claim-Lodgement-Flow', selectedClinicCode, 'Failed', 0, `Offline submission. Queued CLM-${currentClaim.claimID.split('-')[1]} locally.`);
            
        }, 1500);
        return;
    }
    
    // Normal online execution flow
    loader.style.display = "block";
    loaderBar.style.width = "0%";
    
    flowTitle.textContent = "Power Automate Triggered...";
    statusText.innerHTML = `<strong>Step 5 (Submission):</strong> Packaging claim JSON payload...`;
    
    setTimeout(() => {
        loaderBar.style.width = "40%";
        statusText.innerHTML = `<strong>Step 5 (Submission):</strong> Calling custom MOH Claims Gateway with CorpPass OAuth credentials...`;
    }, Math.max(200, apiLatency * 0.3));
    
    setTimeout(() => {
        loaderBar.style.width = "75%";
        statusText.innerHTML = `<strong>Step 6 (MOH Processing):</strong> Uploading Dataverse payload to Ministry database... waiting for response transaction...`;
    }, Math.max(500, apiLatency * 0.7));
    
    setTimeout(() => {
        loaderBar.style.width = "100%";
        
        // Final outcomes
        txRow.style.display = "flex";
        const txID = `CP-TX-${Math.floor(10000000 + Math.random() * 90000000)}`;
        currentClaim.txID = txID;
        
        if (currentClaim.auditScore >= 0.85) {
            // Rejects due to AI audit warnings ignored
            currentClaim.submissionStatus = "Flagged/Error";
            document.getElementById("mohStatusBadge").className = "badge badge-red";
            document.getElementById("mohStatusBadge").textContent = "MOH REJECTED";
            document.getElementById("corppassTxText").textContent = "N/A";
            
            flowTitle.textContent = "Cloud Submission Flow Failed";
            statusText.innerHTML = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="color:var(--accent-red); margin-right: 4px; vertical-align: middle; display: inline-block;"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg> <strong>Rejection Received:</strong> MOH claims engine rejected the payload.<br>Reason: ${currentClaim.auditFlags}`;
            btnNext.disabled = true;
            backBtn.style.display = "inline-flex";
            
            logCloudFlow('MOH-Claim-Lodgement-Flow', selectedClinicCode, 'Failed', apiLatency, `Claim CLM-${currentClaim.claimID.split('-')[1]} rejected by gateway. Reason: ${currentClaim.auditFlags}`);
        } else {
            // Approved
            currentClaim.submissionStatus = "Approved";
            document.getElementById("mohStatusBadge").className = "badge badge-blue";
            document.getElementById("mohStatusBadge").textContent = "MOH APPROVED";
            document.getElementById("corppassTxText").textContent = txID;
            
            flowTitle.textContent = "MOH Claim Submitted";
            statusText.innerHTML = `✓ <strong>Approved in Real-time:</strong> Cloud Flow completed successfully. CorpPass reference registered.`;
            btnNext.disabled = false;
            
            logCloudFlow('MOH-Claim-Lodgement-Flow', selectedClinicCode, 'Succeeded', apiLatency, `Claim CLM-${currentClaim.claimID.split('-')[1]} submitted & approved.`);
        }
        
        // Update Dataverse Row state
        const idx = HISTORICAL_CLAIMS.findIndex(c => c.claimID === currentClaim.claimID);
        if (idx >= 0) {
            HISTORICAL_CLAIMS[idx] = { ...currentClaim };
        } else {
            HISTORICAL_CLAIMS.push({ ...currentClaim });
        }
        
    }, Math.max(1000, apiLatency * 1.2));
}

// STEP 7: Reimbursement Verification
function setupReimbursementStepView() {
    const btnNext = document.getElementById("btnNext7");
    const amountInput = document.getElementById("reimbAmount");
    const dateInput = document.getElementById("reimbDate");
    const refInput = document.getElementById("reimbRef");
    const bankInput = document.getElementById("reimbBankAcc");
    const statusBox = document.getElementById("reimbStatusBox");
    const statusTitle = document.getElementById("reimbStatusTitle");
    const statusText = document.getElementById("reimbStatusText");
    
    // Get Clinic Bank Info
    const clinic = CLINICS.find(c => c.code === selectedClinicCode);
    bankInput.value = clinic ? clinic.bank : "DBS *******4920";
    
    amountInput.value = "$" + currentClaim.subsidyApplied.toFixed(2);
    
    if (currentClaim.submissionStatus === "Reimbursed") {
        dateInput.value = currentClaim.reimbursementDate;
        refInput.value = currentClaim.reimbursementRef;
        statusBox.className = "ai-audit-box pass";
        statusTitle.textContent = "Reimbursement Audited & Matched";
        statusText.innerHTML = `✓ Payment matched bank statement entry.<br>Matched Reference: <code>${currentClaim.reimbursementRef}</code>`;
        btnNext.disabled = false;
    } else {
        // Simulate clicking check reimbursement
        dateInput.value = "Checking API...";
        refInput.value = "Checking API...";
        btnNext.disabled = true;
        
        setTimeout(() => {
            const mockDate = new Date();
            mockDate.setDate(mockDate.getDate() + 2);
            const dateStr = mockDate.toISOString().split('T')[0];
            const refStr = `REIMB-${Math.floor(100000 + Math.random() * 900000)}`;
            
            dateInput.value = dateStr;
            refInput.value = refStr;
            
            currentClaim.reimbursementDate = dateStr;
            currentClaim.reimbursementRef = refStr;
            currentClaim.submissionStatus = "Reimbursed";
            
            // Reconcile status in Dataverse
            const idx = HISTORICAL_CLAIMS.findIndex(c => c.claimID === currentClaim.claimID);
            if (idx >= 0) {
                HISTORICAL_CLAIMS[idx] = { ...currentClaim };
            }
            
            statusBox.className = "ai-audit-box pass";
            statusTitle.textContent = "Payment Verified & Settled";
            statusText.innerHTML = `✓ Bank confirmation received. Subsidies transferred to registered bank account.<br>MOH Reference: <code>${refStr}</code>`;
            btnNext.disabled = false;
        }, 2000);
    }
}


// --- ADMIN VIEW PANEL LOGIC ---

function refreshAdminData() {
    // Generate fresh analytics data and update charts
    refreshAdminDashboard();
    alert("HQ Data synced from Dataverse database rows.");
}

function refreshAdminDashboard() {
    // Aggregate global claims metrics
    const claimCount = HISTORICAL_CLAIMS.length;
    const totalSubsidies = HISTORICAL_CLAIMS.reduce((sum, c) => sum + (c.submissionStatus === "Flagged/Error" ? 0 : c.subsidyApplied), 0);
    
    // Success rate is approved / (approved + rejected)
    const processedClaims = HISTORICAL_CLAIMS.filter(c => c.submissionStatus === "Approved" || c.submissionStatus === "Reimbursed" || c.submissionStatus === "Flagged/Error");
    const successRate = processedClaims.length > 0 
        ? (processedClaims.filter(c => c.submissionStatus !== "Flagged/Error").length / processedClaims.length) * 100 
        : 100;
        
    // AI audit saves represents claims that would have failed due to expired card/limit but were fixed or warning flags
    const rejectionsSaved = HISTORICAL_CLAIMS.filter(c => c.auditScore > 0.1 && c.submissionStatus !== "Flagged/Error").length;
    
    document.getElementById("valAdminClaimCount").textContent = claimCount.toLocaleString();
    document.getElementById("valAdminSubsidyAmount").textContent = "$" + totalSubsidies.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2});
    document.getElementById("valAdminSuccessRate").textContent = successRate.toFixed(1) + "%";
    document.getElementById("valAdminAuditSaves").textContent = `${rejectionsSaved} Claims`;
    
    // Render Regional Chart (Subsidies by Region)
    renderRegionChart();
    
    // Render Card Distribution Chart
    renderCardDistributionChart();
    
    // Render Flagged Anomalies
    renderAdminFlaggedClaimsTable();
    
    // Render All Clinics Summary Table
    renderAdminClinicsSummaryTable();
}

function renderRegionChart() {
    const container = document.getElementById("regionChart");
    container.innerHTML = "";
    
    // Calculate sums
    const regionalSums = { North: 0, South: 0, East: 0, West: 0, Central: 0 };
    
    HISTORICAL_CLAIMS.forEach(c => {
        // Locate clinic region
        const clinic = CLINICS.find(cl => cl.code === c.clinicCode);
        if (clinic && c.submissionStatus !== "Flagged/Error") {
            regionalSums[clinic.region] += c.subsidyApplied;
        }
    });
    
    const maxVal = Math.max(...Object.values(regionalSums)) || 1;
    
    Object.keys(regionalSums).forEach(region => {
        const sum = regionalSums[region];
        const pctHeight = (sum / maxVal) * 80; // scale to fit container height
        const barHtml = document.createElement("div");
        barHtml.className = "chart-bar-container";
        barHtml.innerHTML = `
            <div class="chart-bar" style="height: ${pctHeight}%; width: 36px;" data-val="$${Math.round(sum/1000)}k"></div>
            <div class="chart-label">${region}</div>
        `;
        container.appendChild(barHtml);
    });
}

function renderCardDistributionChart() {
    const container = document.getElementById("cardDistributionChart");
    container.innerHTML = "";
    
    const cardCounts = { Blue: 0, Orange: 0, Green: 0, PG: 0, MG: 0 };
    
    HISTORICAL_CLAIMS.forEach(c => {
        let key = "Blue";
        if (c.patientCardType.includes("Orange")) key = "Orange";
        else if (c.patientCardType.includes("Green")) key = "Green";
        else if (c.patientCardType.includes("Pioneer")) key = "PG";
        else if (c.patientCardType.includes("Merdeka")) key = "MG";
        cardCounts[key]++;
    });
    
    const maxVal = Math.max(...Object.values(cardCounts)) || 1;
    
    Object.keys(cardCounts).forEach(card => {
        const count = cardCounts[card];
        const pctHeight = (count / maxVal) * 80;
        const barHtml = document.createElement("div");
        barHtml.className = "chart-bar-container";
        
        let colorGrad = "linear-gradient(180deg, var(--accent-blue) 0%, #93c5fd 100%)";
        if (card === "Orange") colorGrad = "linear-gradient(180deg, var(--accent-orange) 0%, #fdba74 100%)";
        if (card === "Green") colorGrad = "linear-gradient(180deg, var(--accent-green) 0%, #86efac 100%)";
        if (card === "PG") colorGrad = "linear-gradient(180deg, #6d28d9 0%, #c084fc 100%)";
        if (card === "MG") colorGrad = "linear-gradient(180deg, #374151 0%, #9ca3af 100%)";
        
        barHtml.innerHTML = `
            <div class="chart-bar" style="height: ${pctHeight}%; width: 36px; background: ${colorGrad};" data-val="${count}"></div>
            <div class="chart-label">${card}</div>
        `;
        container.appendChild(barHtml);
    });
}

function renderAdminFlaggedClaimsTable() {
    const tableBody = document.getElementById("adminFlaggedClaimsTable");
    tableBody.innerHTML = "";
    
    // Filter claims with audit scores or error status
    const flagged = HISTORICAL_CLAIMS.filter(c => c.submissionStatus === "Flagged/Error" || c.auditScore > 0.3);
    
    if (flagged.length === 0) {
        tableBody.innerHTML = `<tr><td colspan="8" style="text-align:center; color:var(--text-muted);">No flagged anomalies or pending audit exception cases.</td></tr>`;
        return;
    }
    
    flagged.forEach(c => {
        const tr = document.createElement("tr");
        tr.innerHTML = `
            <td><strong>${c.claimID}</strong></td>
            <td>${c.clinicName} <br><small>${c.clinicCode}</small></td>
            <td>${c.patientName} <br><small>${c.patientNRIC}</small></td>
            <td>${c.visitType}</td>
            <td style="font-weight:600;">$${c.subsidyApplied.toFixed(2)}</td>
            <td style="color:var(--accent-red); font-weight:700;">${Math.round(c.auditScore * 100)}%</td>
            <td style="font-size:12px; color:#b91c1c; max-width: 250px;">${c.auditFlags || "Warning: Extreme high Billing value for Acute Visit"}</td>
            <td><span class="badge ${getStatusClass(c.submissionStatus)}">${c.submissionStatus}</span></td>
        `;
        tableBody.appendChild(tr);
    });
}

let activeMapRegion = null;

function renderAdminClinicsSummaryTable(filterRegion = null) {
    const tableBody = document.getElementById("adminClinicsTable");
    tableBody.innerHTML = "";
    
    const filteredClinics = filterRegion 
        ? CLINICS.filter(c => c.region === filterRegion)
        : CLINICS;
    
    filteredClinics.forEach(c => {
        // Aggregate statistics for this clinic
        const clinicClaims = HISTORICAL_CLAIMS.filter(cl => cl.clinicCode === c.code);
        const claimCount = clinicClaims.length;
        const totalSubsidy = clinicClaims.reduce((sum, cl) => sum + (cl.submissionStatus === "Flagged/Error" ? 0 : cl.subsidyApplied), 0);
        
        const flaggedCount = clinicClaims.filter(cl => cl.submissionStatus === "Flagged/Error" || cl.auditScore > 0.3).length;
        const flaggedRatio = claimCount > 0 ? (flaggedCount / claimCount) * 100 : 0;
        
        const tr = document.createElement("tr");
        tr.innerHTML = `
            <td><strong>${c.code}</strong></td>
            <td>${c.name}</td>
            <td>${c.region}</td>
            <td>${claimCount}</td>
            <td style="font-weight:600; color:var(--accent-green);">$${totalSubsidy.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}</td>
            <td style="${flaggedRatio > 5 ? 'color:var(--accent-red); font-weight:700;' : ''}">${flaggedRatio.toFixed(1)}%</td>
            <td style="font-size:12px; color:var(--text-muted);">${c.bank}</td>
        `;
        tableBody.appendChild(tr);
    });
}


// --- GLOBAL CLAIMS DATABASE LIST ---

function renderGlobalClaimsTable() {
    const tableBody = document.getElementById("globalClaimsTableBody");
    tableBody.innerHTML = "";
    
    HISTORICAL_CLAIMS.forEach(c => {
        const tr = document.createElement("tr");
        tr.innerHTML = `
            <td style="text-align: center;"><input type="checkbox" class="claim-checkbox global-claim-checkbox" data-id="${c.claimID}" onchange="updateBatchBanner()"></td>
            <td><strong>${c.claimID}</strong></td>
            <td>${c.clinicName} <br><small>${c.clinicCode}</small></td>
            <td>${c.patientNRIC}</td>
            <td>${c.patientName}</td>
            <td><span class="badge ${c.patientCardType.includes('Blue') ? 'badge-blue' : c.patientCardType.includes('Orange') ? 'badge-orange' : c.patientCardType.includes('Green') ? 'badge-green' : 'badge-gray'}">${c.patientCardType.split(' ')[0]}</span></td>
            <td>${c.visitDate}</td>
            <td>${c.visitType}</td>
            <td style="font-weight:600; color:var(--accent-green);">$${c.subsidyApplied.toFixed(2)}</td>
            <td><span class="badge ${getStatusClass(c.submissionStatus)}">${c.submissionStatus}</span></td>
            <td>
                <button class="btn btn-secondary" style="font-size:11px; padding:4px 8px;" onclick="loadClaimFromDb('${c.claimID}')">
                    Inspect
                </button>
            </td>
        `;
        tableBody.appendChild(tr);
    });
}

function loadClaimFromDb(claimID) {
    // Switch to User/Clinic View if not already
    setRole("user");
    // Change navigation selection and load claim
    switchPortalTab("claims");
    loadExistingClaim(claimID);
}

function filterDatabaseClaims() {
    const search = document.getElementById("dbSearchInput").value.toUpperCase();
    const status = document.getElementById("dbStatusFilter").value;
    const tableBody = document.getElementById("globalClaimsTableBody");
    tableBody.innerHTML = "";
    
    const filtered = HISTORICAL_CLAIMS.filter(c => {
        const matchesSearch = c.patientNRIC.toUpperCase().includes(search) || 
                              c.patientName.toUpperCase().includes(search) || 
                              c.claimID.toUpperCase().includes(search) || 
                              c.clinicName.toUpperCase().includes(search);
                              
        const matchesStatus = status === "" || c.submissionStatus === status;
        
        return matchesSearch && matchesStatus;
    });
    
    if (filtered.length === 0) {
        tableBody.innerHTML = `<tr><td colspan="11" style="text-align:center; color:var(--text-muted); padding:20px;">No claims matching filter criteria.</td></tr>`;
        return;
    }
    
    filtered.forEach(c => {
        const tr = document.createElement("tr");
        tr.innerHTML = `
            <td style="text-align: center;"><input type="checkbox" class="claim-checkbox global-claim-checkbox" data-id="${c.claimID}" onchange="updateBatchBanner()"></td>
            <td><strong>${c.claimID}</strong></td>
            <td>${c.clinicName} <br><small>${c.clinicCode}</small></td>
            <td>${c.patientNRIC}</td>
            <td>${c.patientName}</td>
            <td><span class="badge ${c.patientCardType.includes('Blue') ? 'badge-blue' : c.patientCardType.includes('Orange') ? 'badge-orange' : c.patientCardType.includes('Green') ? 'badge-green' : 'badge-gray'}">${c.patientCardType.split(' ')[0]}</span></td>
            <td>${c.visitDate}</td>
            <td>${c.visitType}</td>
            <td style="font-weight:600; color:var(--accent-green);">$${c.subsidyApplied.toFixed(2)}</td>
            <td><span class="badge ${getStatusClass(c.submissionStatus)}">${c.submissionStatus}</span></td>
            <td>
                <button class="btn btn-secondary" style="font-size:11px; padding:4px 8px;" onclick="loadClaimFromDb('${c.claimID}')">
                    Inspect
                </button>
            </td>
        `;
        tableBody.appendChild(tr);
    });
}

// ==========================================
// --- SMART FEATURES & AI PORTAL ENGINE ---
// ==========================================

// --- SMART FEATURE: NOTIFICATIONS HUB ---
function renderNotifications() {
    const listContainer = document.getElementById("notificationList");
    const badge = document.getElementById("notificationBadge");
    
    if (!listContainer) return;
    listContainer.innerHTML = "";
    
    // Filter notifications for active clinic or global 'ALL'
    const visibleNotifications = NOTIFICATIONS.filter(n => n.clinicCode === "ALL" || n.clinicCode === selectedClinicCode);
    const unreadCount = visibleNotifications.filter(n => !n.isRead).length;
    
    if (badge) {
        badge.textContent = unreadCount;
        badge.style.display = unreadCount > 0 ? "inline-flex" : "none";
    }
    
    if (visibleNotifications.length === 0) {
        listContainer.innerHTML = `<div style="padding: 16px; text-align: center; color: var(--text-muted); font-size: 13px;">No alerts today</div>`;
        return;
    }
    
    visibleNotifications.forEach(n => {
        const item = document.createElement("div");
        item.className = `notification-item ${n.isRead ? 'read' : ''}`;
        
        // Format time nicely
        const timeStr = new Date(n.createdOn).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        
        item.innerHTML = `
            <div class="notification-dot ${n.severity}"></div>
            <div class="notification-item-text">
                <p style="margin: 0; color: var(--text-main); font-weight: ${n.isRead ? '400' : '600'};">${n.message}</p>
                <span class="notification-item-time">${timeStr} &bull; ${n.severity}</span>
            </div>
        `;
        
        // Mark as read when clicked
        item.onclick = () => {
            n.isRead = true;
            renderNotifications();
        };
        
        listContainer.appendChild(item);
    });
}

function toggleNotifications(event) {
    if (event) event.stopPropagation();
    const dropdown = document.getElementById("notificationDropdown");
    if (dropdown) dropdown.classList.toggle("active");
}

function clearNotifications(event) {
    if (event) event.stopPropagation();
    // Mark visible notifications as read
    NOTIFICATIONS.forEach(n => {
        if (n.clinicCode === "ALL" || n.clinicCode === selectedClinicCode) {
            n.isRead = true;
        }
    });
    renderNotifications();
}

// --- SMART FEATURE: AI INVOICE OCR ---
function runInvoiceOcr() {
    const templateSelect = document.getElementById("invoiceTemplateSelect");
    const statusMsg = document.getElementById("ocrStatusMsg");
    const ocrBtn = document.querySelector(".invoice-ocr-btn");
    
    if (!templateSelect || !templateSelect.value) {
        alert("Please select a mock invoice document template to parse.");
        return;
    }
    
    const fileName = templateSelect.value;
    const invoice = MOCK_INVOICES.find(inv => inv.fileName === fileName);
    
    if (!invoice) return;
    
    // Animate OCR running
    if (statusMsg) {
        statusMsg.style.color = "var(--primary)";
        statusMsg.textContent = "AI Builder Document processing engine parsing PDF layout... (simulating OCR)";
    }
    if (ocrBtn) {
        ocrBtn.disabled = true;
        ocrBtn.innerHTML = '<span style="display:inline-flex; align-items:center; gap:6px;"><svg class="spinner" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" style="animation: spin 1s linear infinite;"><circle cx="12" cy="12" r="10" stroke-opacity="0.25"></circle><path d="M12 2a10 10 0 0 1 10 10" stroke="currentColor"></path></svg>Parsing...</span>';
    }
    
    setTimeout(() => {
        // Autofill Step 2 inputs
        const visitTypeSelect = document.getElementById("visitTypeSelect");
        if (visitTypeSelect) {
            visitTypeSelect.value = invoice.visitType;
        }
        
        const notesArea = document.querySelector("#panel2 textarea");
        if (notesArea) {
            notesArea.value = invoice.diagnosis;
        }
        
        // Autofill Step 3 charges
        const consInput = document.getElementById("feeConsultation");
        const treatInput = document.getElementById("feeTreatment");
        if (consInput) consInput.value = invoice.consultationFee.toFixed(2);
        if (treatInput) treatInput.value = invoice.treatmentFee.toFixed(2);
        
        // Recalculate
        calculateSubsidy();
        
        // Enable next step button
        const nextBtn = document.getElementById("btnNext2");
        if (nextBtn) nextBtn.disabled = false;
        
        // Update OCR Status
        if (statusMsg) {
            statusMsg.style.color = "var(--accent-green)";
            statusMsg.innerHTML = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="color:var(--accent-green); margin-right: 4px; vertical-align: middle; display: inline-block;"><polyline points="20 6 9 17 4 12"></polyline></svg> <strong>AI Builder Extraction Successful:</strong> Auto-populated Visit Type (<em>${invoice.visitType}</em>), Consultation (<em>$${invoice.consultationFee.toFixed(2)}</em>), and Treatment (<em>$${invoice.treatmentFee.toFixed(2)}</em>).`;
        }
        if (ocrBtn) {
            ocrBtn.disabled = false;
            ocrBtn.innerHTML = '<span style="display:inline-flex; align-items:center; gap:6px;"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon></svg>Run OCR Parser</span>';
        }
        
        // Add notification
        NOTIFICATIONS.unshift({
            id: `NTF-${Math.floor(1000 + Math.random() * 9000)}`,
            clinicCode: selectedClinicCode,
            message: `AI Builder parsed ${fileName} successfully.`,
            severity: "Success",
            isRead: false,
            createdOn: new Date().toISOString()
        });
        renderNotifications();
        
    }, 1500);
}

// --- SMART FEATURE: SMART AUTO-HEALING ---
function applyAutoFix() {
    if (!currentClaim) return;
    
    const nric = document.getElementById("nricInput").value;
    const patient = PATIENTS.find(p => p.nric === nric);
    const appliedSubsidyAmount = parseFloat(document.getElementById("feeSubsidy").value.replace(/[-\$]/g, '')) || 0;
    
    const todayStr = new Date().toISOString().split('T')[0];
    const isDuplicate = HISTORICAL_CLAIMS.some(c => 
        c.patientNRIC === nric && 
        c.visitDate === todayStr && 
        c.visitType === currentClaim.visitType && 
        c.claimID !== currentClaim.claimID &&
        c.submissionStatus !== "Flagged/Error"
    );
    
    // Determine the anomaly type
    if (isDuplicate) {
        // Resolve duplicate check by appending a supplemental session tag
        const notesArea = document.getElementById("serviceNotesArea");
        if (notesArea) {
            notesArea.value = (notesArea.value || "") + " [SUPPLEMENTAL SESSION 2: Approved multi-visit treatment plan]";
        }
        currentClaim.serviceNotes = (currentClaim.serviceNotes || "") + " [SUPPLEMENTAL SESSION 2: Approved multi-visit treatment plan]";
        
        alert("Smart Auto-Heal: Supplemental Session Tag appended to diagnosis notes. Duplicate transaction unlocked under multi-visit guidelines.");
        
        // Reset currentClaim audit details
        currentClaim.auditScore = 0.015;
        currentClaim.auditFlags = "";
        
        // Push notification
        NOTIFICATIONS.unshift({
            id: `NTF-${Math.floor(1000 + Math.random() * 9000)}`,
            clinicCode: selectedClinicCode,
            message: `Auto-healed: Duplicate claim resolved with supplemental session tag.`,
            severity: "Success",
            isRead: false,
            createdOn: new Date().toISOString()
        });
        renderNotifications();
    } else if (patient && patient.expiryDate !== "LIFETIME" && new Date(patient.expiryDate) < new Date()) {
        // Auto-heal expired card: Simulate verifying active renewal via MOH central registry cache
        patient.expiryDate = "2029-12-31"; // update patient profile in-memory
        
        // Update UI preview card and card input
        updateChasCardPreview(patient);
        
        alert("Smart Auto-Heal: CHAS Card status checked against MOH central registry. Renewed active card found (valid until 2029-12-31). Expired error resolved.");
        
        // Reset currentClaim audit details
        currentClaim.auditScore = 0.015;
        currentClaim.auditFlags = "";
        
        // Push notification
        NOTIFICATIONS.unshift({
            id: `NTF-${Math.floor(1000 + Math.random() * 9000)}`,
            clinicCode: selectedClinicCode,
            message: `Auto-healed: Renewed card resolved for patient ${patient.name}.`,
            severity: "Success",
            isRead: false,
            createdOn: new Date().toISOString()
        });
        renderNotifications();
        
    } else if (patient && appliedSubsidyAmount > 0 && patient.remainingBalance <= 0) {
        // Auto-heal limit breach: Capping subsidy to remaining balance (0.00)
        currentClaim.subsidyApplied = 0.00;
        currentClaim.patientPaid = currentClaim.totalFee;
        
        // Update Step 3 values
        document.getElementById("feeSubsidy").value = "-$0.00";
        document.getElementById("feePatientPaid").value = "$" + currentClaim.totalFee.toFixed(2);
        
        // Update summary display variables
        document.getElementById("summarySubsidy").textContent = "-$0.00";
        document.getElementById("summaryCopay").textContent = "$" + currentClaim.totalFee.toFixed(2);
        
        alert("Smart Auto-Heal: Applied subsidy capped automatically to patient remaining balance ($0.00). Co-pay updated to gross amount. Limit breach exception resolved.");
        
        currentClaim.auditScore = 0.015;
        currentClaim.auditFlags = "";
        
        // Push notification
        NOTIFICATIONS.unshift({
            id: `NTF-${Math.floor(1000 + Math.random() * 9000)}`,
            clinicCode: selectedClinicCode,
            message: `Auto-healed: Applied subsidy capped to remaining balance ($0.00) for claim ${currentClaim.claimID}.`,
            severity: "Info",
            isRead: false,
            createdOn: new Date().toISOString()
        });
        renderNotifications();
    } else if (currentClaim.submissionStatus === "Flagged/Error" || (currentClaim.auditFlags && currentClaim.auditFlags.includes("CRITICAL"))) {
        // Historical claims fix (like limit breach CLM-00150 or similar)
        if (patient) {
            const safeSubsidy = Math.min(currentClaim.totalFee, patient.remainingBalance);
            currentClaim.subsidyApplied = safeSubsidy;
            currentClaim.patientPaid = Math.max(0, currentClaim.totalFee - safeSubsidy);
            
            document.getElementById("feeSubsidy").value = "-$" + safeSubsidy.toFixed(2);
            document.getElementById("feePatientPaid").value = "$" + currentClaim.patientPaid.toFixed(2);
            
            document.getElementById("summarySubsidy").textContent = "-$" + safeSubsidy.toFixed(2);
            document.getElementById("summaryCopay").textContent = "$" + currentClaim.patientPaid.toFixed(2);
        }
        
        alert("Smart Auto-Heal: Audit flags corrected. Relational checks satisfied. Exceeded subsidies successfully adjusted to match limits.");
        currentClaim.auditScore = 0.015;
        currentClaim.auditFlags = "";
        
        // Push notification
        NOTIFICATIONS.unshift({
            id: `NTF-${Math.floor(1000 + Math.random() * 9000)}`,
            clinicCode: selectedClinicCode,
            message: `Auto-healed: Claim ${currentClaim.claimID} reconciled and cleared of audit flags.`,
            severity: "Success",
            isRead: false,
            createdOn: new Date().toISOString()
        });
        renderNotifications();
    }
    
    // Recheck pre-audit
    runPreAuditCheck();
}

// --- SMART FEATURE: BATCH SUBMISSIONS ---
function toggleSelectAllClaims(type, checked) {
    let selector = "";
    if (type === 'clinic') {
        selector = "#clinicClaimsTableBody .claim-checkbox";
    } else if (type === 'global') {
        selector = "#globalClaimsTableBody .claim-checkbox";
    }
    
    const checkboxes = document.querySelectorAll(selector);
    checkboxes.forEach(cb => {
        cb.checked = checked;
    });
    
    updateBatchBanner();
}

function updateBatchBanner() {
    const checkedBoxes = document.querySelectorAll(".claim-checkbox:checked");
    const count = checkedBoxes.length;
    const banner = document.getElementById("batchActionsBanner");
    const countText = document.getElementById("batchCountText");
    
    if (countText) countText.textContent = `${count} Claim${count > 1 ? 's' : ''} Selected`;
    
    if (banner) {
        if (count > 0) {
            banner.classList.add("active");
        } else {
            banner.classList.remove("active");
        }
    }
}

function clearBatchSelection() {
    const checkboxes = document.querySelectorAll(".claim-checkbox");
    checkboxes.forEach(cb => cb.checked = false);
    
    const selectAllClinic = document.getElementById("selectAllClinicClaims");
    const selectAllGlobal = document.getElementById("selectAllGlobalClaims");
    if (selectAllClinic) selectAllClinic.checked = false;
    if (selectAllGlobal) selectAllGlobal.checked = false;
    
    updateBatchBanner();
}

function triggerBatchSubmit() {
    const checkedBoxes = document.querySelectorAll(".claim-checkbox:checked");
    const claimIds = Array.from(checkedBoxes).map(cb => cb.getAttribute("data-id"));
    
    // Filter out claims that can be submitted (Draft or Flagged/Error or Pending Submission status)
    const eligibleClaims = HISTORICAL_CLAIMS.filter(c => claimIds.includes(c.claimID) && (c.submissionStatus === "Draft" || c.submissionStatus === "Flagged/Error" || c.submissionStatus === "Pending Submission"));
    
    if (eligibleClaims.length === 0) {
        alert("None of the selected claims are in 'Draft' or 'Flagged/Error' status to submit.");
        return;
    }
    
    const count = eligibleClaims.length;
    
    // Simulate Power Automate batch execution
    eligibleClaims.forEach(c => {
        c.submissionStatus = "Submitted";
        c.currentStep = 6;
        c.txID = `CP-TX-${Math.floor(10000000 + Math.random() * 90000000)}`;
        c.auditScore = 0.015; // AI auto clears flag
        c.auditFlags = "";
    });
    
    alert(`Batch Submission Action Triggered:\nPower Automate loops through ${count} claim records and transmits JSON payloads to MOH database.\nStatus updated to 'Submitted' in Dataverse.`);
    
    // Refresh tables & clear selections
    refreshClinicDashboard();
    renderGlobalClaimsTable();
    clearBatchSelection();
    
    // Add notification
    NOTIFICATIONS.unshift({
        id: `NTF-${Math.floor(1000 + Math.random() * 9000)}`,
        clinicCode: "ALL",
        message: `Batch submission completed. Submitted ${count} claims.`,
        severity: "Success",
        isRead: false,
        createdOn: new Date().toISOString()
    });
    renderNotifications();
}

function triggerBatchApprove() {
    const checkedBoxes = document.querySelectorAll(".claim-checkbox:checked");
    const claimIds = Array.from(checkedBoxes).map(cb => cb.getAttribute("data-id"));
    
    // Filter out claims that can be reconciled (Approved or Submitted status)
    const eligibleClaims = HISTORICAL_CLAIMS.filter(c => claimIds.includes(c.claimID) && (c.submissionStatus === "Approved" || c.submissionStatus === "Submitted"));
    
    if (eligibleClaims.length === 0) {
        alert("None of the selected claims are in 'Approved' or 'Submitted' status to reconcile.");
        return;
    }
    
    const count = eligibleClaims.length;
    
    eligibleClaims.forEach(c => {
        c.submissionStatus = "Reimbursed";
        c.currentStep = 8;
        c.reimbursementDate = new Date().toISOString().split('T')[0];
        c.reimbursementRef = `REIMB-${Math.floor(100000 + Math.random() * 900000)}`;
    });
    
    alert(`Batch Reconciliation Action Triggered:\nMatching bank transfer references in Dataverse for ${count} claims.\nStatus updated to 'Reimbursed'.`);
    
    // Refresh
    refreshClinicDashboard();
    renderGlobalClaimsTable();
    refreshAdminDashboard();
    clearBatchSelection();
    
    // Add notification
    NOTIFICATIONS.unshift({
        id: `NTF-${Math.floor(1000 + Math.random() * 9000)}`,
        clinicCode: "ALL",
        message: `Batch reconciliation completed. Reimbursed ${count} claims.`,
        severity: "Success",
        isRead: false,
        createdOn: new Date().toISOString()
    });
    renderNotifications();
}

// --- SMART FEATURE: INTERACTIVE SINGAPORE MAP ---
function selectMapRegion(region) {
    const pathId = `mapRegion${region}`;
    const pathElement = document.getElementById(pathId);
    const filterBadge = document.getElementById("selectedRegionFilterText");
    
    // Toggle active state
    if (activeMapRegion === region) {
        // Toggle OFF
        activeMapRegion = null;
        if (pathElement) pathElement.classList.remove("active");
        if (filterBadge) {
            filterBadge.textContent = "Active Filter: None (Showing All Clinics)";
            filterBadge.className = "badge badge-gray";
        }
        renderAdminClinicsSummaryTable(null);
    } else {
        // Clear previous active region path
        document.querySelectorAll(".sg-region-polygon").forEach(el => el.classList.remove("active"));
        
        // Toggle ON
        activeMapRegion = region;
        if (pathElement) pathElement.classList.add("active");
        if (filterBadge) {
            filterBadge.textContent = `Active Filter: ${region} Region (Click region to clear)`;
            filterBadge.className = "badge badge-blue";
        }
        renderAdminClinicsSummaryTable(region);
    }
}

// --- SMART FEATURE: AI COPILOT STUDIO DRAWER ---
function toggleCopilot() {
    const drawer = document.getElementById("copilotDrawer");
    if (drawer) drawer.classList.toggle("active");
}

function sendCopilotSuggestion(text) {
    const input = document.getElementById("copilotInput");
    if (input) input.value = text;
    sendCopilotMsg();
}

function sendCopilotMsg() {
    const input = document.getElementById("copilotInput");
    const chatBody = document.getElementById("copilotChatBody");
    
    if (!input || !chatBody) return;
    const text = input.value.trim();
    if (!text) return;
    
    // Render User message
    const userMsg = document.createElement("div");
    userMsg.className = "copilot-msg user";
    userMsg.innerHTML = `
        ${escapeHtml(text)}
        <div class="copilot-msg-time">Just now</div>
    `;
    chatBody.appendChild(userMsg);
    input.value = "";
    chatBody.scrollTop = chatBody.scrollHeight;
    
    // Typing indicator
    const typing = document.createElement("div");
    typing.className = "copilot-msg bot typing-indicator";
    typing.id = "copilotTyping";
    typing.innerHTML = `<span></span><span></span><span></span>`;
    chatBody.appendChild(typing);
    chatBody.scrollTop = chatBody.scrollHeight;
    
    setTimeout(() => {
        // Remove typing
        const typingEl = document.getElementById("copilotTyping");
        if (typingEl) typingEl.remove();
        
        let response = "";
        const lowerText = text.toLowerCase();
        
        if (lowerText.includes("darren") || lowerText.includes("s9874102f")) {
            const patient = PATIENTS.find(p => p.nric === "S9874102F");
            response = `Checking Dataverse record for <strong>Darren Ng</strong> (\`S9874102F\`)... <br>• <strong>Card Type:</strong> Orange <br>• <strong>Remaining Balance:</strong> $${patient.remainingBalance.toFixed(2)} <br>• <strong>Card Expiry:</strong> ${patient.expiryDate} <br><br><strong>Warning:</strong> His remaining balance is very low ($15.00). Claims exceeding this amount will be capped automatically.`;
        } else if (lowerText.includes("anomaly") || lowerText.includes("anomalies") || lowerText.includes("flagged") || lowerText.includes("audit")) {
            response = `Scanning Dataverse claims database... found <strong>3 flagged anomaly cases</strong>:<br>• <strong>CLM-00102</strong> (Tan Min Jie): Extreme high billing warning (Acute Complex, $145.00)<br>• <strong>CLM-00149</strong> (Karthik Subramaniam): Card Expired on 2025-01-01 (MOH Rejected)<br>• <strong>CLM-00150</strong> (Darren Ng): Limit breach warnings (Capped to $15.00).<br><br>You can click <strong>Auto-Heal</strong> in the claim preparation step to automatically adjust billing or re-validate cards.`;
        } else if (lowerText.includes("pg") || lowerText.includes("pioneer") || lowerText.includes("limits")) {
            response = `Here are the <strong>CHAS Pioneer Generation (PG)</strong> subsidy guidelines:<br>• <strong>Acute Simple:</strong> Up to $38.50 per visit<br>• <strong>Acute Complex:</strong> Up to $145.00 per visit<br>• <strong>Chronic Single:</strong> Up to $110.00 per visit<br>• <strong>Chronic Joint:</strong> Up to $160.00 per visit<br>• <strong>Dental Preventive:</strong> Up to $70.00 per visit<br>• <strong>Dental Surgical:</strong> Up to $300.00 per visit<br><br>Pioneer Generation patients also receive LIFETIME card validation (no expiry date).`;
        } else {
            response = `I've searched our Dataverse CHAS schema. I can assist with:<br>1. Checking patient remaining balances (e.g., 'Check Darren Ng balance')<br>2. Listing system anomalies (e.g., 'Show all anomalies')<br>3. Checking CHAS limits (e.g., 'What are the CHAS PG limits?')`;
        }
        
        // Render Bot message
        const botMsg = document.createElement("div");
        botMsg.className = "copilot-msg bot";
        botMsg.innerHTML = `
            ${response}
            <div class="copilot-msg-time">Just now</div>
        `;
        chatBody.appendChild(botMsg);
        chatBody.scrollTop = chatBody.scrollHeight;
        
    }, 1200);
}

// Utility to escape HTML and prevent basic injection issues
function escapeHtml(text) {
    const map = {
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#039;'
    };
    return text.replace(/[&<>"']/g, function(m) { return map[m]; });
}

// ==========================================
// --- PORTAL NAVIGATION & SHELL CONTROLLERS ---
// ==========================================

function handleLogin(role) {
    const loginOverlay = document.getElementById("loginOverlay");
    const portalShell = document.getElementById("portalShell");
    
    if (loginOverlay) loginOverlay.style.display = "none";
    if (portalShell) portalShell.style.display = "block";
    
    // Initialize standard state
    setRole(role);
    switchPortalTab('home');
    
    // Sync header visual cues
    const clinicObj = CLINICS.find(c => c.code === selectedClinicCode);
    document.getElementById("portalProfileName").textContent = role === 'admin' ? 'MOH HQ Admin' : 'Clinic Frontdesk';
    document.getElementById("portalClinicCodeText").textContent = role === 'admin' ? 'HQ' : clinicObj.code;
    document.getElementById("portalAvatar").textContent = role === 'admin' ? 'HQ' : 'CS';
    document.getElementById("portalAvatar").style.backgroundColor = role === 'admin' ? 'var(--secondary)' : 'var(--primary)';
    
    document.getElementById("dropName").textContent = role === 'admin' ? 'MOH HQ' : clinicObj.name;
    document.getElementById("dropCode").textContent = role === 'admin' ? 'Role: HQ Administrator' : `Clinic Code: ${clinicObj.code}`;
}

function handleLogout() {
    const loginOverlay = document.getElementById("loginOverlay");
    const portalShell = document.getElementById("portalShell");
    
    if (loginOverlay) loginOverlay.style.display = "flex";
    if (portalShell) portalShell.style.display = "none";
    
    // Reset state
    currentRole = "user";
    currentNav = "dashboard";
    currentClaim = null;
    currentStep = 1;
}

function switchPortalTab(tab) {
    const tabs = {
        'home': { tabBtn: 'tabHome', pageId: 'pageHome' },
        'claims': { tabBtn: 'tabClaims', pageId: 'pageClaims' },
        'claims-list': { tabBtn: 'tabClaimsList', pageId: 'pageClaims' },
        'policy': { tabBtn: 'tabPolicy', pageId: 'pagePolicy' },
        'logs': { tabBtn: 'tabLogs', pageId: 'pageLogs' }
    };
    
    // Deactivate all tab buttons & pages
    document.querySelectorAll(".sidebar-nav-tab").forEach(b => b.classList.remove("active"));
    document.querySelectorAll(".portal-page").forEach(p => p.classList.remove("active"));
    
    // Handle Home Tab Role Overrides
    if (tab === 'home' && currentRole === 'admin') {
        // HQ Admin Home Dashboard displays pageClaims shell and adminView inside it
        const btn = document.getElementById('tabHome');
        const page = document.getElementById('pageClaims');
        if (btn) btn.classList.add("active");
        if (page) page.classList.add("active");
        
        document.getElementById("userView").style.display = "none";
        document.getElementById("adminView").style.display = "block";
        document.getElementById("claimsListView").style.display = "none";
        
        // Hide simulator triggers for admin
        const devRibbon = document.getElementById("deviceSimulatorRibbon");
        const simulatorDrawerToggle = document.getElementById("simulatorDrawerToggle");
        if (devRibbon) devRibbon.style.display = 'none';
        if (simulatorDrawerToggle) simulatorDrawerToggle.style.display = 'none';
        return;
    }
    
    // Activate target
    const target = tabs[tab];
    if (target) {
        const btn = document.getElementById(target.tabBtn);
        const page = document.getElementById(target.pageId);
        if (btn) btn.classList.add("active");
        if (page) page.classList.add("active");
    }
    
    // Show/hide device simulator ribbon when on Claims tab
    const devRibbon = document.getElementById("deviceSimulatorRibbon");
    const simulatorDrawerToggle = document.getElementById("simulatorDrawerToggle");
    const showSimulator = (tab === 'claims' || tab === 'claims-list');
    
    if (devRibbon) {
        devRibbon.style.display = showSimulator ? 'flex' : 'none';
        if (!showSimulator) {
            devRibbon.classList.remove("open");
        }
    }
    if (simulatorDrawerToggle) {
        simulatorDrawerToggle.style.display = showSimulator ? 'flex' : 'none';
    }
    
    // Custom subview resets
    if (tab === 'claims') {
        document.getElementById("userView").style.display = "block";
        document.getElementById("adminView").style.display = "none";
        document.getElementById("claimsListView").style.display = "none";
        // If they click claims tab, open stepper if none active
        if (!currentClaim) {
            initiateNewClaim();
        } else {
            const dashboardSubView = document.getElementById("clinicDashboardSubView");
            if (dashboardSubView) dashboardSubView.style.display = "none";
            document.getElementById("workflowSubView").style.display = "block";
            renderStep(currentStep);
        }
    } else if (tab === 'claims-list') {
        document.getElementById("userView").style.display = "none";
        document.getElementById("adminView").style.display = "none";
        document.getElementById("claimsListView").style.display = "block";
        renderGlobalClaimsTable();
    }
}

function toggleSimulatorDrawer() {
    const devRibbon = document.getElementById("deviceSimulatorRibbon");
    if (devRibbon) {
        devRibbon.classList.toggle("open");
    }
}

function toggleProfileDropdown(event) {
    if (event) event.stopPropagation();
    const menu = document.getElementById("profileDropdown");
    if (menu) menu.classList.toggle("active");
}

function toggleSidebar() {
    const sidebar = document.getElementById("appSidebar");
    if (!sidebar) return;
    
    sidebar.classList.toggle("collapsed");
    const isCollapsed = sidebar.classList.contains("collapsed");
    localStorage.setItem("app_sidebar_collapsed", isCollapsed ? "true" : "false");
}

// ==========================================
// --- CLINIC DIRECTORY SYSTEM ---
// ==========================================

function filterPortalClinicDirectory() {
    const searchVal = document.getElementById("portalClinicSearchInput").value.trim().toUpperCase();
    const regionVal = document.getElementById("portalClinicRegionFilter").value;
    const grid = document.getElementById("portalClinicDirectoryGrid");
    
    if (!grid) return;
    
    if (!searchVal && !regionVal) {
        grid.innerHTML = `
            <div class="search-prompt-card" id="search-prompt-card">
                <svg width="48" height="48" fill="none" stroke="currentColor" stroke-width="1.5" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.604 10.604z"></path>
                </svg>
                <p>Search by name or code to verify accreditation and open workspace.</p>
            </div>
        `;
        return;
    }
    
    grid.innerHTML = "";
    
    // Filter from CLINICS
    const filtered = CLINICS.filter(c => {
        const matchesSearch = c.name.toUpperCase().includes(searchVal) || 
                              c.code.toUpperCase().includes(searchVal) || 
                              c.region.toUpperCase().includes(searchVal);
        const matchesRegion = !regionVal || c.region === regionVal;
        return matchesSearch && matchesRegion;
    });
    
    if (filtered.length === 0) {
        grid.innerHTML = `<div style="grid-column: 1/-1; text-align: center; color: var(--text-muted); padding: 40px 20px;">No clinics found matching criteria.</div>`;
        return;
    }
    
    filtered.forEach(c => {
        const card = document.createElement("div");
        card.className = "clinic-directory-card";
        card.onclick = () => onSelectDirectoryClinic(c.code);
        
        let tagColorClass = "badge-gray";
        if (c.region === 'North') tagColorClass = "badge-blue";
        if (c.region === 'South') tagColorClass = "badge-green";
        if (c.region === 'East') tagColorClass = "badge-orange";
        if (c.region === 'West') tagColorClass = "badge-purple";
        if (c.region === 'Central') tagColorClass = "badge-red";
        
        card.innerHTML = `
            <div class="clinic-card-header">
                <h4>${c.name}</h4>
                <span class="badge ${tagColorClass}">${c.region}</span>
            </div>
            <div class="clinic-card-details">
                <p><strong>Code:</strong> ${c.code}</p>
                <p><strong>Type:</strong> ${c.code.startsWith('DT') ? 'Dental' : 'GP (Medical)'}</p>
                <p><strong>Status:</strong> Accredited CHAS Partner</p>
            </div>
            <button class="btn btn-secondary clinic-card-action">Select & Open Workspace</button>
        `;
        grid.appendChild(card);
    });
}

function onSelectDirectoryClinic(code) {
    // 1. Change clinic selection
    onClinicChange(code);
    
    // 2. Set active value in dropdown
    const select = document.getElementById("clinicSelect");
    if (select) select.value = code;
    
    // 3. Switch portal tab
    switchPortalTab('home');
    
    // 4. Ensure we are in clinic view
    setRole('user');
    switchNav('dashboard');
    
    // 5. Scroll to top
    window.scrollTo({ top: 0, behavior: 'smooth' });
    
    // 6. Push notification
    NOTIFICATIONS.unshift({
        id: `NTF-${Math.floor(1000 + Math.random() * 9000)}`,
        clinicCode: code,
        message: `Clinic workspace changed to ${CLINICS.find(c => c.code === code).name}.`,
        severity: "Info",
        isRead: false,
        createdOn: new Date().toISOString()
    });
    renderNotifications();
}

// ==========================================
// --- MOH POLICY RATES UPDATER ---
// ==========================================

function renderPolicyRatesTable() {
    const tableBody = document.getElementById("policyRatesTableBody");
    if (!tableBody) return;
    
    tableBody.innerHTML = "";
    
    MOH_POLICY_RATES.forEach(r => {
        const tr = document.createElement("tr");
        
        let cardBadgeClass = "badge-gray";
        if (r.cardType.includes("Blue")) cardBadgeClass = "badge-blue";
        else if (r.cardType.includes("Orange")) cardBadgeClass = "badge-orange";
        else if (r.cardType.includes("Green")) cardBadgeClass = "badge-green";
        else if (r.cardType.includes("Pioneer")) cardBadgeClass = "badge-purple";
        else if (r.cardType.includes("Merdeka")) cardBadgeClass = "badge-dark";
        
        // Check if rate has been changed compared to default
        const defaultRate = DEFAULT_MOH_POLICY_RATES.find(dr => dr.cardType === r.cardType && dr.visitType === r.visitType);
        const isModified = defaultRate && defaultRate.maxSubsidyLimit !== r.maxSubsidyLimit;
        
        tr.innerHTML = `
            <td><span class="badge ${cardBadgeClass}">${r.cardType}</span></td>
            <td><strong>${r.visitType}</strong></td>
            <td style="font-weight: 600; ${isModified ? 'color: var(--accent-green);' : ''}">$${r.maxSubsidyLimit.toFixed(2)}</td>
            <td>
                <span class="badge ${isModified ? 'status-reimbursed' : 'badge-gray'}">
                    ${isModified ? 'Updated via AI Parser' : 'Standard Rate'}
                </span>
            </td>
        `;
        tableBody.appendChild(tr);
    });
}

function resetPolicyRates() {
    if (DEFAULT_MOH_POLICY_RATES.length === 0) return;
    
    // Deep copy default back to MOH_POLICY_RATES
    MOH_POLICY_RATES.length = 0; // Clear array
    DEFAULT_MOH_POLICY_RATES.forEach(r => MOH_POLICY_RATES.push({ ...r }));
    
    renderPolicyRatesTable();
    refreshAdminDashboard();
    
    // If a claim is active, recalculate billing
    if (currentClaim && currentStep === 3) {
        calculateSubsidy();
    }
    
    alert("MOH policy rates reset to standard guideline values in Dataverse.");
    
    // Log
    logCloudFlow('AI-Circular-Parser-Flow', 'ADMIN', 'Succeeded', 850, 'MOH policy rates reset to standard values.');
}

function triggerCircularSelect() {
    const selector = document.getElementById("circularSelector");
    if (selector) selector.style.display = selector.style.display === "none" ? "block" : "none";
}

function simulateCircularParse(fileName) {
    const outcomeBox = document.getElementById("circularParseOutcome");
    const outcomeTitle = document.getElementById("circularOutcomeTitle");
    const outcomeText = document.getElementById("circularOutcomeText");
    const label = document.getElementById("circularFileName");
    const selector = document.getElementById("circularSelector");
    
    if (selector) selector.style.display = "none";
    if (label) label.textContent = fileName;
    
    if (outcomeBox) {
        outcomeBox.style.display = "flex";
        outcomeBox.className = "ai-audit-box scanning";
        outcomeTitle.textContent = "AI Document Parser Running...";
        outcomeText.textContent = "Extracting rate limits from document layout...";
    }
    
    setTimeout(() => {
        let updateCount = 0;
        let details = "";
        
        if (fileName === 'moh_circular_acute_raise.txt') {
            // "Acute Complex" limit increases for Blue, PG, MG
            MOH_POLICY_RATES.forEach(r => {
                if (r.visitType === "Acute Complex") {
                    if (r.cardType === "Blue") { r.maxSubsidyLimit = 155.00; updateCount++; }
                    if (r.cardType === "Pioneer Generation (PG)") { r.maxSubsidyLimit = 165.00; updateCount++; }
                    if (r.cardType === "Merdeka Generation (MG)") { r.maxSubsidyLimit = 125.00; updateCount++; }
                }
            });
            details = "Acute Complex limit raised: Blue to $155, PG to $165, MG to $125.";
        } else if (fileName === 'moh_circular_dental_topup.txt') {
            // "Dental Surgical" for PG increases to $320.00
            MOH_POLICY_RATES.forEach(r => {
                if (r.visitType === "Dental Surgical" && r.cardType === "Pioneer Generation (PG)") {
                    r.maxSubsidyLimit = 320.00;
                    updateCount++;
                }
            });
            details = "Pioneer Generation Dental Surgical limit raised to $320.";
        }
        
        // Render success
        if (outcomeBox) {
            outcomeBox.className = "ai-audit-box pass";
            outcomeTitle.textContent = "AI Parser Extraction Successful";
            outcomeText.innerHTML = `<strong>Source:</strong> ${fileName} <br><strong>Action:</strong> Updated ${updateCount} records in Dataverse table <code>MOH_Policy_Rates</code>. <br><small>${details}</small>`;
        }
        
        // Log this cloud flow
        logCloudFlow('AI-Circular-Parser-Flow', 'ADMIN', 'Succeeded', 4230, `Parsed circular ${fileName}. ${details}`);
        
        // Re-render
        renderPolicyRatesTable();
        refreshAdminDashboard();
        
        // If a claim is active, recalculate billing
        if (currentClaim) {
            calculateSubsidy();
        }
        
        // Push notification
        NOTIFICATIONS.unshift({
            id: `NTF-${Math.floor(1000 + Math.random() * 9000)}`,
            clinicCode: "ALL",
            message: `AI Builder Circular Parser: Rates updated successfully in Dataverse (${details}).`,
            severity: "Success",
            isRead: false,
            createdOn: new Date().toISOString()
        });
        renderNotifications();
        
    }, 2000);
}

// ==========================================
// --- CLOUD FLOW LOGS & OFFLINE SYNC ---
// ==========================================

function logCloudFlow(flowName, triggeredBy, status, durationMs, details) {
    const logID = `LOG-${String(CLOUD_FLOW_LOGS.length + 1).padStart(3, '0')}`;
    const timestamp = new Date().toISOString();
    
    CLOUD_FLOW_LOGS.unshift({
        logID: logID,
        flowName: flowName,
        triggeredBy: triggeredBy,
        status: status,
        durationMs: durationMs,
        timestamp: timestamp,
        details: details
    });
    
    renderFlowLogs();
    
    // Update sync modal if it is open
    const modal = document.getElementById("syncStatusModal");
    if (modal && (modal.style.display === "block" || modal.style.display === "flex")) {
        updateSyncModal();
    }
}

function renderFlowLogs() {
    const tbody = document.getElementById("flowLogsTableBody");
    if (!tbody) return;
    
    tbody.innerHTML = "";
    
    CLOUD_FLOW_LOGS.forEach(log => {
        const tr = document.createElement("tr");
        
        let statusBadgeClass = "badge-gray";
        if (log.status === 'Succeeded') statusBadgeClass = "status-reimbursed";
        if (log.status === 'Running') statusBadgeClass = "status-pending";
        if (log.status === 'Failed') statusBadgeClass = "status-flagged";
        
        const dateStr = new Date(log.timestamp).toLocaleString();
        
        tr.innerHTML = `
            <td><strong>${log.logID}</strong></td>
            <td><code>${log.flowName}</code></td>
            <td>${log.triggeredBy}</td>
            <td><span class="badge ${statusBadgeClass}">${log.status}</span></td>
            <td>${log.durationMs} ms</td>
            <td>${dateStr}</td>
            <td style="font-size:12px; color:var(--text-muted); max-width:300px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;" title="${log.details}">${log.details}</td>
        `;
        tbody.appendChild(tr);
    });
}

function clearFlowLogs() {
    CLOUD_FLOW_LOGS.length = 0;
    renderFlowLogs();
}

function adjustLatency(val) {
    apiLatency = parseInt(val);
    const valLatency = document.getElementById("valLatency");
    if (valLatency) valLatency.textContent = `${apiLatency} ms`;
    
    logCloudFlow('System-Latency-Config', 'USER', 'Succeeded', 0, `Sync interaction latency adjusted to ${apiLatency}ms.`);
}

function toggleOfflineMode(checked) {
    isOffline = checked;
    const chkOfflineMode = document.getElementById("chkOfflineMode");
    const modalOfflineMode = document.getElementById("modalOfflineMode");
    if (chkOfflineMode) chkOfflineMode.checked = checked;
    if (modalOfflineMode) modalOfflineMode.checked = checked;

    const pill = document.querySelector(".dataverse-sync-pill");
    if (pill) {
        const statusDot = pill.querySelector(".status-dot");
        const pillLabel = pill.querySelector(".pill-label");
        
        if (isOffline) {
            pill.style.borderColor = "var(--accent-orange)";
            pill.style.background = "#fff7ed";
            if (statusDot) {
                statusDot.className = "status-dot pulsing";
                statusDot.style.background = "var(--accent-orange)";
            }
            if (pillLabel) {
                pillLabel.textContent = "Offline Mode";
                pillLabel.style.color = "var(--accent-orange)";
            }
        } else {
            pill.style.borderColor = "var(--border-color)";
            pill.style.background = "white";
            if (statusDot) {
                statusDot.className = "status-dot pulsing";
                statusDot.style.background = "var(--accent-green)";
            }
            if (pillLabel) {
                pillLabel.textContent = "Dataverse Online";
                pillLabel.style.color = "var(--text-muted)";
            }
        }
    }
    
    if (isOffline) {
        logCloudFlow('Dataverse-Sync', 'SYSTEM', 'Failed', 0, 'Connection lost. Dataverse client went offline.');
        
        NOTIFICATIONS.unshift({
            id: `NTF-${Math.floor(1000 + Math.random() * 9000)}`,
            clinicCode: "ALL",
            message: "System Offline: Claims will be queued locally in browser local storage until sync is restored.",
            severity: "Warning",
            isRead: false,
            createdOn: new Date().toISOString()
        });
        renderNotifications();
    } else {
        logCloudFlow('Dataverse-Sync', 'SYSTEM', 'Succeeded', 250, 'Connection re-established. Syncing local queue...');
        
        syncOfflineQueue();
    }
}

function toggleSyncStatusModal() {
    const modal = document.getElementById("syncStatusModal");
    if (!modal) return;
    const isHidden = modal.style.display === "none" || modal.style.display === "";
    if (isHidden) {
        modal.style.display = "block";
        updateSyncModal();
    } else {
        modal.style.display = "none";
    }
}

function updateSyncModal() {
    const connectionStateDiv = document.getElementById("modalConnectionState");
    const queueText = document.getElementById("modalQueueCount");
    const offlineCheckbox = document.getElementById("modalOfflineMode");
    const tbody = document.getElementById("modalLogsTableBody");
    
    if (connectionStateDiv) {
        const dotBg = isOffline ? "var(--accent-orange)" : "var(--accent-green)";
        const textColor = isOffline ? "var(--accent-orange)" : "var(--accent-green)";
        const textLabel = isOffline ? "Offline Mode" : "Connected to Dataverse Production";
        connectionStateDiv.innerHTML = `
            <span class="status-dot pulsing" style="background: ${dotBg};"></span>
            <span class="pill-label" style="color: ${textColor}; font-weight: 600;">${textLabel}</span>
        `;
    }
    if (queueText) {
        queueText.textContent = `${offlineQueue.length} pending`;
        queueText.style.color = offlineQueue.length > 0 ? "var(--accent-orange)" : "var(--text-muted)";
    }
    if (offlineCheckbox) {
        offlineCheckbox.checked = isOffline;
    }
    
    if (tbody) {
        tbody.innerHTML = "";
        const recentLogs = CLOUD_FLOW_LOGS.slice(0, 15);
        if (recentLogs.length === 0) {
            tbody.innerHTML = `<tr><td colspan="3" style="padding: 12px; text-align: center; color: var(--text-muted); font-size:11px;">No transaction logs available.</td></tr>`;
        } else {
            recentLogs.forEach(log => {
                const tr = document.createElement("tr");
                tr.style.borderBottom = "1px solid var(--border-color)";
                
                let statusBadgeClass = "badge-gray";
                if (log.status === 'Succeeded') statusBadgeClass = "status-reimbursed";
                if (log.status === 'Running') statusBadgeClass = "status-pending";
                if (log.status === 'Failed') statusBadgeClass = "status-flagged";
                
                const timeStr = new Date(log.timestamp).toLocaleTimeString();
                
                tr.innerHTML = `
                    <td style="padding: 6px 8px;"><strong>${log.flowName}</strong><br><span style="color:var(--text-muted); font-size:10px;">${log.details}</span></td>
                    <td style="padding: 6px 8px;"><span class="badge ${statusBadgeClass}">${log.status}</span></td>
                    <td style="padding: 6px 8px; color:var(--text-muted); white-space:nowrap;">${timeStr}</td>
                `;
                tbody.appendChild(tr);
            });
        }
    }
}

function syncOfflineQueue() {
    if (offlineQueue.length === 0) {
        alert("Dataverse Connection restored. Local queue is empty.");
        return;
    }
    
    const count = offlineQueue.length;
    
    // Sync each record
    offlineQueue.forEach((claim) => {
        claim.submissionStatus = "Submitted";
        claim.currentStep = 6;
        claim.txID = `CP-TX-${Math.floor(10000000 + Math.random() * 90000000)}`;
        
        // Add to database
        const existIdx = HISTORICAL_CLAIMS.findIndex(c => c.claimID === claim.claimID);
        if (existIdx >= 0) {
            HISTORICAL_CLAIMS[existIdx] = claim;
        } else {
            HISTORICAL_CLAIMS.unshift(claim);
        }
        
        logCloudFlow('MOH-Claim-Lodgement-Flow', claim.clinicCode, 'Succeeded', apiLatency, `Synced local queue item ${claim.claimID}.`);
    });
    
    offlineQueue = [];
    localStorage.removeItem("chas_offline_queue");
    
    refreshClinicDashboard();
    renderGlobalClaimsTable();
    refreshAdminDashboard();
    
    alert(`Connection Restored! Synced ${count} offline claims to Dataverse core tables.`);
    
    NOTIFICATIONS.unshift({
        id: `NTF-${Math.floor(1000 + Math.random() * 9000)}`,
        clinicCode: "ALL",
        message: `Sync restored. Successfully updated ${count} queued claims in Dataverse.`,
        severity: "Success",
        isRead: false,
        createdOn: new Date().toISOString()
    });
    renderNotifications();
}

function loadOfflineQueueFromStorage() {
    const saved = localStorage.getItem("chas_offline_queue");
    if (saved) {
        try {
            offlineQueue = JSON.parse(saved);
            logCloudFlow('Offline-Queue-Loader', 'SYSTEM', 'Succeeded', 0, `Loaded ${offlineQueue.length} queued offline records from storage.`);
        } catch (e) {
            offlineQueue = [];
        }
    }
}

// ==========================================
// --- AI SPEECH-TO-CLAIM DICTATION ---
// ==========================================

function toggleSpeechDictation() {
    const panel = document.getElementById("speechDictationPanel");
    if (!panel) return;
    
    const isShowing = panel.style.display === "block";
    panel.style.display = isShowing ? "none" : "block";
    
    if (isShowing && recognition) {
        recognition.stop();
        document.getElementById("dictationWave").classList.remove("active");
    }
}

function startVoiceRecording() {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    const statusText = document.getElementById("dictationStatusText");
    const wave = document.getElementById("dictationWave");
    const output = document.getElementById("dictationOutput");
    const processBtn = document.getElementById("btnProcessSpeech");
    const recordBtn = document.getElementById("btnRecordVoice");
    
    if (!SpeechRecognition) {
        alert("Web Speech API is not supported in this browser. Please use the simulated drafts presets.");
        return;
    }
    
    if (recognition) {
        recognition.stop();
        recognition = null;
        if (wave) wave.classList.remove("active");
        if (recordBtn) recordBtn.textContent = "Record Mic";
        if (statusText) statusText.textContent = "Recording stopped. Click Record to retry.";
        return;
    }
    
    recognition = new SpeechRecognition();
    recognition.continuous = false;
    recognition.lang = 'en-SG'; // Singapore English
    recognition.interimResults = false;
    
    recognition.onstart = () => {
        if (wave) wave.classList.add("active");
        if (recordBtn) recordBtn.textContent = "Stop Recording";
        if (statusText) statusText.textContent = "Listening... Speak patient name, visit type, and charges.";
        if (output) output.value = "";
    };
    
    recognition.onerror = (event) => {
        console.error("Speech recognition error", event);
        if (statusText) statusText.textContent = `Microphone blocked or error: ${event.error}. Use Presets fallback.`;
        if (wave) wave.classList.remove("active");
        if (recordBtn) recordBtn.textContent = "Record Mic";
        recognition = null;
    };
    
    recognition.onend = () => {
        if (wave) wave.classList.remove("active");
        if (recordBtn) recordBtn.textContent = "Record Mic";
        recognition = null;
    };
    
    recognition.onresult = (event) => {
        const resultText = event.results[0][0].transcript;
        if (output) {
            output.value = resultText;
        }
        if (statusText) {
            statusText.textContent = "Speech captured! Click 'Process & Auto-Fill' below.";
        }
        if (processBtn) {
            processBtn.disabled = false;
        }
    };
    
    recognition.start();
}

function presetDictation(scenario) {
    const output = document.getElementById("dictationOutput");
    const statusText = document.getElementById("dictationStatusText");
    const processBtn = document.getElementById("btnProcessSpeech");
    
    let transcription = "";
    if (scenario === 'tan_blue_complex') {
        transcription = "Patient Tan Min Jie, NRIC S9213456A, Acute Complex visit, consultation fee forty-five dollars, treatment fee ninety-five dollars.";
    } else if (scenario === 'fatimah_orange_chronic') {
        transcription = "Patient Fatimah Abu Bakar, NRIC S8539201D, Chronic Disease Single visit, consultation fee twenty dollars, treatment fee eighty dollars.";
    } else if (scenario === 'lim_pg_preventive') {
        transcription = "Patient Lim Bee Geok, NRIC S4210928J, Dental Preventive visit, consultation fee ten dollars, treatment fee sixty-five dollars.";
    }
    
    if (output) output.value = transcription;
    if (statusText) statusText.textContent = "Preset text loaded! Click 'Process & Auto-Fill'.";
    if (processBtn) processBtn.disabled = false;
}

function processDictatedClaim() {
    const text = document.getElementById("dictationOutput").value;
    if (!text) return;
    
    // Parse patient
    let matchedPatient = null;
    PATIENTS.forEach(p => {
        const namePart = p.name.toLowerCase();
        const nricPart = p.nric.toLowerCase();
        if (text.toLowerCase().includes(namePart) || text.toLowerCase().includes(nricPart)) {
            matchedPatient = p;
        }
    });
    
    if (!matchedPatient) {
        alert("AI Parser: Could not identify patient name or NRIC from transcription.");
        return;
    }
    
    // Fill Step 1 inputs
    document.getElementById("nricInput").value = matchedPatient.nric;
    document.getElementById("nameInput").value = matchedPatient.name;
    document.getElementById("cardTypeInput").value = matchedPatient.cardType;
    document.getElementById("balanceInput").value = "$" + matchedPatient.remainingBalance.toFixed(2);
    updateChasCardPreview(matchedPatient);
    document.getElementById("btnNext1").disabled = false;
    
    // Parse Visit Type
    let matchedVisit = "";
    if (text.toLowerCase().includes("complex")) matchedVisit = "Acute Complex";
    else if (text.toLowerCase().includes("simple") || text.toLowerCase().includes("acute")) matchedVisit = "Acute Simple";
    else if (text.toLowerCase().includes("chronic joint") || text.toLowerCase().includes("multiple")) matchedVisit = "Chronic Joint";
    else if (text.toLowerCase().includes("chronic") || text.toLowerCase().includes("single")) matchedVisit = "Chronic Single";
    else if (text.toLowerCase().includes("preventive") || text.toLowerCase().includes("scaling") || text.toLowerCase().includes("dental preventive")) matchedVisit = "Dental Preventive";
    else if (text.toLowerCase().includes("surgical") || text.toLowerCase().includes("extraction") || text.toLowerCase().includes("wisdom")) matchedVisit = "Dental Surgical";
    
    if (matchedVisit) {
        document.getElementById("visitTypeSelect").value = matchedVisit;
        document.getElementById("btnNext2").disabled = false;
    }
    
    // Parse fees
    let consultCharge = 0;
    let treatmentCharge = 0;
    
    const consultMatches = text.match(/consultation\s+(?:fee\s+)?(?:[\$]?)(\d+)/i);
    const treatMatches = text.match(/treatment\s+(?:fee\s+)?(?:[\$]?)(\d+)/i);
    
    if (consultMatches) {
        consultCharge = parseFloat(consultMatches[1]);
    } else {
        if (text.toLowerCase().includes("forty-five") || text.toLowerCase().includes("forty five")) consultCharge = 45;
        else if (text.toLowerCase().includes("twenty")) consultCharge = 20;
        else if (text.toLowerCase().includes("ten")) consultCharge = 10;
    }
    
    if (treatMatches) {
        treatmentCharge = parseFloat(treatMatches[1]);
    } else {
        if (text.toLowerCase().includes("ninety-five") || text.toLowerCase().includes("ninety five")) treatmentCharge = 95;
        else if (text.toLowerCase().includes("eighty")) treatmentCharge = 80;
        else if (text.toLowerCase().includes("sixty-five") || text.toLowerCase().includes("sixty five")) treatmentCharge = 65;
    }
    
    document.getElementById("feeConsultation").value = consultCharge.toFixed(2);
    document.getElementById("feeTreatment").value = treatmentCharge.toFixed(2);
    
    // Recalculate
    calculateSubsidy();
    
    const notesArea = document.getElementById("serviceNotesArea");
    if (notesArea) {
        notesArea.value = `Dictated Diagnosis Notes: Voice transcribed claim transaction for patient ${matchedPatient.name}. Diagnostic details recorded.`;
    }
    
    // Jump straight to Step 4
    currentClaim.patientNRIC = matchedPatient.nric;
    currentClaim.patientName = matchedPatient.name;
    currentClaim.patientCardType = matchedPatient.cardType;
    currentClaim.visitType = matchedVisit;
    currentClaim.totalFee = consultCharge + treatmentCharge;
    currentClaim.subsidyApplied = parseFloat(document.getElementById("feeSubsidy").value.replace(/[-\$]/g, '')) || 0;
    currentClaim.patientPaid = parseFloat(document.getElementById("feePatientPaid").value.replace('$', '')) || 0;
    
    currentStep = 4;
    renderStep(4);
    
    toggleSpeechDictation();
    
    alert(`AI Dictation Engine Success!\nProcessed speech audio, identified patient ${matchedPatient.name}, filled fees, and jumped directly to Step 4 (AI Pre-Audit Check).`);
    
    NOTIFICATIONS.unshift({
        id: `NTF-${Math.floor(1000 + Math.random() * 9000)}`,
        clinicCode: selectedClinicCode,
        message: `AI Voice dictation successful. Captured claim fields for ${matchedPatient.name}.`,
        severity: "Success",
        isRead: false,
        createdOn: new Date().toISOString()
    });
    renderNotifications();
}

// ==========================================
// --- HQ KANBAN BOARD SYSTEM ---
// ==========================================

function toggleAdminViewMode(mode) {
    const listContainer = document.getElementById("adminListDashboardContainer");
    const kanbanContainer = document.getElementById("adminKanbanPipelineContainer");
    const listBtn = document.getElementById("btnAdminViewList");
    const kanbanBtn = document.getElementById("btnAdminViewKanban");
    
    if (mode === 'list') {
        listContainer.style.display = "block";
        kanbanContainer.style.display = "none";
        listBtn.classList.add("active");
        kanbanBtn.classList.remove("active");
    } else {
        listContainer.style.display = "none";
        kanbanContainer.style.display = "block";
        listBtn.classList.remove("active");
        kanbanBtn.classList.add("active");
        renderKanbanBoard();
    }
}

function renderKanbanBoard() {
    const columns = {
        'Draft': { area: 'kanbanAreaDraft', count: 'kanbanCountDraft' },
        'Submitted': { area: 'kanbanAreaSubmitted', count: 'kanbanCountSubmitted' },
        'Approved': { area: 'kanbanAreaApproved', count: 'kanbanCountApproved' },
        'Flagged/Error': { area: 'kanbanAreaFlagged', count: 'kanbanCountFlagged' },
        'Reimbursed': { area: 'kanbanAreaReimbursed', count: 'kanbanCountReimbursed' }
    };
    
    // Reset columns
    Object.keys(columns).forEach(key => {
        const areaEl = document.getElementById(columns[key].area);
        const countEl = document.getElementById(columns[key].count);
        if (areaEl) areaEl.innerHTML = "";
        if (countEl) countEl.textContent = "0";
    });
    
    // Sort and distribute claims
    HISTORICAL_CLAIMS.forEach(c => {
        const statusKey = c.submissionStatus;
        const col = columns[statusKey];
        if (!col) return;
        
        const areaEl = document.getElementById(col.area);
        const countEl = document.getElementById(col.count);
        
        if (areaEl) {
            const card = document.createElement("div");
            card.className = "kanban-card";
            card.setAttribute("draggable", "true");
            card.setAttribute("data-id", c.claimID);
            
            // Drag and drop event listeners
            card.addEventListener("dragstart", (e) => {
                e.dataTransfer.setData("text/plain", c.claimID);
                card.classList.add("dragging");
            });
            
            card.addEventListener("dragend", () => {
                card.classList.remove("dragging");
            });
            
            let cardBadgeClass = "badge-gray";
            if (c.patientCardType.includes("Blue")) cardBadgeClass = "badge-blue";
            else if (c.patientCardType.includes("Orange")) cardBadgeClass = "badge-orange";
            else if (c.patientCardType.includes("Green")) cardBadgeClass = "badge-green";
            else if (c.patientCardType.includes("Pioneer")) cardBadgeClass = "badge-purple";
            else if (c.patientCardType.includes("Merdeka")) cardBadgeClass = "badge-dark";
            
            card.innerHTML = `
                <div class="kanban-card-title">
                    <strong>${c.claimID}</strong>
                    <span class="badge ${cardBadgeClass}">${c.patientCardType.split(" ")[0]}</span>
                </div>
                <div class="kanban-card-body">
                    <p style="margin:2px 0;"><strong>Patient:</strong> ${c.patientName}</p>
                    <p style="margin:2px 0;"><strong>Clinic:</strong> ${c.clinicName.split(" (")[0]}</p>
                    <p style="margin:2px 0; color:var(--primary); font-weight:600;"><strong>Subsidy:</strong> $${c.subsidyApplied.toFixed(2)}</p>
                </div>
                <div class="kanban-card-footer">
                    <span>${c.visitDate}</span>
                    <button class="btn btn-secondary" style="font-size:10px; padding:2px 6px;" onclick="loadClaimFromDb('${c.claimID}')">Open</button>
                </div>
            `;
            areaEl.appendChild(card);
            
            // Increment count
            countEl.textContent = String(parseInt(countEl.textContent) + 1);
        }
    });
    
    // Configure dragover and drop for columns
    Object.keys(columns).forEach(key => {
        const areaEl = document.getElementById(columns[key].area);
        
        areaEl.addEventListener("dragover", (e) => {
            e.preventDefault();
        });
        
        areaEl.addEventListener("drop", (e) => {
            e.preventDefault();
            const claimID = e.dataTransfer.getData("text/plain");
            moveClaimStatus(claimID, key);
        });
    });
}

function moveClaimStatus(claimID, newStatus) {
    const claim = HISTORICAL_CLAIMS.find(c => c.claimID === claimID);
    if (!claim) return;
    
    const oldStatus = claim.submissionStatus;
    if (oldStatus === newStatus) return;
    
    claim.submissionStatus = newStatus;
    
    // Adjust stepper values based on status
    if (newStatus === 'Draft') claim.currentStep = 1;
    else if (newStatus === 'Submitted') claim.currentStep = 6;
    else if (newStatus === 'Approved') claim.currentStep = 7;
    else if (newStatus === 'Flagged/Error') claim.currentStep = 4;
    else if (newStatus === 'Reimbursed') {
        claim.currentStep = 8;
        if (!claim.reimbursementDate) {
            claim.reimbursementDate = new Date().toISOString().split('T')[0];
            claim.reimbursementRef = `REIMB-${Math.floor(100000 + Math.random() * 900000)}`;
        }
    }
    
    logCloudFlow('MOH-Claim-Status-Update-Flow', 'ADMIN', 'Succeeded', 100, `Claim ${claimID} status changed from ${oldStatus} to ${newStatus} via Kanban board.`);
    
    renderKanbanBoard();
    refreshAdminDashboard();
    
    // Send Notification
    NOTIFICATIONS.unshift({
        id: `NTF-${Math.floor(1000 + Math.random() * 9000)}`,
        clinicCode: claim.clinicCode,
        message: `Claim ${claimID} moved to ${newStatus} by HQ administrator.`,
        severity: newStatus === 'Flagged/Error' ? 'Error' : 'Success',
        isRead: false,
        createdOn: new Date().toISOString()
    });
    renderNotifications();
}

// ==========================================
// --- EXCEL IMPORT & EXPORT SYSTEM ---
// ==========================================

function exportClaimsToExcel() {
    let csvContent = "data:text/csv;charset=utf-8,";
    csvContent += "Claim ID,Clinic Code,Clinic Name,Patient NRIC,Patient Name,Card Type,Visit Date,Visit Type,Total Fee,Applied Subsidy,Status\r\n";
    
    HISTORICAL_CLAIMS.forEach(c => {
        const row = [
            c.claimID,
            c.clinicCode,
            `"${c.clinicName}"`,
            c.patientNRIC,
            `"${c.patientName}"`,
            c.patientCardType,
            c.visitDate,
            c.visitType,
            c.totalFee.toFixed(2),
            c.subsidyApplied.toFixed(2),
            c.submissionStatus
        ].join(",");
        csvContent += row + "\r\n";
    });
    
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", "chas_claims_export.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    
    logCloudFlow('Claims-Excel-Exporter', selectedClinicCode, 'Succeeded', 150, 'Exported claims table to Excel CSV file.');
}

function toggleImportWizard() {
    const wizard = document.getElementById("excelImportWizard");
    if (!wizard) return;
    
    const isShowing = wizard.style.display === "block";
    wizard.style.display = isShowing ? "none" : "block";
    
    document.getElementById("importFileName").textContent = "No file selected (.csv or .xlsx)";
    document.getElementById("btnExecuteImport").disabled = true;
    document.getElementById("importLogs").style.display = "none";
    document.getElementById("importSimulatorSelector").style.display = "none";
    activeImportFile = null;
}

function triggerImportFileSelect() {
    const selector = document.getElementById("importSimulatorSelector");
    if (selector) selector.style.display = selector.style.display === "none" ? "block" : "none";
}

function simulateFileImport(fileName) {
    const label = document.getElementById("importFileName");
    const logs = document.getElementById("importLogs");
    const executeBtn = document.getElementById("btnExecuteImport");
    const selector = document.getElementById("importSimulatorSelector");
    
    if (selector) selector.style.display = "none";
    if (label) label.textContent = fileName;
    
    activeImportFile = fileName;
    executeBtn.disabled = false;
    
    if (logs) {
        logs.style.display = "block";
        logs.innerHTML = `
            <div style="font-weight:600; margin-bottom:4px; color:var(--secondary);">File Integrity Check Completed:</div>
            <div style="color:var(--accent-green);">✓ Format validated. Standard claims template layout match.</div>
            <div style="color:var(--text-muted);">Loaded rows found: ${fileName.includes('east') ? 4 : 3} claims ready to ingest.</div>
        `;
    }
}

function executeSpreadsheetImport() {
    if (!activeImportFile) return;
    
    const outcomeLogs = [];
    const newClaims = [];
    
    if (activeImportFile === 'claims_batch_east_accidents.xlsx') {
        const baseNum = HISTORICAL_CLAIMS.length + 1;
        const profiles = [
            { nric: "S9213456A", name: "Tan Min Jie", type: "Blue", visit: "Acute Complex", fee: 120.00, subsidy: 120.00 },
            { nric: "S8539201D", name: "Fatimah Abu Bakar", type: "Orange", visit: "Acute Simple", fee: 40.00, subsidy: 18.50 },
            { nric: "T0238192G", name: "Priyah d/o Raman", type: "Green", visit: "Chronic Single", fee: 95.00, subsidy: 40.00 },
            { nric: "S4210928J", name: "Lim Bee Geok", type: "Pioneer Generation (PG)", visit: "Acute Complex", fee: 180.00, subsidy: 155.00 }
        ];
        
        profiles.forEach((p, idx) => {
            const claimID = `CLM-${String(baseNum + idx).padStart(5, '0')}`;
            newClaims.push({
                claimID: claimID,
                clinicCode: selectedClinicCode,
                clinicName: CLINICS.find(c => c.code === selectedClinicCode).name,
                patientNRIC: p.nric,
                patientName: p.name,
                patientCardType: p.type,
                visitDate: new Date().toISOString().split('T')[0],
                visitType: p.visit,
                totalFee: p.fee,
                subsidyApplied: p.subsidy,
                patientPaid: p.fee - p.subsidy,
                currentStep: 6,
                submissionStatus: "Submitted",
                txID: `CP-TX-${Math.floor(10000000 + Math.random() * 90000000)}`,
                auditScore: 0.015,
                auditFlags: ""
            });
            outcomeLogs.push(`✓ Ingested Claim ${claimID} for patient ${p.name}. Status: Ingested & Submitted.`);
        });
        
    } else if (activeImportFile === 'claims_batch_north_dental.xlsx') {
        const baseNum = HISTORICAL_CLAIMS.length + 1;
        const profiles = [
            { nric: "S8012345H", name: "Karthik Subramaniam", type: "Blue", visit: "Dental Surgical", fee: 350.00, subsidy: 256.50, isExpired: true },
            { nric: "S5548102C", name: "Chong Wei Sheng", type: "Merdeka Generation (MG)", visit: "Dental Preventive", fee: 80.00, subsidy: 50.00 },
            { nric: "S9874102F", name: "Darren Ng", type: "Orange", visit: "Dental Preventive", fee: 60.00, subsidy: 30.00 }
        ];
        
        profiles.forEach((p, idx) => {
            const claimID = `CLM-${String(baseNum + idx).padStart(5, '0')}`;
            let isFlagged = p.isExpired;
            
            newClaims.push({
                claimID: claimID,
                clinicCode: selectedClinicCode,
                clinicName: CLINICS.find(c => c.code === selectedClinicCode).name,
                patientNRIC: p.nric,
                patientName: p.name,
                patientCardType: p.type,
                visitDate: new Date().toISOString().split('T')[0],
                visitType: p.visit,
                totalFee: p.fee,
                subsidyApplied: isFlagged ? 0 : p.subsidy,
                patientPaid: isFlagged ? p.fee : p.fee - p.subsidy,
                currentStep: isFlagged ? 4 : 6,
                submissionStatus: isFlagged ? "Flagged/Error" : "Submitted",
                txID: isFlagged ? "" : `CP-TX-${Math.floor(10000000 + Math.random() * 90000000)}`,
                auditScore: isFlagged ? 0.98 : 0.015,
                auditFlags: isFlagged ? "CRITICAL: Patient's CHAS card expired on 2025-01-01." : ""
            });
            
            if (isFlagged) {
                outcomeLogs.push(`[FLAGGED] Ingested Claim ${claimID} for patient ${p.name} - Expired card.`);
            } else {
                outcomeLogs.push(`✓ Ingested Claim ${claimID} for patient ${p.name}. Status: Ingested & Submitted.`);
            }
        });
    }
    
    // Add claims to list
    newClaims.forEach(c => HISTORICAL_CLAIMS.unshift(c));
    
    logCloudFlow('AI-Excel-Import-Flow', selectedClinicCode, 'Succeeded', 3120, `Batch file ${activeImportFile} imported into Dataverse. Loaded ${newClaims.length} records.`);
    
    alert(`Bulk spreadsheet import finished!\nPower Automate parsed document rows and synced them to Dataverse.\nImport details:\n${outcomeLogs.join('\n')}`);
    
    // Refresh tables & close
    refreshClinicDashboard();
    renderGlobalClaimsTable();
    refreshAdminDashboard();
    toggleImportWizard();
    
    // Add notification
    NOTIFICATIONS.unshift({
        id: `NTF-${Math.floor(1000 + Math.random() * 9000)}`,
        clinicCode: selectedClinicCode,
        message: `Spreadsheet Import completed. ${newClaims.length} claims added to Dataverse tables.`,
        severity: "Success",
        isRead: false,
        createdOn: new Date().toISOString()
    });
    renderNotifications();
}

// ==========================================
// --- KEYBOARD COMMAND PALETTE (Ctrl + K) ---
// ==========================================

function toggleCommandPalette(event) {
    if (event) event.stopPropagation();
    const palette = document.getElementById("commandPalette");
    if (!palette) return;
    
    const isShowing = palette.style.display === "flex";
    
    if (isShowing) {
        palette.style.display = "none";
    } else {
        palette.style.display = "flex";
        const input = document.getElementById("commandPaletteInput");
        if (input) {
            input.value = "";
            input.focus();
        }
        runCommandPaletteSearch();
    }
}

function runCommandPaletteSearch() {
    const input = document.getElementById("commandPaletteInput");
    const results = document.getElementById("commandPaletteResults");
    if (!input || !results) return;
    
    const query = input.value.trim().toUpperCase();
    results.innerHTML = "";
    
    const commands = [
        { label: "New Claim: Starts a new claim stepper wizard", action: "NEW_CLAIM", desc: "Command", keyword: "NEW CLAIM CREATE START" },
        { label: "Switch Role: Go to Clinic Frontdesk user view", action: "SWITCH_ROLE_USER", desc: "Command", keyword: "ROLE USER CLINIC FRONTDESK STAFF" },
        { label: "Switch Role: Go to National MOH HQ Admin view", action: "SWITCH_ROLE_ADMIN", desc: "Command", keyword: "ROLE ADMIN HQ EXECUTIVE NATIONAL" },
        { label: "Toggle Offline Mode: Intercept Dataverse connection", action: "TOGGLE_OFFLINE", desc: "Command", keyword: "OFFLINE SYNC CONNECT INTERRUPT DISCONNECT" },
        { label: "Sync Dataverse: Sync and Re-index all records", action: "SYNC_DATAVERSE", desc: "Command", keyword: "SYNC DATAVERSE REFRESH RE-INDEX UPDATES" },
        { label: "MOH Policy Rates: Go to subsidy guidelines page", action: "NAV_POLICY", desc: "Command", keyword: "NAVIGATE POLICY RATES SUBSIDY GUIDELINES" },
        { label: "System Logs: Go to Connectivity and Flow Monitor", action: "NAV_LOGS", desc: "Command", keyword: "NAVIGATE LOGS CONNECTIVITY MONITOR RUNS" },
        { label: "AI Copilot: Slide out Copilot Studio chatbot helper", action: "TRIGGER_COPILOT", desc: "Command", keyword: "COPILOT ASSISTANT ROBOT CHAT BOT HELP" }
    ];
    
    const matchedCmds = commands.filter(c => 
        c.label.toUpperCase().includes(query) || 
        c.keyword.toUpperCase().includes(query) ||
        query === ""
    );
    
    matchedCmds.forEach(c => {
        const item = document.createElement("div");
        item.className = "command-palette-item";
        item.onclick = () => executeCommandPaletteAction(c.action);
        item.innerHTML = `
            <div>
                <strong>${c.label.split(":")[0]}</strong>
                <p style="margin:2px 0 0; font-size:11px; color:var(--text-muted);">${c.label.split(":")[1] || c.label}</p>
            </div>
            <span class="badge badge-gray">${c.desc}</span>
        `;
        results.appendChild(item);
    });
    
    if (query !== "") {
        const matchedPatients = PATIENTS.filter(p => 
            p.name.toUpperCase().includes(query) || 
            p.nric.toUpperCase().includes(query)
        );
        
        matchedPatients.forEach(p => {
            const item = document.createElement("div");
            item.className = "command-palette-item";
            item.onclick = () => executeCommandPaletteAction("START_PATIENT_CLAIM", p.nric);
            
            let cardBadge = "badge-gray";
            if (p.cardType.includes("Blue")) cardBadge = "badge-blue";
            if (p.cardType.includes("Orange")) cardBadge = "badge-orange";
            if (p.cardType.includes("Green")) cardBadge = "badge-green";
            
            item.innerHTML = `
                <div>
                    <strong>Patient: ${p.name} (${p.nric})</strong>
                    <p style="margin:2px 0 0; font-size:11px; color:var(--text-muted);">Start new claim transaction immediately</p>
                </div>
                <span class="badge ${cardBadge}">${p.cardType.split(" ")[0]}</span>
            `;
            results.appendChild(item);
        });
    }
}

function executeCommandPaletteAction(action, param) {
    toggleCommandPalette();
    
    switch (action) {
        case "NEW_CLAIM":
            switchPortalTab('claims');
            setRole('user');
            switchNav('dashboard');
            initiateNewClaim();
            break;
        case "SWITCH_ROLE_USER":
            switchPortalTab('claims');
            setRole('user');
            break;
        case "SWITCH_ROLE_ADMIN":
            switchPortalTab('claims');
            setRole('admin');
            break;
        case "TOGGLE_OFFLINE":
            switchPortalTab('logs');
            const chk = document.getElementById("chkOfflineMode");
            if (chk) {
                chk.checked = !chk.checked;
                toggleOfflineMode(chk.checked);
            }
            break;
        case "SYNC_DATAVERSE":
            if (isOffline) {
                alert("Cannot sync: System is offline. Enable connection first.");
            } else {
                syncOfflineQueue();
                refreshClinicDashboard();
                refreshAdminDashboard();
                renderGlobalClaimsTable();
                alert("Dataverse tables successfully synchronized.");
            }
            break;
        case "NAV_POLICY":
            switchPortalTab('policy');
            break;
        case "NAV_LOGS":
            switchPortalTab('logs');
            break;
        case "TRIGGER_COPILOT":
            toggleCopilot();
            break;
        case "START_PATIENT_CLAIM":
            switchPortalTab('claims');
            setRole('user');
            switchNav('dashboard');
            initiateNewClaim();
            simulateOcrScan(param);
            break;
    }
}

// ==========================================================
// HOMEPAGE ELIGIBILITY CHECKER & ACTIONS
// ==========================================================

function handleQuickNricCheck(val) {
    const resultWrapper = document.getElementById("quickCheckerResult");
    if (!resultWrapper) return;

    if (!val || val.trim().length < 9) {
        // Reset to placeholder
        resultWrapper.className = "checker-result-wrapper";
        resultWrapper.innerHTML = `
            <div class="result-placeholder">
                <svg width="40" height="40" fill="none" stroke="currentColor" stroke-width="1.5" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M15 9h3.75M15 12h3.75M15 15h3.75M9 19.5h10.5a2.25 2.25 0 002.25-2.25V6.75A2.25 2.25 0 0019.5 4.5H9A2.25 2.25 0 006.75 6.75v10.5A2.25 2.25 0 009 19.5zm6-10.5h-6M9 12h-6M9 15h-6M9 18H3"></path>
                </svg>
                <p>Enter patient NRIC above to run standard verification against national registry database.</p>
            </div>
        `;
        return;
    }

    const cleanedVal = val.trim().toUpperCase();
    const patient = PATIENTS.find(p => p.nric.toUpperCase() === cleanedVal);

    if (patient) {
        let cardTheme = "blue";
        if (patient.cardType.includes("Orange")) cardTheme = "orange";
        if (patient.cardType.includes("Green")) cardTheme = "green";
        if (patient.cardType.includes("Pioneer")) cardTheme = "pg";
        if (patient.cardType.includes("Merdeka")) cardTheme = "mg";

        resultWrapper.className = "checker-result-wrapper has-result";
        resultWrapper.innerHTML = `
            <div class="result-card-details">
                <div class="chas-card-preview ${cardTheme}" style="margin: 0; width: 280px; height: 168px; padding: 18px; box-shadow: var(--shadow-sm); flex-shrink: 0;">
                    <div class="card-gov-text" style="font-size: 8px;">Republic of Singapore MOH</div>
                    <div class="card-nric" style="font-size: 15px; margin-top: 4px;">${patient.nric}</div>
                    <div class="card-name" style="font-size: 11px;">${patient.name}</div>
                    <div class="card-type-label" style="font-size: 13px;">CHAS ${patient.cardType.split(" ")[0]}</div>
                </div>
                <div class="result-fields-grid">
                    <div class="result-field-item">
                        <label>Full Name</label>
                        <span>${patient.name}</span>
                    </div>
                    <div class="result-field-item">
                        <label>Subsidy Tier</label>
                        <span>CHAS ${patient.cardType}</span>
                    </div>
                    <div class="result-field-item">
                        <label>Remaining Balance</label>
                        <span style="color: var(--accent-green); font-size: 18px;">$${patient.remainingBalance.toFixed(2)}</span>
                    </div>
                    <div class="result-field-item">
                        <label>Card Expiry</label>
                        <span>${patient.expiryDate}</span>
                    </div>
                </div>
            </div>
            <div class="result-action-row">
                <button class="btn btn-primary" onclick="initiateClaimFromChecker('${patient.nric}')" style="display: inline-flex; align-items: center; gap: 6px;">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
                    Create Claim for ${patient.name.split(" ")[0]}
                </button>
            </div>
        `;
    } else {
        resultWrapper.className = "checker-result-wrapper has-result";
        resultWrapper.innerHTML = `
            <div class="result-card-details" style="width: 100%;">
                <div style="display:flex; align-items:center; gap:12px; color: var(--accent-orange); margin-bottom: 8px;">
                    <svg width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                        <path stroke-linecap="round" stroke-linejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"></path>
                    </svg>
                    <strong style="font-size: 15px;">NRIC Not Found in Registry</strong>
                </div>
                <p style="font-size: 13px; color: var(--text-muted); line-height: 1.5;">
                    Patient NRIC <strong>${cleanedVal}</strong> is not registered under any active CHAS/PG/MG subsidy tier. You can still start a manual claim draft.
                </p>
            </div>
            <div class="result-action-row">
                <button class="btn btn-secondary" onclick="initiateClaimFromChecker('${cleanedVal}')" style="display: inline-flex; align-items: center; gap: 6px;">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
                    Create Manual Claim Draft
                </button>
            </div>
        `;
    }
}

function triggerQuickNricButton() {
    const val = document.getElementById("quickNricInput").value;
    handleQuickNricCheck(val);
}

function initiateClaimFromChecker(nric) {
    // Switch to claims workspace tab
    switchPortalTab('claims');
    
    // Ensure role is user
    setRole('user');
    
    // Start new claim workflow
    initiateNewClaim();
    
    // Fill the NRIC in Step 1
    const nricInput = document.getElementById("nricInput");
    if (nricInput) {
        nricInput.value = nric;
        // Trigger verification simulation
        onNricInput(nric);
    }
}

// Announcements / Circulars data
const ANNOUNCEMENTS = {
    'circ1': {
        title: "MOH Circular No. 12/2026",
        date: "May 18, 2026",
        content: `
            <p><strong>To: All CHAS Partner General Practitioners (GPs)</strong></p>
            <br>
            <p>Please note that effective from June 1, 2026, the maximum daily limits for chronic disease single consultation subsidies under CHAS Orange and Blue tiers will be updated as follows:</p>
            <ul>
                <li>CHAS Blue: Up to $85.00 per visit (capped at $340.00/year for single chronic)</li>
                <li>CHAS Orange: Up to $55.00 per visit (capped at $220.00/year for single chronic)</li>
            </ul>
            <br>
            <p>Please ensure your clinic management systems are updated to sync with Dataverse billing pipelines accordingly.</p>
        `
    },
    'circ2': {
        title: "CHAS Dental Auditing Guidelines",
        date: "May 10, 2026",
        content: `
            <p><strong>To: All CHAS Accredited Dental Practitioners</strong></p>
            <br>
            <p>MOH HQ Auditing Division has updated the compliance criteria for complex dental procedures (specifically surgical wisdom teeth extractions):</p>
            <ul>
                <li>Claims must include a valid panoramic X-ray image reference ID.</li>
                <li>Itemized billing must separately list surgery fees, local anesthesia, and sterile packs.</li>
                <li>Anomalies flagged during real-time Dataverse submission will be routed to a manual caseworker queue and may delay reimbursement.</li>
            </ul>
        `
    }
};

function showAnnouncementDetail(id) {
    const circular = ANNOUNCEMENTS[id];
    if (circular) {
        document.getElementById("announcementModalTitle").textContent = circular.title;
        document.getElementById("announcementModalContent").innerHTML = `
            <div style="font-size: 12px; color: var(--text-muted); margin-bottom: 12px;">Published: ${circular.date}</div>
            ${circular.content}
        `;
        document.getElementById("announcementModal").style.display = "flex";
    }
}

function closeAnnouncementModal() {
    document.getElementById("announcementModal").style.display = "none";
}
