// CHAS Claim Portal - Seed & Mock Data for 130 Clinics
// Simulated Dataverse tables for Client/Stakeholder Presentation

// 1. Generate 130 Clinics across Singapore
const REGIONS = ["North", "South", "East", "West", "Central"];
const CLINIC_BRANDS = [
    "Healthway Medical", "Raffles Medical", "Q&M Dental Surgery", 
    "SMC Medical Clinic", "My Family Clinic", "OneCare Clinic", 
    "Acumed Medical", "Alliance Clinic", "Unity Family Medicine"
];
const DISTRICTS = {
    "North": ["Woodlands", "Yishun", "Sembawang", "Admiralty"],
    "South": ["Bukit Merah", "Queenstown", "Telok Blangah", "HarbourFront"],
    "East": ["Tampines", "Bedok", "Pasir Ris", "Paya Lebar", "Geylang"],
    "West": ["Jurong East", "Clementi", "Choa Chu Kang", "Bukit Batok", "Pioneer"],
    "Central": ["Toa Payoh", "Bishan", "Ang Mo Kio", "Novena", "Marina Bay"]
};

function generateClinics() {
    const list = [];
    // Seed 10 flagship clinics explicitly
    const flagships = [
        { name: "Raffles Medical (Marina Bay Sands)", region: "Central", code: "GP001", bank: "DBS *******4920" },
        { name: "Q&M Dental Surgery (Toa Payoh)", region: "Central", code: "DT002", bank: "OCBC *******9132" },
        { name: "Healthway Medical (Jurong East)", region: "West", code: "GP003", bank: "UOB *******1182" },
        { name: "My Family Clinic (Tampines)", region: "East", code: "GP004", bank: "DBS *******8821" },
        { name: "OneCare Clinic (Woodlands)", region: "North", code: "GP005", bank: "OCBC *******7749" },
        { name: "Acumed Medical (Clementi)", region: "West", code: "GP006", bank: "UOB *******3301" },
        { name: "Raffles Medical (Bishan)", region: "Central", code: "GP007", bank: "DBS *******0248" },
        { name: "Q&M Dental (Bedok)", region: "East", code: "DT008", bank: "OCBC *******8499" },
        { name: "Unity Family Clinic (Yishun)", region: "North", code: "GP009", bank: "UOB *******2910" },
        { name: "SMC Medical Clinic (Bukit Merah)", region: "South", code: "GP010", bank: "DBS *******5538" }
    ];

    flagships.forEach(c => list.push(c));

    // Programmatically generate remaining up to 130
    for (let i = 11; i <= 130; i++) {
        const brand = CLINIC_BRANDS[Math.floor(Math.random() * CLINIC_BRANDS.length)];
        const isDental = brand.includes("Dental");
        const region = REGIONS[Math.floor(Math.random() * REGIONS.length)];
        const subDistricts = DISTRICTS[region];
        const subDistrict = subDistricts[Math.floor(Math.random() * subDistricts.length)];
        const code = (isDental ? "DT" : "GP") + String(i).padStart(3, '0');
        const bankName = ["DBS", "OCBC", "UOB"][Math.floor(Math.random() * 3)];
        const bankAcc = bankName + " *******" + Math.floor(1000 + Math.random() * 9000);

        list.push({
            name: `${brand} (${subDistrict})`,
            region: region,
            code: code,
            bank: bankAcc
        });
    }
    return list;
}

const CLINICS = generateClinics();

