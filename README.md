# Multi-Tenant Feature Flag Management System

A high-performance, SaaS-like feature flag management system built with **Node.js, Express, and SQLite**. The system supports multi-tenant isolation (scoped to organizations) and is optimized for **sub-millisecond evaluations (< 1 microsecond)** using a reactive in-memory cache.

---

## ⚡ Key Feature: Ultra-Fast Evaluations
Feature flag evaluations are served entirely from an **in-memory cache** on the backend. 
- **Database Caching**: Evaluations bypass database queries entirely.
- **Performance Benchmark**: Benchmarked with **10,000 checks completed in ~9.2 ms** (averaging **0.92 microseconds** per evaluation).

---

## 👥 System Roles & Portals

The application serves three distinct portals statically from the backend:

### 1. 🛡️ Super Admin Portal (`/super-admin/`)
*Used by the Software Host.*
- **Static Credentials**: Log in with `admin` / `admin123`.
- **Capabilities**: Create organizations and view a list of registered tenants with metadata (flag counts, admin counts).

### 2. ⚙️ Organization Admin Portal (`/org-admin/`)
*Used by Tenant Admins.*
- **Capabilities**: Sign up to a specific organization, log in with custom JWT credentials, and perform full CRUD operations (Create, Read, Update, Delete) on feature flags scoped to their organization.
- **Real-Time Control**: Toggle flag states instantly with an animated iOS-style switch.

### 3. ⚡ End User Portal (`/user/`)
*Used by Clients/Consumers.*
- **Capabilities**: Select an organization and input a feature flag key to verify if it is enabled or disabled.
- **Speed Badge**: Renders evaluation status alongside the exact response latency.

---

## 🛠️ Technology Stack
- **Backend**: Node.js, Express (REST API)
- **Database**: SQLite (persistent storage for Organizations, Users, and Flags)
- **Caching**: In-Memory Hot Cache (`Map`)
- **Auth**: Custom JWT-based authentication (no third-party dependencies)
- **Frontend**: Vanilla HTML5, CSS3 (Glassmorphism & Dark Mode), and JavaScript

---

## 🚀 Setup & Installation

### Prerequisites
Make sure you have [Node.js](https://nodejs.org/) installed (v18+ recommended).

### Quick Start (Windows PowerShell)
A startup script is provided to install dependencies and run the server automatically:
1. Open PowerShell in the project directory.
2. Execute the startup script:
   ```powershell
   .\run_all.ps1
   ```

### Manual Start (All Operating Systems)
If you prefer to start the server manually:
1. Navigate to the `backend` folder:
   ```bash
   cd backend
   ```
2. Install npm packages:
   ```bash
   npm install
   ```
3. Start the Express server:
   ```bash
   npm start
   ```

The application will be running at **`http://localhost:8000`**.

---

## 📖 Step-by-Step Usage Guide

To test the full multi-tenant flow:

1. **Create an Organization**:
   - Go to [http://localhost:8000/super-admin/](http://localhost:8000/super-admin/)
   - Log in with `admin` / `admin123`.
   - Under **Create Organization**, type `Acme Corp` and click **Add Organization**.

2. **Register an Org Admin**:
   - Go to [http://localhost:8000/org-admin/](http://localhost:8000/org-admin/)
   - Click **Sign Up** at the bottom.
   - Select `Acme Corp` from the dropdown, choose a username and password, and click **Create Admin Account**.
   - Log in with your new admin credentials.

3. **Manage Feature Flags**:
   - Inside the Org Admin dashboard, create a new feature flag (e.g. key: `new_dashboard_v2`).
   - Use the status switch to toggle it `ON` or `OFF`.

4. **Verify as an End User**:
   - Go to [http://localhost:8000/user/](http://localhost:8000/user/)
   - Select `Acme Corp` from the dropdown.
   - Input `new_dashboard_v2` and click **Check Status**.
   - The UI will instantly display `🟢 ENABLED` or `🔴 DISABLED` along with the microsecond response speed.

---

## 📊 Run Performance Benchmarks
To verify the sub-millisecond evaluation speed yourself:
1. Open a terminal and go to the `backend` directory.
2. Run the performance test script:
   ```bash
   node test_eval_speed.js
   ```
This script runs 10,000 checks and outputs the average evaluation time.
