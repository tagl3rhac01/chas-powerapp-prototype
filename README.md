# CHAS Claim Submission Workflow Portal

An advanced interactive mock prototype demonstrating the seamless integration of an embedded Canvas Power Apps component, Dataverse database, and Power Automate Cloud Flow pipelines for Singapore's Community Health Assist Scheme (CHAS) claim submission.

Designed with a premium dark-slate and Power Purple aesthetic to match modern enterprise Power Platform portals.

---

## 🚀 Key Features

### 1. Collapsible Sidebar Navigation
- Sleek collapsible sidebar shell (`aside.app-sidebar`) with fully responsive links, brand identifiers, and role triggers.
- Expanded (260px) and collapsed (76px) states, with layouts shifting automatically.
- Sidebar state is fully persisted across sessions using `localStorage`.
- Consolidates administrative profile controls, sync indicators, notification dropdowns, and search controls at the bottom of the sidebar.

### 2. Responsive Device Simulator Drawer
- Right-aligned slide-out drawer providing responsive layout previews (Fluid Desktop View, Tablet Screen Size, Mobile Screen Size).
- Styled with premium glassmorphism (`backdrop-filter`) and purple/slate options.
- Includes a clean circular red close/cancel toggle to return to the active claims board.

### 3. Unified Claim Stepper Workspace (Canvas Component Shell)
- Multi-step claims wizard simulating a responsive embedded Canvas App component (`CHAS-Claim-App`).
- **Interactive Steps:**
  1. **Patient Visit & Eligibility Verification:** Search/verify NRIC tier eligibility.
  2. **Consultation & Treatment Records:** Record fees and diagnosis descriptions.
  3. **Applied Subsidy & Billing:** Auto-calculate CHAS caps based on card type and remaining balance.
  4. **Pre-Audit & AI Checks:** Review validation results.
  5. **MOH Submission Pipeline:** Trigger simulated Power Automate flow.
  6. **Flow Processing:** High-fidelity automation logs indicating steps and delays.
  7. **MOH Reimbursement Verification:** Reconcile transaction reference tokens.
  8. **Compliance Closing:** Reconcile data records and close claim.

### 4. Smart AI Capabilities
- **AI Voice Dictation (CMS Frontdesk):** Speech-to-claim dictation overlay allowing users to dictate consultation text (using voice scenario presets) and auto-populate claim parameters.
- **AI Builder OCR Parser (GP Doctor Terminal):** Simulates invoice document processing to parse diagnoses and consultation/treatment fees automatically from mock PDFs.
- **AI Pre-Audit Engine (MOH Regulations):** Scans payloads against Dataverse schemas to detect critical anomalies (re-billing duplicates, low card balances, expired cards, and acute limits) before submitting. Includes an **"Auto-Heal"** resolver helper.

### 5. Government HQ Analytics Dashboard
- **Glassmorphic Singapore Geo Map:** Fully interactive map HUD displaying real-time metrics across region clinic networks (North, South, East, West, Central). Styled with semi-transparent region shapes, vibrant outlines, drop-shadows, and a grid blueprint background.
- **List / Kanban Layout Segments:** High-fidelity segment controls toggling between list dashboards and a fully featured Kanban board (Draft, Ingested, Processing, Approved, Flagged, Reimbursed).
- **Core Database Manager:** Export active claim tables to spreadsheet format or bulk import mock files (`claims_batch_east_accidents.xlsx` / `claims_batch_north_dental.xlsx`) via a Dataverse spreadsheet import wizard.

---

## 🛠️ Technology Stack
- **Structure:** Semantic HTML5 and premium Outfit typography.
- **Logic:** Vanilla Javascript (state-driven client logic, mock API delays, local caching, and custom component triggers).
- **Styling:** Vanilla CSS with custom design tokens, CSS variables, and keyframe animations (`@keyframes spin` for loading spinners/cogs).
- **Icons:** 100% vector SVG icons with adaptive sizing and colors (`stroke="currentColor"`).

---

## 🏃 Run the Application Locally

1. Clone this repository to your local machine.
2. Ensure you have Python installed.
3. Open a terminal in the project directory and run the development server:
   ```bash
   python server.py
   ```
4. Open your browser and navigate to:
   ```
   http://localhost:8000
   ```
5. Enjoy testing the prototype with caching fully disabled for real-time development.