// 2. Sample Patients with specific CHAS card types & limits
const PATIENTS = [
    {
        nric: "S9213456A",
        name: "Tan Min Jie",
        cardType: "Blue",
        cardNumber: "CHAS-B-88390",
        expiryDate: "2028-12-31",
        remainingBalance: 420.50
    },
    {
        nric: "S8539201D",
        name: "Fatimah Abu Bakar",
        cardType: "Orange",
        cardNumber: "CHAS-O-41908",
        expiryDate: "2027-06-30",
        remainingBalance: 245.00
    },
    {
        nric: "T0238192G",
        name: "Priyah d/o Raman",
        cardType: "Green",
        cardNumber: "CHAS-G-11928",
        expiryDate: "2029-03-31",
        remainingBalance: 120.00
    },
    {
        nric: "S4210928J",
        name: "Lim Bee Geok",
        cardType: "Pioneer Generation (PG)",
        cardNumber: "CHAS-PG-00293",
        expiryDate: "LIFETIME",
        remainingBalance: 980.00
    },
    {
        nric: "S5548102C",
        name: "Chong Wei Sheng",
        cardType: "Merdeka Generation (MG)",
        cardNumber: "CHAS-MG-11082",
        expiryDate: "LIFETIME",
        remainingBalance: 650.00
    },
    {
        // Patient with low balance to test AI warning limit
        nric: "S9874102F",
        name: "Darren Ng",
        cardType: "Orange",
        cardNumber: "CHAS-O-22839",
        expiryDate: "2026-08-15",
        remainingBalance: 15.00 
    },
    {
        // Patient with expired card to test AI audit check
        nric: "S8012345H",
        name: "Karthik Subramaniam",
        cardType: "Blue",
        cardNumber: "CHAS-B-00284",
        expiryDate: "2025-01-01",
        remainingBalance: 350.00
    }
];

// 3. Helper to generate realistic historical claims for statistics
function generateHistoricalClaims() {
    const claims = [];
    const visitTypes = [
        { type: "Acute Simple", totalRange: [30, 60], subsidy: { Blue: 28.50, Orange: 18.50, Green: 0, PG: 38.50, MG: 28.50 } },
        { type: "Acute Complex", totalRange: [120, 200], subsidy: { Blue: 135.00, Orange: 75.00, Green: 0, PG: 145.00, MG: 105.00 } },
        { type: "Chronic Single", totalRange: [80, 150], subsidy: { Blue: 90.00, Orange: 60.00, Green: 0, PG: 110.00, MG: 85.00 } },
        { type: "Chronic Joint", totalRange: [150, 300], subsidy: { Blue: 135.00, Orange: 90.00, Green: 0, PG: 160.00, MG: 125.00 } },
        { type: "Dental Preventive", totalRange: [50, 100], subsidy: { Blue: 50.00, Orange: 30.00, Green: 0, PG: 70.00, MG: 50.00 } },
        { type: "Dental Surgical", totalRange: [200, 600], subsidy: { Blue: 256.50, Orange: 170.50, Green: 0, PG: 300.00, MG: 220.00 } }
    ];

    const statuses = [
        { status: "Reimbursed", step: 8, weight: 80 },
        { status: "Approved", step: 7, weight: 10 },
        { status: "Submitted", step: 6, weight: 5 },
        { status: "Flagged/Error", step: 4, weight: 3 },
        { status: "Draft", step: 2, weight: 2 }
    ];

    // Seed 100 realistic claims across different clinics
    for (let i = 1; i <= 150; i++) {
        const id = `CLM-${String(i).padStart(5, '0')}`;
        const clinic = CLINICS[Math.floor(Math.random() * CLINICS.length)];
        const patient = PATIENTS[Math.floor(Math.random() * PATIENTS.length)];
        
        // Select visit type
        const isDental = clinic.code.startsWith("DT");
        const filteredVisitTypes = isDental 
            ? visitTypes.filter(v => v.type.startsWith("Dental"))
            : visitTypes.filter(v => !v.type.startsWith("Dental"));
        const visit = filteredVisitTypes[Math.floor(Math.random() * filteredVisitTypes.length)];

        // Calculate bill
        const minBill = visit.totalRange[0];
        const maxBill = visit.totalRange[1];
        const totalFee = Math.round((minBill + Math.random() * (maxBill - minBill)) * 100) / 100;
        
        // Get card category key
        let cardKey = patient.cardType;
        if (cardKey.includes("Pioneer")) cardKey = "PG";
        if (cardKey.includes("Merdeka")) cardKey = "MG";
        
        const subsidyRate = visit.subsidy[cardKey] || 0;
        const chasSubsidy = Math.min(totalFee, subsidyRate);
        const patientPaid = Math.round((totalFee - chasSubsidy) * 100) / 100;

        // Choose status
        const rand = Math.random() * 100;
        let cumulative = 0;
        let selectedStatus = statuses[0];
        for (const st of statuses) {
            cumulative += st.weight;
            if (rand <= cumulative) {
                selectedStatus = st;
                break;
            }
        }

        // Adjust dates
        const date = new Date();
        date.setDate(date.getDate() - Math.floor(Math.random() * 30)); // random within last 30 days
        
        let txID = "";
        if (selectedStatus.step >= 6) {
            txID = `CP-TX-${Math.floor(10000000 + Math.random() * 90000000)}`;
        }

        let auditScore = 0.02;
        let auditFlags = "";
        if (selectedStatus.status === "Flagged/Error") {
            auditScore = 0.85;
            auditFlags = "CRITICAL: Patient subsidy limit exceeded. Remaining balance is less than applied claim amount.";
        } else if (Math.random() < 0.1) {
            auditScore = 0.15;
            auditFlags = "WARNING: Visit type differs from historical patient patterns.";
        }

        claims.push({
            claimID: id,
            clinicCode: clinic.code,
            clinicName: clinic.name,
            patientNRIC: patient.nric,
            patientName: patient.name,
            patientCardType: patient.cardType,
            visitDate: date.toISOString().split('T')[0],
            visitType: visit.type,
            totalFee: totalFee,
            subsidyApplied: chasSubsidy,
            patientPaid: patientPaid,
            currentStep: selectedStatus.step,
            submissionStatus: selectedStatus.status,
            txID: txID,
            auditScore: auditScore,
            auditFlags: auditFlags,
            reimbursementDate: selectedStatus.step === 8 ? new Date(date.getTime() + 5*24*60*60*1000).toISOString().split('T')[0] : "",
            reimbursementRef: selectedStatus.step === 8 ? `REIMB-${Math.floor(100000 + Math.random() * 900000)}` : ""
        });
    }

    return claims;
}

const HISTORICAL_CLAIMS = generateHistoricalClaims();

// 4. Seeding Notifications
const NOTIFICATIONS = [
    {
        id: "NTF-001",
        clinicCode: "GP003",
        message: "MOH Claim CLM-00102 has been successfully REIMBURSED ($135.00 settled).",
        severity: "Success",
        isRead: false,
        createdOn: "2026-05-22T10:00:00Z"
    },
    {
        id: "NTF-002",
        clinicCode: "GP003",
        message: "AI Audit Alert: Darren Ng has only $15.00 remaining balance. Future subsidies will cap automatically.",
        severity: "Warning",
        isRead: false,
        createdOn: "2026-05-22T09:30:00Z"
    },
    {
        id: "NTF-003",
        clinicCode: "GP003",
        message: "MOH Submission Failed: Claim CLM-00149 rejected by gatekeeper due to EXPIRED card.",
        severity: "Error",
        isRead: false,
        createdOn: "2026-05-22T08:15:00Z"
    },
    {
        id: "NTF-004",
        clinicCode: "ALL",
        message: "HQ Notice: Annual MOH audit scheduled for Central region clinics next week.",
        severity: "Info",
        isRead: false,
        createdOn: "2026-05-22T07:00:00Z"
    }
];

// 5. Mock Invoices for AI OCR Upload Simulator
const MOCK_INVOICES = [
    {
        fileName: "invoice_gp003_respiratory.pdf",
        consultationFee: 45.00,
        treatmentFee: 115.00,
        visitType: "Acute Complex",
        diagnosis: "Complex acute viral influenza with secondary bronchitis"
    },
    {
        fileName: "invoice_dt002_wisdom_extraction.pdf",
        consultationFee: 60.00,
        treatmentFee: 320.00,
        visitType: "Dental Surgical",
        diagnosis: "Surgical extraction of impacted lower right third molar"
    },
    {
        fileName: "invoice_gp005_viral_pharyngitis.pdf",
        consultationFee: 25.00,
        treatmentFee: 15.00,
        visitType: "Acute Simple",
        diagnosis: "Acute simple viral pharyngitis"
    }
];

// 6. Dataverse Table: MOH Policy Rates (MOH_Policy_Rates)
// Can be updated dynamically by AI Circular Parser!
const MOH_POLICY_RATES = [
    { cardType: "Blue", visitType: "Acute Simple", maxSubsidyLimit: 28.50 },
    { cardType: "Blue", visitType: "Acute Complex", maxSubsidyLimit: 135.00 },
    { cardType: "Blue", visitType: "Chronic Single", maxSubsidyLimit: 90.00 },
    { cardType: "Blue", visitType: "Chronic Joint", maxSubsidyLimit: 135.00 },
    { cardType: "Blue", visitType: "Dental Preventive", maxSubsidyLimit: 50.00 },
    { cardType: "Blue", visitType: "Dental Surgical", maxSubsidyLimit: 256.50 },
    
    { cardType: "Orange", visitType: "Acute Simple", maxSubsidyLimit: 18.50 },
    { cardType: "Orange", visitType: "Acute Complex", maxSubsidyLimit: 75.00 },
    { cardType: "Orange", visitType: "Chronic Single", maxSubsidyLimit: 60.00 },
    { cardType: "Orange", visitType: "Chronic Joint", maxSubsidyLimit: 90.00 },
    { cardType: "Orange", visitType: "Dental Preventive", maxSubsidyLimit: 30.00 },
    { cardType: "Orange", visitType: "Dental Surgical", maxSubsidyLimit: 170.50 },

    { cardType: "Green", visitType: "Acute Simple", maxSubsidyLimit: 0.00 },
    { cardType: "Green", visitType: "Acute Complex", maxSubsidyLimit: 0.00 },
    { cardType: "Green", visitType: "Chronic Single", maxSubsidyLimit: 40.00 },
    { cardType: "Green", visitType: "Chronic Joint", maxSubsidyLimit: 60.00 },
    { cardType: "Green", visitType: "Dental Preventive", maxSubsidyLimit: 0.00 },
    { cardType: "Green", visitType: "Dental Surgical", maxSubsidyLimit: 0.00 },

    { cardType: "Pioneer Generation (PG)", visitType: "Acute Simple", maxSubsidyLimit: 38.50 },
    { cardType: "Pioneer Generation (PG)", visitType: "Acute Complex", maxSubsidyLimit: 145.00 },
    { cardType: "Pioneer Generation (PG)", visitType: "Chronic Single", maxSubsidyLimit: 110.00 },
    { cardType: "Pioneer Generation (PG)", visitType: "Chronic Joint", maxSubsidyLimit: 160.00 },
    { cardType: "Pioneer Generation (PG)", visitType: "Dental Preventive", maxSubsidyLimit: 70.00 },
    { cardType: "Pioneer Generation (PG)", visitType: "Dental Surgical", maxSubsidyLimit: 300.00 },

    { cardType: "Merdeka Generation (MG)", visitType: "Acute Simple", maxSubsidyLimit: 28.50 },
    { cardType: "Merdeka Generation (MG)", visitType: "Acute Complex", maxSubsidyLimit: 105.00 },
    { cardType: "Merdeka Generation (MG)", visitType: "Chronic Single", maxSubsidyLimit: 85.00 },
    { cardType: "Merdeka Generation (MG)", visitType: "Chronic Joint", maxSubsidyLimit: 125.00 },
    { cardType: "Merdeka Generation (MG)", visitType: "Dental Preventive", maxSubsidyLimit: 50.00 },
    { cardType: "Merdeka Generation (MG)", visitType: "Dental Surgical", maxSubsidyLimit: 220.00 }
];

// 7. Dataverse Table: Cloud Flow Execution Logs (Cloud_Flow_Logs)
// Logs of background Power Automate integrations
const CLOUD_FLOW_LOGS = [
    { logID: "LOG-001", flowName: "MOH-Claim-Lodgement-Flow", triggeredBy: "GP003", status: "Succeeded", durationMs: 3120, timestamp: "2026-05-22T10:00:15Z", details: "Claim CLM-00102 submitted & approved." },
    { logID: "LOG-002", flowName: "Bank-Reconciliation-Flow", triggeredBy: "SYSTEM", status: "Succeeded", durationMs: 2040, timestamp: "2026-05-22T09:45:00Z", details: "DBS bank payment match successfully cleared." },
    { logID: "LOG-003", flowName: "MOH-Claim-Lodgement-Flow", triggeredBy: "GP003", status: "Failed", durationMs: 2980, timestamp: "2026-05-22T08:15:30Z", details: "Claim CLM-00149 rejected. Reason: Card expired on 2025-01-01." },
    { logID: "LOG-004", flowName: "AI-Circular-Parser-Flow", triggeredBy: "ADMIN", status: "Succeeded", durationMs: 4230, timestamp: "2026-05-22T06:30:10Z", details: "MOH rates PDF parsed. Updates written to Dataverse Policy table." }
];


