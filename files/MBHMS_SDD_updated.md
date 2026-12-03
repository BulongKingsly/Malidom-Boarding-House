# SOFTWARE DESIGN DOCUMENT (SDD)

**University of Baguio — School of Information Technology**  
*Prepared in the format of IEEE Std 1016-2009, Software Design Descriptions, and adapted to the ENGGSF1/ENGGSF2 (Software Engineering 1 & 2) course sequence.*

| Document Field | Value |
|---|---|
| **Project Title** | Malidom Boarding House Management System (MBHMS) |
| **Course** | ENGGSF2 — Software Engineering 2 (1st Semester SY 2026–2027) |
| **Document Version** | Version 2.0 (Post-Midterm Evaluation & Codebase Alignment) |
| **Date** | November 30, 2026 |
| **Adviser** | Erna-Kristi N. Martinez, MIT |
| **Prepared By** | Acejo, Kharl Kim M. (`20224776@s.ubaguio.edu`)<br>Bulong, Kingsly L. (`20244746@s.ubaguio.edu`)<br>Oppas, Roldan P. (`20221421@s.ubaguio.edu`)<br>Osian, Paul Christian E. (`20225550@s.ubaguio.edu`)<br>Palco, Jhelo D. (`20209694@s.ubaguio.edu`) |
| **Repository / Firebase Project** | GitHub: `https://github.com/BulongKingsly/Malidom-Boarding-House`<br>Live Site (GitHub Pages): `https://bulongkingsly.github.io/Malidom-Boarding-House/`<br>Firebase Project: `mbhms-5c6e4` (Angular 20 SPA `fin-lab1`) |

---

## Section-to-Lesson Map

| SDD Section | ENGGSF2 Course Module Lesson |
|---|---|
| 1. Introduction | Lesson 1 — Software Design Fundamentals |
| 2. References | — |
| 3. Architectural Design | Lesson 2 — Software Design Processes |
| 4. Decomposition Description | Lesson 2 & Lesson 4 — Recording Software Designs |
| 5. Dependency Description | Lesson 4 — Recording Software Designs |
| 6. Interface Description | Lesson 4 — Recording Software Designs |
| 7. Data Design | Lesson 5 — Software Design Strategies and Methods |
| 8. Detailed Design | Lesson 6 — Software Construction; Lesson 7 — UI/UX Design Standards |
| 9. Requirements Traceability Matrix (RTM) | Lesson 9 — Final Defense |
| Appendix A: Table of Revisions | Lesson 9 — Final Defense |
| Appendix B: Minutes of Meetings | — |

---

## Table of Contents

- [1. Introduction](#1-introduction)
  - [1.1 Purpose](#11-purpose)
  - [1.2 Scope](#12-scope)
  - [1.3 Definitions, Acronyms, and Abbreviations](#13-definitions-acronyms-and-abbreviations)
  - [1.4 Document Overview](#14-document-overview)
- [2. References](#2-references)
- [3. Architectural Design](#3-architectural-design)
  - [3.1 Logical View](#31-logical-view)
  - [3.2 Physical View](#32-physical-view)
  - [3.3 System View](#33-system-view)
- [4. Decomposition Description](#4-decomposition-description)
  - [4.1 Module Decomposition](#41-module-decomposition)
  - [4.2 Process Description](#42-process-description)
- [5. Dependency Description](#5-dependency-description)
  - [5.1 Dependency Diagram](#51-dependency-diagram)
  - [5.2 Analysis of Circular Dependencies and Coupling Risks](#52-analysis-of-circular-dependencies-and-coupling-risks)
  - [5.3 Dependency Justification](#53-dependency-justification)
- [6. Interface Description](#6-interface-description)
  - [6.1 Interface Summary](#61-interface-summary)
  - [6.2 User Interface](#62-user-interface)
  - [6.3 External System Interfaces](#63-external-system-interfaces)
  - [6.4 Internal Interfaces](#64-internal-interfaces)
  - [6.5 Behavioral View: Sequence Diagrams](#65-behavioral-view-sequence-diagrams)
  - [6.6 Interface Contracts](#66-interface-contracts)
- [7. Data Design](#7-data-design)
  - [7.1 Entity-Relationship Diagram (ERD)](#71-entity-relationship-diagram-erd)
  - [7.2 Data Description and Data Dictionary](#72-data-description-and-data-dictionary)
- [8. Detailed Design](#8-detailed-design)
  - [8.1 Algorithm and Component Design](#81-algorithm-and-component-design)
  - [8.2 HCI and UI/UX Design](#82-hci-and-uiux-design)
- [9. Requirements Traceability Matrix (RTM)](#9-requirements-traceability-matrix-rtm)
- [Appendix A: Table of Revisions](#appendix-a-table-of-revisions)
- [Appendix B: Minutes of Meetings](#appendix-b-minutes-of-meetings)

---

## List of Figures

- **Figure 3-1.** MBHMS Logical View (Layered Component-Service-Serverless Architecture)
- **Figure 3-2.** MBHMS Physical and Deployment View (Client Browsers, GitHub Pages, Firebase `mbhms-5c6e4`, Semaphore SMS API v4)
- **Figure 3-3.** MBHMS System View (Angular Standalone Components, Guards, Services, Cloud Functions v2, and Backing Services)
- **Figure 4-1.** Context Diagram of MBHMS
- **Figure 4-2.** Functional Decomposition Diagram of MBHMS (Eight Implemented Modules)
- **Figure 4-3.** Sequence Diagram: Tenant Application Submission and Administrator Approval with Atomic Account Provisioning
- **Figure 4-4.** Sequence Diagram: Pending Lease Confirmation and Advance/Deposit Initialization
- **Figure 4-5.** Sequence Diagram: Tenant Lease Renewal Request and Administrator Decision
- **Figure 5-1.** MBHMS Internal Module and External Platform Dependency Graph (Verified DAG)
- **Figure 6-1.** Sequence Diagram: Account Login and Role-Based Access Control
- **Figure 6-2.** Sequence Diagram: Tenant Digital Payment Proof Submission and Administrator Verification
- **Figure 6-3.** Sequence Diagram: Direct Payment Recording by Administrator and Instant Account Credit Application
- **Figure 6-4.** Sequence Diagram: Utility Bill Generation and Scheduled Monthly Rent Billing with SMS Reminders
- **Figure 6-5.** Sequence Diagram: Password Recovery via Firebase Authentication
- **Figure 7-1.** Integrated Entity-Relationship Diagram (ERD) — Malidom Boarding House Management System (22 Collections)
- **Figure 7-2.** Modular ERD — Domain A: Identity, Onboarding, Rooms, and Occupancy
- **Figure 7-3.** Modular ERD — Domain B: Billing, Security Deposits, and Payment Verification
- **Figure 7-4.** Modular ERD — Domain C: Maintenance Requests, Tenant Reports, and Room Transfers
- **Figure 7-5.** Modular ERD — Domain D: Community Announcements, Threaded Comments, Reactions, and Notification Delivery

## List of Tables

- **Table 1-1.** Definitions, Acronyms, and Abbreviations
- **Table 3-1.** Technology Stack and Verified Package Versions
- **Table 4-1.** Module Decomposition of MBHMS
- **Table 4-2.** Concurrency Coordination Mechanisms Across Implemented Modules
- **Table 5-1.** Internal and External Dependency Justification Matrix
- **Table 6-1.** MBHMS Interface Summary
- **Table 6-2.** Implemented Application Routes and Access Guards
- **Table 6-3.** Module and Cloud Function Interface Contracts (31 Cloud Functions and Core Angular Services)
- **Table 7-1.** MBHMS Data Dictionary (`DD001`–`DD265`)
- **Table 7-2.** Firebase Cloud Storage Media Object Paths and Validation Constraints
- **Table 8-1.** Component-Level Design Patterns Applied in MBHMS
- **Table 8-2.** HCI and UI/UX Heuristic Evaluation Across Implemented Screens (Nielsen's Five Core Usability Rules)
- **Table 9-1.** Requirements Traceability Matrix (RTM)
- **Table A-1.** Document Table of Revisions (Prelim, Midterm Evaluation, and Codebase Alignment)

---

## 1. Introduction

### 1.1 Purpose

This Software Design Document (SDD) specifies the verified technical design of the **Malidom Boarding House Management System (MBHMS)**, translating the functional and non-functional requirements established in the project's Software Requirements Specification (SRS) into an implementation-faithful, traceable architecture (Acejo et al., 2026; ISO/IEC/IEEE, 2018). The document conforms to **IEEE Std 1016-2009**, organizing design information into standardized viewpoints—context, composition, dependency, interface, data, and algorithmic detail—tailored to the concerns of system stakeholders (IEEE, 2009; Pressman, 2010; Sommerville, 2016).

This SDD serves the development team, the ENGGSF2 course instructor and evaluation panel, quality assurance reviewers, the Malidom Boarding House landlord/administrator, and future maintainers who will extend, deploy, or audit the production codebase. Every architectural, behavioral, interface, and data statement in Version 2.0 is derived directly from the implemented Angular 20 and Firebase source code in the project workspace.

### 1.2 Scope

MBHMS is a cloud-hosted, responsive single-page web application (SPA) built to centralize and automate day-to-day boarding house operations for **Malidom Boarding House** (`README.md`, `src/app/app.routes.ts`, `functions/src/index.ts`). The implemented system encompasses eight operational modules:

1. **Authentication and Access Control:** Email/password authentication via Firebase Authentication, role-based routing (`admin` and `tenant`), password reset emails, in-app password updates, and database/storage security rule enforcement (`src/app/auth.service.ts`, `src/app/auth.guard.ts`, `firestore.rules`, `storage.rules`).
2. **Public Landing and Tenant Onboarding:** Public browsing of available rooms with photo galleries and capacity indicators, online residency application submission with SMS opt-in consent, self-service application status lookup by email, and transactional administrator approval/rejection with automatic competing-application rejection (`src/app/landing-page/`, `src/app/tenant-application/`, `src/app/application-status/`, `src/app/admin-applications/`).
3. **Account and Profile Management:** Tenant contact, emergency contact, SMS preference, and compressed profile-photo updates; administrator SMS alert phone configuration; digital payment method (GCash and Bank Transfer) configuration with QR images; and cascading tenant account deletion (`src/app/tenant-profile/`, `src/app/admin-settings/`, `src/app/admin-profile/`).
4. **Room and Occupancy Management:** Unit CRUD, room classification (`Single`, `Shared`, `Suite`), occupancy capacity tracking (`maxOccupancyCapacity`, `currentOccupants`), base rent and deposit configuration, photo galleries, and occupancy-guarded room deletion (`src/app/admin-dashboard/`, `src/app/tenant-management/tenant.service.ts`).
5. **Tenant and Lease Lifecycle:** Tenant directory search and filtering, transactional pending-lease confirmation (generating advance rent bills and security deposit ledgers), 45-day-window lease renewal requests and approvals, and room transfer request workflows (`src/app/tenant-management/`, `src/app/admin-leases/`, `src/app/admin-transfers/`).
6. **Billing, Security Deposit, and Payment Verification:** Scheduled monthly rent generation via Cloud Scheduler (`Asia/Manila`), individual and occupant-weighted shared-room utility/penalty/other bill creation with embedded electricity/water meter readings, printable itemized utility statements, automatic overdue surcharge application and billing-extension due-date reconciliation, security deposit tracking, tenant digital payment proof submission (GCash/Bank) with duplicate-reference locks, instant account-credit payment application, and administrator payment verification/direct recording (`src/app/admin-billing/`, `src/app/tenant-payments/`, `src/app/tenant-billing/`, `functions/src/`).
7. **Maintenance and Tenant Reports:** Tenant submission of prioritized maintenance requests (with photo uploads) and structured tenant reports (`Complaint`, `Billing Extension`, `Lease Renewal`, `Property Damage Incident`), administrator workflow management, chronological activity timelines, and automatic high-priority maintenance SMS alerts (`src/app/tenant-requests/`, `src/app/admin-maintenance/`, `src/app/admin-reports/`).
8. **Notification and Community Communication:** General and room-targeted community announcements with image attachments, emergency SMS broadcasts, threaded comments and nested replies, seven-type emoji reactions, per-user read tracking, real-time in-app notification bells, and Semaphore SMS v4 delivery logging (`src/app/admin-announcements/`, `src/app/tenant-notifications/`, `src/app/community-notification-thread.component.ts`, `src/app/notification-bell/`).

**Alignment with United Nations Sustainable Development Goals (SDGs):**  
MBHMS directly supports **SDG 9 (Industry, Innovation, and Infrastructure)** by replacing manual paper ledgers and ad-hoc messaging in small-scale residential property management with resilient, cloud-hosted digital infrastructure, and **SDG 11 (Sustainable Cities and Communities)** by promoting transparent billing, timely maintenance resolution, and documented housing administration for urban boarding-house residents (United Nations, 2015).

> TODO: Verify whether the team's approved ENGGSF1/ENGGSF2 SRS specifies additional or different SDG targets (e.g., SDG 4 or specific SDG 9/11 target sub-numbers) and align wording if needed.

**Explicit Out-of-Scope and Unimplemented Boundaries:**  
Consistent with the verified codebase (`src/app/`, `functions/src/`, `firebase.json`), MBHMS does **not** include:
- Automated online payment gateway checkout or webhook callbacks (GCash and Bank transfers are paid externally by the tenant and verified via uploaded proof of payment in `paymentSubmissions`).
- Automated third-party email dispatch beyond Firebase Authentication's built-in password reset email (`sendPasswordResetEmail`); there is no Gmail API or OAuth 2.0 mail integration.
- Physical utility smart-meter hardware integration (meter readings are entered manually by the administrator in `BillingManagementComponent` and persisted inside `bills.utilityDetails`).
- Financial, occupancy, lease, or maintenance aggregate export/PDF report builders (the `/admin/reports` route manages tenant-filed reports, while printable statements are limited to individual utility bill views via `window.print()`).
- A standalone system-wide `auditLogs` table or viewer (immutable financial and delivery records are persisted across `payments`, `paymentSubmissions`, `smsDeliveryAttempts`, `notificationDeliveryEvents`, and request `activityHistory` arrays).
- Internet service subscription billing, legal notarization of leases, offline-first operation, or native iOS/Android app-store distribution.

### 1.3 Definitions, Acronyms, and Abbreviations

Table 1-1 defines every technical term, acronym, and platform name used throughout this SDD.

**Table 1-1.** *Definitions, Acronyms, and Abbreviations*

| Term / Acronym | Definition |
|---|---|
| **Angular** | A TypeScript-based front-end framework for building single-page web applications using standalone components, dependency injection, signals, and client-side routing; MBHMS uses Angular 20 (Angular, n.d.). |
| **API** | Application Programming Interface; a defined contract through which software components or remote services exchange requests and responses (Bass et al., 2021). |
| **BaaS** | Backend as a Service; a cloud model—implemented here via Google Firebase—that provides managed authentication, database, object storage, and serverless compute without dedicated server administration (Firebase, n.d.-a). |
| **Cloud Firestore** | Google Firebase's serverless NoSQL document-oriented database storing MBHMS records in hierarchical collections and documents with real-time listeners, ACID transactions, and declarative security rules (Firebase, n.d.-a). |
| **Cloud Functions for Firebase (v2)** | Event-driven serverless compute running Node.js 22 backend functions triggered by HTTPS callables (`onCall`), Firestore document writes (`onDocumentCreated`, `onDocumentUpdated`), or Cloud Scheduler (`onSchedule`) (Firebase, n.d.-b). |
| **Cloud Scheduler** | Google Cloud's managed cron job service that invokes MBHMS scheduled billing and extension-reconciliation functions in the `Asia/Manila` time zone (Google Cloud, n.d.). |
| **Cloud Storage for Firebase** | Managed cloud object storage used by MBHMS to store room galleries, tenant profile avatars, announcement/comment photos, request attachments, payment QR codes, and payment proof receipts (Firebase, n.d.-d). |
| **Concurrency** | Simultaneous execution of multiple user sessions or background jobs operating on shared data, requiring atomic transactions, deterministic IDs, or lock documents to preserve consistency (Bernstein et al., 1987; Kleppmann, 2017). |
| **CORS** | Cross-Origin Resource Sharing; HTTP header policy controlling which browser origins may access Firebase Cloud Storage buckets (`storage.cors.json`) (Fielding et al., 2022). |
| **DAG** | Directed Acyclic Graph; a directed dependency graph containing zero circular paths between modules, supporting clean layering and independent testing (Martin, 2003). |
| **Database Transaction** | An atomic unit of read-and-write database operations executed via Firestore `runTransaction` that either commits completely or aborts cleanly under contention, preventing partial state updates (Elmasri & Navathe, 2016; Firebase, n.d.-a). |
| **Deterministic Document ID** | A Firestore document identifier derived predictably from domain keys (such as `rent-{tenantId}-{YYYY-MM}` or a SHA-256 hash) to guarantee idempotency and prevent duplicate records under retries (Kleppmann, 2017). |
| **ERD** | Entity-Relationship Diagram; a visual data model depicting collections/entities, primary and foreign keys, attributes, and Crow's Foot cardinalities (Elmasri & Navathe, 2016). |
| **FIFO Allocation** | First-In, First-Out payment allocation strategy used by `calculateBillPaymentAllocation`, sorting unpaid bills by ascending `dueDate` so the earliest obligation is settled first (`functions/src/payment-allocation.ts`). |
| **Firebase Authentication** | Managed identity service handling email/password credential hashing, JWT ID token issuance, session refresh, and password-reset emails for MBHMS users (Firebase, n.d.-c). |
| **GitHub Pages** | Static web hosting service backed by GitHub Actions CI/CD that builds and serves the compiled Angular SPA bundle (`dist/fin-lab1/browser`) over HTTPS (GitHub, n.d.). |
| **HCI** | Human-Computer Interaction; the discipline governing interface usability, accessibility, and user experience evaluation against heuristics such as Nielsen's usability rules (Nielsen, 1994). |
| **HTTPS** | Hypertext Transfer Protocol Secure; HTTP requests and responses encrypted in transit using TLS between client browsers, GitHub Pages, Firebase, and Semaphore (Fielding et al., 2022; Rescorla, 2018). |
| **IEEE** | Institute of Electrical and Electronics Engineers; standards body publishing IEEE Std 1016-2009 for Software Design Descriptions (IEEE, 2009). |
| **JWT** | JSON Web Token; compact signed token issued by Firebase Authentication (`request.auth.token`) carrying user identity claims verified by Firestore Security Rules and Cloud Functions (Jones et al., 2015). |
| **Layered Architecture** | Architectural style partitioning software into distinct horizontal responsibilities—Presentation, Application Services, Serverless Backend, and Managed Data/External Services—where upper layers depend downward (Bass et al., 2021; Fowler, 2002). |
| **MBHMS** | Malidom Boarding House Management System. |
| **Observable / BehaviorSubject** | Reactive stream primitives from RxJS used by Angular services (`AuthService`, `TenantService`, `SyncedCollection`) to push real-time Firestore state changes to subscribed UI components (RxJS, n.d.). |
| **RBAC** | Role-Based Access Control; security model restricting routes, Cloud Functions, and Firestore/Storage access according to assigned roles (`admin` or `tenant`) and `accountStatus` (Sandhu et al., 1996). |
| **RTM** | Requirements Traceability Matrix; cross-reference table linking functional and non-functional requirements to design sections, implementation files, and test evidence (ISO/IEC/IEEE, 2018). |
| **RxJS** | Reactive Extensions for JavaScript; library providing observables, subjects, and operators used throughout Angular services and real-time Firestore streams (RxJS, n.d.). |
| **SDG** | Sustainable Development Goal; one of the 17 global development targets established by the United Nations 2030 Agenda (United Nations, 2015). |
| **Semaphore** | Third-party Philippine SMS gateway whose REST API v4 (`https://api.semaphore.co/api/v4/messages`) MBHMS invokes from Cloud Functions to send transactional and emergency SMS alerts (Semaphore, n.d.). |
| **SHA-256** | Secure Hash Algorithm 256-bit; cryptographic digest function used in Cloud Functions (`functions/src/index.ts`) to construct deterministic anti-duplicate lock IDs (`paymentSubmissionLocks`) and SMS delivery deduplication keys (`smsDeliveryAttempts`). |
| **SMS** | Short Message Service; cellular text messaging standardized under 3GPP TS 23.040 used by MBHMS for high-priority alerts and payment/billing notifications (3rd Generation Partnership Project, n.d.). |
| **SPA** | Single-Page Application; browser-executed web application that dynamically updates views via client-side routing without full-page reloads (Angular, n.d.). |
| **SRS** | Software Requirements Specification; upstream requirements baseline that defines what MBHMS must accomplish (Acejo et al., 2026; ISO/IEC/IEEE, 2018). |
| **Tailwind CSS** | Utility-first CSS framework (v4) used alongside component stylesheets to implement responsive mobile and desktop layouts in MBHMS (Tailwind Labs, n.d.). |
| **TLS** | Transport Layer Security; cryptographic protocol (TLS 1.3) protecting all network communications between browsers, hosting, Firebase, and external APIs (Rescorla, 2018). |
| **UID** | Unique Identifier; the immutable 28-character string generated by Firebase Authentication (`request.auth.uid`) serving as the primary key across `users`, `tenants`, and `securityDeposits` (Firebase, n.d.-c). |

### 1.4 Document Overview

This Software Design Document is organized into nine main sections and two appendices in accordance with IEEE Std 1016-2009 and the ENGGSF2 course rubric (IEEE, 2009):

- **Section 1 (Introduction)** establishes the document's purpose, verified system scope, SDG alignment, out-of-scope boundaries, definitions and acronyms, and overall document structure.
- **Section 2 (References)** lists all academic, standards, and platform documentation sources cited in the body of this SDD in strict APA 7 format.
- **Section 3 (Architectural Design)** presents the **Logical View** (3.1), **Physical and Deployment View** (3.2), and **System View** (3.3), including the verified technology stack and deployment trade-offs.
- **Section 4 (Decomposition Description)** breaks MBHMS into its eight implemented functional modules (4.1) via a context diagram, functional decomposition diagram, and module matrix, and documents concurrency controls and key multi-step workflows (4.2).
- **Section 5 (Dependency Description)** illustrates all internal and external dependencies (5.1), provides an empirically verified Directed Acyclic Graph (DAG) and platform coupling risk analysis (5.2), and justifies each dependency (5.3).
- **Section 6 (Interface Description)** summarizes all user, external, and internal interfaces (6.1–6.4), presents five behavioral sequence diagrams aligned with module names (6.5), and details interface contracts for all 31 Cloud Functions and core Angular services (6.6).
- **Section 7 (Data Design)** presents the integrated and modular Crow's Foot ERDs across all 22 Firestore collections/subcollections (7.1), followed by normalization and controlled NoSQL denormalization analysis, the 11-column Data Dictionary (`DD001`–`DD265`), and Cloud Storage media rules (7.2).
- **Section 8 (Detailed Design)** specifies core domain algorithms, pseudocode, and component design patterns extracted from source code (8.1), followed by HCI/UI-UX evaluation of implemented screens against Nielsen's five core usability heuristics (8.2).
- **Section 9 (Requirements Traceability Matrix)** maps verified system capabilities to SDD sections, code artifacts, and automated unit-test evidence.
- **Appendix A (Table of Revisions)** logs historical Prelim feedback alongside granular, item-by-item resolutions for all 18 Midterm Evaluation findings with verifiable section and file evidence.
- **Appendix B (Minutes of Meetings)** provides the structured record placeholder for signed team meeting minutes.

---

## 2. References

3rd Generation Partnership Project. (n.d.). *Technical realization of the Short Message Service (SMS)* (3GPP TS 23.040). https://www.3gpp.org/ftp/Specs/archive/23_series/23.040/

Acejo, K. K. M., Bulong, K. L., Oppas, R. P., Osian, P. C. E., & Palco, J. D. (2026). *Software Requirements Specification (SRS): Malidom Boarding House Management System (MBHMS)* [Unpublished manuscript]. School of Information Technology, University of Baguio.

> TODO: Update the internal SRS reference above with the exact approved SRS title, version number, and approval date from the team's ENGGSF1/ENGGSF2 archive.

Angular. (n.d.). *Angular documentation* (Version 20). Google. https://angular.dev/

Bass, L., Clements, P., & Kazman, R. (2021). *Software architecture in practice* (4th ed.). Addison-Wesley Professional. https://www.sei.cmu.edu/library/software-architecture-in-practice-fourth-edition/

Bernstein, P. A., Hadzilacos, V., & Goodman, N. (1987). *Concurrency control and recovery in database systems*. Addison-Wesley.

Elmasri, R., & Navathe, S. B. (2016). *Fundamentals of database systems* (7th ed.). Pearson.

Fielding, R. T., Nottingham, M., & Reschke, J. (2022). *HTTP semantics* (RFC 9110). Internet Engineering Task Force. https://doi.org/10.17487/RFC9110

Firebase. (n.d.-a). *Cloud Firestore documentation*. Google. https://firebase.google.com/docs/firestore

Firebase. (n.d.-b). *Cloud Functions for Firebase (2nd gen)*. Google. https://firebase.google.com/docs/functions

Firebase. (n.d.-c). *Firebase Authentication documentation*. Google. https://firebase.google.com/docs/auth

Firebase. (n.d.-d). *Cloud Storage for Firebase documentation*. Google. https://firebase.google.com/docs/storage

Fowler, M. (2002). *Patterns of enterprise application architecture*. Addison-Wesley Professional.

Fowler, M., & Lewis, J. (2014). *Microservices: A definition of this new architectural term*. https://martinfowler.com/articles/microservices.html

GitHub. (n.d.). *GitHub Pages documentation*. https://docs.github.com/en/pages

Google Cloud. (n.d.). *Cloud Scheduler documentation*. https://cloud.google.com/scheduler/docs

IEEE. (2009). *IEEE standard for information technology—Systems design—Software design descriptions* (IEEE Std 1016-2009). Institute of Electrical and Electronics Engineers. https://doi.org/10.1109/IEEESTD.2009.5167255

ISO/IEC. (2011). *Systems and software engineering—Systems and software Quality Requirements and Evaluation (SQuaRE)—System and software quality models* (ISO/IEC 25010:2011). International Organization for Standardization. https://www.iso.org/standard/35733.html

ISO/IEC/IEEE. (2018). *Systems and software engineering—Life cycle processes—Requirements engineering* (ISO/IEC/IEEE 29148:2018). International Organization for Standardization. https://doi.org/10.1109/IEEESTD.2018.8559686

Jones, M., Bradley, J., & Sakimura, N. (2015). *JSON Web Token (JWT)* (RFC 7519). Internet Engineering Task Force. https://doi.org/10.17487/RFC7519

Kleppmann, M. (2017). *Designing data-intensive applications: The big ideas behind reliable, scalable, and maintainable systems*. O'Reilly Media.

Martin, R. C. (2003). *Agile software development: Principles, patterns, and practices*. Prentice Hall.

Nielsen, J. (1994). *10 usability heuristics for user interface design*. Nielsen Norman Group. https://www.nngroup.com/articles/ten-usability-heuristics/

Parnas, D. L. (1972). On the criteria to be used in decomposing systems into modules. *Communications of the ACM*, 15(12), 1053–1058. https://doi.org/10.1145/361598.361623

Pressman, R. S. (2010). *Software engineering: A practitioner's approach* (7th ed.). McGraw-Hill.

Rescorla, E. (2018). *The Transport Layer Security (TLS) Protocol Version 1.3* (RFC 8446). Internet Engineering Task Force. https://doi.org/10.17487/RFC8446

RxJS. (n.d.). *RxJS documentation*. https://rxjs.dev/

Sandhu, R. S., Coyne, E. J., Feinstein, H. L., & Youman, C. E. (1996). Role-based access control models. *Computer*, 29(2), 38–47. https://doi.org/10.1109/2.485845

Semaphore. (n.d.). *Semaphore SMS API documentation*. https://semaphore.co/docs

Sommerville, I. (2016). *Software engineering* (10th ed.). Pearson Education.

Tailwind Labs. (n.d.). *Tailwind CSS documentation* (Version 4). https://tailwindcss.com/docs

United Nations. (2015). *Transforming our world: The 2030 agenda for sustainable development* (A/RES/70/1). https://sdgs.un.org/2030agenda

---

## 3. Architectural Design

MBHMS adopts a **Client-Server Layered Architecture backed by Serverless Backend-as-a-Service (BaaS)** components (Bass et al., 2021; Fowler, 2002). Rather than deploying a custom monolithic server or distributed microservices—which would impose unnecessary operational overhead for a five-person team managing a single boarding house (Fowler & Lewis, 2014)—the system cleanly separates a statically hosted Angular 20 Single-Page Application from managed Google Firebase cloud services and Node.js 22 Cloud Functions v2. Table 3-1 summarizes the verified technology stack inspected from `package.json`, `functions/package.json`, `angular.json`, and `.github/workflows/deploy-pages.yml`.

**Table 3-1.** *Technology Stack and Verified Package Versions*

| Layer | Technology / Package | Verified Version | Source Evidence |
|---|---|---|---|
| **Front-End Framework** | Angular (`@angular/core`, `@angular/router`, `@angular/forms`) | `^20.3.0` | `package.json` |
| **Language & Compiler** | TypeScript (strict mode, `ES2022` target) | `~5.9.2` | `package.json`, `tsconfig.json` |
| **Reactive Streams** | RxJS (`rxjs`) | `~7.8.0` | `package.json` |
| **UI Styling** | Tailwind CSS + PostCSS (`tailwindcss`, `@tailwindcss/postcss`) | `^4.3.3` | `package.json` |
| **Firebase Client SDK** | `@angular/fire` / `firebase` | `^20.1.1` / `^11.10.0` | `package.json`, `src/app/app.config.ts` |
| **Serverless Runtime** | Node.js 22 (ESM) + `firebase-functions` (v2) + `firebase-admin` | Node `22`, `^6.4.0`, `^13.5.0` | `functions/package.json`, `firebase.json` |
| **Database & Storage** | Google Cloud Firestore (NoSQL) & Firebase Cloud Storage | Managed (`mbhms-5c6e4`) | `firebase.json`, `.firebaserc`, `firestore.rules`, `storage.rules` |
| **Authentication** | Firebase Authentication (Email/Password + JWT ID tokens) | Managed (`mbhms-5c6e4`) | `src/app/auth.service.ts` |
| **Background Scheduling** | Google Cloud Scheduler via `onSchedule` (`Asia/Manila`) | Managed (v2 Scheduler) | `functions/src/index.ts` |
| **External SMS Gateway** | Semaphore SMS API v4 (`https://api.semaphore.co/api/v4/messages`) | v4 (`SEMAPHORE_API_KEY` secret) | `functions/src/index.ts` |
| **Build & CI/CD Hosting** | `@angular/build:application`, GitHub Actions, GitHub Pages | Node 22 workflow | `angular.json`, `.github/workflows/deploy-pages.yml` |
| **Automated Testing** | Karma `~6.4.0` + Jasmine `~5.9.0` (frontend); `node --test` (backend) | 25 specs (165 tests) / 4 suites (26 tests) | `package.json`, `functions/package.json`, `functions/test/` |

### 3.1 Logical View

Figure 3-1 presents the Logical View of MBHMS, illustrating how the system partitions responsibilities into four horizontal layers following separation of concerns and information hiding (Parnas, 1972; ISO/IEC, 2011; Sommerville, 2016):

1. **Presentation Layer (Angular Standalone Components and Templates):** Implements role-segregated HTML templates, Tailwind CSS v4 layouts, and TypeScript component controllers (`src/app/`). Public pages (`/`, `/login`, `/forgot-password`, `/tenant-application`, `/application-status`), Administrator views (`/admin/*`), and Tenant views (`/tenant/*`) are lazy-loaded via `loadComponent` in `src/app/app.routes.ts`. Components bind declaratively to Angular signals and RxJS observables, perform client-side form validation, and never embed third-party API secrets.
2. **Client Application Services and Guard Layer:** Centralizes authentication state, RBAC route guards (`adminGuard`, `tenantGuard` in `src/app/auth.guard.ts`), real-time Firestore collection listeners (`SyncedCollection<T>` in `src/app/synced-collection.ts`), client-side image compression (`compressImageFile` in `src/app/image-compression.ts`), and typed wrappers around Firebase SDK calls (`AuthService`, `TenantService`, `MaintenanceService`, `TenantReportService`, `TransferService`, `NotificationService`, `CommunityNotificationService`, `PaymentSettingsService`, `TenantPaymentProofService`, `TenantPhotoUploadService`, and `SessionTimeoutService`).
3. **Serverless Application Logic and Event Layer (Cloud Functions v2):** Executes privileged, multi-document transactional workflows and external API calls inside `functions/src/index.ts` supported by five pure domain modules (`billing-extension.ts`, `community-notifications.ts`, `notification-policy.ts`, `payment-allocation.ts`, `room-billing.ts`). It exposes 25 HTTPS callable functions (`onCall`), 4 Firestore document triggers (`onDocumentCreated` / `onDocumentUpdated`), and 2 Cloud Scheduler cron jobs (`onSchedule`).
4. **Managed Data, Security, and External Service Layer:** Provides persistent storage in 22 Cloud Firestore collections/subcollections protected by `firestore.rules`, binary media storage across 7 Cloud Storage prefixes protected by `storage.rules`, identity verification in Firebase Authentication, and outbound SMS dispatch through Semaphore API v4.

```mermaid
flowchart TB
    subgraph L1["1. Presentation Layer (Angular 20 Standalone Components & Tailwind CSS v4)"]
        direction LR
        PubUI["Public Views\nLanding, Login, Forgot Password,\nApplication Form, Status Lookup"]
        AdminUI["Administrator Portal (/admin/*)\nDashboard, Applications, Tenants, Leases,\nTransfers, Billing, Maintenance,\nAnnouncements, Reports, Settings, Profile"]
        TenantUI["Tenant Portal (/tenant/*)\nDashboard, Pay Bill, Bills & History,\nRequests, Announcements, Profile"]
    end

    subgraph L2["2. Client Services & Access Control Layer (src/app/)"]
        direction LR
        Guards["Route Guards\nadminGuard, tenantGuard"]
        AuthSvc["AuthService &\nSessionTimeoutService"]
        DomainSvcs["Domain & Real-Time Services\nTenantService, MaintenanceService,\nTenantReportService, TransferService,\nNotificationService, CommunityNotificationService"]
        MediaSvcs["Media & Settings Services\nPaymentSettingsService,\nTenantPaymentProofService,\nTenantPhotoUploadService, compressImageFile"]
    end

    subgraph L3["3. Serverless Logic & Event Layer (Firebase Cloud Functions v2 - Node 22)"]
        direction LR
        Callables["25 HTTPS Callables (onCall)\nOnboarding, Lease Confirm/Renew,\nBilling, Payment Proof & Allocation,\nCommunity Threads, Account Admin"]
        Triggers["4 Firestore Triggers\nBill Update Alert, High-Priority Maint SMS,\nEmergency Announcement SMS"]
        Schedulers["2 Cloud Scheduler Jobs (Asia/Manila)\nDaily 09:00 Rent & SMS Reminders,\n5-Min Billing Extension Reconciliation"]
        Helpers["Pure Domain Modules (functions/src/)\npayment-allocation, room-billing,\nbilling-extension, community-notifications,\nnotification-policy"]
    end

    subgraph L4["4. Managed Persistence, Identity & External Services"]
        direction LR
        FBAuth["Firebase Authentication\n(Email/Password, JWT, Reset Email)"]
        Firestore["Cloud Firestore (22 Collections)\nEnforced by firestore.rules"]
        Storage["Firebase Cloud Storage (7 Prefixes)\nEnforced by storage.rules"]
        Semaphore["Semaphore SMS API v4\n(SEMAPHORE_API_KEY Secret)"]
    end

    PubUI --> AuthSvc
    AdminUI --> Guards
    TenantUI --> Guards
    Guards --> AuthSvc
    AdminUI --> DomainSvcs
    AdminUI --> MediaSvcs
    TenantUI --> DomainSvcs
    TenantUI --> MediaSvcs

    AuthSvc --> FBAuth
    AuthSvc --> Callables
    DomainSvcs --> Firestore
    DomainSvcs --> Callables
    MediaSvcs --> Storage
    MediaSvcs --> Firestore

    Callables --> Helpers
    Triggers --> Helpers
    Schedulers --> Helpers
    Callables --> FBAuth
    Callables --> Firestore
    Callables --> Storage
    Callables --> Semaphore
    Firestore -.->|Document Events| Triggers
    Triggers --> Firestore
    Triggers --> Semaphore
    Schedulers --> Firestore
    Schedulers --> Semaphore
```

*Figure 3-1.* MBHMS Logical View illustrating the four-layer Client-Server and Serverless BaaS architecture derived from `src/app/` and `functions/src/`.

### 3.2 Physical View

Figure 3-2 maps MBHMS's logical layers onto physical client devices, static web hosting, Google Cloud / Firebase managed infrastructure (`mbhms-5c6e4`), and the external Semaphore SMS gateway.

```mermaid
flowchart LR
    subgraph Clients["Client Devices (Internet-Connected)"]
        Phone["Tenant / Landlord Smartphones\nMobile Chrome, Safari, Firefox, Edge"]
        Desktop["Landlord / Tenant Computers\nDesktop Browsers"]
    end

    subgraph Hosting["Static Web Hosting (GitHub Pages)"]
        GHPages["GitHub Pages CDN\nCompiled Angular SPA Bundle\ndist/fin-lab1/browser + 404.html"]
        GHActions["GitHub Actions CI/CD\ndeploy-pages.yml (Node 22)\nBuild on push to main"]
    end

    subgraph Firebase["Google Cloud / Firebase Project: mbhms-5c6e4"]
        AuthNode["Firebase Authentication\nIdentity & Password Reset Mailer"]
        FnNode["Cloud Functions v2 (Cloud Run)\nNode 22 Runtime - 31 Functions\nSecret Manager: SEMAPHORE_API_KEY"]
        SchedNode["Google Cloud Scheduler\nCron: 0 9 * * * & every 5 min\nTime Zone: Asia/Manila"]
        DBNode["Cloud Firestore\nMulti-Collection NoSQL Store\n+ Composite Indexes & Rules"]
        StoreNode["Firebase Cloud Storage\nBucket: mbhms-5c6e4.firebasestorage.app\n+ storage.rules & CORS"]
    end

    subgraph External["Third-Party SMS Provider"]
        SemAPI["Semaphore API v4\napi.semaphore.co/api/v4/messages\nSender: ReportGreen"]
        Carrier["Philippine Mobile Networks\n(SMS Delivery to 09XX / 639XX)"]
    end

    GHActions -.->|Deploys Static Artifacts| GHPages
    Phone -->|HTTPS / TLS 1.3| GHPages
    Desktop -->|HTTPS / TLS 1.3| GHPages
    Phone -->|HTTPS SDK + JWT| AuthNode
    Phone -->|HTTPS SDK + JWT| DBNode
    Phone -->|HTTPS SDK + JWT| StoreNode
    Phone -->|HTTPS onCall + JWT| FnNode
    Desktop -->|HTTPS SDK + JWT| AuthNode
    Desktop -->|HTTPS SDK + JWT| DBNode
    Desktop -->|HTTPS SDK + JWT| StoreNode
    Desktop -->|HTTPS onCall + JWT| FnNode

    SchedNode -->|Scheduled Invocation| FnNode
    FnNode -->|Admin SDK| AuthNode
    FnNode -->|Admin SDK| DBNode
    FnNode -->|Admin SDK| StoreNode
    FnNode -->|HTTPS POST + API Key| SemAPI
    SemAPI -->|3GPP SMS| Carrier
```

*Figure 3-2.* MBHMS Physical and Deployment View verified from `.github/workflows/deploy-pages.yml`, `firebase.json`, `.firebaserc`, `src/environments/environment.ts`, and `functions/src/index.ts`.

**Deployment Architecture Decisions and Trade-Offs:**

- **Static SPA on GitHub Pages vs. Dedicated App Server:** GitHub Actions (`.github/workflows/deploy-pages.yml` in `https://github.com/BulongKingsly/Malidom-Boarding-House`) compiles the Angular 20 production bundle (swapping `src/environments/environment.ts` with `src/environments/environment.prod.ts` via `angular.json` `fileReplacements` and copying `index.html` to `404.html` for client-side route fallback) and publishes it to **`https://bulongkingsly.github.io/Malidom-Boarding-House/`** at zero hosting cost (GitHub, n.d.). Because all application code is static HTML/JS/CSS, scaling concurrent browser loads requires no server provisioning. The trade-off is reliance on client-side SPA fallback routing and manual coordination with Firebase backend deployments (`firebase deploy --only firestore:rules,firestore:indexes,storage,functions` per `README.md`) and Cloud Storage CORS updates (`storage.cors.json`, which whitelists `http://localhost:4200` and `https://bulongkingsly.github.io`).
- **Managed Firebase BaaS (`mbhms-5c6e4`) vs. On-Premises Server:** Hosting Auth, Firestore, Cloud Storage, Cloud Functions v2, and Cloud Scheduler on Google Cloud eliminates on-site server hardware, uninterruptible power supply (UPS) maintenance, and dedicated IT staffing for a single boarding house (Firebase, n.d.-a; Firebase, n.d.-b). The trade-offs are internet dependency (offline transaction recording is unsupported), potential cold-start latency on infrequently invoked Cloud Functions v2 instances, and usage-based billing risk if Firebase Blaze quotas are exceeded.
- **Security in Transit and Secret Isolation:** All browser-to-host, browser-to-Firebase, and server-to-Semaphore traffic uses HTTPS over TLS 1.3 (Fielding et al., 2022; Rescorla, 2018). The public Firebase Web SDK configuration in `src/environments/environment.ts` / `environment.prod.ts` identifies the project safely while authorization is enforced server-side via JWT verification in `firestore.rules`, `storage.rules`, and Cloud Functions. The `SEMAPHORE_API_KEY` credential is never bundled in frontend code; it is injected exclusively into backend Cloud Functions via Firebase Secret Manager (`defineSecret('SEMAPHORE_API_KEY')` in `functions/src/index.ts`).
- **Backup and Recovery Status:** Cloud Firestore provides managed multi-zone durability within Google Cloud, while no automated Firestore export script or retention policy exists in the repository.

> TODO: Document the exact Cloud Firestore region selected in Firebase Console for `mbhms-5c6e4` and any scheduled Firestore export/backup policy configured outside the repository (e.g., GCP Cloud Storage scheduled export).

### 3.3 System View

To address the Midterm Evaluation requirement for an explicit architectural **System View** bridging the high-level Logical View and module-level code organization, Figure 3-3 details how concrete Angular 20 standalone components, routing guards, RxJS state services, and Firebase Cloud Functions v2 interact at runtime (`src/app/app.config.ts`, `src/app/app.routes.ts`, `functions/src/index.ts`).

```mermaid
flowchart TB
    subgraph SPA["Angular 20 SPA (src/app/app.config.ts & app.routes.ts)"]
        Router["Angular Router\n22 Lazy Routes + Wildcard Redirect"]
        GAdmin["adminGuard"]
        GTenant["tenantGuard"]

        subgraph CPub["Public Components"]
            CLand["LandingPageComponent"]
            CLogin["Login / ForgotPassword"]
            CApp["TenantApplicationComponent\nApplicationStatusComponent"]
        end

        subgraph CAdm["Administrator Components (/admin/*)"]
            CADash["AdminDashboard (Rooms + Overview)"]
            CAApps["AdminApplicationsComponent"]
            CATen["TenantManagementComponent + TenantModal"]
            CALease["LeaseManagementComponent\nTransferManagementComponent"]
            CABill["BillingManagementComponent\nUtilityBillStatementComponent"]
            CAMaint["MaintenanceManagementComponent\nReportManagementComponent"]
            CAAnn["AnnouncementManagementComponent\nCommunityNotificationThreadComponent"]
            CASet["AdminSettingsComponent\nAdminProfileComponent"]
        end

        subgraph CTen["Tenant Components (/tenant/*)"]
            CTDash["TenantDashboard + NotificationBell"]
            CTPay["TenantPaymentsComponent (/tenant/billing)\nTenantBillingComponent (/tenant/payments)"]
            CTReq["TenantRequestsComponent"]
            CTNotif["TenantNotificationsComponent"]
            CTProf["TenantProfileComponent"]
        end

        subgraph Svcs["Injectable Services & Shared Models"]
            SAuth["AuthService (Firebase Auth + onCall wrappers)"]
            STen["TenantService (rooms$, tenants$)"]
            SComm["CommunityNotificationService\nNotificationService (SyncedCollection)"]
            SReq["MaintenanceService, TenantReportService,\nTransferService (SyncedCollection)"]
            SPay["PaymentSettingsService,\nTenantPaymentProofService,\nTenantPhotoUploadService"]
            STime["SessionTimeoutService (25m warn / 30m auto-logout)"]
        end
    end

    subgraph Backend["Firebase Cloud Platform (mbhms-5c6e4)"]
        CFCall["Cloud Functions v2: 25 onCall Handlers\n(functions/src/index.ts)"]
        CFTrig["Cloud Functions v2: 4 Firestore Triggers"]
        CFSched["Cloud Scheduler: 2 onSchedule Jobs"]
        FS["Cloud Firestore + firestore.rules"]
        FA["Firebase Auth"]
        CS["Cloud Storage + storage.rules"]
    end

    Sem["Semaphore SMS API v4"]

    Router --> CPub
    Router --> GAdmin --> CAdm
    Router --> GTenant --> CTen

    CPub --> SAuth
    CPub --> STen
    CAdm --> SAuth
    CAdm --> STen
    CAdm --> SComm
    CAdm --> SReq
    CAdm --> SPay
    CTen --> SAuth
    CTen --> STen
    CTen --> SComm
    CTen --> SReq
    CTen --> SPay
    CADash --> STime
    CTDash --> STime

    SAuth --> FA
    SAuth --> CFCall
    SAuth --> FS
    STen --> FS
    SComm --> FS
    SComm --> CS
    SComm --> CFCall
    SReq --> FS
    SReq --> CS
    SPay --> FS
    SPay --> CS

    CFCall --> FS
    CFCall --> FA
    CFCall --> CS
    CFCall --> Sem
    FS -.-> CFTrig
    CFTrig --> FS
    CFTrig --> Sem
    CFSched --> FS
    CFSched --> Sem
```

*Figure 3-3.* MBHMS System View showing exact runtime relationships across Angular standalone components, route guards, injectable services, Cloud Functions v2, Firestore, Cloud Storage, Firebase Auth, and Semaphore SMS API v4.

**Key System-View Characteristics Verified in Code:**
- **Bootstrapping (`src/app/app.config.ts`):** Initializes Angular router (`provideRouter(routes)`), Firebase App (`provideFirebaseApp`), Firebase Auth (`provideAuth`), Cloud Firestore (`provideFirestore`), Cloud Functions (`provideFunctions`), and Cloud Storage (`provideStorage`) as root-level dependency-injection providers.
- **Dual Data-Access Pattern:** Low-risk reads and tenant/admin reactive subscriptions stream directly from Cloud Firestore via `collectionData`/`docData` (protected by `firestore.rules`), whereas multi-document writes, security-sensitive mutations, identity provisioning, and external SMS calls route exclusively through authenticated HTTPS `onCall` Cloud Functions (`functions/src/index.ts`).
- **Real-Time Role-Scoped Synchronization (`src/app/synced-collection.ts`):** `SyncedCollection<T>` listens to `onAuthStateChanged`, fetches the user's `role` from `users/{uid}`, and dynamically subscribes either to the full collection (for `admin`) or a `where(ownerField, '==', ownerValue)` filtered stream (for `tenant`) to match `firestore.rules` query constraints.

---

## 4. Decomposition Description

### 4.1 Module Decomposition

This section decomposes MBHMS into its actual implemented functional modules and establishes the system boundary (Parnas, 1972). **Figure 4-1** presents the Context Diagram depicting all external actors and cloud services that exchange data with MBHMS. **Figure 4-2** presents the Functional Decomposition Diagram organizing MBHMS into **eight implemented modules (`M1`–`M8`)** and their verified sub-functions. **Table 4-1** defines each module's responsibility, exact sub-functions, and source-file evidence using identical names and ordering.

> **Scope Alignment Note (Midterm Evaluation Finding #1 & #4):** Earlier SDD drafts listed ten conceptual modules (including a standalone Reporting Export module, a standalone Audit Trail module, Internet Subscriptions, Gmail OAuth email, and an unnamed Payment Gateway) and referenced a non-existent "Transaction Module." In accordance with the verified codebase (`src/app/`, `functions/src/`), unbuilt capabilities and the non-existent "Transaction Module" have been removed from the decomposition. Tenant-filed report workflows live in **M7 (Maintenance & Tenant Reports Module)**, real-time alerts and SMS delivery live in **M8 (Notification & Community Communication Module)**, and immutable operational history is recorded directly within `payments`, `paymentSubmissions`, `smsDeliveryAttempts`, `notificationDeliveryEvents`, and request `activityHistory` logs.

```mermaid
flowchart LR
    Applicant["Prospective Applicant"]
    Tenant["Active Tenant"]
    Admin["Landlord / Administrator"]
    MBHMS(["MBHMS\n(Angular 20 SPA + Firebase BaaS)"])
    FBAuth["Firebase Authentication"]
    SemSMS["Semaphore SMS API v4"]

    Applicant -->|"Room browse, residency application,\nstatus lookup by email"| MBHMS
    MBHMS -->|"Available rooms, application status"| Applicant

    Tenant -->|"Login, payment proof / credit payment,\nmaintenance & tenant reports, transfers,\nprofile updates, comments & reactions"| MBHMS
    MBHMS -->|"Balances, bills, payment history,\nannouncements, in-app alerts, SMS"| Tenant

    Admin -->|"Room & tenant CRUD, application decisions,\nlease confirm/renew, utility & charge bills,\npayment verify/record, announcements,\npayment QR & SMS settings"| MBHMS
    MBHMS -->|"Dashboard KPIs, applications, pending proofs,\nmaintenance & tenant reports, SMS alerts"| Admin

    MBHMS -->|"Sign-in, user create/delete,\npassword reset email trigger"| FBAuth
    FBAuth -->|"JWT ID tokens, UID claims,\npassword reset link email"| MBHMS

    MBHMS -->|"HTTPS POST SMS payload\n(API key, recipient phone, text)"| SemSMS
    SemSMS -->|"HTTP response / delivery status\n& cellular SMS dispatch"| MBHMS
```

*Figure 4-1.* Context Diagram of MBHMS showing verified system boundaries and data exchanges across external human actors and external services (`src/app/app.routes.ts`, `functions/src/index.ts`).

```mermaid
flowchart TB
    Root(["MBHMS (Malidom Boarding House Management System)"])

    M1["M1. Authentication & Access Control"]
    M2["M2. Public Landing & Tenant Onboarding"]
    M3["M3. Account & Profile Management"]
    M4["M4. Room & Occupancy Management"]
    M5["M5. Tenant & Lease Lifecycle"]
    M6["M6. Billing, Security Deposit & Payment Verification"]
    M7["M7. Maintenance & Tenant Reports"]
    M8["M8. Notification & Community Communication"]

    Root --> M1
    Root --> M2
    Root --> M3
    Root --> M4
    Root --> M5
    Root --> M6
    Root --> M7
    Root --> M8

    M1 --> M1S["Sign-In & Sign-Out\nRole-Based Routing (adminGuard / tenantGuard)\nFirebase Password Reset & Change\nFirestore / Storage Security Rules"]
    M2 --> M2S["Public Room Catalog\nSubmit Residency Application\nCheck Application Status\nApprove / Reject / Delete Application"]
    M3 --> M3S["Tenant Profile & Photo Upload\nAdmin SMS Phone Configuration\nGCash / Bank QR Settings\nCascading Tenant Account Deletion"]
    M4 --> M4S["Monitor Room Occupancy & Capacity\nCreate / Update Room Specs & Rates\nManage Room Photo Galleries\nOccupancy-Guarded Room Deletion"]
    M5 --> M5S["Tenant Directory & Search\nConfirm Pending Lease Terms\nLease Renewal Request & Decision\nRoom Transfer Request & Review"]
    M6 --> M6S["Scheduled Monthly Rent Billing\nIndividual & Shared-Room Utility Billing\nOverdue Surcharges & Extensions\nPayment Proof Submission & Verification\nDirect Payment & Security Deposits"]
    M7 --> M7S["Submit & Track Maintenance Requests\nHigh-Priority Maintenance SMS Alerts\nFile Complaints, Damage & Requests\nChronological Activity History"]
    M8 --> M8S["General & Room Announcements\nThreaded Comments & 7 Emoji Reactions\nReal-Time In-App Notification Bell\nEmergency & Transactional SMS"]
```

*Figure 4-2.* Functional Decomposition Diagram of MBHMS illustrating its eight implemented modules (`M1`–`M8`) and verified sub-functions.

**Table 4-1.** *Module Decomposition of MBHMS (Aligned with Figure 4-2 and Verified Source Code)*

| Module ID & Name | Responsibility | Implemented Sub-Functions | Source Code Evidence |
|---|---|---|---|
| **M1. Authentication & Access Control Module** | Verifies user credentials via Firebase Authentication, enforces RBAC on client routes, Cloud Functions, Firestore, and Cloud Storage, and manages password recovery, password updates, and idle session timeouts (Sandhu et al., 1996). | Email/Password Sign-In; Sign-Out; Role-Based Redirect (`/admin` vs `/tenant`); Firebase Password Reset Email (`sendPasswordResetEmail`); Re-Authenticated Password Change; Client Route Guards (`adminGuard`, `tenantGuard`); 30-Minute Idle Auto-Logout with 25-Minute Warning Banner & Activity Reset (`SessionTimeoutService` wired in `AdminDashboard` & `TenantDashboard`); Server-Side Security Rules (`firestore.rules`, `storage.rules`). | `src/app/auth.service.ts`, `src/app/auth.guard.ts`, `src/app/login/`, `src/app/forgot-password/`, `src/app/session-timeout.service.ts`, `firestore.rules`, `storage.rules` |
| **M2. Public Landing & Tenant Onboarding Module** | Exposes available rooms to prospective residents, captures residency applications with SMS consent, allows public status checks, and provisions tenant accounts atomically upon administrator approval. | Browse Public Available Rooms & Galleries; Submit Residency Application (`submitTenantApplication`); Check Application Status by Email (`checkTenantApplicationStatus`); Approve Application with Atomic Auth/User/Tenant Provisioning & Competing-Application Auto-Rejection (`approveTenantApplication`); Reject Application (`rejectTenantApplication`); Delete Application (`deleteTenantApplication`). | `src/app/landing-page/`, `src/app/tenant-application/`, `src/app/application-status/`, `src/app/admin-applications/`, `functions/src/index.ts` |
| **M3. Account & Profile Management Module** | Manages user profile contact details, compressed avatar uploads, administrator SMS alert numbers, digital payment method settings (GCash/Bank QR), and cascading tenant account removal. | View/Update Tenant Contact, Emergency Contact & SMS Consent (`tenant-profile`); Compress & Upload Tenant Profile Photo (`TenantPhotoUploadService`, `compressImageFile`); Configure Admin SMS Alert Number (`updateAdminSmsPhone`); Configure GCash/Bank Account & QR Images (`PaymentSettingsService`, `admin-settings`); View Admin Profile (`admin-profile`); Delete Tenant Auth + Firestore Account (`deleteTenantRecord`). | `src/app/tenant-profile/`, `src/app/admin-settings/`, `src/app/admin-profile/`, `src/app/payment-settings.service.ts`, `src/app/tenant-photo-upload.service.ts`, `src/app/image-compression.ts`, `functions/src/index.ts` |
| **M4. Room & Occupancy Management Module** | Maintains boarding house room inventory, room classifications, maximum occupancy capacities, live occupant counts, rental and deposit rates, photo galleries, and occupancy-safe deletion. | Monitor Occupancy Status (`vacant`, `occupied`, `maintenance`); Create/Edit Room Number, Type (`Single`, `Shared`, `Suite`), Capacity (`maxOccupancyCapacity`), Monthly Rent & Deposit; Upload up to 8 Compressed Room Photos (`room-photos/{roomNumber}/`); Server-Verified Unoccupied Room Deletion (`deleteRoomRecord`). | `src/app/admin-dashboard/admin-dashboard.ts`, `src/app/tenant-management/tenant.service.ts`, `functions/src/index.ts` |
| **M5. Tenant & Lease Lifecycle Module** | Administers active tenant profiles, confirms initial pending leases into active contracts, manages renewal requests within the 45-day window, and handles room transfer requests. | Search & Filter Tenant Directory; Edit Tenant Records (`TenantModalComponent`); Confirm Pending Lease Terms (`confirmPendingLease` generating advance rent bill + security deposit); Track Lease Dates & Status; Submit Lease Renewal Request (`submitLeaseRenewalRequest`); Decide Lease Renewal (`decideLeaseRenewalRequest`); Submit & Approve/Deny Room Transfer Requests (`TransferService`, `admin-transfers`). *(Note: Eviction notice in `tenant-management.component.ts` is currently a UI-only `console.log` stub.)* | `src/app/tenant-management/`, `src/app/tenant-modal/`, `src/app/admin-leases/`, `src/app/admin-transfers/`, `src/app/transfer.service.ts`, `functions/src/index.ts` |
| **M6. Billing, Security Deposit & Payment Verification Module** | Executes scheduled monthly rent generation, manual individual and shared-room utility/penalty billing with embedded meter readings, overdue surcharges, billing extensions, security deposit tracking, digital payment proof verification, and FIFO ledger allocation. | Daily Scheduled Monthly Rent Billing (`sendScheduledBillingReminders`, deterministic ID `rent-{tenantId}-{YYYY-MM}`); Create Individual Bill (`createTenantBill`); Create Shared-Room Utility Bill Split by Occupants (`createRoomUtilityBills`, `splitAmountByOccupants`); Printable Itemized Utility Statement (`UtilityBillStatementComponent`); Approve & Reconcile Billing Extensions (`decideBillingExtension`, `reconcileBillingExtensions`, `sendScheduledBillingExtensionReconciliation`); Track Security Deposits (`securityDeposits`); Submit GCash/Bank Payment Proof with SHA-256 Lock (`submitTenantPayment`, `TenantPaymentProofService`); Pay Using Instant Account Credit (`applyTenantPayment`); Verify/Reject Payment Proof (`verifyTenantPaymentSubmission`); Direct Admin Payment Recording (`recordTenantPayment`, `calculateBillPaymentAllocation`). | `src/app/admin-billing/`, `src/app/tenant-payments/`, `src/app/tenant-billing/`, `src/app/utility-bill-statement.component.ts`, `src/app/bill-description.component.ts`, `src/app/tenant-payment-proof.service.ts`, `src/app/billing-category.ts`, `functions/src/index.ts`, `functions/src/room-billing.ts`, `functions/src/payment-allocation.ts`, `functions/src/billing-extension.ts` |
| **M7. Maintenance & Tenant Reports Module** | Captures tenant-submitted maintenance issues and structured tenant reports (`Complaint`, `Billing Extension`, `Lease Renewal`, `Property Damage Incident`), supports photo attachments, manages status workflows, and alerts administrators of high-priority repairs. | Submit Maintenance Request with Photos & Priority (`MaintenanceService`); Update Maintenance Status & Progress Notes (`admin-maintenance`); Trigger High-Priority Maintenance Admin SMS (`notifyAdminsOfHighPriorityMaintenanceCreated`, `notifyAdminsOfHighPriorityMaintenanceUpdated`); Submit Tenant Reports (`TenantReportService`); Review, Reply, & Resolve Reports (`admin-reports`); Append Chronological `activityHistory` Entries (`request-activity.ts`). | `src/app/tenant-requests/`, `src/app/admin-maintenance/`, `src/app/admin-reports/`, `src/app/maintenance.service.ts`, `src/app/tenant-report.service.ts`, `src/app/request-activity.ts`, `functions/src/index.ts` |
| **M8. Notification & Community Communication Module** | Provides threaded general and room-targeted community announcements, emoji reactions, per-user read tracking, real-time in-app notification bells, and consented Semaphore SMS delivery with deduplicated delivery logs. | Publish Community Announcement with Images & Emergency Flag (`createCommunityNotification`); Delete Announcement (`deleteCommunityNotification`); Add/Delete Threaded Comments & Nested Replies (`addCommunityNotificationComment`, `deleteCommunityNotificationComment`); Toggle 7-Type Emoji Reactions on Posts & Comments (`toggleCommunityNotificationReaction`, `toggleCommunityNotificationCommentReaction`); Mark Posts Read (`communityNotificationReads`); Stream Real-Time In-App Notifications (`NotificationService`, `NotificationBellComponent`); Trigger Bill-Update Alerts (`notifyTenantOfBillUpdate`) & Emergency SMS (`sendEmergencyAnnouncementSms`); Dispatch & Log Semaphore SMS (`smsDeliveryAttempts`, `notificationDeliveryEvents`). | `src/app/admin-announcements/`, `src/app/tenant-notifications/`, `src/app/community-notification-thread.component.ts`, `src/app/notification-bell/`, `src/app/notification.service.ts`, `src/app/community-notification.service.ts`, `functions/src/community-notifications.ts`, `functions/src/notification-policy.ts`, `functions/src/index.ts` |

### 4.2 Process Description

MBHMS supports concurrent operations across simultaneous landlord and tenant browser sessions, reactive Firestore listeners, event-driven Firestore triggers, and Cloud Scheduler background jobs. In response to Prelim and Midterm Evaluation feedback, this section strictly separates **access control (RBAC)** from **concurrency control** and accurately specifies the Firestore transaction, deterministic ID, and SHA-256 locking mechanisms implemented in `functions/src/index.ts` (Bernstein et al., 1987; Kleppmann, 2017; Firebase, n.d.-a).

1. **Simultaneous Access by Landlord and Tenants:** Multiple tenants and administrators operate concurrently through independent SPA browser sessions. While RBAC (`firestore.rules`, `requireAdministrator`, and `auth.guard.ts`) restricts *who* may read or mutate records, **Cloud Firestore optimistic concurrency control inside `db.runTransaction()`** prevents lost updates whenever concurrent writes touch the same document (such as a tenant submitting a lease renewal while an administrator updates lease terms). If any document read inside a Firestore transaction changes before commit, Firestore automatically aborts and retries the transaction against the fresh state (Firebase, n.d.-a).
2. **Concurrent Billing, Payment Submissions, and Balance Updates:** Two concrete concurrency guards protect financial consistency in `functions/src/index.ts`:
   - **SHA-256 Anti-Duplicate Lock (`paymentSubmissionLocks`):** When a tenant submits GCash or Bank payment proof via `submitTenantPayment`, the server hashes the normalized payment method and `transactionReference` (`sha256`) into a deterministic lock document ID inside `paymentSubmissionLocks`. Creating this lock document inside a Firestore transaction guarantees that two concurrent or repeated submissions with the same receipt reference number cannot both succeed.
   - **Atomic Multi-Document Payment Settlement:** Both `verifyTenantPaymentSubmission` (on approval) and `recordTenantPayment` / `applyTenantPayment` execute within `db.runTransaction()` to read target bills, compute FIFO allocations via `calculateBillPaymentAllocation`, create an immutable `payments` ledger entry, update `bills` (`amountPaid`, `balanceDue`, `status`), update `securityDeposits` (if applicable), and recalculate `tenants.balance` atomically.
3. **Capacity-Aware Room Assignment and Double-Booking Prevention:** Rooms in MBHMS support both `Single` (`maxOccupancyCapacity = 1`) and `Shared` / `Suite` (multi-occupant capacity, default `4`) occupancy types (`rooms` collection). During `approveTenantApplication`, the Cloud Function runs a Firestore transaction that reads the target `rooms/{roomNumber}` document, queries all current `tenants` assigned to that room, and verifies `existingOccupants + application.numberOfOccupants <= room.maxOccupancyCapacity`. If capacity would be exceeded, the transaction aborts with `failed-precondition`. Once approved, the transaction updates `rooms.currentOccupants` and `rooms.status`, creates `users/{uid}` and `tenants/{uid}`, and **automatically rejects competing `Pending` / `Under Review` applications** whose occupant count can no longer fit in the remaining room capacity (`functions/src/index.ts`). Similarly, `TransferService.approve()` (`src/app/transfer.service.ts`) executes a **Cloud Firestore `runTransaction()`** reading `transferRequests/{id}`, target `rooms/{requestedRoom}`, source `rooms/{currentRoom}`, and `tenants/{tenantId}` to re-verify capacity under optimistic locking before atomically updating the tenant's room, both rooms' occupancy counters/statuses, and the transfer request.
   - *Remaining Client-Side Note:* `TenantService.addTenant()` (`src/app/tenant-management/tenant.service.ts`) still writes directly to `tenants` for manual admin creation without Firebase Auth provisioning or a transaction.
4. **Multiple User Sessions, Credential Invalidation, and Idle Auto-Logout:** Firebase Authentication supports concurrent sign-in sessions across multiple devices (e.g., phone and laptop) using short-lived signed JWT ID tokens backed by refresh tokens (Firebase, n.d.-c; Jones et al., 2015). MBHMS does **not** restrict a user to a single active device session. When a user changes their password via `AuthService.changePassword()` or completes a Firebase password reset link, Firebase Authentication revokes refresh tokens across other sessions on the next token refresh window. To protect unattended browsers, `SessionTimeoutService` (`src/app/session-timeout.service.ts`) runs outside Angular's `NgZone` in both `AdminDashboard` and `TenantDashboard`, resets automatically on user interaction (`click`, `keydown`, `pointerdown`, `scroll`, `touchstart`), displays an amber warning banner with a `"Stay signed in"` button at 25 minutes of inactivity, and automatically invokes `logout()` at 30 minutes.
5. **Asynchronous Event-Driven Notifications and SMS Delivery:** Domain mutations never block on slow cellular SMS delivery. Instead, **M8 (Notification & Community Communication Module)** processes notifications asynchronously via four Firestore v2 document triggers (`notifyTenantOfBillUpdate`, `notifyAdminsOfHighPriorityMaintenanceCreated`, `notifyAdminsOfHighPriorityMaintenanceUpdated`, and `sendEmergencyAnnouncementSms`) plus post-transaction SMS helpers inside callable functions. Every SMS dispatch writes deterministic SHA-256 tracking records to `smsDeliveryAttempts` and `notificationDeliveryEvents` so retries are deduplicated and delivery outcomes (`sent`, `failed`, `skipped`) are auditable without rolling back financial writes (`functions/src/index.ts`, `functions/src/notification-policy.ts`).
6. **Scheduled Monthly Rent Billing and Extension Reconciliation:** MBHMS uses **Google Cloud Scheduler** via Firebase Cloud Functions v2 `onSchedule` (Google Cloud, n.d.; Firebase, n.d.-b) — *not* a database event scheduler:
   - `sendScheduledBillingReminders` runs daily at **`0 9 * * *` (`Asia/Manila`)**. For every active tenant with an active lease whose billing anchor day matches today, it creates a monthly rent bill inside an isolated per-tenant Firestore transaction using the deterministic document ID **`rent-{tenantId}-{YYYY-MM}`**. Because Firestore enforces uniqueness on document IDs within a collection, re-running the job on the same day or month cannot create duplicate rent bills. It then evaluates unpaid bills due in 5 days or due today, verifying tenant `smsConsent === true` and `smsConsentVersion === 'tenant-alerts-v1'` (`shouldSendBillingReminder`) and writing idempotency guards in `bills/{billId}/smsReminders/{five_day|due_today}` before calling Semaphore SMS API v4.
   - `sendScheduledBillingExtensionReconciliation` runs **`every 5 minutes` (`Asia/Manila`)**, scanning approved `Billing Extension` records in `tenantReports` and updating linked `bills.dueDate` values where reconciliation is still pending (`functions/src/billing-extension.ts`).

**Table 4-2.** *Concurrency Coordination Mechanisms Across Implemented Modules*

| Module | Concurrent Operation | Mechanism Used in Codebase | Evidence |
|---|---|---|---|
| **M1. Authentication & Access Control** | Parallel multi-device logins & role verification | Stateless JWT verification in Firebase Auth + Firestore Security Rules | `src/app/auth.service.ts`, `firestore.rules` |
| **M2. Public Landing & Tenant Onboarding** | Concurrent applications & simultaneous admin approvals for the same room | Firestore `runTransaction` capacity check + auto-rejection of excess competing applications + rollback of Auth user on Firestore failure | `functions/src/index.ts` (`submitTenantApplication`, `approveTenantApplication`) |
| **M3. Account & Profile Management** | Concurrent profile/settings edits and tenant deletions | Firestore document updates + server-side Auth/Firestore cascade in `deleteTenantRecord` | `src/app/admin-settings/`, `functions/src/index.ts` |
| **M4. Room & Occupancy Management** | Concurrent occupancy changes vs. room deletion | Server-side occupancy query inside `deleteRoomRecord` blocking deletion of occupied rooms | `functions/src/index.ts` (`deleteRoomRecord`) |
| **M5. Tenant & Lease Lifecycle** | Concurrent lease confirmations, lease renewal decisions, and room transfers | Firestore `runTransaction` in `confirmPendingLease`, `submitLeaseRenewalRequest`, `decideLeaseRenewalRequest`, and `TransferService.approve()` + deterministic `lease-advance-{tenantId}` bill ID | `functions/src/index.ts`, `src/app/transfer.service.ts` |
| **M6. Billing, Security Deposit & Payment Verification** | Concurrent proof uploads, verifications, direct payments, and daily rent generation | SHA-256 `paymentSubmissionLocks` + Firestore `runTransaction` + deterministic `rent-{tenantId}-{YYYY-MM}` ID + Cloud Scheduler isolated per-tenant loops | `functions/src/index.ts`, `functions/src/payment-allocation.ts` |
| **M7. Maintenance & Tenant Reports** | Simultaneous maintenance tickets and tenant report submissions | Per-document Firestore auto-IDs + `SyncedCollection` real-time listeners + transactional `decideBillingExtension` | `src/app/maintenance.service.ts`, `src/app/tenant-report.service.ts`, `functions/src/index.ts` |
| **M8. Notification & Community Communication** | Concurrent comments, emoji reactions, and SMS dispatches | Firestore `runTransaction` for reaction counter updates (`updateCommunityReactionCounts`) + deterministic SHA-256 `smsDeliveryAttempts` & `bills/{billId}/smsReminders` guards | `functions/src/community-notifications.ts`, `functions/src/index.ts` |

#### Key Process Sequence Diagrams

All sequence diagram lifelines below strictly reference module names from **Table 4-1** and external interfaces from **Table 6-1**.

```mermaid
sequenceDiagram
    autonumber
    actor Applicant as Prospective Applicant
    actor Admin as Landlord / Administrator
    participant M2 as M2: Public Landing & Onboarding
    participant M4 as M4: Room & Occupancy
    participant FBAuth as Firebase Authentication
    participant FS as Cloud Firestore
    participant M8 as M8: Notification & Communication
    participant Sem as Semaphore SMS API v4

    Applicant->>M2: Submit residency application (preferredRoom, occupants, smsConsent)
    M2->>M4: Read rooms/{preferredRoom} and active tenants count
    M4-->>M2: Room type, status, maxOccupancyCapacity, currentOccupants
    alt Room unavailable or capacity exceeded or active duplicate email
        M2-->>Applicant: HttpsError (failed-precondition / already-exists)
    else Valid application
        M2->>FS: Create applications/{appId} (status = Pending)
        par Async Admin Alerting
            M2->>M8: Create in-app admin notification (notifications)
            M8->>Sem: Send admin SMS alert (if admin phone configured)
        end
        M2-->>Applicant: Application confirmation (id, status = Pending)
    end

    Admin->>M2: Review & invoke approveTenantApplication(applicationId, adminNote)
    M2->>FBAuth: Provision Firebase Auth user (email, generated/temp setup)
    FBAuth-->>M2: Created Auth UID
    M2->>FS: Begin runTransaction()
    M2->>FS: Re-read applications/{appId}, rooms/{roomNumber}, current tenants, competing applications
    alt Room capacity exceeded or application no longer pending
        M2->>FBAuth: Rollback (delete newly created Auth user)
        M2-->>Admin: HttpsError (failed-precondition)
    else Capacity available
        M2->>FS: Write users/{uid}, tenants/{uid} (leaseStatus = pending), update rooms.currentOccupants & status
        M2->>FS: Mark application Approved & auto-reject competing apps exceeding remaining capacity
        FS-->>M2: Transaction committed
        par Post-Commit Notifications
            M2->>M8: Write approval notification & log delivery event
            M8->>Sem: Send approval SMS to applicant (and rejection SMS to auto-rejected applicants)
        end
        M2-->>Admin: Approval result + automaticallyRejectedCount + SMS status
    end
```

*Figure 4-3.* Sequence Diagram: Tenant Application Submission and Administrator Approval with Atomic Account Provisioning (`functions/src/index.ts`: `submitTenantApplication`, `approveTenantApplication`).

```mermaid
sequenceDiagram
    autonumber
    actor Admin as Landlord / Administrator
    participant M5 as M5: Tenant & Lease Lifecycle
    participant M6 as M6: Billing & Payment Verification
    participant FS as Cloud Firestore
    participant M8 as M8: Notification & Communication

    Admin->>M5: Invoke confirmPendingLease(tenantId, leaseStartDate, leaseEndDate, rentAmount, advanceRentMonths, securityDepositMonths)
    M5->>FS: Begin runTransaction()
    M5->>FS: Read tenants/{tenantId}, bills/lease-advance-{tenantId}, securityDeposits/{tenantId}
    alt Tenant missing or lease already active
        M5-->>Admin: HttpsError (not-found / failed-precondition / already-exists)
    else Valid pending lease
        M5->>M6: Compute advance rent total & security deposit obligation
        M5->>FS: Update tenants/{tenantId} (leaseStatus = active, leaseStartDate, leaseEndDate, rentAmount, balance)
        M6->>FS: Create bills/lease-advance-{tenantId} (deterministic ID)
        M6->>FS: Create securityDeposits/{tenantId} (status = unpaid/partially_paid/paid)
        FS-->>M5: Transaction committed
        M5->>M8: Write in-app notification for tenant (lease confirmed & initial bill posted)
        M5-->>Admin: Confirmed lease response (balance, advance bill & deposit status)
    end
```

*Figure 4-4.* Sequence Diagram: Pending Lease Confirmation and Advance Rent / Security Deposit Initialization (`functions/src/index.ts`: `confirmPendingLease`).

```mermaid
sequenceDiagram
    autonumber
    actor Tenant as Active Tenant
    actor Admin as Landlord / Administrator
    participant M5 as M5: Tenant & Lease Lifecycle
    participant M7 as M7: Maintenance & Tenant Reports
    participant FS as Cloud Firestore
    participant M8 as M8: Notification & Communication

    Tenant->>M5: Invoke submitLeaseRenewalRequest(requestedLeaseEndDate)
    M5->>FS: Begin runTransaction() — read tenants/{uid} and existing tenantReports
    alt Outside 45-day window, inactive lease, or pending renewal exists
        M5-->>Tenant: HttpsError (failed-precondition / already-exists)
    else Eligible renewal request
        M5->>M7: Create tenantReports/{reportId} (type = Lease Renewal, status = Pending)
        FS-->>M5: Transaction committed
        M5->>M8: Notify admin via notifications collection
        M5-->>Tenant: Confirmation (reportId)
    end

    Admin->>M5: Invoke decideLeaseRenewalRequest(reportId, status, approvedLeaseEndDate, reply)
    M5->>FS: Begin runTransaction() — read tenantReports/{reportId} and tenants/{tenantId}
    alt Request already decided or invalid approved date
        M5-->>Admin: HttpsError (failed-precondition / invalid-argument)
    else Decision = Denied
        M5->>FS: Update tenantReports/{reportId} (status = Rejected, reply, activityHistory)
        FS-->>M5: Transaction committed
        M5->>M8: Send in-app denial notice to tenant
        M5-->>Admin: Result (leaseEndDate = null)
    else Decision = Approved
        M5->>FS: Update tenants/{tenantId} (leaseEndDate = approvedLeaseEndDate)
        M5->>FS: Update tenantReports/{reportId} (status = Approved, approvedLeaseEndDate, activityHistory)
        FS-->>M5: Transaction committed
        M5->>M8: Send in-app approval notice to tenant
        M5-->>Admin: Result (leaseEndDate = approvedLeaseEndDate)
    end
```

*Figure 4-5.* Sequence Diagram: Tenant Lease Renewal Request and Administrator Decision (`functions/src/index.ts`: `submitLeaseRenewalRequest`, `decideLeaseRenewalRequest`).

---

## 5. Dependency Description

### 5.1 Dependency Diagram

Figure 5-1 illustrates all verified internal dependencies among the eight implemented MBHMS modules (`M1`–`M8`) and all external cloud/platform dependencies (Firebase Authentication, Cloud Firestore, Firebase Cloud Storage, Cloud Functions v2, Cloud Scheduler, and Semaphore SMS API v4). Per Midterm Evaluation Finding #7, **Web Browser** is recognized as the client execution environment (Section 3.2) rather than a software module dependency, and all missing internal and external edges—including `M6 -> M5` (billing reading lease terms), event-emitting modules `-> M8` (notifications/SMS), and Firebase Cloud Storage—are explicitly modeled.

```mermaid
flowchart TB
    subgraph Internal["Internal MBHMS Modules (Verified DAG Order)"]
        M7["M7. Maintenance & Tenant Reports"]
        M6["M6. Billing, Security Deposit & Payment Verification"]
        M2["M2. Public Landing & Tenant Onboarding"]
        M5["M5. Tenant & Lease Lifecycle"]
        M3["M3. Account & Profile Management"]
        M4["M4. Room & Occupancy Management"]
        M8["M8. Notification & Community Communication"]
        M1["M1. Authentication & Access Control"]
    end

    subgraph External["External Cloud & Third-Party Dependencies"]
        FBAuth["Firebase Authentication"]
        Firestore["Cloud Firestore"]
        Storage["Firebase Cloud Storage"]
        Functions["Cloud Functions v2"]
        Scheduler["Google Cloud Scheduler"]
        Semaphore["Semaphore SMS API v4"]
    end

    M7 --> M6
    M7 --> M5
    M7 --> M4
    M7 --> M8
    M7 --> M1

    M6 --> M5
    M6 --> M4
    M6 --> M3
    M6 --> M8
    M6 --> M1

    M5 --> M4
    M5 --> M8
    M5 --> M1

    M2 --> M4
    M2 --> M8
    M2 --> M1

    M3 --> M1
    M4 --> M1
    M8 --> M1

    M1 --> FBAuth
    M1 --> Firestore
    M2 --> FBAuth
    M2 --> Firestore
    M2 --> Functions
    M3 --> FBAuth
    M3 --> Firestore
    M3 --> Storage
    M3 --> Functions
    M4 --> Firestore
    M4 --> Storage
    M4 --> Functions
    M5 --> Firestore
    M5 --> Functions
    M6 --> Firestore
    M6 --> Storage
    M6 --> Functions
    M6 --> Scheduler
    M7 --> Firestore
    M7 --> Storage
    M7 --> Functions
    M8 --> Firestore
    M8 --> Storage
    M8 --> Functions
    M8 --> Semaphore
```

*Figure 5-1.* MBHMS Internal Module and External Platform Dependency Graph verified against TypeScript imports in `src/app/` and `functions/src/`.

### 5.2 Analysis of Circular Dependencies and Coupling Risks

**Empirical Circular Dependency Audit (DAG Verification):**  
A static depth-first graph traversal executed across every non-test TypeScript module in `src/app/` and `functions/src/` confirms **zero circular imports (`0` cycles)** in both the Angular client and the Cloud Functions backend:
- **Client Services (`src/app/`):** `TenantService`, `SessionTimeoutService`, and `SyncedCollection` sit at the leaf layer with zero sibling service imports. `AuthService` imports only shared value helpers (`billing-category.ts`, `utility-bill.model.ts`). `NotificationService`, `CommunityNotificationService`, `PaymentSettingsService`, `TenantPaymentProofService`, and `TenantPhotoUploadService` depend solely on `AuthService` and utility helpers. `MaintenanceService` and `TenantReportService` depend downward on `AuthService`, `NotificationService`, and `TenantPhotoUploadService`. `TransferService` depends downward on `TenantService` and `NotificationService`.
- **Backend Modules (`functions/src/`):** `index.ts` orchestrates five pure, dependency-free helper modules (`billing-extension.ts`, `community-notifications.ts`, `notification-policy.ts`, `payment-allocation.ts`, `room-billing.ts`), none of which import `index.ts` or one another.

**Architectural Topological Order (`M1` to `M7`):**  
Every internal edge in Figure 5-1 strictly obeys the partial order:

$$\text{M7} \rightarrow \text{M6} \rightarrow \{\text{M2}, \text{M5}\} \rightarrow \{\text{M3}, \text{M4}, \text{M8}\} \rightarrow \text{M1}$$

Three potentially cyclic module pairs were specifically evaluated:
1. **M5 (Tenant & Lease Lifecycle) vs. M4 (Room & Occupancy Management):** `M5` reads room capacity and availability from `M4` during lease confirmation and room transfers, whereas `M4` never calls `M5` services. Server-side room deletion (`deleteRoomRecord`) verifies zero active occupants directly via a Firestore query on `tenants`, avoiding a reverse service dependency.
2. **M6 (Billing & Payments) vs. M8 (Notification & Communication):** `M6` emits billing notifications and triggers SMS reminders through `M8`, while `M8` never invokes `M6` business logic. Bill update alerts (`notifyTenantOfBillUpdate`) are triggered asynchronously via Cloud Firestore document events rather than synchronous inter-module calls.
3. **M7 (Maintenance & Tenant Reports) vs. M6 (Billing & Payments):** `M7` initiates `Billing Extension` requests in `tenantReports` and triggers `M6`'s `decideBillingExtension` / `resolveExtensionBill` logic to adjust `bills.dueDate`. `M6` reads approved extension records directly from Firestore during scheduled reconciliation without calling `M7` controllers, keeping the dependency unidirectional.

**Verification Outcome:** The complete MBHMS module dependency graph is a **Directed Acyclic Graph (DAG)** with zero circular dependencies (Martin, 2003).

**Platform Coupling Risks and Mitigations:**
- **Single-Platform Firebase Vendor Coupling (Single Point of Failure):** Authentication, primary database persistence, binary storage, serverless compute, and cron scheduling all reside on Google Firebase (`mbhms-5c6e4`). A regional Firebase/GCP outage degrades all live MBHMS workflows simultaneously. *Mitigation:* Core financial and policy algorithms (`payment-allocation.ts`, `room-billing.ts`, `billing-extension.ts`, `notification-policy.ts`, `community-notifications.ts`) are isolated as pure TypeScript functions free of Firebase SDK imports, enabling portability and standalone unit testing (`node --test`).
- **Monolithic Backend Entry File (`functions/src/index.ts`):** All 31 Cloud Functions currently live in a single 4,037-line TypeScript file, increasing merge-conflict and cold-start coupling across backend domains. *Mitigation:* Future refactoring should split `functions/src/index.ts` into domain route modules while preserving the exported function names.
- **External Semaphore SMS Gateway Availability:** Outbound SMS relies on Semaphore API v4 availability and prepaid SMS credits. *Mitigation:* All Semaphore calls execute outside core Firestore financial transactions, catch network/HTTP failures gracefully, and record outcomes in `smsDeliveryAttempts` so SMS outages never block rent billing, application approvals, or payment verification.

### 5.3 Dependency Justification

Table 5-1 justifies every internal and external dependency illustrated in Figure 5-1 using concrete software engineering principles (Bass et al., 2021; Martin, 2003; Parnas, 1972).

**Table 5-1.** *Internal and External Dependency Justification Matrix*

| Module | Depends On | Type | Engineering Justification |
|---|---|---|---|
| **M1. Authentication & Access Control** | Firebase Authentication | External | Delegates salted password hashing, JWT issuance, session token refresh, and reset-email delivery to a hardened identity provider (Firebase, n.d.-c). |
| **M1. Authentication & Access Control** | Cloud Firestore | External | Reads `users/{uid}` (`role`, `accountStatus`) to enforce RBAC beyond basic Firebase Auth authentication (`firestore.rules`). |
| **M2. Public Landing & Tenant Onboarding** | M1, M4, M8 | Internal | Verifies admin authority (`M1`), validates room availability and occupancy limits (`M4`), and alerts applicants/admins of decisions (`M8`). |
| **M2. Public Landing & Tenant Onboarding** | Firebase Auth, Firestore, Cloud Functions v2 | External | Requires Admin SDK privileges inside `approveTenantApplication` to provision Firebase Auth users and commit multi-document onboarding atomically. |
| **M3. Account & Profile Management** | M1 | Internal | Requires verified caller UID and active role state before modifying user profile records, SMS numbers, or payment QR configurations. |
| **M3. Account & Profile Management** | Firebase Auth, Firestore, Cloud Storage, Cloud Functions v2 | External | Persists `users` and `paymentSettings` documents, stores compressed profile avatars and GCash/Bank QR codes (`storage.rules`), and cascades Auth user deletion (`deleteTenantRecord`). |
| **M4. Room & Occupancy Management** | M1 | Internal | Restricts room creation, editing, and deletion to active administrators (`adminGuard`, `firestore.rules`). |
| **M4. Room & Occupancy Management** | Firestore, Cloud Storage, Cloud Functions v2 | External | Stores room inventory in `rooms`, up to 8 compressed room images in `room-photos/{roomNumber}/`, and enforces server-side occupancy checks before deletion (`deleteRoomRecord`). |
| **M5. Tenant & Lease Lifecycle** | M1, M4, M8 | Internal | Enforces role permissions (`M1`), verifies room capacity and metadata during leases/transfers (`M4`), and notifies tenants/admins of lease and transfer state changes (`M8`). |
| **M5. Tenant & Lease Lifecycle** | Firestore, Cloud Functions v2 | External | Executes atomic lease confirmation and renewal transactions across `tenants`, `bills`, `securityDeposits`, and `tenantReports`. |
| **M6. Billing, Security Deposit & Payment Verification** | M1, M3, M4, M5, M8 | Internal | Enforces RBAC (`M1`), reads administrator GCash/Bank settings (`M3`), uses room occupant counts for shared utility splits (`M4`), reads active lease rent/dates/balances (`M5`), and emits payment/bill alerts and SMS reminders (`M8`). |
| **M6. Billing, Security Deposit & Payment Verification** | Firestore, Cloud Storage, Cloud Functions v2, Cloud Scheduler | External | Persists financial ledgers (`bills`, `payments`, `paymentSubmissions`, `paymentSubmissionLocks`, `securityDeposits`), stores uploaded payment proof images (`tenant-payment-proofs/`), runs atomic FIFO allocation server-side, and executes cron-triggered monthly billing (`0 9 * * *` `Asia/Manila`). |
| **M7. Maintenance & Tenant Reports** | M1, M4, M5, M6, M8 | Internal | Enforces user scoping (`M1`), links unit numbers (`M4`) and tenant lease records (`M5`), delegates billing-extension due-date updates (`M6`), and dispatches in-app updates and high-priority maintenance SMS alerts (`M8`). |
| **M7. Maintenance & Tenant Reports** | Firestore, Cloud Storage, Cloud Functions v2 | External | Persists `maintenanceRequests` and `tenantReports`, stores compressed incident photos (`tenant-request-photos/`), and triggers server-side SMS/extension reconciliation functions. |
| **M8. Notification & Community Communication** | M1 | Internal | Verifies active tenant or admin membership before posting announcements, commenting, reacting, or viewing room-scoped notifications. |
| **M8. Notification & Community Communication** | Firestore, Cloud Storage, Cloud Functions v2, Semaphore SMS API v4 | External | Persists `communityNotifications` subcollections, `notifications`, and delivery logs (`smsDeliveryAttempts`, `notificationDeliveryEvents`), stores announcement/comment images, and dispatches cellular SMS alerts over HTTPS using Secret Manager (`SEMAPHORE_API_KEY`). |

---

## 6. Interface Description

### 6.1 Interface Summary

Table 6-1 catalogs every user, external system, and internal software interface in MBHMS with unique Interface IDs (`IF-U*`, `IF-E*`, `IF-I*`) referenced consistently across Sections 6.2–6.6 and Section 8.2.

**Table 6-1.** *MBHMS Interface Summary*

| Interface ID | Interface Name | Category | Purpose | Data Exchanged |
|---|---|---|---|---|
| **IF-U1** | Public & Authentication Screens | User | Public room catalog, residency application form, application status lookup, email/password sign-in, and Firebase password reset link request. | Room listings, application fields & SMS consent, email lookup, login credentials, reset email confirmation. |
| **IF-U2** | Administrator Web Interface (`/admin/*`) | User | Landlord operational portal: room dashboard, application review, tenant directory, lease confirmation/renewal, room transfers, billing & payment verification, maintenance, announcements, tenant reports, settings, and profile. | Room specs & photos, tenant & lease terms, utility readings, payment proofs & decisions, maintenance/report status, announcements, GCash/Bank QR & SMS phone. |
| **IF-U3** | Tenant Web Interface (`/tenant/*`) | User | Resident self-service portal: balance dashboard, pay-bill/proof submission, bills/deposits/payment history, maintenance & tenant reports, community announcements & notification bell, and profile management. | Signed balance, itemized utility bills, payment proof images & reference numbers, repair/complaint/extension/renewal requests, comments/reactions, contact & SMS preferences. |
| **IF-E1** | GitHub Pages Static Hosting & HTTPS Transport | External | Serves compiled Angular SPA bundles over HTTPS/TLS 1.3 with `404.html` SPA route fallback (GitHub, n.d.; Rescorla, 2018). | Static HTML/CSS/JS assets over TLS 1.3. |
| **IF-E2** | Firebase Authentication API | External | Authenticates email/password users, manages JWT ID tokens, supports re-authenticated password changes, triggers password-reset emails, and supports Admin SDK user provisioning/deletion. | Email, password, JWT ID token, UID, reset email trigger. |
| **IF-E3** | Cloud Firestore API & Security Rules | External | Real-time NoSQL persistence and transactional mutations across 22 collections governed by `firestore.rules`. | JSON documents, real-time snapshots, Firestore transaction commits, JWT auth context. |
| **IF-E4** | Firebase Cloud Storage API & Rules | External | Uploads, downloads, and validates images across 7 object prefixes governed by `storage.rules` and `storage.cors.json`. | Compressed JPEG/PNG/WebP/PDF binaries (`< 1 MB` to `< 10 MB`), signed download URLs with tokens. |
| **IF-E5** | Google Cloud Scheduler Trigger Interface | External | Invokes scheduled Node.js 22 Cloud Functions (`Asia/Manila`) for daily rent billing/reminders (`0 9 * * *`) and 5-minute billing-extension reconciliation. | Scheduled execution trigger event (HTTPS/PubSub managed by Google Cloud). |
| **IF-E6** | Semaphore SMS API v4 | External | Sends outbound Philippine cellular SMS notifications (`https://api.semaphore.co/api/v4/messages`, sender `ReportGreen`) from server-side Cloud Functions only. | `apikey` (from Secret Manager), `number` (`639XXXXXXXXX`), `message`, `sendername`; JSON response & HTTP status. |
| **IF-I1** | Component-to-Service Interface (`src/app/`) | Internal | Decouples Angular UI components from Firebase SDK mechanics using injectable services and RxJS `BehaviorSubject` / `Observable` streams (`SyncedCollection<T>`). | Typed domain models (`Tenant`, `Room`, `MaintenanceRequest`, `TenantReport`, `PaymentSubmission`, `CommunityNotificationPost`). |
| **IF-I2** | Routing & Access Control Interface | Internal | Lazy-loads 22 routes and enforces `adminGuard` and `tenantGuard` based on `AuthService.getCurrentUserWhenReady()`. | Requested route path, active `User` profile (`role`, `accountStatus`), boolean allow/redirect. |
| **IF-I3** | Client-to-Cloud-Function (`onCall`) Interface | Internal | Invokes 25 privileged server-side HTTPS callable functions via `httpsCallable()` from `AuthService` and `CommunityNotificationService`. | Verified Firebase Auth JWT (when authenticated), typed JSON request payload, JSON result or `HttpsError`. |
| **IF-I4** | Firestore Document Trigger Event Interface | Internal | Asynchronously invokes 4 Cloud Functions v2 listeners on document creates/updates in `bills`, `maintenanceRequests`, and `communityNotifications`. | Firestore `before`/`after` document snapshots, document IDs. |
| **IF-I5** | Firestore Transaction & Idempotency Lock Interface | Internal | Coordinates atomic multi-document writes (`db.runTransaction`) and deterministic ID / SHA-256 lock creation inside `functions/src/index.ts`. | Document refs, deterministic keys (`rent-{uid}-{YYYY-MM}`, SHA-256 hashes), atomic commit/abort status. |

### 6.2 User Interface

MBHMS renders a responsive mobile-and-desktop web interface built with Angular 20 standalone components and Tailwind CSS v4 (Angular, n.d.; Tailwind Labs, n.d.). Table 6-2 documents every implemented route in `src/app/app.routes.ts`.

**Table 6-2.** *Implemented Application Routes and Access Guards (`src/app/app.routes.ts`)*

| Route Path | Loaded Component | Access Guard | Interface ID | Functional Role |
|---|---|---|---|---|
| `/` | `LandingPageComponent` | Public | IF-U1 | Public boarding house overview and available room gallery |
| `/login` | `Login` | Public | IF-U1 | Unified email/password sign-in with role-based redirect |
| `/forgot-password` | `ForgotPassword` | Public | IF-U1 | Firebase password reset link request form |
| `/tenant-application` | `TenantApplicationComponent` | Public | IF-U1 | Prospective resident application form with room picker & SMS consent |
| `/application-status` | `ApplicationStatusComponent` | Public | IF-U1 | Self-service application status lookup by email |
| `/activate-account` | `ActivateAccountComponent` | Public | IF-U1 | Legacy deprecation notice directing approved tenants to `/login` or `/forgot-password` |
| `/admin` | `AdminDashboard` | `adminGuard` | IF-U2 | Admin shell (top bar, notification bell, collapsible sidebar) + KPI overview & room CRUD |
| `/admin/applications` | `AdminApplicationsComponent` | `adminGuard` | IF-U2 | Review, approve, reject, and delete residency applications |
| `/admin/tenants` | `TenantManagementComponent` | `adminGuard` | IF-U2 | Searchable tenant directory, add/edit modal (`TenantModalComponent`), delete cascade |
| `/admin/leases` | `LeaseManagementComponent` | `adminGuard` | IF-U2 | Pending lease confirmation, active lease monitoring, lease renewal decisions |
| `/admin/transfers` | `TransferManagementComponent` | `adminGuard` | IF-U2 | Review and approve/reject tenant room transfer requests |
| `/admin/billing` | `BillingManagementComponent` | `adminGuard` | IF-U2 | Individual/shared-room bill creation, payment proof verification, direct payment recording, printable utility statement |
| `/admin/maintenance` | `MaintenanceManagementComponent` | `adminGuard` | IF-U2 | Track and update tenant maintenance tickets and priorities |
| `/admin/announcements` | `AnnouncementManagementComponent` | `adminGuard` | IF-U2 | Publish general/room/emergency announcements and moderate threaded comments |
| `/admin/reports` | `ReportManagementComponent` | `adminGuard` | IF-U2 | Review and resolve tenant reports (`Complaint`, `Billing Extension`, `Lease Renewal`, `Property Damage Incident`) |
| `/admin/settings` | `AdminSettingsComponent` | `adminGuard` | IF-U2 | Configure GCash/Bank payment settings + QR images and admin SMS alert phone |
| `/admin/profile` | `AdminProfileComponent` | `adminGuard` | IF-U2 | View and edit administrator display name, contact phone, and avatar photo (`users/{uid}`, `profile-photos/{uid}/`) |
| `/tenant` | `TenantDashboard` | `tenantGuard` | IF-U3 | Tenant shell (top bar, notification bell, sidebar) + balance due, due date, active requests, recent announcements |
| `/tenant/billing` | `TenantPaymentsComponent` | `tenantGuard` | IF-U3 | **Pay Bill screen:** select bills or add credit, view GCash/Bank QR, upload payment proof, or apply Account Credit |
| `/tenant/payments` | `TenantBillingComponent` | `tenantGuard` | IF-U3 | **Bills & History screen:** view itemized bills, printable utility statements, security deposit status, and payment/submission history |
| `/tenant/requests` | `TenantRequestsComponent` | `tenantGuard` | IF-U3 | Submit and track maintenance requests, complaints, billing extensions, damage incidents, lease renewals, and room transfers |
| `/tenant/announcements` | `TenantNotificationsComponent` | `tenantGuard` | IF-U3 | View general and room-targeted community announcements, comment threads, and reactions (`/tenant/notifications` redirects here) |
| `/tenant/profile` | `TenantProfileComponent` | `tenantGuard` | IF-U3 | Update tenant phone, emergency contact, SMS consent, compressed profile photo, and password |
| `/**` | Redirect to `/login` | Public | IF-U1 | Wildcard fallback route |

> **Codebase Naming Note:** In `src/app/app.routes.ts` (lines 112–122), the route `/tenant/billing` loads `TenantPaymentsComponent` (Pay Bill form), whereas `/tenant/payments` loads `TenantBillingComponent` (Bills, Deposits, and Payment History). Both routes function correctly, but the swapped component filenames are documented transparently for maintainers.

### 6.3 External System Interfaces

1. **IF-E1 — GitHub Pages Static Hosting & HTTPS Transport:** Built via `ng build` in `.github/workflows/deploy-pages.yml` and served exclusively over HTTPS/TLS 1.3 (GitHub, n.d.; Rescorla, 2018). Copying `index.html` to `404.html` ensures deep links (e.g., `/admin/billing`) bootstrap the Angular router cleanly.
2. **IF-E2 — Firebase Authentication API:** Handles sign-in (`signInWithEmailAndPassword`), sign-out (`signOut`), password updates (`reauthenticateWithCredential` + `updatePassword`), password reset emails (`sendPasswordResetEmail`), and server-side user creation/deletion via Firebase Admin SDK (`src/app/auth.service.ts`, `functions/src/index.ts`).
3. **IF-E3 — Cloud Firestore API & Security Rules:** Provides real-time document/collection streaming (`collectionData`, `docData`), filtered queries backed by composite indexes (`firestore.indexes.json` on `applications(email, status)` and `applications(email, submittedAt)`), ACID transactions, and declarative RBAC enforcement (`firestore.rules`).
4. **IF-E4 — Firebase Cloud Storage API & Rules:** Stores user-uploaded images and PDF payment proofs under seven role-scoped prefixes (`storage.rules`) with MIME-type and file-size enforcement (`< 1 MB` for room/announcement/comment/request photos, `< 5 MB` for profile photos and payment QR codes, `< 10 MB` for payment proofs).
5. **IF-E5 — Google Cloud Scheduler Trigger Interface:** Executes `sendScheduledBillingReminders` daily at `0 9 * * *` (`Asia/Manila`) and `sendScheduledBillingExtensionReconciliation` every 5 minutes (`Asia/Manila`) with zero client intervention (Google Cloud, n.d.).
6. **IF-E6 — Semaphore SMS API v4:** Invoked solely from Cloud Functions via `fetch('https://api.semaphore.co/api/v4/messages', { method: 'POST', ... })` using `SEMAPHORE_API_KEY` from Firebase Secret Manager and sender name `ReportGreen` (Semaphore, n.d.). Philippine mobile numbers are normalized to `639XXXXXXXXX` format before dispatch, and every attempt is deduplicated and logged in `smsDeliveryAttempts` and `notificationDeliveryEvents`.

### 6.4 Internal Interfaces

1. **6.4.1 Component-to-Service Interface (`IF-I1`):** UI components inject domain services (`AuthService`, `TenantService`, `MaintenanceService`, `TenantReportService`, `TransferService`, `NotificationService`, `CommunityNotificationService`, `PaymentSettingsService`, `TenantPaymentProofService`, `TenantPhotoUploadService`) rather than duplicating Firestore queries. `SyncedCollection<T>` (`src/app/synced-collection.ts`) exposes a reactive `items$` stream backed by an RxJS `BehaviorSubject` scoped automatically to the signed-in user's role.
2. **6.4.2 Routing & Access Control Interface (`IF-I2`):** `adminGuard` and `tenantGuard` (`src/app/auth.guard.ts`) await `AuthService.getCurrentUserWhenReady()` and verify both `role` (`'admin'` or `'tenant'`) and `accountStatus === 'active'`, redirecting unauthorized requests to `/login`. Security does not rely on client guards alone: `firestore.rules`, `storage.rules`, and Cloud Functions independently re-verify every request.
3. **6.4.3 Client-to-Cloud-Function (`onCall`) Interface (`IF-I3`):** Privileged mutations (application approval, lease confirmation, bill creation, payment submission/verification, community thread mutations, account deletion) invoke Firebase `httpsCallable()` endpoints wrapped in `AuthService` and `CommunityNotificationService`. Firebase automatically attaches and verifies the caller's JWT ID token on every authenticated call.
4. **6.4.4 Firestore Document Trigger Event Interface (`IF-I4`):** Four Firestore v2 triggers (`notifyTenantOfBillUpdate`, `notifyAdminsOfHighPriorityMaintenanceCreated`, `notifyAdminsOfHighPriorityMaintenanceUpdated`, `sendEmergencyAnnouncementSms`) react asynchronously to database commits, decoupling primary write paths from notification and SMS latency.
5. **6.4.5 Firestore Transaction & Idempotency Lock Interface (`IF-I5`):** Multi-record state changes execute inside `db.runTransaction()` in `functions/src/index.ts`, paired with deterministic document IDs (`lease-advance-{tenantId}`, `rent-{tenantId}-{YYYY-MM}`) and SHA-256 locks (`paymentSubmissionLocks`, `smsDeliveryAttempts`) to enforce atomic all-or-nothing consistency and idempotency.

### 6.5 Behavioral View: Sequence Diagrams

Figures 6-1 through 6-5 depict the five highest-boundary runtime interactions in MBHMS. Solid arrows represent requests, dashed arrows represent responses, `alt` frames denote conditional branches, and `par` frames denote concurrent/independent operations. All lifelines match **Table 4-1** modules and **Table 6-1** interfaces.

```mermaid
sequenceDiagram
    autonumber
    actor User as Landlord or Tenant
    participant UI as IF-U1: Login Screen
    participant M1 as M1: Authentication & Access Control
    participant FBAuth as IF-E2: Firebase Authentication
    participant FS as IF-E3: Cloud Firestore

    User->>UI: Enter email and password, click Sign in
    UI->>UI: Validate non-empty fields & disable submit button
    UI->>M1: login(email, password, rememberMe)
    M1->>FBAuth: setPersistence + signInWithEmailAndPassword(email, password)
    alt Invalid credentials or network error
        FBAuth-->>M1: FirebaseAuthError
        M1-->>UI: Generic failure message (does not reveal which field failed)
        UI-->>User: Display error banner and keep email populated
    else Credentials valid
        FBAuth-->>M1: UserCredential (UID + signed JWT)
        M1->>FS: Read users/{uid} (role, accountStatus)
        FS-->>M1: User profile document
        alt accountStatus != active or missing profile
            M1->>FBAuth: signOut()
            M1-->>UI: Account inactive / unauthorized error
        else Active admin
            M1-->>UI: Success (role = admin)
            UI->>M1: Navigate /admin (verified by adminGuard)
            M1-->>User: Render IF-U2 Administrator Dashboard
        else Active tenant
            M1-->>UI: Success (role = tenant)
            UI->>M1: Navigate /tenant (verified by tenantGuard)
            M1-->>User: Render IF-U3 Tenant Dashboard
        end
    end
```

*Figure 6-1.* Sequence Diagram: Account Login and Role-Based Access Control (`src/app/login/login.ts`, `src/app/auth.service.ts`, `src/app/auth.guard.ts`).

```mermaid
sequenceDiagram
    autonumber
    actor Tenant as Active Tenant
    actor Admin as Landlord / Administrator
    participant M6 as M6: Billing & Payment Verification
    participant CS as IF-E4: Firebase Cloud Storage
    participant FS as IF-E3: Cloud Firestore
    participant M8 as M8: Notification & Communication
    participant Sem as IF-E6: Semaphore SMS API v4

    Tenant->>M6: Select bills (or credit), method (GCash/Bank), reference, proof image
    M6->>CS: Upload receipt to tenant-payment-proofs/{uid}/{file} (< 10 MB, JPEG/PNG/WebP/PDF)
    CS-->>M6: proofImagePath & signed proofImageUrl
    M6->>FS: submitTenantPayment() — begin runTransaction()
    M6->>FS: Check SHA-256 paymentSubmissionLocks/{lockId} & validate target bills
    alt Duplicate reference number or invalid bill/amount
        M6-->>Tenant: HttpsError (already-exists / invalid-argument / failed-precondition)
    else Unique submission
        M6->>FS: Create paymentSubmissionLocks/{lockId} & paymentSubmissions/{id} (PENDING_VERIFICATION)
        FS-->>M6: Transaction committed
        par Notify Administrator
            M6->>M8: Write in-app notification for admin
            M8->>Sem: Send admin SMS alert (if configured)
        end
        M6-->>Tenant: Submission recorded (status = PENDING_VERIFICATION)
    end

    Admin->>M6: Review proof & invoke verifyTenantPaymentSubmission(submissionId, decision, rejectionReason)
    M6->>FS: Begin runTransaction() — read submission, bills, tenant, securityDeposit
    alt Decision = REJECTED
        M6->>FS: Mark paymentSubmissions/{id} REJECTED & delete paymentSubmissionLocks/{lockId}
        FS-->>M6: Transaction committed
        par Notify Tenant of Rejection
            M6->>M8: Write in-app rejection alert with reason
            M8->>Sem: Send rejection SMS (if tenant opted in)
        end
        M6-->>Admin: Status = REJECTED
    else Decision = VERIFIED
        M6->>M6: Run calculateBillPaymentAllocation() (FIFO by dueDate)
        M6->>FS: Create immutable payments/{id}, update bills, securityDeposits & tenants.balance
        M6->>FS: Mark paymentSubmissions/{id} VERIFIED (paymentId)
        FS-->>M6: Transaction committed
        par Notify Tenant of Verification
            M6->>M8: Write in-app confirmation alert
            M8->>Sem: Send verification SMS (if tenant opted in)
        end
        M6-->>Admin: Status = VERIFIED + updated tenant balance
    end
```

*Figure 6-2.* Sequence Diagram: Tenant Digital Payment Proof Submission and Administrator Verification (`src/app/tenant-payments/`, `src/app/admin-billing/`, `functions/src/index.ts`: `submitTenantPayment`, `verifyTenantPaymentSubmission`).

```mermaid
sequenceDiagram
    autonumber
    actor Caller as Admin (recordTenantPayment) or Tenant (applyTenantPayment)
    participant M6 as M6: Billing & Payment Verification
    participant FS as IF-E3: Cloud Firestore
    participant M8 as M8: Notification & Communication

    alt Tenant paying with Account Credit
        Caller->>M6: Invoke applyTenantPayment(amount, method = Account Credit, billIds)
        M6->>M6: Verify caller UID & enforce method === Account Credit
    else Administrator recording Cash / GCash / Bank payment
        Caller->>M6: Invoke recordTenantPayment(tenantId, amount, method, paymentDate, billIds)
        M6->>M6: Verify caller is active admin (requireAdministrator)
    end

    M6->>FS: Begin runTransaction() — read tenants/{tenantId}, bills, securityDeposits/{tenantId}
    alt Invalid amount, insufficient credit, or tenant missing
        M6-->>Caller: HttpsError (invalid-argument / failed-precondition / not-found)
    else Valid payment
        M6->>M6: Compute FIFO allocation via calculateBillPaymentAllocation() & balanceAfterExternalBillPayment()
        M6->>FS: Write immutable payments/{paymentId}
        M6->>FS: Update allocated bills (amountPaid, balanceDue, status) & securityDeposits (if applicable)
        M6->>FS: Update tenants/{tenantId}.balance (any excess becomes positive credit)
        FS-->>M6: Transaction committed
        M6->>M8: Create in-app payment confirmation notification
        M6-->>Caller: Payment recorded (paymentId, updated balance, allocations)
    end
```

*Figure 6-3.* Sequence Diagram: Direct Payment Recording by Administrator and Instant Account Credit Application (`functions/src/index.ts`: `recordTenantPayment`, `applyTenantPayment`; `functions/src/payment-allocation.ts`).

```mermaid
sequenceDiagram
    autonumber
    actor Admin as Landlord / Administrator
    participant Sched as IF-E5: Cloud Scheduler (09:00 Asia/Manila)
    participant M6 as M6: Billing & Payment Verification
    participant FS as IF-E3: Cloud Firestore
    participant M8 as M8: Notification & Communication
    participant Sem as IF-E6: Semaphore SMS API v4

    Note over Admin,FS: Flow A — Manual Shared-Room Utility Bill Creation
    Admin->>M6: Enter reading period, water usage/rate, prev/curr electric readings & rate
    M6->>M6: Validate electricityCurrentReading >= electricityPreviousReading & splitAmountByOccupants()
    M6->>FS: createRoomUtilityBills() — runTransaction() creating per-tenant bills with utilityDetails map
    FS-->>M6: Transaction committed (billIds, updated tenant balances)
    M6->>M8: Create in-app new-bill notifications for each room occupant
    M6-->>Admin: Created bill count & updated balances

    Note over Sched,Sem: Flow B — Daily Scheduled Monthly Rent & SMS Reminders
    Sched->>M6: Invoke sendScheduledBillingReminders (0 9 * * * Asia/Manila)
    M6->>FS: Query active tenants with active leases
    loop For each tenant whose billing cycle day matches today
        M6->>FS: Per-tenant runTransaction() — check/create bills/rent-{tenantId}-{YYYY-MM}
        alt Deterministic bill already exists
            FS-->>M6: Skip duplicate creation (idempotent)
        else New cycle bill
            M6->>FS: Create rent bill & adjust tenants/{tenantId}.balance
        end
    end
    M6->>FS: Query unpaid bills due in 5 days or due today
    loop For each eligible bill (shouldSendBillingReminder == true)
        M6->>FS: Check bills/{billId}/smsReminders/{five_day|due_today}
        alt Reminder not yet sent
            M6->>M8: Reserve reminder doc & dispatch reminder SMS
            M8->>Sem: HTTPS POST reminder SMS (if tenant smsConsent == true)
            Sem-->>M8: Delivery status
            M8->>FS: Log smsDeliveryAttempts & mark reminder completed
        end
    end
```

*Figure 6-4.* Sequence Diagram: Shared-Room Utility Bill Generation and Scheduled Daily Monthly Rent Billing with SMS Reminders (`functions/src/index.ts`: `createRoomUtilityBills`, `sendScheduledBillingReminders`; `functions/src/room-billing.ts`).

```mermaid
sequenceDiagram
    autonumber
    actor User as Landlord or Tenant
    participant UI as IF-U1: Forgot Password Screen
    participant M1 as M1: Authentication & Access Control
    participant FBAuth as IF-E2: Firebase Authentication

    User->>UI: Enter registered email address & click Send Reset Link
    UI->>UI: Validate non-empty email
    UI->>M1: sendPasswordReset(email)
    M1->>FBAuth: sendPasswordResetEmail(auth, email)
    alt Request accepted (whether email exists or not under enumeration protection)
        FBAuth-->>M1: Promise resolved (reset link email dispatched by Firebase if account exists)
        M1-->>UI: Generic confirmation ("If an account exists for that email, Firebase has sent a password reset link.")
        UI-->>User: Display confirmation message
    else Malformed email or provider failure
        FBAuth-->>M1: FirebaseAuthError
        M1-->>UI: Error banner prompting user to check email and retry
    end
```

*Figure 6-5.* Sequence Diagram: Password Recovery via Firebase Authentication (`src/app/forgot-password/forgot-password.ts`, `src/app/auth.service.ts`).

### 6.6 Interface Contracts

Table 6-3 documents all **31 exported Cloud Functions v2** (`functions/src/index.ts`) alongside the key client-side service contracts (`src/app/`), detailing inputs, outputs, authorization scope, and exact error/exception codes verified in code.

**Table 6-3.** *Module and Cloud Function Interface Contracts*

| Function / Method | Module | Trigger / Scope | Inputs | Outputs | Exceptions / Error Handling |
|---|---|---|---|---|---|
| `AuthService.login(email, password, rememberMe)` | M1 | Client (`src/app/auth.service.ts`) | `email`, `password`, `rememberMe: boolean` | `{ success, role, message }` | Firebase Auth errors mapped to generic invalid-credential message |
| `AuthService.sendPasswordReset(email)` | M1 | Client (`src/app/auth.service.ts`) | `email: string` | `Promise<void>` | Rejects on malformed email / Firebase Auth failure |
| `AuthService.changePassword(currentPassword, newPassword)` | M1 | Client (`src/app/auth.service.ts`) | `currentPassword`, `newPassword` | `Promise<void>` | Requires re-authentication; throws on wrong current password or weak password |
| `submitTenantApplication` | M2 | `onCall` (Public, secret: `SEMAPHORE_API_KEY`) | `fullname`, `email`, `phone`, `preferredRoom`, `numberOfOccupants`, `desiredMoveInDate`, `notes?`, `smsConsent` | `{ id, ...application }` | `invalid-argument`, `failed-precondition` (room unavailable/full), `already-exists` (duplicate active email) |
| `checkTenantApplicationStatus` | M2 | `onCall` (Public) | `email` | `{ status, submittedAt, ... }` or `null` | `invalid-argument` |
| `approveTenantApplication` | M2 | `onCall` (Admin, secret: `SEMAPHORE_API_KEY`) | `applicationId`, `adminNote?` | `{ message, automaticallyRejectedCount, smsRecipients, smsSkippedCount }` | `invalid-argument`, `not-found`, `failed-precondition` (room full/not pending), `already-exists` |
| `rejectTenantApplication` | M2 | `onCall` (Admin, secret: `SEMAPHORE_API_KEY`) | `applicationId`, `reason` | `{ message }` (includes SMS status) | `invalid-argument`, `not-found`, `failed-precondition` |
| `deleteTenantApplication` | M2 | `onCall` (Admin) | `applicationId` | `{ message }` | `invalid-argument`, `not-found` |
| `updateAdminSmsPhone` | M3 | `onCall` (Admin) | `phone` (PH mobile or blank) | `{ phone }` | `invalid-argument` |
| `deleteTenantRecord` | M3 / M5 | `onCall` (Admin, `invoker: 'public'` + admin check) | `tenantId` | `{ message, authAccountDeleted: boolean }` | `invalid-argument`, `not-found`, `failed-precondition` |
| `deleteRoomRecord` | M4 | `onCall` (Admin, `invoker: 'public'` + admin check) | `roomNumber` | `{ message }` | `invalid-argument`, `not-found`, `failed-precondition` (room occupied) |
| `confirmPendingLease` | M5 | `onCall` (Admin) | `tenantId`, `leaseStartDate`, `leaseEndDate`, `rentAmount`, `advanceRentMonths`, `securityDepositMonths` / `securityDepositAmount` | `{ status, balance, ... }` | `invalid-argument`, `not-found`, `failed-precondition`, `already-exists`, `internal` |
| `submitLeaseRenewalRequest` | M5 | `onCall` (Active Tenant) | `requestedLeaseEndDate` | `{ reportId }` | `unauthenticated`, `permission-denied`, `invalid-argument`, `failed-precondition` (outside 45-day window), `already-exists` |
| `decideLeaseRenewalRequest` | M5 | `onCall` (Admin) | `reportId`, `status` (`Approved`/`Rejected`), `approvedLeaseEndDate?`, `reply?` | `{ leaseEndDate: string \| null }` | `invalid-argument`, `not-found`, `failed-precondition` |
| `createTenantBill` | M6 | `onCall` (Admin) | `tenantId`, `category`, `description`, `amount`, `dueDate`, `overdueSurcharge?` | `{ billId, balance }` | `invalid-argument`, `not-found`, `failed-precondition` |
| `createRoomUtilityBills` | M6 | `onCall` (Admin) | `roomNumber`, `category`, `description`, `dueDate`, `totalAmount`, `utilityDetails`, `overdueSurcharge?` | `{ roomNumber, totalAmount, billCount, billIds, tenantBalances }` | `invalid-argument`, `not-found`, `failed-precondition` |
| `applyTenantPayment` | M6 | `onCall` (Active Tenant) | `method: 'Account Credit'`, `amount`, `billIds`, `paymentDate?` | Allocation result + updated balance | `unauthenticated`, `failed-precondition` (non-credit method or insufficient credit) |
| `submitTenantPayment` | M6 | `onCall` (Active Tenant, secret: `SEMAPHORE_API_KEY`) | `amount`, `method` (`GCash`/`Bank`), `paymentDate`, `transactionReference`, `target` (`bills`/`credit`), `billIds`, `proofImagePath`, `proofImageUrl` | `{ submissionId, status: 'PENDING_VERIFICATION' }` | `unauthenticated`, `permission-denied`, `invalid-argument`, `not-found`, `failed-precondition`, `already-exists` (duplicate lock) |
| `verifyTenantPaymentSubmission` | M6 | `onCall` (Admin, secret: `SEMAPHORE_API_KEY`) | `submissionId`, `decision` (`VERIFIED`/`REJECTED`), `rejectionReason?` | `{ status: 'VERIFIED', balance }` or `{ status: 'REJECTED' }` | `unauthenticated`, `invalid-argument` |
| `recordTenantPayment` | M6 | `onCall` (Admin) | `tenantId`, `amount`, `method` (`Cash`/`GCash`/`Bank`), `paymentDate`, `billIds?` | Allocation result + updated balance | `invalid-argument` (plus shared `recordPayment` validation errors) |
| `decideBillingExtension` | M6 / M7 | `onCall` (Admin) | `reportId`, `status` (`Approved`/`Rejected`), `reply?` | `{ billId, dueDate }` | `invalid-argument`, `not-found`, `failed-precondition` |
| `reconcileBillingExtensions` | M6 | `onCall` (Admin) | *(none)* | `{ updatedCount }` | Admin authorization check (`requireAdministrator`) |
| `sendScheduledBillingExtensionReconciliation` | M6 | `onSchedule` (`every 5 minutes`, `Asia/Manila`) | Scheduled event | Reconciles approved extensions onto `bills.dueDate` | Logs per-record warnings without halting batch |
| `sendScheduledBillingReminders` | M6 / M8 | `onSchedule` (`0 9 * * *`, `Asia/Manila`, secret: `SEMAPHORE_API_KEY`) | Scheduled event | Creates `rent-{uid}-{YYYY-MM}` bills & sends 5-day / due-today SMS | Per-tenant transaction isolation; `smsReminders` + `smsDeliveryAttempts` idempotency |
| `notifyTenantOfBillUpdate` | M8 | `onDocumentUpdated` (`bills/{billId}`) | Before/after bill snapshots | Writes in-app alert if `billDetailsChanged()` is true | No-op when non-monitored fields change |
| `notifyAdminsOfHighPriorityMaintenanceCreated` | M7 / M8 | `onDocumentCreated` (`maintenanceRequests/{requestId}`, secret: `SEMAPHORE_API_KEY`) | Created maintenance document | Sends admin SMS if `priority === 'High'` | Logs `smsDeliveryAttempts`; skips if no valid admin phone |
| `notifyAdminsOfHighPriorityMaintenanceUpdated` | M7 / M8 | `onDocumentUpdated` (`maintenanceRequests/{requestId}`, secret: `SEMAPHORE_API_KEY`) | Before/after maintenance snapshots | Sends admin SMS if priority escalated to `'High'` | Deduplicated via SHA-256 `smsDeliveryAttempts` |
| `sendEmergencyAnnouncementSms` | M8 | `onDocumentCreated` (`communityNotifications/{notificationId}`, secret: `SEMAPHORE_API_KEY`) | Created community announcement | Dispatches Semaphore SMS to eligible opted-in recipients when `emergency === true` | Logs per-recipient `smsDeliveryAttempts` & `notificationDeliveryEvents` |
| `createCommunityNotification` | M8 | `onCall` (Admin) | `notificationId?`, `title`, `message`, `audience` (`general`/`rooms`), `roomNumbers`, `emergency`, `imageUrls` | `{ notificationId, lastActivityAt }` | `invalid-argument`, `failed-precondition`, `already-exists` |
| `deleteCommunityNotification` | M8 | `onCall` (Admin) | `notificationId` | `{ notificationId }` | `invalid-argument` |
| `addCommunityNotificationComment` | M8 | `onCall` (Auth Tenant/Admin) | `notificationId`, `commentId?`, `parentCommentId?`, `body`, `imageUrls` | `{ commentId, lastActivityAt }` | `unauthenticated`, `permission-denied`, `invalid-argument`, `not-found` |
| `deleteCommunityNotificationComment` | M8 | `onCall` (Auth Author/Admin) | `notificationId`, `commentId` | `{ commentId, lastActivityAt }` | `unauthenticated`, `permission-denied`, `invalid-argument` |
| `toggleCommunityNotificationReaction` | M8 | `onCall` (Auth Tenant/Admin) | `notificationId`, `reaction` (7 types or toggle off) | `{ reaction: next }` | `unauthenticated`, `permission-denied`, `invalid-argument`, `not-found` |
| `toggleCommunityNotificationCommentReaction` | M8 | `onCall` (Auth Tenant/Admin) | `notificationId`, `commentId`, `reaction` | `{ reaction: next }` | `unauthenticated`, `permission-denied`, `invalid-argument`, `not-found` |
| `TenantService` / `MaintenanceService` / `TenantReportService` / `TransferService` / `NotificationService` | M4–M8 | Client (`src/app/`) | Typed CRUD / reactive subscriptions (`SyncedCollection<T>`) | RxJS `Observable<T[]>` streams & Firestore write promises | Enforced server-side by `firestore.rules`; errors logged to console / surfaced in UI alerts |

---

## 7. Data Design

This section presents the complete logical and physical data model for MBHMS across all **22 active Cloud Firestore collections and subcollections** and **7 Firebase Cloud Storage object prefixes**, reconstructed directly from `firestore.rules`, `firestore.indexes.json`, `storage.rules`, `functions/src/index.ts`, and `src/app/` service models (Firebase, n.d.-a; Firebase, n.d.-d).

> **Print Layout Note (Midterm Evaluation Format Compliance):** Because the integrated 22-collection ERD (**Figure 7-1**) is dense, print submissions should render it on a dedicated landscape page exported from the accompanying DBML specification at [mbhms_erd.dbml](file:///c:/Users/kings/Documents/final/files/mbhms_erd.dbml), while **Figures 7-2 through 7-5** provide print-legible portrait domain views with explicit Crow's Foot (`1`, `0..1`, `0..*`, `1..*`) cardinalities.

### 7.1 Entity-Relationship Diagram (ERD)

#### Figure 7-1. Integrated Entity-Relationship Diagram (ERD) – Malidom Boarding House Management System (MBHMS)

```mermaid
erDiagram
    USERS ||--o| TENANTS : "maps 1-to-1 via UID"
    USERS ||--o{ APPLICATIONS : "reviews"
    APPLICATIONS |o--o| USERS : "provisions"
    ROOMS ||--o{ APPLICATIONS : "requested as preferred"
    ROOMS ||--o{ TENANTS : "houses"
    ROOMS ||--o{ BILLS : "billed for"
    ROOMS ||--o{ MAINTENANCE_REQUESTS : "logged for"
    ROOMS ||--o{ TRANSFER_REQUESTS : "current or requested room"

    TENANTS ||--o{ BILLS : "incurs"
    BILLS ||--o{ BILL_SMS_REMINDERS : "tracks reminders"
    TENANTS ||--o| SECURITY_DEPOSITS : "holds"
    USERS ||--o{ PAYMENT_SETTINGS : "configures"
    TENANTS ||--o{ PAYMENT_SUBMISSIONS : "submits proof"
    USERS |o--o{ PAYMENT_SUBMISSIONS : "reviews"
    PAYMENT_SUBMISSIONS }o--o{ BILLS : "targets via billIds"
    PAYMENT_SUBMISSIONS ||--o{ PAYMENT_SUBMISSION_LOCKS : "reserves via lock"
    PAYMENT_SUBMISSIONS |o--o| PAYMENTS : "promotes upon approval"
    TENANTS ||--o{ PAYMENTS : "recorded in ledger"
    USERS |o--o{ PAYMENTS : "verifies"
    PAYMENTS }o--o{ BILLS : "allocates payment to"
    SECURITY_DEPOSITS |o--o{ PAYMENTS : "funded by"

    TENANTS ||--o{ MAINTENANCE_REQUESTS : "submits"
    TENANTS ||--o{ TENANT_REPORTS : "files"
    BILLS |o--o{ TENANT_REPORTS : "billing extension for"
    TENANTS ||--o{ TRANSFER_REQUESTS : "requests move"

    USERS ||--o{ COMMUNITY_NOTIFICATIONS : "publishes"
    COMMUNITY_NOTIFICATIONS ||--o{ COMMUNITY_COMMENTS : "contains thread"
    COMMUNITY_COMMENTS |o--o{ COMMUNITY_COMMENTS : "replies to parent"
    USERS ||--o{ COMMUNITY_COMMENTS : "authors"
    COMMUNITY_NOTIFICATIONS ||--o{ COMMUNITY_POST_REACTIONS : "receives"
    USERS ||--o{ COMMUNITY_POST_REACTIONS : "reacts to post"
    COMMUNITY_COMMENTS ||--o{ COMMUNITY_COMMENT_REACTIONS : "receives"
    USERS ||--o{ COMMUNITY_COMMENT_REACTIONS : "reacts to comment"
    USERS ||--o{ COMMUNITY_NOTIFICATION_READS : "tracks viewed state"
    COMMUNITY_NOTIFICATIONS ||--o{ COMMUNITY_NOTIFICATION_READS : "viewed in"
    USERS ||--o{ NOTIFICATIONS : "receives via recipient key"

    USERS {
        string uid PK
        string email UK
        string fullname
        string phone
        enum role
        enum accountStatus
        string approvedApplicationId FK
        string photoURL
        datetime createdAt
        datetime updatedAt
    }

    APPLICATIONS {
        string applicationId PK
        string fullname
        string email
        string phone
        string preferredRoom FK
        integer numberOfOccupants
        date desiredMoveInDate
        boolean smsConsent
        enum status
        datetime submittedAt
        string reviewedBy FK
        string relatedUserId FK
    }

    ROOMS {
        string roomId PK
        integer number UK
        enum status
        enum roomType
        integer maxOccupancyCapacity
        integer currentOccupants
        decimal monthlyRent
        decimal securityDepositAmount
        string description
        array imageUrls
    }

    TENANTS {
        string tenantId PK,FK
        string name
        string email UK
        string phone
        string roomNumber FK
        enum roomType
        integer numberOfOccupants
        enum leaseType
        enum leaseStatus
        date leaseStartDate
        date leaseEndDate
        decimal rentAmount
        decimal securityDepositAmount
        enum status
        decimal balance
        boolean smsConsent
    }

    BILLS {
        string billId PK
        string tenantId FK
        string roomNumber FK
        enum category
        string description
        decimal amount
        decimal amountPaid
        decimal balanceDue
        date dueDate
        enum status
        decimal overdueSurcharge
        boolean overdueSurchargeApplied
        map utilityDetails
        timestamp createdAt
    }

    BILL_SMS_REMINDERS {
        enum reminderType PK
        string billId PK,FK
        date dueDate
        enum status
        timestamp startedAt
        timestamp completedAt
    }

    SECURITY_DEPOSITS {
        string depositId PK,FK
        string tenantId FK
        string roomNumber FK
        decimal amount
        decimal amountPaid
        decimal balanceDue
        integer months
        date dueDate
        enum status
        timestamp createdAt
    }

    PAYMENT_SETTINGS {
        enum methodId PK
        boolean enabled
        string accountName
        string mobileNumber
        string bankName
        string accountNumber
        string qrImageUrl
        timestamp updatedAt
        string updatedBy FK
    }

    PAYMENT_SUBMISSIONS {
        string submissionId PK
        string tenantId FK
        string roomNumber FK
        decimal amount
        enum method
        date paymentDate
        string transactionReference
        string proofImageUrl
        enum target
        array billIds FK
        enum status
        timestamp submittedAt
        string reviewedBy FK
        string officialPaymentId FK
    }

    PAYMENT_SUBMISSION_LOCKS {
        string lockId PK
        string tenantId FK
        string submissionId FK
        timestamp createdAt
    }

    PAYMENTS {
        string paymentId PK
        string tenantId FK
        decimal amount
        enum method
        date paymentDate
        enum target
        string transactionReference
        decimal appliedToBill
        array appliedToBillIds FK
        decimal appliedToSecurityDeposit
        string securityDepositId FK
        decimal accountCredit
        decimal balanceAfter
        string verifiedBy FK
        timestamp createdAt
    }

    MAINTENANCE_REQUESTS {
        string requestId PK
        string tenantId FK
        string room FK
        string title
        string description
        enum priority
        enum status
        array imageUrls
        datetime updated
        array statusHistory
    }

    TENANT_REPORTS {
        string reportId PK
        enum type
        string tenantId FK
        string room FK
        string subject
        enum status
        string billId FK
        date requestedDueDate
        date requestedLeaseEndDate
        date approvedLeaseEndDate
        date incidentDate
        datetime date
        array statusHistory
    }

    TRANSFER_REQUESTS {
        string requestId PK
        string tenantRecordId FK
        string currentRoom FK
        string requestedRoom FK
        integer occupants
        string reason
        enum status
        boolean executed
        datetime createdAt
        array statusHistory
    }

    COMMUNITY_NOTIFICATIONS {
        string notificationId PK
        string title
        string message
        enum audience
        boolean emergency
        array roomNumbers
        array recipientEmails
        string authorId FK
        datetime createdAt
        datetime lastActivityAt
        integer commentCount
        map reactionCounts
    }

    COMMUNITY_COMMENTS {
        string commentId PK
        string notificationId FK
        string parentCommentId FK
        string authorId FK
        enum authorRole
        string body
        map reactionCounts
        datetime createdAt
    }

    COMMUNITY_POST_REACTIONS {
        string uid PK,FK
        string notificationId PK,FK
        enum reaction
        datetime updatedAt
    }

    COMMUNITY_COMMENT_REACTIONS {
        string uid PK,FK
        string commentId PK,FK
        enum reaction
        datetime updatedAt
    }

    COMMUNITY_NOTIFICATION_READS {
        string uid PK,FK
        string notificationId PK,FK
        datetime lastViewedActivityAt
    }

    NOTIFICATIONS {
        string notificationId PK
        string recipient
        string title
        string message
        enum type
        boolean read
        datetime createdAt
        string link
    }

    SMS_DELIVERY_ATTEMPTS {
        string deliveryId PK
        enum status
        timestamp startedAt
        timestamp completedAt
    }

    NOTIFICATION_DELIVERY_EVENTS {
        string eventId PK
        timestamp createdAt
    }
```

---

#### Modular Domain ERD Views (Print-Friendly SDD Sub-Diagrams)

#### Figure 7-2. Modular ERD — Domain A: Identity, Onboarding, Rooms & Occupancy Domain

```mermaid
erDiagram
    USERS ||--o| TENANTS : "maps 1-to-1 via UID"
    USERS ||--o{ APPLICATIONS : "reviews"
    APPLICATIONS |o--o| USERS : "provisions"
    ROOMS ||--o{ APPLICATIONS : "requested in"
    ROOMS ||--o{ TENANTS : "houses"

    USERS {
        string uid PK
        string email UK
        string fullname
        string phone
        enum role
        enum accountStatus
        string approvedApplicationId FK
        string photoURL
        datetime createdAt
        datetime updatedAt
    }

    APPLICATIONS {
        string applicationId PK
        string fullname
        string email
        string phone
        string preferredRoom FK
        integer numberOfOccupants
        date desiredMoveInDate
        string notes
        boolean smsConsent
        string smsConsentVersion
        enum status
        datetime submittedAt
        datetime reviewedAt
        string reviewedBy FK
        string reviewNote
        string rejectionReason
        string relatedUserId FK
    }

    ROOMS {
        string roomId PK
        integer number UK
        enum status
        enum roomType
        integer maxOccupancyCapacity
        integer currentOccupants
        decimal monthlyRent
        decimal securityDepositAmount
        string description
        string imageUrl
        array imageUrls
    }

    TENANTS {
        string tenantId PK,FK
        string name
        string email UK
        string phone
        string address
        string emergencyContact
        string roomNumber FK
        enum roomType
        integer numberOfOccupants
        integer maxOccupancyCapacity
        enum leaseType
        enum leaseStatus
        date desiredMoveInDate
        date leaseStartDate
        date leaseEndDate
        decimal rentAmount
        decimal securityDepositAmount
        integer securityDepositMonths
        enum status
        decimal balance
        date registeredDate
        boolean smsConsent
        string smsConsentVersion
        datetime smsConsentUpdatedAt
    }
```

#### Figure 7-3. Modular ERD — Domain B: Billing, Security Deposits & Payment Verification Domain

```mermaid
erDiagram
    TENANTS ||--o{ BILLS : "billed with"
    BILLS ||--o{ BILL_SMS_REMINDERS : "tracks"
    TENANTS ||--o| SECURITY_DEPOSITS : "holds"
    USERS ||--o{ PAYMENT_SETTINGS : "configures"
    TENANTS ||--o{ PAYMENT_SUBMISSIONS : "submits"
    USERS |o--o{ PAYMENT_SUBMISSIONS : "reviews"
    PAYMENT_SUBMISSIONS }o--o{ BILLS : "targets"
    PAYMENT_SUBMISSIONS ||--o{ PAYMENT_SUBMISSION_LOCKS : "locks"
    PAYMENT_SUBMISSIONS |o--o| PAYMENTS : "creates official record"
    TENANTS ||--o{ PAYMENTS : "recorded in"
    USERS |o--o{ PAYMENTS : "verifies"
    PAYMENTS }o--o{ BILLS : "settles"
    SECURITY_DEPOSITS |o--o{ PAYMENTS : "funded by"

    BILLS {
        string billId PK
        string tenantId FK
        string tenantEmail
        string tenantName
        string roomNumber FK
        enum category
        string description
        integer advanceRentMonths
        decimal amount
        decimal amountPaid
        decimal balanceDue
        date dueDate
        enum status
        decimal overdueSurcharge
        boolean overdueSurchargeApplied
        timestamp overdueSurchargeAppliedAt
        map utilityDetails
        date lastPaymentDate
        timestamp createdAt
    }

    BILL_SMS_REMINDERS {
        enum reminderType PK
        string billId PK,FK
        date dueDate
        enum status
        timestamp startedAt
        timestamp completedAt
    }

    SECURITY_DEPOSITS {
        string depositId PK,FK
        string tenantId FK
        string roomNumber FK
        decimal amount
        decimal amountPaid
        decimal balanceDue
        integer months
        date dueDate
        enum status
        timestamp createdAt
    }

    PAYMENT_SETTINGS {
        enum methodId PK
        boolean enabled
        string accountName
        string mobileNumber
        string bankName
        string accountHolderName
        string accountNumber
        string instructions
        string qrImageUrl
        string qrImagePath
        timestamp updatedAt
        string updatedBy FK
    }

    PAYMENT_SUBMISSIONS {
        string submissionId PK
        string tenantId FK
        string roomNumber FK
        decimal amount
        enum method
        date paymentDate
        string transactionReference
        string proofImagePath
        string proofImageUrl
        enum target
        array billIds FK
        array billCategories
        enum status
        timestamp submittedAt
        string reviewedBy FK
        timestamp reviewedAt
        string verifiedBy FK
        timestamp verifiedAt
        string rejectedBy FK
        timestamp rejectedAt
        string rejectionReason
        string officialPaymentId FK
    }

    PAYMENT_SUBMISSION_LOCKS {
        string lockId PK
        string tenantId FK
        string submissionId FK
        timestamp createdAt
    }

    PAYMENTS {
        string paymentId PK
        string tenantId FK
        string tenantEmail
        decimal amount
        enum method
        date paymentDate
        enum target
        string transactionReference
        string proofImagePath
        string proofImageUrl
        decimal appliedToBill
        string appliedToBillId FK
        array appliedToBillIds FK
        string appliedToBillCategory
        decimal appliedToRent
        decimal appliedToSecurityDeposit
        string securityDepositId FK
        decimal accountCredit
        decimal balanceAfter
        string verifiedBy FK
        timestamp verifiedAt
        timestamp createdAt
    }
```

#### Figure 7-4. Modular ERD — Domain C: Tenant Requests, Reports & Room Transfers Domain

```mermaid
erDiagram
    TENANTS ||--o{ MAINTENANCE_REQUESTS : "submits"
    ROOMS ||--o{ MAINTENANCE_REQUESTS : "located in"
    TENANTS ||--o{ TENANT_REPORTS : "files"
    ROOMS ||--o{ TENANT_REPORTS : "associated with"
    BILLS |o--o{ TENANT_REPORTS : "extension for"
    TENANTS ||--o{ TRANSFER_REQUESTS : "requests move"
    ROOMS ||--o{ TRANSFER_REQUESTS : "origin or target room"

    MAINTENANCE_REQUESTS {
        string requestId PK
        string tenantId FK
        string tenant
        string tenantEmail
        string room FK
        string title
        string description
        enum priority
        enum status
        array imageUrls
        string reply
        string tenantResponse
        datetime tenantResponseAt
        datetime updated
        array statusHistory
    }

    TENANT_REPORTS {
        string reportId PK
        enum type
        string tenantId FK
        string tenant
        string tenantEmail
        string room FK
        string subject
        string description
        enum status
        enum priority
        datetime date
        datetime updatedAt
        datetime decidedAt
        string reply
        string tenantResponse
        datetime tenantResponseAt
        array imageUrls
        string billId FK
        string billCategory
        date requestedDueDate
        date currentLeaseEndDate
        date requestedLeaseEndDate
        date approvedLeaseEndDate
        date incidentDate
        array statusHistory
    }

    TRANSFER_REQUESTS {
        string requestId PK
        string tenantRecordId FK
        string tenantEmail
        string tenantName
        integer occupants
        string currentRoom FK
        string requestedRoom FK
        string reason
        enum status
        datetime createdAt
        datetime decidedAt
        string decidedBy
        string remarks
        boolean executed
        array statusHistory
    }
```

#### Figure 7-5. Modular ERD — Domain D: Community Announcements, Threads & Notification Delivery Domain

```mermaid
erDiagram
    USERS ||--o{ COMMUNITY_NOTIFICATIONS : "publishes"
    COMMUNITY_NOTIFICATIONS ||--o{ COMMUNITY_COMMENTS : "has comments"
    COMMUNITY_COMMENTS |o--o{ COMMUNITY_COMMENTS : "replies to"
    USERS ||--o{ COMMUNITY_COMMENTS : "authors"
    COMMUNITY_NOTIFICATIONS ||--o{ COMMUNITY_POST_REACTIONS : "receives"
    USERS ||--o{ COMMUNITY_POST_REACTIONS : "reacts"
    COMMUNITY_COMMENTS ||--o{ COMMUNITY_COMMENT_REACTIONS : "receives"
    USERS ||--o{ COMMUNITY_COMMENT_REACTIONS : "reacts"
    USERS ||--o{ COMMUNITY_NOTIFICATION_READS : "tracks reads"
    COMMUNITY_NOTIFICATIONS ||--o{ COMMUNITY_NOTIFICATION_READS : "read state for"
    USERS ||--o{ NOTIFICATIONS : "receives inbox alerts"

    COMMUNITY_NOTIFICATIONS {
        string notificationId PK
        string title
        string message
        enum audience
        boolean emergency
        array roomNumbers
        array recipientEmails
        array imageUrls
        string authorId FK
        datetime createdAt
        datetime lastActivityAt
        integer commentCount
        map reactionCounts
    }

    COMMUNITY_COMMENTS {
        string commentId PK
        string notificationId FK
        string parentCommentId FK
        string authorId FK
        string authorEmail
        string authorName
        enum authorRole
        string body
        array imageUrls
        map reactionCounts
        datetime createdAt
    }

    COMMUNITY_POST_REACTIONS {
        string uid PK,FK
        string notificationId PK,FK
        enum reaction
        datetime updatedAt
    }

    COMMUNITY_COMMENT_REACTIONS {
        string uid PK,FK
        string commentId PK,FK
        enum reaction
        datetime updatedAt
    }

    COMMUNITY_NOTIFICATION_READS {
        string uid PK,FK
        string notificationId PK,FK
        datetime lastViewedActivityAt
    }

    NOTIFICATIONS {
        string notificationId PK
        string recipient
        string title
        string message
        enum type
        boolean read
        datetime createdAt
        string link
    }

    SMS_DELIVERY_ATTEMPTS {
        string deliveryId PK
        enum status
        timestamp startedAt
        timestamp completedAt
    }

    NOTIFICATION_DELIVERY_EVENTS {
        string eventId PK
        timestamp createdAt
    }
```

---

### 7.2 Data Description and Data Dictionary

#### 7.2.1 Normalization and Controlled NoSQL Denormalization Analysis

Because MBHMS stores operational data in **Google Cloud Firestore**—a serverless NoSQL document database that does not support server-side SQL `JOIN` queries—its schema applies **First, Second, and Third Normal Form (1NF–3NF)** principles where document independence improves write integrity, paired with **explicitly documented, controlled denormalization** where Firestore security rules and read performance require it (Elmasri & Navathe, 2016; Firebase, n.d.-a; Kleppmann, 2017):

1. **Zero Credential Storage in Application Tables (`users`):** Addressing Midterm Evaluation Finding #6, `users/{uid}` stores **no password or hash field**. Firebase Authentication owns salted password storage and session tokens, while `users/{uid}` stores normalized `email`, `fullname`, `phone`, `role`, and `accountStatus` keyed by the immutable Firebase Auth `uid`.
2. **Direct `tenantId` and `roomNumber` Foreign Keys on `bills`, `payments`, `paymentSubmissions`, `maintenanceRequests`, `tenantReports`, and `transferRequests` (Intentional Denormalization):** In a strict relational 3NF schema, `tenantId` on `payments` could be traversed through `billId` or a separate `leases` table. In Cloud Firestore, however, declarative security rules (`firestore.rules`) must evaluate query ownership directly on each document (`resource.data.tenantId == request.auth.uid` or `resource.data.tenantEmail == request.auth.token.email`) without multi-collection joins. Retaining direct `tenantId`, `tenantEmail`, and `roomNumber` fields enforces strict tenant data isolation at query time and enables single-query dashboard loading (`SyncedCollection`).
3. **Price-at-Signing Snapshots on `tenants` (`rentAmount`, `securityDepositAmount`):** Although `rooms` defines standard `monthlyRent` and `securityDepositAmount` rates, `tenants` intentionally snapshots the tenant's agreed `rentAmount` (pro-rated for `Shared` rooms) and `securityDepositAmount` at lease confirmation (`confirmPendingLease`). This guarantees that future room-rate adjustments in `rooms` never retroactively alter existing active tenant leases or historical billing obligations.
4. **Embedded Lease Attributes on `tenants` Instead of a Separate `leases` Collection:** Because each active tenant UID occupies one room under one active lease lifecycle in the current codebase (`confirmPendingLease`, `decideLeaseRenewalRequest`), lease terms (`leaseType`, `leaseStatus`, `leaseStartDate`, `leaseEndDate`, `rentAmount`) reside atomically on `tenants/{uid}`, eliminating extra cross-collection reads during daily rent generation (`sendScheduledBillingReminders`).
5. **Embedded Utility Meter Readings (`bills.utilityDetails`):** Addressing Midterm Evaluation Finding #3, utility meter readings (`readingPeriodStart`, `readingPeriodEnd`, `waterUnits`, `waterRate`, `electricityPreviousReading`, `electricityCurrentReading`, `electricityRate`, `additionalCharges`, `lateSurchargeAmount`, `roomTotalAmount`) are stored inside the `utilityDetails` map on each utility `bills` document (`src/app/utility-bill.model.ts`, `createRoomUtilityBills`). Embedding this 1:1 breakdown ensures printable statements (`UtilityBillStatementComponent`) and meter-reading audit trails remain immutable and self-contained even if unit rates change later.
6. **Room Capacity and Occupancy Integrity (`rooms`):** Addressing Midterm Evaluation Finding #2, `rooms` explicitly persists `roomType` (`Single`, `Shared`, `Suite`), `maxOccupancyCapacity`, and `currentOccupants`, allowing `submitTenantApplication` and transactional `approveTenantApplication` to enforce shared-room occupancy bounds directly against authoritative room data.
7. **Deterministic Keys and Lock Collections for 1NF/Atomicity:** Subcollections (`bills/{billId}/smsReminders`, `communityNotifications/{id}/comments`, `reactions`) prevent unbounded array growth inside parent documents, while SHA-256 lock collections (`paymentSubmissionLocks`, `smsDeliveryAttempts`, `notificationDeliveryEvents`) enforce uniqueness and idempotency without relational unique indexes.

#### 7.2.2 Data Description Narrative

The **Malidom Boarding House Management System (MBHMS)** database architecture is implemented on **Google Cloud Firestore**, a scalable NoSQL document database organized into **22 active document collections and subcollections** (spanning 18 root collection paths and 4 nested subcollections) grouped across four core operational domains: (1) Identity, Onboarding, and Occupancy, (2) Billing, Security Deposits, and Payment Verification, (3) Tenant Requests, Reports, and Room Transfers, and (4) Community Announcements and Notification Delivery. Binary media assets—including room photos, user avatars, payment QR codes, payment proof receipts, request/report photos, and announcement attachments—are persisted in **Firebase Cloud Storage** and linked to Firestore documents via validated HTTPS download URLs and storage object paths.

User authentication and role-based access control (RBAC) center on the **`users`** collection, where each document ID maps directly to its corresponding **Firebase Authentication UID**. Sensitive authentication credentials (hashed passwords and password-reset tokens) are delegated exclusively to Firebase Authentication rather than stored in Firestore. Prospective residents enter the system through the **`applications`** collection via server-side Cloud Functions (`submitTenantApplication`). When an administrator approves an application (`approveTenantApplication`), a single atomic Firestore transaction provisions the tenant's **`users`** profile, creates a matching 1:1 resident record in **`tenants`** keyed by the same UID, updates occupancy counts and status in the **`rooms`** collection, recalculates pro-rated rent shares for roommates in `Shared` rooms, and automatically rejects competing pending applications for single-account room types (`Single` and `Suite`).

Room inventory and residency tracking operate through the normalized **`rooms`** and **`tenants`** collections. The **`rooms`** collection uses each room's unique number string (e.g., `"101"`, `"201"`) as its document ID and maintains room type (`Single`, `Shared`, `Suite`), maximum occupancy capacity, live occupant counts, base monthly rent, default security deposit, maintenance availability, and up to eight compressed room gallery photos. The **`tenants`** collection stores resident contact details, room assignment (`roomNumber`), lease terms (`leaseType`, `leaseStatus`, `leaseStartDate`, `leaseEndDate`), agreed `rentAmount`, running signed financial `balance` (negative for amount owed, positive for account credit), and versioned SMS alert consent (`smsConsent`, `smsConsentVersion`). Separating room catalog metadata from tenant residency records allows administrators to adjust room pricing or photos without retroactively corrupting active tenant lease agreements.

Financial operations span six interconnected collections and one nested subcollection to enforce transactional accuracy and complete auditability. The **`bills`** collection stores itemized obligations across five categories (`Rent`, `Utilities`, `Internet Fees`, `Penalties`, and `Additional Charges`). Deterministic document IDs (`lease-advance-{tenantId}` and `rent-{tenantId}-{YYYY-MM}`) guarantee idempotent advance-rent and scheduled monthly rent generation, while utility bills embed a structured `utilityDetails` map capturing meter reading dates, water and electricity consumption/rates, and shared-room pro-rata splits (`splitAmountByOccupants`). Non-utility/non-penalty bills optionally support an automatic `overdueSurcharge` applied once past the due date. Each bill maintains an idempotent **`bills/{billId}/smsReminders`** subcollection to ensure scheduled daily reminders fire at most once five days prior to and on the due date. Separate from ordinary bills, the **`securityDeposits`** collection tracks each tenant's refundable deposit obligation keyed 1:1 by `tenantId`.

Digital payment verification follows a strict multi-stage pipeline governed by **`paymentSettings`**, **`paymentSubmissions`**, **`paymentSubmissionLocks`**, and **`payments`**. Administrators configure GCash and Bank Transfer instructions and QR images in **`paymentSettings`** (`gcash`, `bank`). When a tenant submits digital payment proof (`submitTenantPayment`), the backend validates the uploaded image in Cloud Storage, creates a `PENDING_VERIFICATION` document in **`paymentSubmissions`**, and writes deterministic SHA-256 locks into **`paymentSubmissionLocks`** to prevent concurrent duplicate submissions against the same bill(s) or account-credit top-up. Only upon administrator approval (`verifyTenantPaymentSubmission`)—or direct server-side recording (`recordTenantPayment` / `applyTenantPayment`)—does a Firestore transaction atomically allocate funds across bills by earliest due date, update `tenants.balance`, release locks, and create an immutable official ledger entry in **`payments`** (whose document ID matches `submissionId` for verified submissions, preventing double-posting).

Resident service operations are tracked across **`maintenanceRequests`**, **`tenantReports`**, and **`transferRequests`**. Maintenance tickets record priority levels (`High`, `Medium`, `Low`), up to eight photographic attachments, and two-way information requests (`Needs Information` → tenant response → `In Progress`); high-priority tickets trigger automatic admin bell alerts and Semaphore SMS notifications. The **`tenantReports`** collection unifies four tenant workflows—`Complaint`, `Property Damage Incident`, `Billing Extension` (referencing `bills.billId` and automatically updating `bills.dueDate` via `decideBillingExtension` and a 5-minute scheduled reconciliation job), and `Lease Renewal` (atomically extending `tenants.leaseEndDate` via `decideLeaseRenewalRequest`). Room transfers are tracked in **`transferRequests`**, which re-validates destination room capacity before executing the transfer. All three collections maintain an append-only `statusHistory` array of `RequestActivity` entries (`status`, `updatedAt`, `actor`, `message`, `imageUrls`) for end-to-end accountability.

Communication and alerting are powered by **`communityNotifications`** and **`notifications`**. Management posts general or room-targeted announcements in **`communityNotifications`** (supporting an `emergency` flag that triggers bulk Semaphore SMS alerts to consented tenants), with nested subcollections for threaded replies (**`comments`** with self-referencing `parentCommentId`), per-user emoji reactions (**`reactions`** on both posts and comments, keyed by user `uid` so each user holds at most one active reaction), and per-user unread tracking in **`communityNotificationReads/{uid}/posts/{notificationId}`**. Real-time bell notifications are persisted in **`notifications`** scoped by `recipient` (`"admin"` or `"tenant:<email>"`). Finally, two server-only idempotency collections—**`smsDeliveryAttempts`** and **`notificationDeliveryEvents`**, both keyed by SHA-256 event hashes—prevent duplicate external Semaphore SMS charges and duplicate automated bell alerts across Cloud Function retries.

Referential integrity and data security are enforced through a defense-in-depth model combining **Firestore Security Rules (`firestore.rules`)**, **Cloud Storage Security Rules (`storage.rules`)**, **Composite Indexes (`firestore.indexes.json`)**, and **Firebase Admin SDK Cloud Functions**. Client applications are strictly forbidden from creating or deleting `users`, `applications`, `bills`, `payments`, `paymentSubmissions`, `paymentSubmissionLocks`, `communityNotifications` (and its subcollections), `smsDeliveryAttempts`, and `notificationDeliveryEvents`; all privileged state transitions execute inside atomic server-side transactions. Field-level update rules restrict tenants to updating only specific profile fields (`photoURL`, `phone`, `address`, `emergencyContact`, `smsConsent*`), read states (`lastViewedActivityAt`, `read`), and validated append-only information responses (`validTenantInformationResponse`). Composite indexes on `applications(email ASC, status ASC)` and `applications(email ASC, submittedAt DESC)` enforce uniqueness checks and fast status lookups.

> [!NOTE]
> **Schema Architecture Note:** `firestore.rules` retains a legacy match rule for a top-level `announcements` collection; however, the active MBHMS application exclusively uses `communityNotifications` (with nested `comments`, `reactions`, and `communityNotificationReads`) for all announcement workflows. The legacy rule is omitted from the active ERD entities to accurately reflect the deployed data model.

---

#### 7.2.3 Complete Data Dictionary

**Table 7-1.** *MBHMS Data Dictionary (`DD001`–`DD265`, Field Order Synchronized with Section 7.1 ERDs)*

*Notation Key for "Unique Value?" column:*  
- `Y (PK)` = Primary Key (Firestore Document ID, unique within collection)  
- `Y (PK/FK)` = Primary Key that also acts as a 1:1 Foreign Key or Composite Parent-Child Key  
- `Y (UK)` = Unique Key constraint enforced via application/Firebase Auth/Cloud Functions  
- `N (FK)` = Foreign Key reference (non-unique in 1:N / M:N relationships)  
- `N` = Non-unique attribute

##### Group A: Identity, Onboarding, Rooms & Occupancy (`DD001`–`DD062`)

| ID | Business Data Object | Field Name | Description | Alternate Names | Associated Business Data Object | Data Field | Unique Value? | Data Type | Length | Valid Values |
|---|---|---|---|---|---|---|---|---|---|---|
| DD001 | Users | User ID | Unique identifier matching the Firebase Authentication UID | Auth UID, Account ID | Tenants | uid | Y (PK) | Alphanumeric | 28 | System-generated by Firebase Auth |
| DD002 | Users | Email | Normalized login email address of the user | User Email | Tenants, Applications | email | Y (UK) | Alphanumeric | 100 | Valid lowercase email format; unique in Firebase Auth |
| DD003 | Users | Full Name | Display full name of the administrator or tenant | Name | Tenants | fullname | N | Alphanumeric | 1–120 | Letters, spaces, periods, hyphens |
| DD004 | Users | Phone | Contact or administrator SMS alert mobile number | Mobile Number | N/A | phone | N | Alphanumeric | 0–30 | Philippine mobile format (`09XXXXXXXXX` or `+639XXXXXXXXX`) or blank |
| DD005 | Users | Role | Role-based access control (RBAC) permission level | User Type | N/A | role | N | Enum | N/A | `"admin"`, `"tenant"` |
| DD006 | Users | Account Status | Current activation/lifecycle status of the user profile | Status | N/A | accountStatus | N | Enum | N/A | `"active"`, `"inactive"`, `"pending"`, `"pending_activation"`, `"under_review"`, `"rejected"`, `"unverified"` |
| DD007 | Users | Approved Application ID (FK) | Reference to the tenant application that provisioned this account | Application ID | Applications | approvedApplicationId | N (FK) | Alphanumeric | 20 | Must exist in `applications` (optional; tenant accounts only) |
| DD008 | Users | Photo URL | Firebase Storage download URL for the user's profile avatar | Avatar URL | N/A | photoURL | N | Text | 3000 | Valid Firebase Storage HTTPS URL (`profile-photos/{uid}/`, `< 5 MB`) |
| DD009 | Users | Created At | Timestamp when the user profile document was created | Registration Date | N/A | createdAt | N | DateTime | N/A | ISO 8601 string |
| DD010 | Users | Updated At | Timestamp of the most recent user profile modification | Last Modified | N/A | updatedAt | N | DateTime / Timestamp | N/A | ISO 8601 string or Firestore Server Timestamp |
| DD011 | Applications | Application ID | Unique identifier for each tenant residency application | App ID | Users | applicationId | Y (PK) | Alphanumeric | 20 | System-generated Firestore Document ID |
| DD012 | Applications | Full Name | Applicant's full legal or display name | Applicant Name | N/A | fullname | N | Alphanumeric | 1–120 | Non-empty text |
| DD013 | Applications | Email | Applicant's normalized email address used for lookup and account creation | Applicant Email | Users | email | N | Alphanumeric | 100 | Valid lowercase email; unique among `Pending`/`Under Review`/`Approved` applications |
| DD014 | Applications | Phone | Applicant's contact mobile number | Contact Number | N/A | phone | N | Alphanumeric | 1–40 | Non-empty phone string (PH mobile required for SMS alerts) |
| DD015 | Applications | Preferred Room (FK) | Room number requested by the applicant | Requested Room | Rooms | preferredRoom | N (FK) | Alphanumeric | 10 | Must exist in `rooms` and not be in `"maintenance"` |
| DD016 | Applications | Number of Occupants | Count of individuals covered by the application | Occupant Count | N/A | numberOfOccupants | N | Integer | N/A | `1`–`20`; constrained by room capacity (`1` for `Single` rooms) |
| DD017 | Applications | Desired Move-In Date | Applicant's requested start date of occupancy | Move-In Date | Tenants | desiredMoveInDate | N | Date | 10 | `YYYY-MM-DD` (valid calendar date) |
| DD018 | Applications | Notes | Optional remarks or special requests submitted by the applicant | Applicant Notes | N/A | notes | N | Text | 2000 | Free-form alphanumeric text (optional) |
| DD019 | Applications | SMS Consent | Indicates whether the applicant opted in to receive Semaphore SMS updates | SMS Opt-In | Tenants | smsConsent | N | Boolean | N/A | `true`, `false` |
| DD020 | Applications | SMS Consent Version | Version identifier of the SMS notification policy accepted by the applicant | Consent Version | Tenants | smsConsentVersion | N | Alphanumeric | 30 | `"tenant-alerts-v1"` (present when `smsConsent = true`) |
| DD021 | Applications | Status | Current review state of the tenant application | Application Status | N/A | status | N | Enum | N/A | `"Pending"`, `"Under Review"`, `"Approved"`, `"Rejected"` |
| DD022 | Applications | Submitted At | Timestamp when the application was submitted | Application Date | N/A | submittedAt | N | DateTime | N/A | ISO 8601 string |
| DD023 | Applications | Reviewed At | Timestamp when an administrator approved or rejected the application | Decision Date | N/A | reviewedAt | N | DateTime | N/A | ISO 8601 string (optional) |
| DD024 | Applications | Reviewed By (FK) | UID of the administrator who reviewed the application | Reviewer UID | Users | reviewedBy | N (FK) | Alphanumeric | 28 | Must exist in `users` with `role = "admin"` |
| DD025 | Applications | Review Note | Optional administrative remark entered upon approval | Admin Note | N/A | reviewNote | N | Text | 1000 | Free-form text (optional) |
| DD026 | Applications | Rejection Reason | Explanation recorded when an application is rejected or auto-rejected | Decline Reason | N/A | rejectionReason | N | Text | 1000 | Free-form text (present when `status = "Rejected"`) |
| DD027 | Applications | Related User ID (FK) | Firebase Auth UID of the tenant account created upon approval | Provisioned UID | Users, Tenants | relatedUserId | N (FK) | Alphanumeric | 28 | Must exist in `users` (present when `status = "Approved"`) |
| DD028 | Rooms | Room ID | Unique identifier for each room, matching its room number string | Room Code | Tenants, Bills, Applications | roomId | Y (PK) | Alphanumeric | 1–6 | Numeric string matching `number` (e.g., `"101"`, `"201"`) |
| DD029 | Rooms | Room Number | Numeric identifier of the boarding house room | Unit Number | Tenants | number | Y (UK) | Integer | N/A | Positive safe integer (`≥ 1`), unique per room |
| DD030 | Rooms | Status | Operational occupancy/availability state of the room | Room Status | N/A | status | N | Enum | N/A | `"vacant"`, `"occupied"`, `"maintenance"` |
| DD031 | Rooms | Room Type | Classification determining rental and sharing rules | Unit Type | Tenants | roomType | N | Enum | N/A | `"Single"`, `"Shared"`, `"Suite"` (legacy `"Double"` normalized to `"Shared"`) |
| DD032 | Rooms | Max Occupancy Capacity | Maximum number of occupants allowed in the room | Capacity | Tenants | maxOccupancyCapacity | N | Integer | N/A | `≥ 1` (`1` for `Single`; default `4` for `Shared`/`Suite`) |
| DD033 | Rooms | Current Occupants | Live count of active occupants currently assigned to the room | Occupant Count | N/A | currentOccupants | N | Integer | N/A | `0` to `maxOccupancyCapacity` |
| DD034 | Rooms | Monthly Rent | Standard base monthly rental rate for the room in PHP | Room Rate | Tenants | monthlyRent | N | Currency | (10, 2) | `≥ 0.00` (defaults: Single ₱1,200, Shared ₱2,100, Suite ₱3,200) |
| DD035 | Rooms | Security Deposit Amount | Configured room-level security deposit requirement in PHP | Room Deposit | Security Deposits | securityDepositAmount | N | Currency | (10, 2) | `≥ 0.00` |
| DD036 | Rooms | Description | Descriptive overview of room features, furnishings, and amenities | Room Details | N/A | description | N | Text | 1000 | Free-form text (optional) |
| DD037 | Rooms | Cover Image URL | Primary cover photo URL displayed in room listings | Thumbnail URL | N/A | imageUrl | N | Text | 3000 | Valid Firebase Storage HTTPS URL (`room-photos/{roomNumber}/`) |
| DD038 | Rooms | Image URLs | Gallery of up to eight compressed room photo URLs | Room Photos | N/A | imageUrls | N | Array | 0–8 items | Array of Firebase Storage HTTPS URLs (`< 1 MB` JPEG/PNG/WebP each) |
| DD039 | Tenants | Tenant ID (PK/FK) | Unique identifier matching the tenant's Firebase Auth UID (`users/{uid}`) | Resident ID, ID | Users, Bills, Payments, Security Deposits | tenantId | Y (PK/FK) | Alphanumeric | 28 | Must exist in `users` (also mirrored in document field `id`) |
| DD040 | Tenants | Name | Full name of the tenant | Tenant Name | Users | name | N | Alphanumeric | 1–120 | Non-empty display name |
| DD041 | Tenants | Email | Tenant's normalized email address matching Auth token email | Tenant Email | Users | email | Y (UK) | Alphanumeric | 100 | Valid lowercase email format |
| DD042 | Tenants | Phone | Tenant's active contact mobile number | Mobile Number | N/A | phone | N | Alphanumeric | 1–40 | Valid phone number (PH mobile required for SMS alerts) |
| DD043 | Tenants | Address | Boarding house unit or residential address of the tenant | Unit Address | N/A | address | N | Text | 255 | Free-form text (defaults to `"Room {roomNumber}, Malidom Boarding House"`) |
| DD044 | Tenants | Emergency Contact | Name and phone number of the tenant's emergency contact | ICE Contact | N/A | emergencyContact | N | Text | 255 | Free-form text (optional, editable by tenant) |
| DD045 | Tenants | Room Number (FK) | Room currently assigned to the tenant | Unit Number | Rooms | roomNumber | N (FK) | Alphanumeric | 1–6 | Must exist in `rooms` |
| DD046 | Tenants | Room Type | Room classification of the tenant's assigned unit | Unit Type | Rooms | roomType | N | Enum | N/A | `"Single"`, `"Shared"`, `"Suite"` |
| DD047 | Tenants | Number of Occupants | Number of occupants covered under this tenant's residency record | Occupants | Rooms | numberOfOccupants | N | Integer | N/A | `≥ 1`; sum per room must not exceed room capacity |
| DD048 | Tenants | Max Occupancy Capacity | Snapshot of the assigned room's occupancy capacity | Room Capacity | Rooms | maxOccupancyCapacity | N | Integer | N/A | `≥ 1` |
| DD049 | Tenants | Lease Type | Classification of lease arrangement | Contract Type | N/A | leaseType | N | Enum | N/A | `"Temporary"`, `"Regular"` |
| DD050 | Tenants | Lease Status | Confirmation state of the tenant's lease contract | Contract Status | N/A | leaseStatus | N | Enum | N/A | `"pending"`, `"active"` |
| DD051 | Tenants | Desired Move-In Date | Initial requested move-in date carried over from application | Move-In Date | Applications | desiredMoveInDate | N | Date | 10 | `YYYY-MM-DD` (optional) |
| DD052 | Tenants | Lease Start Date | Official start date of the lease; also anchors monthly rent due day | Start Date | Bills | leaseStartDate | N | Date | 10 | `YYYY-MM-DD` or empty while `leaseStatus = "pending"` |
| DD053 | Tenants | Lease End Date | Official expiration date of the lease (extended via approved renewals) | End Date | Tenant Reports | leaseEndDate | N | Date | 10 | `YYYY-MM-DD` (`≥ leaseStartDate`) or empty while pending |
| DD054 | Tenants | Rent Amount | Tenant's agreed monthly rent share in PHP (pro-rated for `Shared` rooms) | Monthly Rent | Bills | rentAmount | N | Currency | (10, 2) | `≥ 0.00` |
| DD055 | Tenants | Security Deposit Amount | Tenant's agreed security deposit obligation in PHP | Deposit Amount | Security Deposits | securityDepositAmount | N | Currency | (10, 2) | `≥ 0.00` |
| DD056 | Tenants | Security Deposit Months | Number of monthly rent equivalents defining the security deposit | Deposit Months | Security Deposits | securityDepositMonths | N | Integer | N/A | `≥ 0` |
| DD057 | Tenants | Status | Residency status of the tenant account | Residency Status | N/A | status | N | Enum | N/A | `"active"`, `"inactive"`, `"pending"` |
| DD058 | Tenants | Balance | Running signed account ledger balance in PHP | Account Balance | Bills, Payments | balance | N | Currency | (10, 2) | Signed decimal (`< 0` = amount owed, `0` = settled, `> 0` = account credit) |
| DD059 | Tenants | Registered Date | Calendar date when the tenant record was provisioned | Move-In Reg Date | N/A | registeredDate | N | Date | 10 | `YYYY-MM-DD` |
| DD060 | Tenants | SMS Consent | Tenant's opt-in preference for billing and emergency SMS alerts | SMS Opt-In | Applications | smsConsent | N | Boolean | N/A | `true`, `false` |
| DD061 | Tenants | SMS Consent Version | Policy version string verified before dispatching tenant SMS alerts | Consent Version | N/A | smsConsentVersion | N | Alphanumeric | 30 | `"tenant-alerts-v1"` |
| DD062 | Tenants | SMS Consent Updated At | Timestamp when the tenant last updated SMS consent preferences | Consent Timestamp | N/A | smsConsentUpdatedAt | N | DateTime | N/A | ISO 8601 string |

---

##### Group B: Billing, Security Deposits & Payment Verification (`DD063`–`DD161`)

| ID | Business Data Object | Field Name | Description | Alternate Names | Associated Business Data Object | Data Field | Unique Value? | Data Type | Length | Valid Values |
|---|---|---|---|---|---|---|---|---|---|---|
| DD063 | Bills | Bill ID | Unique identifier for a billing statement | Statement ID, Invoice ID | Payments, Payment Submissions, Tenant Reports, Bill SMS Reminders | billId | Y (PK) | Alphanumeric | 20–64 | Auto-ID, `lease-advance-{tenantId}`, or `rent-{tenantId}-{YYYY-MM}` |
| DD064 | Bills | Tenant ID (FK) | UID of the billed tenant | Resident ID | Tenants | tenantId | N (FK) | Alphanumeric | 28 | Must exist in `tenants` |
| DD065 | Bills | Tenant Email | Denormalized tenant email for bill update notifications | Resident Email | Tenants | tenantEmail | N | Alphanumeric | 100 | Valid lowercase email format |
| DD066 | Bills | Tenant Name | Denormalized tenant name displayed on statements | Resident Name | Tenants | tenantName | N | Alphanumeric | 1–120 | Tenant display name |
| DD067 | Bills | Room Number (FK) | Room number associated with the billed charge | Unit Number | Rooms | roomNumber | N (FK) | Alphanumeric | 1–6 | Must exist in `rooms` |
| DD068 | Bills | Category | Classification of the billing statement | Bill Type | N/A | category | N | Enum | N/A | `"Rent"`, `"Utilities"`, `"Internet Fees"`, `"Penalties"`, `"Additional Charges"` |
| DD069 | Bills | Description | Detailed human-readable label for the charge | Line Description | N/A | description | N | Text | 255 | e.g., `"Monthly rent · 2026-11"`, `"1 month advance rent"` |
| DD070 | Bills | Advance Rent Months | Number of prepaid rent months covered by a lease-advance bill | Advance Months | Tenants | advanceRentMonths | N | Integer | N/A | `≥ 1` (present only on advance rent bills) |
| DD071 | Bills | Amount | Original base billed amount in PHP (excluding applied overdue surcharge) | Base Amount | N/A | amount | N | Currency | (10, 2) | `> 0.00` |
| DD072 | Bills | Amount Paid | Cumulative amount paid toward this bill in PHP | Paid Total | Payments | amountPaid | N | Currency | (10, 2) | `≥ 0.00` |
| DD073 | Bills | Balance Due | Remaining unpaid amount on this bill in PHP (includes surcharge once applied) | Outstanding Balance | N/A | balanceDue | N | Currency | (10, 2) | `≥ 0.00` |
| DD074 | Bills | Due Date | Payment deadline date (updated if a Billing Extension is approved) | Payment Deadline | Tenant Reports | dueDate | N | Date | 10 | `YYYY-MM-DD` |
| DD075 | Bills | Status | Stored settlement status of the bill (`"Overdue"` derived in UI when past due) | Bill Status | N/A | status | N | Enum | N/A | `"Unpaid"`, `"Partially Paid"`, `"Paid"` |
| DD076 | Bills | Overdue Surcharge | Optional flat late fee in PHP configured for eligible categories | Late Surcharge | N/A | overdueSurcharge | N | Currency | (10, 2) | `≥ 0.00` (not allowed for `"Utilities"` or `"Penalties"`) |
| DD077 | Bills | Overdue Surcharge Applied | Indicates whether the configured overdue surcharge has been permanently added to `balanceDue` | Surcharge Committed | N/A | overdueSurchargeApplied | N | Boolean | N/A | `true`, `false` |
| DD078 | Bills | Overdue Surcharge Applied At | Server timestamp when the overdue surcharge was committed during payment allocation | Surcharge Timestamp | N/A | overdueSurchargeAppliedAt | N | Timestamp | N/A | Firestore Server Timestamp (optional) |
| DD079 | Bills | Utility Details | Structured breakdown map for itemized utility statements (`category = "Utilities"`) | Meter Breakdown | N/A | utilityDetails | N | Map / Object | 11 fields | Present only on utility bills (subfields `DD079a`–`DD079k`) |
| DD079a | Bills (`utilityDetails`) | Reading Period Start | Start date of the utility meter reading cycle | Cycle Start | N/A | readingPeriodStart | N | Date | 10 | `YYYY-MM-DD` |
| DD079b | Bills (`utilityDetails`) | Reading Period End | End date of the utility meter reading cycle | Cycle End | N/A | readingPeriodEnd | N | Date | 10 | `YYYY-MM-DD` (`≥ readingPeriodStart`) |
| DD079c | Bills (`utilityDetails`) | Water Units | Measured water consumption units for the room | Water Usage | N/A | waterUnits | N | Decimal | (10, 2) | `≥ 0` |
| DD079d | Bills (`utilityDetails`) | Water Rate | Unit cost of water in PHP | Water Tariff | N/A | waterRate | N | Currency | (10, 2) | `≥ 0.00` |
| DD079e | Bills (`utilityDetails`) | Electricity Previous Reading | Prior electric meter reading (kWh) | Prev kWh | N/A | electricityPreviousReading | N | Decimal | (10, 2) | `≥ 0` |
| DD079f | Bills (`utilityDetails`) | Electricity Current Reading | Latest electric meter reading (kWh) | Curr kWh | N/A | electricityCurrentReading | N | Decimal | (10, 2) | `≥ electricityPreviousReading` |
| DD079g | Bills (`utilityDetails`) | Electricity Rate | Cost per kWh in PHP | Electric Tariff | N/A | electricityRate | N | Currency | (10, 2) | `≥ 0.00` |
| DD079h | Bills (`utilityDetails`) | Additional Charges | Extra utility-related room charges in PHP | Extra Charges | N/A | additionalCharges | N | Currency | (10, 2) | `≥ 0.00` |
| DD079i | Bills (`utilityDetails`) | Additional Charge Description | Short label explaining extra utility charges | Charge Note | N/A | additionalChargeDescription | N | Alphanumeric | 0–80 | Free-form text, max 80 chars |
| DD079j | Bills (`utilityDetails`) | Late Surcharge Amount | Informational late surcharge figure noted on the utility statement | Utility Late Fee | N/A | lateSurchargeAmount | N | Currency | (10, 2) | `≥ 0.00` |
| DD079k | Bills (`utilityDetails`) | Room Total Amount | Total room utility cost prior to shared-room occupant pro-ration | Room Total | N/A | roomTotalAmount | N | Currency | (10, 2) | `> 0.00`; must match computed water + electricity + additional charges (±0.01) |
| DD080 | Bills | Last Payment Date | Date of the most recent payment allocated to this bill | Last Paid | Payments | lastPaymentDate | N | Date | 10 | `YYYY-MM-DD` (optional) |
| DD081 | Bills | Created At | Server timestamp when the bill document was created | Issue Timestamp | N/A | createdAt | N | Timestamp | N/A | Firestore Server Timestamp |
| DD082 | Bill SMS Reminders | Reminder Type (PK) | Schedule milestone identifier preventing duplicate reminders per bill | Type | Bills | reminderType | Y (PK) | Enum | N/A | `"five-days-before"`, `"due-date"` (also stored in field `type`) |
| DD083 | Bill SMS Reminders | Bill ID (Parent FK) | Parent bill document ID in path `bills/{billId}/smsReminders/{reminderType}` | Statement ID | Bills | billId | Y (PK/FK) | Alphanumeric | 20–64 | Must exist in `bills` |
| DD084 | Bill SMS Reminders | Due Date | Snapshot of the bill's due date when the reminder was triggered | Deadline | Bills | dueDate | N | Date | 10 | `YYYY-MM-DD` |
| DD085 | Bill SMS Reminders | Status | Dispatch lifecycle/provider status of the SMS reminder | Delivery Status | N/A | status | N | Enum | N/A | `"sending"`, `"queued"`, `"pending"`, `"sent"`, `"failed"`, `"refunded"`, `"not-consented"`, `"invalid-phone"`, `"provider-rejected"`, `"provider-error"` |
| DD086 | Bill SMS Reminders | Started At | Server timestamp when reminder dispatch began | Initiated At | N/A | startedAt | N | Timestamp | N/A | Firestore Server Timestamp |
| DD087 | Bill SMS Reminders | Completed At | Server timestamp when Semaphore returned a final dispatch status | Finished At | N/A | completedAt | N | Timestamp | N/A | Firestore Server Timestamp |
| DD088 | Security Deposits | Deposit ID (PK/FK) | Unique identifier matching the tenant's UID (`securityDeposits/{tenantId}`) | Security Deposit ID | Tenants, Payments | depositId | Y (PK/FK) | Alphanumeric | 28 | Must match `tenants.tenantId` |
| DD089 | Security Deposits | Tenant ID (FK) | UID of the tenant who owes or paid the security deposit | Resident ID | Tenants | tenantId | Y (FK) | Alphanumeric | 28 | Must exist in `tenants` |
| DD090 | Security Deposits | Tenant Email | Denormalized tenant email address | Resident Email | Tenants | tenantEmail | N | Alphanumeric | 100 | Valid lowercase email format |
| DD091 | Security Deposits | Tenant Name | Denormalized tenant full name | Resident Name | Tenants | tenantName | N | Alphanumeric | 1–120 | Tenant display name |
| DD092 | Security Deposits | Room Number (FK) | Room associated with the lease deposit | Unit Number | Rooms | roomNumber | N (FK) | Alphanumeric | 1–6 | Must exist in `rooms` |
| DD093 | Security Deposits | Amount | Total agreed security deposit amount in PHP | Deposit Total | Tenants | amount | N | Currency | (10, 2) | `≥ 0.00` |
| DD094 | Security Deposits | Amount Paid | Cumulative deposit amount paid in PHP | Deposit Paid | Payments | amountPaid | N | Currency | (10, 2) | `≥ 0.00` |
| DD095 | Security Deposits | Balance Due | Remaining unpaid security deposit balance in PHP | Unpaid Deposit | N/A | balanceDue | N | Currency | (10, 2) | `≥ 0.00` (`amount - amountPaid`) |
| DD096 | Security Deposits | Months | Number of monthly rent equivalents represented by the deposit | Deposit Months | Tenants | months | N | Integer | N/A | `≥ 0` (optional) |
| DD097 | Security Deposits | Due Date | Payment deadline for the security deposit (defaults to `leaseStartDate`) | Deadline | Tenants | dueDate | N | Date | 10 | `YYYY-MM-DD` |
| DD098 | Security Deposits | Status | Settlement state of the security deposit | Deposit Status | N/A | status | N | Enum | N/A | `"Unpaid"`, `"Paid"` |
| DD099 | Security Deposits | Created At | Server timestamp when the deposit ledger entry was created | Issue Timestamp | N/A | createdAt | N | Timestamp | N/A | Firestore Server Timestamp |
| DD100 | Payment Settings | Method ID | Fixed identifier of the configured digital payment channel | Channel ID | Payment Submissions | methodId | Y (PK) | Enum | N/A | `"gcash"`, `"bank"` |
| DD101 | Payment Settings | Enabled | Controls whether tenants can view and submit payments via this channel | Is Active | N/A | enabled | N | Boolean | N/A | `true`, `false` |
| DD102 | Payment Settings | Account Name | Registered GCash account holder name | GCash Name | N/A | accountName | N | Alphanumeric | 120 | Required when `methodId = "gcash"` and `enabled = true` |
| DD103 | Payment Settings | Mobile Number | Registered GCash receiving mobile number | GCash Number | N/A | mobileNumber | N | Alphanumeric | 30 | Required when `methodId = "gcash"` and `enabled = true` |
| DD104 | Payment Settings | Bank Name | Receiving financial institution name | Bank | N/A | bankName | N | Alphanumeric | 120 | Required when `methodId = "bank"` and `enabled = true` |
| DD105 | Payment Settings | Account Holder Name | Registered bank account owner's name | Bank Account Name | N/A | accountHolderName | N | Alphanumeric | 120 | Required when `methodId = "bank"` and `enabled = true` |
| DD106 | Payment Settings | Account Number | Receiving bank account number | Bank Acct No. | N/A | accountNumber | N | Alphanumeric | 60 | Required when `methodId = "bank"` and `enabled = true` |
| DD107 | Payment Settings | Instructions | Guidance displayed to tenants during digital payment submission | Payment Guide | N/A | instructions | N | Text | 0–500 | Max 500 characters |
| DD108 | Payment Settings | QR Image URL | Firebase Storage download URL for the channel's QR code image | QR Code URL | N/A | qrImageUrl | N | Text | 3000 | Valid Storage HTTPS URL or `null` (`≤ 5 MB` PNG/JPG/WebP) |
| DD109 | Payment Settings | QR Image Path | Cloud Storage object path for cleanup on image replacement/removal | Storage Path | N/A | qrImagePath | N | Text | 300 | `payment-methods/{methodId}/{uuid}.{ext}` or `null` |
| DD110 | Payment Settings | Updated At | Server timestamp of the last settings update | Last Modified | N/A | updatedAt | N | Timestamp | N/A | Firestore Server Timestamp |
| DD111 | Payment Settings | Updated By (FK) | UID of the administrator who last saved these payment settings | Modified By | Users | updatedBy | N (FK) | Alphanumeric | 28 | Must exist in `users` with `role = "admin"` |
| DD112 | Payment Submissions | Submission ID | Unique identifier for a tenant-submitted digital payment proof | Proof ID | Payments, Payment Submission Locks | submissionId | Y (PK) | Alphanumeric | 20 | System-generated Firestore Document ID |
| DD113 | Payment Submissions | Tenant ID (FK) | UID of the submitting tenant | Resident ID | Tenants | tenantId | N (FK) | Alphanumeric | 28 | Must exist in `tenants` |
| DD114 | Payment Submissions | Tenant Email | Normalized email of the submitting tenant | Resident Email | Tenants | tenantEmail | N | Alphanumeric | 100 | Valid lowercase email format |
| DD115 | Payment Submissions | Tenant Name | Denormalized name of the submitting tenant | Resident Name | Tenants | tenantName | N | Alphanumeric | 1–120 | Tenant display name |
| DD116 | Payment Submissions | Room Number (FK) | Tenant's room number at time of submission | Unit Number | Rooms | roomNumber | N (FK) | Alphanumeric | 1–6 | Must exist in `rooms` |
| DD117 | Payment Submissions | Amount | Submitted payment amount in PHP | Submitted Amount | N/A | amount | N | Currency | (10, 2) | `> 0.00`; must not exceed selected bills' total outstanding balance when `target = "bills"` |
| DD118 | Payment Submissions | Method | Digital payment channel used by the tenant | Payment Channel | Payment Settings | method | N | Enum | N/A | `"GCash"`, `"Bank"` (must be enabled in `paymentSettings`) |
| DD119 | Payment Submissions | Payment Date | Date the external GCash/Bank transfer was executed | Transfer Date | N/A | paymentDate | N | Date | 10 | `YYYY-MM-DD` |
| DD120 | Payment Submissions | Transaction Reference | External receipt or reference number from GCash/Bank | Reference No. | Payments | transactionReference | N | Alphanumeric | 1–100 | Non-empty reference string |
| DD121 | Payment Submissions | Proof Image Path | Cloud Storage path of the uploaded payment receipt screenshot | Receipt Path | N/A | proofImagePath | N | Text | 300 | `tenant-payment-proofs/{uid}/{fileName}` |
| DD122 | Payment Submissions | Proof Image URL | Validated Firebase Storage HTTPS download URL of the payment screenshot | Receipt URL | N/A | proofImageUrl | N | Text | 3000 | Valid Storage URL (JPG/PNG/WebP, `≤ 5 MB`) |
| DD123 | Payment Submissions | Target | Indicates whether payment settles specific bills or adds account credit | Allocation Target | N/A | target | N | Enum | N/A | `"bills"`, `"credit"` |
| DD124 | Payment Submissions | Bill IDs (FK Array) | List of distinct bill IDs selected for settlement | Selected Bills | Bills | billIds | N (FK) | Array | 0–N items | Array of valid `bills.billId` (non-empty if `"bills"`, empty if `"credit"`) |
| DD125 | Payment Submissions | Bill Categories | Deduplicated category labels of selected bills (or credit top-up) | Categories | N/A | billCategories | N | Array | 1–N items | Bill categories or `["Account Credit Top-up"]` |
| DD126 | Payment Submissions | Status | Verification workflow state of the payment submission | Review Status | N/A | status | N | Enum | N/A | `"PENDING_VERIFICATION"`, `"VERIFIED"`, `"REJECTED"` |
| DD127 | Payment Submissions | Submitted At | Server timestamp when the submission was recorded | Created At | N/A | submittedAt | N | Timestamp | N/A | Firestore Server Timestamp |
| DD128 | Payment Submissions | Reviewed By (FK) | UID of the administrator who approved or rejected the submission | Reviewer UID | Users | reviewedBy | N (FK) | Alphanumeric | 28 | Must exist in `users` with `role = "admin"` |
| DD129 | Payment Submissions | Reviewed At | Server timestamp when the administrator completed review | Decision Timestamp | N/A | reviewedAt | N | Timestamp | N/A | Firestore Server Timestamp (optional) |
| DD130 | Payment Submissions | Verified By (FK) | UID of the administrator who verified the payment | Approver UID | Users | verifiedBy | N (FK) | Alphanumeric | 28 | Present when `status = "VERIFIED"` |
| DD131 | Payment Submissions | Verified At | Server timestamp of verification approval | Approval Timestamp | N/A | verifiedAt | N | Timestamp | N/A | Firestore Server Timestamp (present when `"VERIFIED"`) |
| DD132 | Payment Submissions | Rejected By (FK) | UID of the administrator who rejected the payment | Rejecter UID | Users | rejectedBy | N (FK) | Alphanumeric | 28 | Present when `status = "REJECTED"` |
| DD133 | Payment Submissions | Rejected At | Server timestamp of rejection | Rejection Timestamp | N/A | rejectedAt | N | Timestamp | N/A | Firestore Server Timestamp (present when `"REJECTED"`) |
| DD134 | Payment Submissions | Rejection Reason | Administrator explanation shown to the tenant on rejection | Decline Reason | N/A | rejectionReason | N | Text | 1–500 | Required when `"REJECTED"`; deleted on approval |
| DD135 | Payment Submissions | Official Payment ID (FK) | Reference to the immutable ledger entry created upon verification | Ledger Payment ID | Payments | officialPaymentId | N (FK) | Alphanumeric | 20 | Matches `payments.paymentId` (equal to `submissionId`) |
| DD136 | Payment Submission Locks | Lock ID | Deterministic SHA-256 hash preventing concurrent duplicate submissions | Concurrency Key | N/A | lockId | Y (PK) | Alphanumeric | 64 | SHA-256 hex digest of `"{tenantId}:{target}:{billId}"` |
| DD137 | Payment Submission Locks | Tenant ID (FK) | UID of the tenant who holds the active submission reservation | Resident ID | Tenants | tenantId | N (FK) | Alphanumeric | 28 | Must exist in `tenants` |
| DD138 | Payment Submission Locks | Submission ID (FK) | Pending payment submission ID owning this reservation lock | Pending Submission | Payment Submissions | submissionId | N (FK) | Alphanumeric | 20 | Must exist in `paymentSubmissions` |
| DD139 | Payment Submission Locks | Created At | Server timestamp when the reservation lock was acquired | Lock Timestamp | N/A | createdAt | N | Timestamp | N/A | Firestore Server Timestamp (lock deleted on review) |
| DD140 | Payments | Payment ID | Unique identifier for each official ledger payment transaction | Transaction ID, Receipt ID | Payment Submissions | paymentId | Y (PK) | Alphanumeric | 20 | Auto-ID or matches `paymentSubmissions.submissionId` |
| DD141 | Payments | Tenant ID (FK) | UID of the tenant credited with this payment | Resident ID | Tenants | tenantId | N (FK) | Alphanumeric | 28 | Must exist in `tenants` |
| DD142 | Payments | Tenant Email | Denormalized email of the paying tenant | Resident Email | Tenants | tenantEmail | N | Alphanumeric | 100 | Valid lowercase email format |
| DD143 | Payments | Amount | Official payment amount posted to the ledger in PHP | Paid Amount | N/A | amount | N | Currency | (10, 2) | `> 0.00` |
| DD144 | Payments | Method | Tender channel used for the payment | Payment Method | N/A | method | N | Enum | N/A | `"Cash"`, `"GCash"`, `"Bank"`, `"Account Credit"` |
| DD145 | Payments | Payment Date | Effective calendar date of payment (Asia/Manila for auto-credits) | Transaction Date | N/A | paymentDate | N | Date | 10 | `YYYY-MM-DD` |
| DD146 | Payments | Target | Indicates bill settlement vs. account credit top-up | Payment Purpose | N/A | target | N | Enum | N/A | `"bills"`, `"credit"` (optional on legacy/auto-credit entries) |
| DD147 | Payments | Transaction Reference | External GCash/Bank reference copied from verified submission | Receipt Ref No. | Payment Submissions | transactionReference | N | Alphanumeric | 1–100 | Present on verified digital payments |
| DD148 | Payments | Proof Image Path | Cloud Storage path of verified payment proof screenshot | Proof Path | Payment Submissions | proofImagePath | N | Text | 300 | `tenant-payment-proofs/{uid}/{fileName}` (optional) |
| DD149 | Payments | Proof Image URL | Firebase Storage download URL of verified payment proof | Proof URL | Payment Submissions | proofImageUrl | N | Text | 3000 | Valid Storage HTTPS URL (optional) |
| DD150 | Payments | Applied To Bill | Portion of this payment allocated toward tenant bills in PHP | Bill Allocation | Bills | appliedToBill | N | Currency | (10, 2) | `≥ 0.00` (optional) |
| DD151 | Payments | Applied To Bill ID (FK) | Single bill ID settled by an automatic account-credit payment | Settled Bill ID | Bills | appliedToBillId | N (FK) | Alphanumeric | 20–64 | Must exist in `bills` (optional) |
| DD152 | Payments | Applied To Bill IDs (FK Array) | Array of bill IDs settled by a multi-bill or verified submission payment | Settled Bill IDs | Bills | appliedToBillIds | N (FK) | Array | 0–N items | Array of valid `bills.billId` |
| DD153 | Payments | Applied To Bill Category | Category name(s) of bills settled by this payment | Settled Categories | N/A | appliedToBillCategory | N | Alphanumeric | 150 | Comma-separated categories or `"Account Credit Top-up"` |
| DD154 | Payments | Applied To Rent | Amount applied to rent/bills in direct payment recording in PHP | Rent Allocation | Bills | appliedToRent | N | Currency | (10, 2) | `≥ 0.00` |
| DD155 | Payments | Applied To Security Deposit | Portion of payment allocated to the security deposit in PHP | Deposit Allocation | Security Deposits | appliedToSecurityDeposit | N | Currency | (10, 2) | `≥ 0.00` |
| DD156 | Payments | Security Deposit ID (FK) | Reference to the security deposit document funded by account credit | Deposit ID | Security Deposits | securityDepositId | N (FK) | Alphanumeric | 28 | Must exist in `securityDeposits` (optional) |
| DD157 | Payments | Account Credit | Overpayment or top-up amount retained as positive tenant credit in PHP | Credit Added | Tenants | accountCredit | N | Currency | (10, 2) | `≥ 0.00` |
| DD158 | Payments | Balance After | Snapshot of `tenants.balance` immediately after this payment posted | Running Balance | Tenants | balanceAfter | N | Currency | (10, 2) | Signed decimal |
| DD159 | Payments | Verified By (FK) | UID of the administrator who approved the digital payment submission | Verifier UID | Users | verifiedBy | N (FK) | Alphanumeric | 28 | Must exist in `users` with `role = "admin"` (optional) |
| DD160 | Payments | Verified At | Server timestamp when the payment was verified | Verification Time | N/A | verifiedAt | N | Timestamp | N/A | Firestore Server Timestamp (optional) |
| DD161 | Payments | Created At | Server timestamp when the official ledger record was written | Posted At | N/A | createdAt | N | Timestamp | N/A | Firestore Server Timestamp |

---

##### Group C: Tenant Requests, Maintenance, Reports & Room Transfers (`DD162`–`DD216`)

| ID | Business Data Object | Field Name | Description | Alternate Names | Associated Business Data Object | Data Field | Unique Value? | Data Type | Length | Valid Values |
|---|---|---|---|---|---|---|---|---|---|---|
| DD162 | Maintenance Requests | Request ID | Unique identifier for each maintenance ticket | Ticket ID | N/A | requestId | Y (PK) | Alphanumeric | 20 | System-generated Firestore Document ID |
| DD163 | Maintenance Requests | Tenant ID (FK) | UID of the tenant who filed the maintenance ticket | Resident ID | Tenants | tenantId | N (FK) | Alphanumeric | 28 | Must match `request.auth.uid` and exist in `tenants` |
| DD164 | Maintenance Requests | Tenant Name | Display name of the submitting tenant | Resident Name | Tenants | tenant | N | Alphanumeric | 1–120 | Tenant display name |
| DD165 | Maintenance Requests | Tenant Email | Normalized email of the submitting tenant | Resident Email | Tenants | tenantEmail | N | Alphanumeric | 100 | Must match Auth token email |
| DD166 | Maintenance Requests | Room (FK) | Room number where maintenance is required | Unit Number | Rooms | room | N (FK) | Alphanumeric | 1–6 | Must exist in `rooms` |
| DD167 | Maintenance Requests | Title | Short issue summary or maintenance category | Issue Title | N/A | title | N | Alphanumeric | 1–150 | e.g., `"Plumbing"`, `"Electrical"`, `"Air Conditioning"` |
| DD168 | Maintenance Requests | Description | Detailed description of the maintenance issue | Issue Details | N/A | description | N | Text | 2000 | Non-empty descriptive text |
| DD169 | Maintenance Requests | Priority | Urgency level (`"High"` triggers immediate admin in-app and SMS alerts) | Severity | N/A | priority | N | Enum | N/A | `"High"`, `"Medium"`, `"Low"` |
| DD170 | Maintenance Requests | Status | Current resolution stage of the maintenance request | Ticket Status | N/A | status | N | Enum | N/A | `"Pending"`, `"In Progress"`, `"Needs Information"`, `"Resolved"` |
| DD171 | Maintenance Requests | Image URLs | Up to eight supporting issue photos uploaded by the tenant | Attached Photos | N/A | imageUrls | N | Array | 0–8 items | Storage HTTPS URLs (`tenant-request-photos/{uid}/{requestId}/`, `< 1 MB`) |
| DD172 | Maintenance Requests | Admin Reply | Latest message or information request from management | Management Reply | N/A | reply | N | Text | 0–2000 | Required when status changes to `"Needs Information"` |
| DD173 | Maintenance Requests | Tenant Response | Latest follow-up message submitted by the tenant when info is requested | Follow-Up Message | N/A | tenantResponse | N | Text | 1–2000 | Enforced by `firestore.rules` (`1–2000` chars) |
| DD174 | Maintenance Requests | Tenant Response At | Timestamp when the tenant submitted follow-up information | Response Time | N/A | tenantResponseAt | N | DateTime | N/A | ISO 8601 string (must equal `updated` on tenant response) |
| DD175 | Maintenance Requests | Updated | Timestamp of the most recent change to the maintenance request | Last Updated | N/A | updated | N | DateTime | N/A | ISO 8601 string |
| DD176 | Maintenance Requests | Status History | Append-only chronological timeline of status transitions and responses | Activity Log | N/A | statusHistory | N | Array | 1–N items | Array of `RequestActivity` maps (`DD176a`–`DD176e`; reused by `tenantReports` and `transferRequests`) |
| DD176a | Request Activity (Embedded) | Status | Status value recorded for the timeline event | Event Status | N/A | status | N | Alphanumeric | 30 | Valid status for the parent request/report/transfer |
| DD176b | Request Activity (Embedded) | Updated At | Timestamp of the timeline entry | Event Time | N/A | updatedAt | N | DateTime | N/A | ISO 8601 string |
| DD176c | Request Activity (Embedded) | Actor | Role of the participant who triggered the activity entry | Performed By | N/A | actor | N | Enum | N/A | `"Tenant"`, `"Admin"` |
| DD176d | Request Activity (Embedded) | Message | Optional comment, reply, or transition note | Activity Note | N/A | message | N | Text | 2000 | Free-form text (optional) |
| DD176e | Request Activity (Embedded) | Image URLs | Optional photo URLs attached with a follow-up response | Follow-Up Photos | N/A | imageUrls | N | Array | 0–8 items | Storage HTTPS URLs (max 8 per entry) |
| DD177 | Tenant Reports | Report ID | Unique identifier for each complaint, incident, billing extension, or renewal request | Case ID | N/A | reportId | Y (PK) | Alphanumeric | 20 | System-generated Firestore Document ID |
| DD178 | Tenant Reports | Type | Discriminator identifying the tenant report workflow | Report Category | N/A | type | N | Enum | N/A | `"Complaint"`, `"Billing Extension"`, `"Lease Renewal"`, `"Property Damage Incident"` |
| DD179 | Tenant Reports | Tenant ID (FK) | UID of the submitting tenant | Resident ID | Tenants | tenantId | N (FK) | Alphanumeric | 28 | Must exist in `tenants` |
| DD180 | Tenant Reports | Tenant Name | Display name of the submitting tenant | Resident Name | Tenants | tenant | N | Alphanumeric | 1–120 | Tenant display name |
| DD181 | Tenant Reports | Tenant Email | Normalized email of the submitting tenant | Resident Email | Tenants | tenantEmail | N | Alphanumeric | 100 | Must match Auth token email |
| DD182 | Tenant Reports | Room (FK) | Room number associated with the tenant report | Unit Number | Rooms | room | N (FK) | Alphanumeric | 1–6 | Must exist in `rooms` |
| DD183 | Tenant Reports | Subject | Short subject heading of the report | Title | N/A | subject | N | Alphanumeric | 1–150 | Non-empty subject text |
| DD184 | Tenant Reports | Description | Detailed explanation or justification submitted by the tenant | Report Body | N/A | description | N | Text | 2000 | Non-empty descriptive text |
| DD185 | Tenant Reports | Status | Current lifecycle status of the report or approval request | Report Status | N/A | status | N | Enum | N/A | `"Pending"`, `"Under Review"`, `"In Progress"`, `"Needs Information"`, `"Approved"`, `"Rejected"`, `"Resolved"` |
| DD186 | Tenant Reports | Priority | Standard priority classification for tenant reports | Priority Level | N/A | priority | N | Enum | N/A | `"Normal"` |
| DD187 | Tenant Reports | Date | Timestamp when the report was initially submitted | Submitted At | N/A | date | N | DateTime | N/A | ISO 8601 string |
| DD188 | Tenant Reports | Updated At | Timestamp of the most recent status change or follow-up response | Last Modified | N/A | updatedAt | N | DateTime | N/A | ISO 8601 string |
| DD189 | Tenant Reports | Decided At | Timestamp when an administrator approved or rejected a renewal/extension | Decision Time | N/A | decidedAt | N | DateTime | N/A | ISO 8601 string (optional) |
| DD190 | Tenant Reports | Admin Reply | Management decision remarks or request for additional information | Response | N/A | reply | N | Text | 0–2000 | Required for Billing Extension decisions and `"Needs Information"` |
| DD191 | Tenant Reports | Tenant Response | Tenant follow-up text provided when status was `"Needs Information"` | Follow-Up | N/A | tenantResponse | N | Text | 1–2000 | Enforced by `firestore.rules` |
| DD192 | Tenant Reports | Tenant Response At | Timestamp when tenant provided follow-up details | Follow-Up Time | N/A | tenantResponseAt | N | DateTime | N/A | ISO 8601 string (must equal `updatedAt` on response) |
| DD193 | Tenant Reports | Image URLs | Up to eight supporting photo URLs (Complaints / Property Damage Incidents) | Evidence Photos | N/A | imageUrls | N | Array | 0–8 items | Storage HTTPS URLs (`tenant-request-photos/{uid}/{reportId}/`, `< 1 MB`) |
| DD194 | Tenant Reports | Bill ID (FK) | Linked bill identifier for `"Billing Extension"` requests | Target Bill ID | Bills | billId | N (FK) | Alphanumeric | 20–64 | Must exist in `bills` (optional; populated for `"Billing Extension"`) |
| DD195 | Tenant Reports | Bill Category | Category of the bill requested for due-date extension | Target Category | Bills | billCategory | N | Alphanumeric | 40 | Valid `BillCategory` (for `"Billing Extension"`) |
| DD196 | Tenant Reports | Requested Due Date | Proposed extended payment deadline date | New Due Date | Bills | requestedDueDate | N | Date | 10 | `YYYY-MM-DD` (for `"Billing Extension"`) |
| DD197 | Tenant Reports | Current Lease End Date | Snapshot of tenant's existing lease end date at renewal submission | Prior End Date | Tenants | currentLeaseEndDate | N | Date | 10 | `YYYY-MM-DD` (for `"Lease Renewal"`) |
| DD198 | Tenant Reports | Requested Lease End Date | Tenant's proposed new lease expiration date | Proposed End Date | Tenants | requestedLeaseEndDate | N | Date | 10 | `YYYY-MM-DD` (`> currentLeaseEndDate`, for `"Lease Renewal"`) |
| DD199 | Tenant Reports | Approved Lease End Date | Final lease expiration date approved by management and written to `tenants` | Final End Date | Tenants | approvedLeaseEndDate | N | Date | 10 | `YYYY-MM-DD` (`> currentLeaseEndDate`, for approved `"Lease Renewal"`) |
| DD200 | Tenant Reports | Incident Date | Calendar date when a reported property damage incident occurred | Date of Incident | N/A | incidentDate | N | Date | 10 | `YYYY-MM-DD` (required by `firestore.rules` for `"Property Damage Incident"`) |
| DD201 | Tenant Reports | Status History | Append-only activity trail recording all report updates and decisions | Activity Trail | N/A | statusHistory | N | Array | 1–N items | Array of `RequestActivity` maps (`DD176a`–`DD176e`) |
| DD202 | Transfer Requests | Request ID | Unique prefixed identifier for a room transfer request | Transfer ID | N/A | requestId | Y (PK) | Alphanumeric | 18–24 | Generated format `trf_{timestamp36}_{random}` |
| DD203 | Transfer Requests | Tenant Record ID (FK) | Reference to the requesting tenant's record in `tenants` | Tenant ID | Tenants | tenantRecordId | N (FK) | Alphanumeric | 28 | Must exist in `tenants` |
| DD204 | Transfer Requests | Tenant Email | Normalized email of the tenant requesting transfer | Resident Email | Tenants | tenantEmail | N | Alphanumeric | 100 | Must match Auth token email |
| DD205 | Transfer Requests | Tenant Name | Display name of the requesting tenant | Resident Name | Tenants | tenantName | N | Alphanumeric | 1–120 | Tenant display name |
| DD206 | Transfer Requests | Occupants | Number of occupants relocating with the tenant | Moving Occupants | Tenants | occupants | N | Integer | N/A | `≥ 1` |
| DD207 | Transfer Requests | Current Room (FK) | Room number currently occupied by the tenant | Origin Room | Rooms | currentRoom | N (FK) | Alphanumeric | 1–6 | Must exist in `rooms` |
| DD208 | Transfer Requests | Requested Room (FK) | Target destination room number requested by the tenant | Target Room | Rooms | requestedRoom | N (FK) | Alphanumeric | 1–6 | Must exist in `rooms`, differ from `currentRoom`, and have sufficient free capacity |
| DD209 | Transfer Requests | Reason | Tenant's explanation for requesting a room transfer | Transfer Reason | N/A | reason | N | Text | 10–1000 | Minimum 10 characters |
| DD210 | Transfer Requests | Status | Current decision state of the transfer request | Transfer Status | N/A | status | N | Enum | N/A | `"Pending"`, `"Approved"`, `"Rejected"` |
| DD211 | Transfer Requests | Created At | Timestamp when the transfer request was submitted | Submitted At | N/A | createdAt | N | DateTime | N/A | ISO 8601 string |
| DD212 | Transfer Requests | Decided At | Timestamp when an administrator approved or declined the transfer | Decision Time | N/A | decidedAt | N | DateTime | N/A | ISO 8601 string (optional) |
| DD213 | Transfer Requests | Decided By | Name or identifier of the administrator who processed the decision | Approver Name | Users | decidedBy | N | Alphanumeric | 120 | Administrator display name (optional) |
| DD214 | Transfer Requests | Remarks | Optional approval note or mandatory rejection reason | Decision Note | N/A | remarks | N | Text | 1000 | Required when `status = "Rejected"` |
| DD215 | Transfer Requests | Executed | Flag confirming whether the tenant's `roomNumber` was updated upon approval | Transfer Applied | Tenants | executed | N | Boolean | N/A | `true`, `false` (optional) |
| DD216 | Transfer Requests | Status History | Chronological activity log of transfer submission and decision | Activity Log | N/A | statusHistory | N | Array | 1–N items | Array of `RequestActivity` maps (`DD176a`–`DD176d`) |

---

##### Group D: Community Announcements, Threads & Notification Delivery (`DD217`–`DD265`)

| ID | Business Data Object | Field Name | Description | Alternate Names | Associated Business Data Object | Data Field | Unique Value? | Data Type | Length | Valid Values |
|---|---|---|---|---|---|---|---|---|---|---|
| DD217 | Community Notifications | Notification ID | Unique identifier for a published management announcement post | Announcement ID, Post ID | Community Comments, Community Post Reactions, Community Notification Reads | notificationId | Y (PK) | Alphanumeric | 1–128 | Firestore auto-ID or `[A-Za-z0-9_-]{1,128}` |
| DD218 | Community Notifications | Title | Announcement headline displayed in the community feed | Headline | N/A | title | N | Alphanumeric | 1–120 | Non-empty string, max 120 chars |
| DD219 | Community Notifications | Message | Full announcement body content | Post Body | N/A | message | N | Text | 1–5000 | Non-empty text, max 5000 chars |
| DD220 | Community Notifications | Audience | Visibility scope determining whether all tenants or specific rooms may view | Target Scope | N/A | audience | N | Enum | N/A | `"general"`, `"rooms"` |
| DD221 | Community Notifications | Emergency | Flags urgent notices and triggers automatic Semaphore SMS to consented recipients | Is Emergency | SMS Delivery Attempts | emergency | N | Boolean | N/A | `true`, `false` |
| DD222 | Community Notifications | Room Numbers | Target room number list for room-specific announcements | Target Rooms | Rooms | roomNumbers | N | Array | 0–30 items | Empty for `"general"`; 1–30 numeric room strings (`^\d{1,6}$`) for `"rooms"` |
| DD223 | Community Notifications | Recipient Emails | Snapshot of normalized lowercase active tenant emails authorized to read/receive | Recipients | Tenants | recipientEmails | N | Array | 0–N items | Valid lowercase email strings |
| DD224 | Community Notifications | Image URLs | Up to eight compressed announcement image attachments | Post Photos | N/A | imageUrls | N | Array | 0–8 items | Storage URLs (`community-notifications/{notificationId}/announcements/{uid}/`, `< 1 MB`) |
| DD225 | Community Notifications | Author ID (FK) | UID of the administrator who published the announcement | Publisher UID | Users | authorId | N (FK) | Alphanumeric | 28 | Must exist in `users` with `role = "admin"` |
| DD226 | Community Notifications | Created At | Timestamp when the announcement was published | Published At | N/A | createdAt | N | DateTime | N/A | ISO 8601 string |
| DD227 | Community Notifications | Last Activity At | Timestamp of latest post creation or comment activity (drives unread badges) | Latest Activity | Community Notification Reads | lastActivityAt | N | DateTime | N/A | ISO 8601 string (monotonically incremented on replies) |
| DD228 | Community Notifications | Comment Count | Running tally of active comments/replies under this post | Reply Count | Community Comments | commentCount | N | Integer | N/A | `≥ 0` |
| DD229 | Community Notifications | Reaction Counts | Aggregate per-emoji reaction counts maintained transactionally | Reactions Map | Community Post Reactions | reactionCounts | N | Map / Object | 0–7 keys | Keys in `{"like", "heart", "care", "haha", "wow", "sad", "angry"}` → Integer `≥ 0` |
| DD230 | Community Comments | Comment ID | Unique identifier for a comment/reply in `communityNotifications/{notificationId}/comments` | Reply ID | Community Comment Reactions | commentId | Y (PK) | Alphanumeric | 1–128 | Firestore auto-ID or `[A-Za-z0-9_-]{1,128}` |
| DD231 | Community Comments | Notification ID (Parent FK) | Parent announcement document ID containing this comment subcollection | Post ID | Community Notifications | notificationId | N (FK) | Alphanumeric | 1–128 | Must exist in `communityNotifications` |
| DD232 | Community Comments | Parent Comment ID (Self-FK) | Optional reference to an existing comment for nested threaded replies | Reply-To ID | Community Comments | parentCommentId | N (FK) | Alphanumeric | 1–128 | Must exist in parent post's `comments` subcollection (optional) |
| DD233 | Community Comments | Author ID (FK) | UID of the active admin or tenant who authored the comment | Commenter UID | Users | authorId | N (FK) | Alphanumeric | 28 | Must exist in `users` with `accountStatus = "active"` |
| DD234 | Community Comments | Author Email | Normalized email of the comment author | Commenter Email | Users | authorEmail | N | Alphanumeric | 100 | Valid lowercase email format |
| DD235 | Community Comments | Author Name | Display name of the comment author | Commenter Name | Users | authorName | N | Alphanumeric | 1–120 | Full name or fallback email |
| DD236 | Community Comments | Author Role | Role of the comment author for UI badging and reply alerts | Commenter Role | Users | authorRole | N | Enum | N/A | `"admin"`, `"tenant"` |
| DD237 | Community Comments | Body | Text content of the comment or reply | Comment Text | N/A | body | N | Text | 0–2000 | Max 2000 chars (required if `imageUrls` is empty) |
| DD238 | Community Comments | Image URLs | Up to eight compressed photo attachments on the comment | Reply Photos | N/A | imageUrls | N | Array | 0–8 items | Storage URLs (`community-notifications/{notificationId}/comments/{commentId}/{uid}/`, `< 1 MB`) |
| DD239 | Community Comments | Reaction Counts | Aggregate per-emoji reaction counts on this comment | Reactions Map | Community Comment Reactions | reactionCounts | N | Map / Object | 0–7 keys | Keys in `{"like", "heart", "care", "haha", "wow", "sad", "angry"}` → Integer `≥ 0` |
| DD240 | Community Comments | Created At | Monotonic timestamp when the comment was created | Posted At | N/A | createdAt | N | DateTime | N/A | ISO 8601 string |
| DD241 | Community Post Reactions | User ID (PK/FK) | UID of the reacting user (keying document ensures at most 1 reaction per user per post) | Reactor UID | Users | uid | Y (PK/FK) | Alphanumeric | 28 | Must exist in `users` |
| DD242 | Community Post Reactions | Notification ID (Parent FK) | Parent announcement post ID in path `communityNotifications/{notificationId}/reactions/{uid}` | Post ID | Community Notifications | notificationId | Y (PK/FK) | Alphanumeric | 1–128 | Must exist in `communityNotifications` |
| DD243 | Community Post Reactions | Reaction | Selected emoji reaction type (toggling the same reaction deletes the document) | Emoji Type | N/A | reaction | N | Enum | N/A | `"like"`, `"heart"`, `"care"`, `"haha"`, `"wow"`, `"sad"`, `"angry"` |
| DD244 | Community Post Reactions | Updated At | Timestamp when the reaction was created or changed | Reacted At | N/A | updatedAt | N | DateTime | N/A | ISO 8601 string |
| DD245 | Community Comment Reactions | User ID (PK/FK) | UID of the reacting user (at most 1 reaction per user per comment) | Reactor UID | Users | uid | Y (PK/FK) | Alphanumeric | 28 | Must exist in `users` |
| DD246 | Community Comment Reactions | Comment ID (Parent FK) | Parent comment ID in path `.../comments/{commentId}/reactions/{uid}` | Reply ID | Community Comments | commentId | Y (PK/FK) | Alphanumeric | 1–128 | Must exist in parent `comments` subcollection |
| DD247 | Community Comment Reactions | Reaction | Selected emoji reaction type on the comment | Emoji Type | N/A | reaction | N | Enum | N/A | `"like"`, `"heart"`, `"care"`, `"haha"`, `"wow"`, `"sad"`, `"angry"` |
| DD248 | Community Comment Reactions | Updated At | Timestamp when the comment reaction was added or changed | Reacted At | N/A | updatedAt | N | DateTime | N/A | ISO 8601 string |
| DD249 | Community Notification Reads | User ID (Parent PK/FK) | UID in path `communityNotificationReads/{uid}/posts/{notificationId}` | Viewer UID | Users | uid | Y (PK/FK) | Alphanumeric | 28 | Must match `request.auth.uid` |
| DD250 | Community Notification Reads | Notification ID (PK/FK) | Viewed announcement post ID | Post ID | Community Notifications | notificationId | Y (PK/FK) | Alphanumeric | 1–128 | Must exist in `communityNotifications` |
| DD251 | Community Notification Reads | Last Viewed Activity At | Timestamp snapshot compared against `communityNotifications.lastActivityAt` for unread status | Read Cursor | Community Notifications | lastViewedActivityAt | N | DateTime | N/A | ISO 8601 string |
| DD252 | Notifications | Notification ID | Unique identifier for each in-app bell notification | Alert ID | N/A | notificationId | Y (PK) | Alphanumeric | 20–128 | Auto-ID, `ntf_*`, SHA-256 hex, or `{sourceId}_{recipientKey}` |
| DD253 | Notifications | Recipient | Target inbox key determining visibility in security rules | Recipient Key | Users | recipient | N | Alphanumeric | 110 | `"admin"` or `"tenant:<lowercase-email>"` |
| DD254 | Notifications | Title | Short bell notification heading | Alert Title | N/A | title | N | Alphanumeric | 1–160 | Non-empty notification heading |
| DD255 | Notifications | Message | Descriptive alert text displayed in the notification bell dropdown | Alert Body | N/A | message | N | Text | 1–1000 | Non-empty summary text |
| DD256 | Notifications | Type | Functional module category for icon styling and bulk mark-read actions | Alert Category | N/A | type | N | Enum | N/A | `"applications"`, `"bills"`, `"announcements"`, `"requests"` |
| DD257 | Notifications | Read | Indicates whether the recipient has read the notification | Is Read | N/A | read | N | Boolean | N/A | `true`, `false` |
| DD258 | Notifications | Created At | Timestamp when the in-app notification was generated | Sent At | N/A | createdAt | N | DateTime | N/A | ISO 8601 string |
| DD259 | Notifications | Link | Optional Angular router destination opened when clicking the alert | Route Path | N/A | link | N | Alphanumeric | 100 | e.g., `"/admin/billing"`, `"/tenant/payments"`, `"/tenant/requests"`, `"/admin/announcements"` |
| DD260 | SMS Delivery Attempts | Delivery ID | Deterministic SHA-256 idempotency key preventing duplicate Semaphore SMS dispatches | SMS Event Hash | N/A | deliveryId | Y (PK) | Alphanumeric | 64 | SHA-256 hex digest of event-recipient key (server-only) |
| DD261 | SMS Delivery Attempts | Status | Lifecycle and Semaphore provider result status | Dispatch Status | N/A | status | N | Enum | N/A | `"sending"`, `"queued"`, `"pending"`, `"sent"`, `"failed"`, `"refunded"`, `"not-consented"`, `"invalid-phone"`, `"provider-rejected"`, `"provider-error"` |
| DD262 | SMS Delivery Attempts | Started At | Server timestamp when the transactional SMS lock was claimed | Initiated At | N/A | startedAt | N | Timestamp | N/A | Firestore Server Timestamp |
| DD263 | SMS Delivery Attempts | Completed At | Server timestamp when Semaphore returned a response or error | Finished At | N/A | completedAt | N | Timestamp | N/A | Firestore Server Timestamp |
| DD264 | Notification Delivery Events | Event ID | Deterministic SHA-256 idempotency key preventing duplicate trigger-based bell alerts | Alert Event Hash | Notifications | eventId | Y (PK) | Alphanumeric | 64 | SHA-256 hex digest of event key (server-only) |
| DD265 | Notification Delivery Events | Created At | Server timestamp when the deduplicated notification event was committed | Recorded At | N/A | createdAt | N | Timestamp | N/A | Firestore Server Timestamp |

---

#### 7.2.4 Firebase Cloud Storage Media Object Paths (`storage.rules`)

**Table 7-2.** *Firebase Cloud Storage Media Object Paths and Validation Constraints*

For completeness alongside the Firestore Data Dictionary, the following **Firebase Cloud Storage** buckets/paths store referenced binary image assets:

| Storage Path Pattern | Linked Firestore Field(s) | Allowed Content Types | Max File Size | Access Control |
|---|---|---|---|---|
| `room-photos/{roomNumber}/{fileName}` | `rooms.imageUrl`, `rooms.imageUrls[]` | `image/*` (compressed JPEG) | `< 1 MB` (max 8/room) | Public read; active Admin create/update/delete |
| `profile-photos/{uid}/{fileName}` | `users.photoURL` | `image/*` | `< 5 MB` | Owner active Tenant or active Admin create/update/delete; owner or active Admin read (`isOwnActiveProfile`) |
| `community-notifications/{notificationId}/announcements/{uid}/{fileName}` | `communityNotifications.imageUrls[]` | `image/jpeg`, `image/png`, `image/webp` | `< 1 MB` (max 8/post) | Authorized readers; active Admin create/delete |
| `community-notifications/{notificationId}/comments/{commentId}/{uid}/{fileName}` | `comments.imageUrls[]` | `image/jpeg`, `image/png`, `image/webp` | `< 1 MB` (max 8/reply) | Authorized readers; author Admin/Tenant create/delete |
| `tenant-request-photos/{uid}/{requestId}/{fileName}` | `maintenanceRequests.imageUrls[]`, `tenantReports.imageUrls[]`, `statusHistory[].imageUrls[]` | `image/jpeg`, `image/png`, `image/webp` | `< 1 MB` (max 8) | Active Admin or owner Tenant read/delete; owner Tenant create |
| `payment-methods/{methodId}/{fileName}` | `paymentSettings.qrImagePath`, `paymentSettings.qrImageUrl` | `image/jpeg`, `image/png`, `image/webp` | `≤ 5 MB` | Active Admin full access; active Tenant read if method enabled |
| `tenant-payment-proofs/{uid}/{fileName}` | `paymentSubmissions.proofImagePath/Url`, `payments.proofImagePath/Url` | `image/jpeg`, `image/png`, `image/webp` | `≤ 5 MB` | Active Admin or owner Tenant read; owner Tenant create; Admin delete |

---

## 8. Detailed Design

### 8.1 Algorithm and Component Design

This subsection documents the internal logic of MBHMS's core domain algorithms and component-level design patterns extracted directly from `functions/src/` and `src/app/` (Sommerville, 2016).

#### 8.1.1 Occupant-Weighted Shared-Room Utility Splitting (`functions/src/room-billing.ts`)

When an administrator generates a shared-room utility bill (`createRoomUtilityBills`), total room charges are divided proportionally by each active tenant's `numberOfOccupants` rather than by equal headcount of lease documents. To prevent centavo rounding drift (e.g., splitting ₱100.00 three ways), the final tenant receives the exact remaining balance so the sum of individual shares strictly equals `totalAmount`:

```text
ALGORITHM splitAmountByOccupants(totalAmount, occupantCounts):
  totalOccupants <- SUM(occupantCounts)
  IF NOT isFinite(totalAmount) OR totalAmount <= 0
     OR occupantCounts.length == 0
     OR ANY count in occupantCounts is NOT an integer >= 1
     OR totalOccupants < 1 THEN
       THROW RangeError
  END IF

  remainingAmount <- ROUND(totalAmount * 100) / 100
  shares <- []
  FOR index FROM 0 TO occupantCounts.length - 1:
    IF index == occupantCounts.length - 1 THEN
      share <- remainingAmount
    ELSE
      share <- ROUND((totalAmount * occupantCounts[index] / totalOccupants) * 100) / 100
    END IF
    remainingAmount <- ROUND((remainingAmount - share) * 100) / 100
    APPEND share TO shares
  END FOR
  RETURN shares
```

- **Time Complexity:** `O(n)` where `n` is the number of active tenant records in the room (`n <= maxOccupancyCapacity`).
- **Invariant Verified:** `SUM(shares) == ROUND(totalAmount, 2)` with zero rounding loss.

#### 8.1.2 FIFO Multi-Bill Payment Allocation and Signed Balance Credit (`functions/src/payment-allocation.ts`)

Whenever a payment is verified (`verifyTenantPaymentSubmission`), recorded directly by an administrator (`recordTenantPayment`), or applied from tenant account credit (`applyTenantPayment`), MBHMS allocates funds across selected unpaid bills in ascending `dueDate` order (First-In, First-Out) and carries any surplus into positive account credit:

```text
ALGORITHM calculateBillPaymentAllocation(amount, bills):
  remainingPayment <- amount
  billAllocations <- []
  sortedBills <- SORT(bills BY dueDate ASC)

  FOR EACH bill IN sortedBills:
    outstanding <- MAX(0, bill.balanceDue)
    IF outstanding <= 0 OR remainingPayment <= 0 THEN CONTINUE

    totalAmount <- IF isFinite(bill.effectiveAmount) THEN MAX(0, bill.effectiveAmount) ELSE MAX(0, bill.amount)
    applied <- MIN(remainingPayment, outstanding)
    amountPaid <- ROUND_CURRENCY(bill.amountPaid + applied)
    balanceDue <- MAX(0, ROUND_CURRENCY(totalAmount - amountPaid))
    status <- IF balanceDue == 0 THEN "Paid"
              ELSE IF amountPaid > 0 THEN "Partially Paid"
              ELSE "Unpaid"

    APPEND { billId: bill.id, amountPaid, balanceDue, status, category: bill.category } TO billAllocations
    remainingPayment <- ROUND_CURRENCY(remainingPayment - applied)
  END FOR

  RETURN {
    billAllocations,
    appliedAmount: ROUND_CURRENCY(amount - remainingPayment),
    overpayment: ROUND_CURRENCY(remainingPayment),
    categories: UNIQUE(billAllocations.category)
  }

ALGORITHM balanceAfterExternalBillPayment(currentBalance, amount, overpayment):
  IF currentBalance > 0 THEN
    RETURN ROUND_CURRENCY(currentBalance + overpayment)
  ELSE
    RETURN ROUND_CURRENCY(currentBalance + amount)
  END IF
```

- **Signed Balance Convention:** Negative `tenants.balance` represents total unpaid debt; `0.00` indicates a settled account; positive `tenants.balance` represents available `Account Credit` redeemable via `applyTenantPayment`.
- **Precision Safeguard:** `roundCurrency(x) = Math.round((x + Number.EPSILON) * 100) / 100` prevents IEEE-754 binary floating-point artifacts (verified in `functions/test/payment-allocation.test.cjs`).

#### 8.1.3 Effective Overdue Surcharge and Billing Extension Resolution (`functions/src/billing-extension.ts`)

MBHMS computes overdue surcharges dynamically without mutating historical `amount` fields and resolves approved `Billing Extension` requests onto the matching bill document:

1. **Overdue Surcharge Evaluation (`getEffectiveBillAmounts`):** A bill incurs its configured `overdueSurcharge` only if: (a) `overdueSurchargeApplied` is not already `true`, (b) `category` is eligible (`category != "Utilities"` and `category != "Penalties"`), (c) the bill is unpaid (`status != "Paid"` and `storedBalance > 0`), (d) `configuredOverdueSurcharge > 0`, and (e) the `Asia/Manila` `referenceDate` (`YYYY-MM-DD`) strictly exceeds `bill.dueDate`. Once applied, `effectiveTotal = originalAmount + configuredOverdueSurcharge`.
2. **Billing Extension Target Resolution (`resolveExtensionBill`):** First attempts an exact match on `requestedBillId` verified against the tenant's identity (`tenantId` / normalized `tenantEmail`) and normalized `billCategory` (mapping legacy `"penalty"` to `"penalties"`). If the direct ID is missing or stale, it falls back to filtering the tenant's open bills (`balanceDue > 0`) matching that category and succeeds only when **exactly one** unambiguous candidate exists (`candidates.length === 1`); otherwise it returns `null` and `candidateCount` to prevent misapplying an extension.
3. **Latest Approved Extension Selection (`latestApprovedExtension`):** Filters `status === "Approved"` extensions and sorts descending by `decidedAt ?? date` with deterministic tie-breaking on descending document `id`.

#### 8.1.4 Anti-Duplicate Payment Locks and Consented SMS Policy (`functions/src/index.ts`, `functions/src/notification-policy.ts`)

- **Payment Reference Lock (`paymentSubmissionLocks`):** `submitTenantPayment` computes a deterministic SHA-256 hash of `(method, normalizedTransactionReference)` and checks/creates `paymentSubmissionLocks/{hash}` inside a Firestore transaction. If the lock exists, duplicate submission is rejected with `already-exists`. If an administrator rejects the submission (`verifyTenantPaymentSubmission`), the transaction deletes the lock so the tenant may resubmit a corrected proof.
- **SMS Consent & Trigger Policy (`notification-policy.ts`):** Tenant SMS alerts are strictly gated by `isEligibleTenantSmsRecipient(tenant)` requiring `status === 'active'`, `smsConsent === true`, and `smsConsentVersion === 'tenant-alerts-v1'`. Billing reminders further require `!hasPendingPayment` (`shouldSendBillingReminder`) so tenants with submitted proofs awaiting verification are not repeatedly nudged. High-priority maintenance alerts trigger only on creation with `priority === 'High'` or escalation from a non-High priority (`shouldNotifyHighPriorityMaintenance`).

#### 8.1.5 Adaptive Client-Side Image Compression (`src/app/image-compression.ts`)

Before uploading room galleries, profile avatars, announcement/comment attachments, or tenant request photos to Firebase Cloud Storage (`storage.rules` enforces `< 1 MB` or `< 5 MB` limits), `compressImageFile(file, maxBytes, failureMessage)` iteratively resizes the decoded `ImageBitmap` across descending maximum dimensions `[1600, 1300, 1000]` pixels and descending JPEG quality factors `[0.82, 0.72, 0.62, 0.52]` on an offscreen HTML5 `<canvas>`, returning the first JPEG `File` strictly smaller than `maxBytes` and always releasing GPU memory via `bitmap.close()` in a `finally` block.

#### 8.1.6 Community Announcement Visibility and Reaction Counters (`functions/src/community-notifications.ts`)

- **Target Normalization (`normalizeNotificationTarget`):** Validates `audience` as `'general'` or `'rooms'`. For room-targeted notices, deduplicates room strings, enforces `1..30` rooms, and validates numeric room IDs against `/^\d{1,6}$/`.
- **Read Access (`canReadCommunityNotification`):** Grants access when `post.audience === 'general'` or the user's case-folded email is present in `post.recipientEmails`.
- **Atomic Reaction Counter Adjustment (`updateCommunityReactionCounts`):** Inside a Firestore transaction (`toggleCommunityNotificationReaction` / `toggleCommunityNotificationCommentReaction`), decrements the caller's previous reaction bucket clamped at `0` (`Math.max(0, count - 1)`) and increments the new reaction bucket across the 7 valid reactions (`like`, `heart`, `care`, `haha`, `wow`, `sad`, `angry`).

#### 8.1.7 Component-Level Design Patterns

Table 8-1 summarizes the architectural and component design patterns verified across the codebase (Fowler, 2002; Martin, 2003).

**Table 8-1.** *Component-Level Design Patterns Applied in MBHMS*

| Design Pattern | Where Implemented | Engineering Rationale |
|---|---|---|
| **Reactive Observer / Store (`BehaviorSubject` + `SyncedCollection<T>`)** | `src/app/synced-collection.ts`, `TenantService`, `MaintenanceService`, `TenantReportService`, `TransferService`, `NotificationService` | Centralizes real-time Firestore collection listeners per authenticated user role so all subscribed views refresh automatically without duplicated queries (RxJS, n.d.). |
| **Service Facade** | `src/app/auth.service.ts`, `src/app/community-notification.service.ts` | Hides Firebase Auth, Cloud Functions `httpsCallable`, and Firestore document lookups behind strongly typed domain methods consumed by UI components. |
| **Route Guard (`CanActivateFn`)** | `src/app/auth.guard.ts` (`adminGuard`, `tenantGuard`) | Separates role-based navigation access checks from component logic across lazy-loaded route subtrees (Angular, n.d.). |
| **Pure Functional Domain Core** | `functions/src/{payment-allocation,room-billing,billing-extension,notification-policy,community-notifications}.ts` | Isolates deterministic financial and policy rules from Firebase Admin SDK I/O, enabling fast `node --test` unit tests without cloud dependencies. |
| **Idempotency Key / Lock Collection** | `functions/src/index.ts` (`rent-{uid}-{YYYY-MM}`, `lease-advance-{uid}`, `paymentSubmissionLocks`, `smsDeliveryAttempts`) | Guarantees at-most-once financial record creation and deduplicated SMS dispatch under network retries and scheduled job re-runs (Kleppmann, 2017). |
| **Lazy Feature Loading (`loadComponent`)** | `src/app/app.routes.ts` | Splits initial SPA bundle by route so public visitors do not download administrator or tenant portal code. |

### 8.2 HCI and UI/UX Design

In accordance with Lesson 7 (*UI/UX Design Standards*) and Midterm Evaluation Finding #15, this section evaluates MBHMS's implemented user interfaces against **Nielsen's five core usability heuristics** (Nielsen, 1994): *Visibility of System Status*, *Match Between System and the Real World*, *User Control and Freedom*, *Consistency and Standards*, and *Error Prevention*.

**Table 8-2.** *HCI and UI/UX Heuristic Evaluation Across Implemented MBHMS Screens*

| Implemented Screen / Route | Interface ID | Primary Usability Rule(s) Followed | Verified Implementation Details (Code Evidence) |
|---|---|---|---|
| **Login Screen (`/login`)** | IF-U1 | *Error Prevention*; *Visibility of System Status* | Disables the submit button and switches its label to `"Signing in…"` while `isSubmitting` is active (`src/app/login/login.html`, L66–68); retains the entered `email` after a failed login while showing a plain-language generic error banner (`role="alert"`) that avoids leaking whether email or password failed; provides a Show/Hide password toggle with dynamic `aria-label` and places `"Forgot password?"` adjacent to the password input. |
| **Public Landing & Application Form (`/`, `/tenant-application`, `/application-status`)** | IF-U1 | *Match Between System and the Real World*; *Error Prevention* | Displays real room numbers, room types (`Single`, `Shared`, `Suite`), monthly rent in Philippine Pesos (`₱`), and remaining occupancy slots; validates required fields, valid email, occupant bounds against room capacity, and explicit opt-in SMS consent checkbox before invoking `submitTenantApplication`; after submission, surfaces a direct link with prefilled email query parameter to `/application-status` (`login.html` L18–21). |
| **Administrator Dashboard & Sidebar (`/admin`)** | IF-U2 | *Consistency and Standards*; *Visibility of System Status*; *User Control and Freedom* | Persistent top navigation bar with live `NotificationBellComponent` and role-scoped collapsible sidebar (`src/app/admin-dashboard/admin-dashboard.html`); active menu items receive uniform red highlight bars and live numeric badge counts (`99+` cap) for pending applications, bills, maintenance, and requests; responsive slide-over drawer with backdrop dismissal; displays a 25-minute inactivity countdown warning banner with a `"Stay signed in"` action before 30-minute auto-logout. |
| **Admin Billing — Generate Bill & Shared-Room Utility Split (`/admin/billing`)** | IF-U2 | *Error Prevention*; *Match Between System and the Real World* | Uses familiar landlord terminology (`Water usage (units)`, `₱ / unit`, `Previous electric reading`, `Current electric reading`, `kWh`, `Shared room (split among occupants)`); calculates live `kWh` consumption inline (`billing-management.component.html`, L148–150); surfaces `utilityValidationError` when current reading is lower than previous reading and disables invalid submission; explicitly clarifies `"Monthly rent is billed automatically based on each tenant's lease."` |
| **Admin Billing — Payment Proof Review & Direct Recording (`/admin/billing`)** | IF-U2 | *Visibility of System Status*; *User Control and Freedom* | Lists pending GCash/Bank submissions with proof image preview, reference number, target bills, and explicit Approve / Reject actions (requiring a rejection reason); displays toast feedback banners upon verification or payment recording; includes a printable itemized utility statement modal (`UtilityBillStatementComponent`) with `window.print()` support. |
| **Admin Leases & Transfers (`/admin/leases`, `/admin/transfers`)** | IF-U2 | *Visibility of System Status*; *Error Prevention* | Separates pending leases awaiting confirmation from active leases and pending renewal requests; `confirmPendingLease` validates `leaseEndDate >= leaseStartDate` and whole-month advance rent (`>= 1`) before committing; transfer review displays current vs. requested room details before approval/rejection. |
| **Tenant Dashboard (`/tenant`)** | IF-U3 | *Visibility of System Status*; *Consistency and Standards*; *User Control and Freedom* | Surfaces the tenant's signed balance due, upcoming due date, active request status, and latest announcements immediately upon login (`src/app/tenant-dashboard/tenant-dashboard.html`); shares identical top-navbar, sidebar active-indicator styling, avatar initials, `NotificationBellComponent` badge conventions, and the 25-minute idle warning banner with `"Stay signed in"` extension control. |
| **Tenant Pay Bill Screen (`/tenant/billing` — `TenantPaymentsComponent`)** | IF-U3 | *Error Prevention*; *Visibility of System Status*; *Match Between System and the Real World* | Displays top summary strip (`Balance due` and `Available credit` in `₱` formatted to 2 decimals); uses clear segmented control (`Bills` vs `Credit`) and multi-select bill dropdown displaying `Due date`, `Original`, `Surcharge`, `Total`, and `Balance` per bill (`tenant-payments.component.html`, L97–100); explicitly warns when GCash or Bank Transfer is not yet configured by the administrator and disables unavailable payment methods. |
| **Tenant Bills, Deposits & Payment History (`/tenant/payments` — `TenantBillingComponent`)** | IF-U3 | *Consistency and Standards*; *Match Between System and the Real World* | Reuses consistent status badges (`Paid`, `Partially Paid`, `Unpaid`, `Overdue`, `PENDING_VERIFICATION`, `VERIFIED`, `REJECTED`), peso formatting (`₱#,##0.00`), security deposit breakdown, and printable itemized utility statement view matching the landlord's billing screens. |
| **Community Announcement Threads (`/admin/announcements`, `/tenant/announcements`)** | IF-U2 / IF-U3 | *User Control and Freedom*; *Visibility of System Status* | Displays prominent `"Emergency"` badges and target audience (`All tenants` vs `Room X, Y`) on cards (`src/app/community-notification-thread.component.ts`, L44–50); supports image lightbox viewer, nested comment replies, 7-emoji reaction pickers with live counts and toggle-off control (`aria-pressed`), and `"Working…"` disabled states during mutations to prevent double-posts. |

> TODO: Capture and embed updated screenshots of the live Angular 20 application for the Final Defense document (replacing the outdated Midterm mockups that depicted unimplemented Supabase/payment-gateway/batch-generation dialogs): (1) Login Screen (`/login`), (2) Public Landing & Application Form (`/`, `/tenant-application`), (3) Admin Dashboard & Room Manager (`/admin`), (4) Admin Billing & Payment Proof Review (`/admin/billing`), (5) Tenant Dashboard on Mobile (`/tenant`), (6) Tenant Pay Bill & Proof Upload (`/tenant/billing`), (7) Tenant Itemized Utility Statement & Payment History (`/tenant/payments`), and (8) Community Announcements Thread (`/tenant/announcements`).

---

## 9. Requirements Traceability Matrix (RTM)

> TODO: Map each `CAP-##` row below to the exact Requirement IDs (`FR-##` / `NFR-##`) from the team's approved SRS document once the SRS file is cross-checked, and confirm whether any SRS requirements outside the implemented codebase (e.g., aggregate Financial/Occupancy export reports, automated email beyond Firebase password reset, or persisted eviction workflows) will be built before Final Defense or formally de-scoped via an approved SRS change note.

**Test Suite Verification Baseline:**
- **Backend Unit Tests (`npm test --prefix functions`):** **26 / 26 passing** (`tsc` TypeScript build clean + `node --test` across `billing-extension.test.cjs`, `community-notifications.test.cjs`, `notification-policy.test.cjs`, and `payment-allocation.test.cjs`, verified live).
- **Frontend Unit Tests (`npx ng test --watch=false --browsers=ChromeHeadless`):** **165 / 165 passing** across **25 Karma/Jasmine spec files** (including `session-timeout.service.spec.ts`, `transfer.service.spec.ts`, and `admin-profile.component.spec.ts`, verified live).
- **Production Build (`npm run build`):** Angular 20 production build with `src/environments/environment.prod.ts` file replacement verified clean.

**Table 9-1.** *Requirements Traceability Matrix (RTM)*

| Capability / Req ID | Verified System Capability | SDD Section | Design Element (Module & Code) | Verification / Evidence | Status |
|---|---|---|---|---|---|
| **CAP-01** *(TODO: SRS ID)* | Email/password authentication, role-based routing (`/admin`, `/tenant`), and password reset/change | Sec. 3.1, 4.1, 6.2, 6.5 | M1: `AuthService`, `adminGuard`, `tenantGuard`, `Login`, `ForgotPassword`, `firestore.rules` | `login.spec.ts`, `forgot-password.spec.ts`, `app.routes.spec.ts` | Verified |
| **CAP-02** *(TODO: SRS ID)* | Public room catalog, residency application submission with SMS consent, and email status lookup | Sec. 4.1, 4.2, 6.2, 7.2 | M2: `LandingPageComponent`, `TenantApplicationComponent`, `ApplicationStatusComponent`, `submitTenantApplication`, `checkTenantApplicationStatus` | `landing-page.component.spec.ts`, `tenant-application.component.spec.ts` | Verified |
| **CAP-03** *(TODO: SRS ID)* | Transactional application approval with capacity check, Auth/User/Tenant provisioning, and competing-application auto-rejection | Sec. 4.2, 6.6, 7.2 | M2: `AdminApplicationsComponent`, `approveTenantApplication`, `rejectTenantApplication`, `deleteTenantApplication` | Implemented in `functions/src/index.ts`; *no dedicated backend/component unit test yet* | Implemented (Needs Test) |
| **CAP-04** *(TODO: SRS ID)* | Room CRUD with `Single`/`Shared`/`Suite` types, `maxOccupancyCapacity`, live occupancy counts, galleries, and safe deletion | Sec. 4.1, 4.2, 6.6, 7.2 | M4: `AdminDashboard`, `TenantService`, `deleteRoomRecord`, `storage.rules` (`room-photos/`) | `admin-dashboard.spec.ts`, `tenant.service.spec.ts` | Verified |
| **CAP-05** *(TODO: SRS ID)* | Tenant directory management, editing, and cascading account/Auth deletion | Sec. 4.1, 6.6, 7.2 | M3/M5: `TenantManagementComponent`, `TenantModalComponent`, `deleteTenantRecord` | `tenant.service.spec.ts` *(Note: `sendEvictionNotice()` is currently a `console.log` stub)* | Partial (Eviction Stub) |
| **CAP-06** *(TODO: SRS ID)* | Transactional pending lease confirmation generating advance rent bill (`lease-advance-{uid}`) and `securityDeposits/{uid}` | Sec. 4.2, 6.6, 7.2 | M5/M6: `LeaseManagementComponent`, `confirmPendingLease` | `lease-management.component.spec.ts` | Verified |
| **CAP-07** *(TODO: SRS ID)* | Lease renewal request (45-day window) and administrator approval/denial updating `tenants.leaseEndDate` | Sec. 4.2, 6.6, 7.2 | M5/M7: `TenantRequestsComponent`, `LeaseManagementComponent`, `submitLeaseRenewalRequest`, `decideLeaseRenewalRequest` | `lease-management.component.spec.ts`, `tenant-requests.component.spec.ts` | Verified |
| **CAP-08** *(TODO: SRS ID)* | Room transfer request submission and transactional administrator approval/rejection updating tenant and room occupancy atomically | Sec. 4.1, 4.2, 7.2 | M5: `TransferService` (`runTransaction`), `TransferManagementComponent`, `transferRequests` | `transfer.service.spec.ts` (passing); transactional `approve()` verified | Verified |
| **CAP-09** *(TODO: SRS ID)* | Automated daily scheduled monthly rent billing (`0 9 * * *` `Asia/Manila`) with deterministic ID `rent-{uid}-{YYYY-MM}` | Sec. 3.2, 4.2, 6.5, 6.6 | M6: `sendScheduledBillingReminders` (`onSchedule`) | Implemented in `functions/src/index.ts`; policy tested in `notification-policy.test.cjs` | Implemented (Scheduler Integration Untested) |
| **CAP-10** *(TODO: SRS ID)* | Individual & shared-room utility/penalty bill generation with occupant-weighted splitting, embedded `utilityDetails` readings, and printable utility statement | Sec. 4.1, 6.5, 7.2, 8.1 | M6: `BillingManagementComponent`, `UtilityBillStatementComponent`, `createTenantBill`, `createRoomUtilityBills`, `splitAmountByOccupants` | `billing-management.component.spec.ts`, `billing-category.spec.ts`, `bill-description.component.spec.ts` | Verified |
| **CAP-11** *(TODO: SRS ID)* | Automatic overdue surcharge calculation and 5-minute scheduled billing-extension due-date reconciliation | Sec. 4.2, 6.6, 8.1 | M6/M7: `decideBillingExtension`, `reconcileBillingExtensions`, `sendScheduledBillingExtensionReconciliation`, `billing-extension.ts` | `functions/test/billing-extension.test.cjs` (passing), `billing-category.spec.ts` | Verified |
| **CAP-12** *(TODO: SRS ID)* | Digital payment proof submission (GCash/Bank QR, Cloud Storage upload, SHA-256 `paymentSubmissionLocks` duplicate guard) & admin verification | Sec. 4.2, 6.5, 6.6, 7.2 | M6: `TenantPaymentsComponent`, `TenantPaymentProofService`, `PaymentSettingsService`, `submitTenantPayment`, `verifyTenantPaymentSubmission` | `tenant-payments.component.spec.ts`, `admin-settings.component.spec.ts`, `billing-management.component.spec.ts` | Verified |
| **CAP-13** *(TODO: SRS ID)* | Direct administrator payment recording & tenant instant Account Credit payment with FIFO multi-bill allocation and signed balance credit | Sec. 6.5, 6.6, 8.1 | M6: `recordTenantPayment`, `applyTenantPayment`, `calculateBillPaymentAllocation`, `balanceAfterExternalBillPayment` | `functions/test/payment-allocation.test.cjs` (passing), `tenant-billing.component.spec.ts` | Verified |
| **CAP-14** *(TODO: SRS ID)* | Maintenance request lifecycle with photo compression, status tracking, and automatic high-priority admin SMS alerts | Sec. 4.1, 6.6, 7.2, 8.1 | M7/M8: `MaintenanceService`, `MaintenanceManagementComponent`, `TenantRequestsComponent`, `notifyAdminsOfHighPriorityMaintenanceCreated/Updated` | `maintenance-management.component.spec.ts`, `tenant-requests.component.spec.ts`, `functions/test/notification-policy.test.cjs` | Verified |
| **CAP-15** *(TODO: SRS ID)* | Structured tenant reports (`Complaint`, `Billing Extension`, `Lease Renewal`, `Property Damage Incident`) with chronological `activityHistory` | Sec. 4.1, 6.2, 7.2 | M7: `TenantReportService`, `ReportManagementComponent`, `request-activity.ts` | `tenant-report.service.spec.ts`, `tenant-requests.component.spec.ts` | Verified |
| **CAP-16** *(TODO: SRS ID)* | General/room community announcements with images, emergency SMS broadcast, threaded comments, nested replies, 7 emoji reactions, and read tracking | Sec. 4.1, 6.6, 7.2, 8.1 | M8: `CommunityNotificationService`, `CommunityNotificationThreadComponent`, `AnnouncementManagementComponent`, `TenantNotificationsComponent`, 6 community callables + `sendEmergencyAnnouncementSms` | `community-notification.service.spec.ts`, `community-notification-thread.component.spec.ts`, `functions/test/community-notifications.test.cjs` (passing) | Verified |
| **CAP-17** *(TODO: SRS ID)* | Real-time in-app notification bell & consented Semaphore SMS v4 delivery with SHA-256 deduplication logs | Sec. 4.2, 6.3, 6.6, 7.2 | M8: `NotificationService`, `NotificationBellComponent`, `notifyTenantOfBillUpdate`, `smsDeliveryAttempts`, `notificationDeliveryEvents` | `notification-bell.component.spec.ts`, `functions/test/notification-policy.test.cjs` (passing) | Verified |
| **CAP-18** *(TODO: SRS ID)* | Tenant and administrator profile updates (contact, display name, photo) & admin payment QR / SMS phone configuration | Sec. 4.1, 6.2, 7.2, 8.1 | M3: `TenantProfileComponent`, `AdminSettingsComponent`, `AdminProfileComponent`, `TenantPhotoUploadService`, `compressImageFile`, `updateAdminSmsPhone`, `firestore.rules`, `storage.rules` | `admin-settings.component.spec.ts`, `admin-profile.component.spec.ts` (passing); `firestore.rules` & `storage.rules` aligned | Verified |
| **CAP-19** *(TODO: SRS ID)* | **NFR — Security & Access Control:** HTTPS/TLS 1.3 transport, secret isolation (`SEMAPHORE_API_KEY`), production CORS (`bulongkingsly.github.io`), RBAC via JWT + Firestore/Storage rules | Sec. 3.2, 5.3, 6.3, 7.2 | M1: `firestore.rules`, `storage.rules`, `storage.cors.json`, `functions/src/index.ts`, `.github/workflows/deploy-pages.yml` | Rule files and production CORS verified by static audit; *no Firebase Emulator automated rules test suite yet* | Partial (Needs Emulator Rules Tests) |
| **CAP-20** *(TODO: SRS ID)* | **NFR — Session Timeout (30-min idle auto-logout):** Display countdown warning with `"Stay signed in"` at 25 min, reset on activity, and auto-sign-out at 30 min | Sec. 4.1, 4.2, 8.2 | M1: `SessionTimeoutService`, `TenantDashboard`, `AdminDashboard`, `AdminSettingsComponent` | `session-timeout.service.spec.ts`, `admin-dashboard.spec.ts`, `tenant-dashboard.spec.ts` (all passing) | Verified |

---

## Appendix A: Table of Revisions

Table A-1 preserves the historical Prelim Feedback entry and adds individual, verifiable resolution rows addressing every finding from the **October 15, 2026 ENGGSF2 Midterm Evaluation Report** (`ENGGSF2_SDD_Midterm_Evaluation_MBHMS.docx`) and the full codebase audit.

**Table A-1.** *Document Table of Revisions*

| Date | Milestone | Panel / Evaluation Finding | Section Revised | Concrete Evidence of Resolution | Revised By |
|---|---|---|---|---|---|
| 2026-09-29 | Prelim Feedback *(Historical Log)* | Initial Prelim SDD revisions addressing definitions, references, overview, logical/physical architecture, decomposition, concurrency, capacity, background jobs, and formatting. | Sections 1.3–4.2, References, Figures | Superseded by granular Midterm Evaluation resolutions below; retained for milestone audit continuity. | Acejo, Bulong, Oppas, Osian, Palco |
| 2026-11-30 | Midterm Evaluation — Finding #1 (Critical) | ERD covered only 7 tables for a 10-module system; missing entities conflicted with Sections 4 and 6. | Sections 1.2, 4.1, 7.1, 7.2 | Rebuilt Section 7 with all **22 actual Firestore collections/subcollections** (`Figures 7-1`–`7-5`, `Table 7-1` `DD001`–`DD265`) and **7 Cloud Storage prefixes** (`Table 7-2`), and removed unbuilt sub-functions from `Table 4-1` (`Figure 4-2`). | Development Team (Codebase Audit v2.0) |
| 2026-11-30 | Midterm Evaluation — Finding #2 (Critical) | Room capacity check had no `capacity` or `occupancy_type` columns in `Units`. | Sections 4.1, 4.2, 7.1, 7.2 | Replaced `Units` with actual `rooms` collection defining `roomType`, `maxOccupancyCapacity`, and `currentOccupants` (`DD031`–`DD033`, `Figure 7-2`); documented transactional capacity check in `approveTenantApplication` (`Section 4.2` item 3, `Figure 4-3`). | Development Team (Codebase Audit v2.0) |
| 2026-11-30 | Midterm Evaluation — Finding #3 (Critical) | Utility readings were validated against a previous reading that was never stored. | Sections 6.5, 6.6, 7.1, 7.2, 8.1 | Documented embedded `bills.utilityDetails` map (`DD079a`–`DD079k`, `src/app/utility-bill.model.ts`) storing `electricityPreviousReading`, `electricityCurrentReading`, `waterUnits`, rates, and reading periods, validated in `BillingManagementComponent` and saved by `createRoomUtilityBills`. | Development Team (Codebase Audit v2.0) |
| 2026-11-30 | Midterm Evaluation — Finding #4 (Critical) | Non-existent "Transaction Module" referenced across Sections 4.2 and 6 but absent from `Table 4-1`. | Sections 4.1, 4.2, 5, 6.1–6.5 | Removed all references to "Transaction Module"; aligned all module references to the eight verified modules (`M1`–`M8`) in `Table 4-1`, with **M8 (Notification & Community Communication Module)** handling alerts, triggers, and Semaphore SMS. | Development Team (Codebase Audit v2.0) |
| 2026-11-30 | Midterm Evaluation — Finding #5 (Major) | Incorrect "PostgreSQL Event Scheduler" cited for automated monthly billing. | Sections 3.1, 3.2, 4.2, 6.3, 6.5, 6.6 | Replaced with actual **Google Cloud Scheduler** invoking Firebase Cloud Functions v2 `onSchedule` (`sendScheduledBillingReminders` at `0 9 * * *` `Asia/Manila` and `sendScheduledBillingExtensionReconciliation` every 5 min) with deterministic ID `rent-{tenantId}-{YYYY-MM}` (`functions/src/index.ts`). | Development Team (Codebase Audit v2.0) |
| 2026-11-30 | Midterm Evaluation — Finding #6 (Major) | `users.password` conflicted with Auth delegation, and `users` lacked `email` even though login used email. | Sections 4.1, 5.3, 7.1, 7.2 | Removed `password` from `users` (`DD001`–`DD010`, `Figure 7-2`); documented Firebase Authentication credential ownership and `users/{uid}` storing `email`, `fullname`, `phone`, `role`, and `accountStatus` (`Section 7.2.1` item 1). | Development Team (Codebase Audit v2.0) |
| 2026-11-30 | Midterm Evaluation — Finding #7 (Major) | Incomplete module dependency graph, "Web Browser" listed as a module dependency, invalid DAG claim, and omitted Firebase/platform coupling risk. | Sections 5.1, 5.2, 5.3 | Redrew `Figure 5-1` with all 8 modules and all 6 external services (including `M6 -> M5`, event emitters `-> M8`, Cloud Storage, Cloud Scheduler); removed Web Browser as a module dependency; performed static TypeScript cycle audit (`0` cycles in `src/app/` & `functions/src/`) and added Firebase SPOF coupling risk analysis (`Section 5.2`, `Table 5-1`). | Development Team (Codebase Audit v2.0) |
| 2026-11-30 | Midterm Evaluation — Finding #8 (Major) | Appendix A lumped Prelim findings into one vague row and claimed unresolved items as fixed. | Appendix A (`Table A-1`) | Replaced lumped reporting with individual, finding-by-finding rows citing exact revised sections, figures, tables, and source files. | Development Team (Codebase Audit v2.0) |
| 2026-11-30 | Midterm Evaluation — Finding #9 (Major) | Missing references for in-text citations, duplicate Bass et al. entry, bulleted format, missing URLs, and undefined terms (`RBAC`, platform names). | Sections 1.3, 2 | Verified 1-to-1 bidirectional match between every in-text citation and `Section 2` (31 strict APA 7 entries, zero duplicates, consistent `n.d.-a`–`n.d.-d`, removed unused Supabase/PostgreSQL/Gmail entries, added SRS internal deliverable entry + `TODO`), and expanded `Table 1-1` to define all technical terms including `RBAC`, `RxJS`, `Firebase`, `Cloud Firestore`, `Cloud Scheduler`, `SHA-256`, and `SDG`. | Development Team (Codebase Audit v2.0) |
| 2026-11-30 | Midterm Evaluation — Finding #10 (Major) | Missing `Section 3.3 System View`. | Section 3.3 | Added `Section 3.3 System View` with `Figure 3-3` mapping Angular 20 standalone components, guards, services, Cloud Functions v2, Firestore, Cloud Storage, Firebase Auth, and Semaphore API v4. | Development Team (Codebase Audit v2.0) |
| 2026-11-30 | Midterm Evaluation — Finding #11 (Major) | All Data Dictionary sizes were blank (`—`) and types were generic (`Number`, `Text`). | Section 7.2 (`Table 7-1`) | Adopted 11-column `DD001`–`DD265` Data Dictionary specifying exact Firestore/domain types, decimal currency precisions `(10, 2)`, string/array bounds from `firestore.rules` & Cloud Function validators, nullability, and `PK`/`FK`/`UK` notations. | Development Team (Codebase Audit v2.0) |
| 2026-11-30 | Midterm Evaluation — Finding #12 (Major) | Undocumented transitive dependencies (`tenantId` on `bills`/`payments`), undocumented rent snapshot, and missing normalization check. | Section 7.2.1 | Added explicit `Section 7.2.1 Normalization and Controlled NoSQL Denormalization Analysis` justifying direct `tenantId`/`roomNumber` FKs for Firestore Security Rules scoping, `tenants.rentAmount` price-at-signing snapshots, embedded lease fields, and embedded `utilityDetails`. | Development Team (Codebase Audit v2.0) |
| 2026-11-30 | Midterm Evaluation — Finding #13 (Minor) | Sequence diagram lifelines named after UI pages/functions instead of modules. | Sections 4.2, 6.5 | Standardized all lifelines in `Figures 4-3`–`4-5` and `Figures 6-1`–`6-5` to match `Table 4-1` modules (`M1`–`M8`) and `Table 6-1` interfaces (`IF-U*`, `IF-E*`). | Development Team (Codebase Audit v2.0) |
| 2026-11-30 | Midterm Evaluation — Finding #14 (Minor) | `6.3 F` duplicated `6.3 A`; `6.4 A` mislabeled; numbering skipped `6.7`; unnamed payment gateway; non-sequitur failed-payment logic. | Sections 6.1–6.6 | Rebuilt `Section 6` sequentially (`6.1`–`6.6`) with zero duplicate paragraphs, corrected `6.4.1 Component-to-Service Interface`, replaced unnamed gateway with actual manual GCash/Bank proof verification (`submitTenantPayment` / `verifyTenantPaymentSubmission`), and documented all 31 Cloud Function contracts (`Table 6-3`). | Development Team (Codebase Audit v2.0) |
| 2026-11-30 | Midterm Evaluation — Finding #15 (Minor) | Wireframes did not name specific Nielsen heuristics and belonged in `Section 8.2` rather than `Section 6.8`. | Section 8.2 (`Table 8-2`) | Removed `Section 6.8`, created `Section 8.2 HCI and UI/UX Design`, explicitly named Nielsen's five Lesson 7 heuristics across 10 implemented screens (`Table 8-2`), and added a `TODO` for updated live screenshots. | Development Team (Codebase Audit v2.0) |
| 2026-11-30 | Midterm Evaluation — Finding #16 (Minor) | `"least management module"` typo and contradictory multi-session rule in `Section 4.2`. | Section 4.2 | Corrected spelling throughout and accurately documented Firebase Auth concurrent multi-device JWT sessions, credential invalidation on password change, and active 25-min warning / 30-min idle auto-logout via `SessionTimeoutService` (`Section 4.2` item 4). | Development Team (Codebase Audit v2.0) |
| 2026-11-30 | Midterm Evaluation — Finding #17 (Minor) | `Section 1.4 Document Overview` skipped Sections 1, 2, 8, 9, and Appendices. | Section 1.4 | Rewrote `Section 1.4` to describe every section in sequential order from `Section 1` through `Section 9`, `Appendix A`, and `Appendix B`. | Development Team (Codebase Audit v2.0) |
| 2026-11-30 | Midterm Evaluation — Finding #18 (Minor) | `Appendix B` heading followed by blank pages with no content. | Appendix B | Removed blank layout fillers and established structured Minutes of Meetings log template with explicit `TODO` for signed team records. | Development Team (Codebase Audit v2.0) |
| 2026-11-30 | Midterm Evaluation — Format & Scope Compliance | Project scope omitted SDG alignment (`SDG 4`, `9`, or `11`), and integrated ERD needed landscape legibility. | Sections 1.2, 7.1 | Added explicit **SDG 9** and **SDG 11** alignment in `Section 1.2` (with SRS confirmation `TODO`) and added print-landscape guidance + 4 portrait modular ERDs (`Figures 7-2`–`7-5`) and DBML export ([mbhms_erd.dbml](file:///c:/Users/kings/Documents/final/files/mbhms_erd.dbml)) in `Section 7.1`. | Development Team (Codebase Audit v2.0) |
| 2026-11-30 | Post-Audit Codebase Hardening & Verification | Resolved audit defects (`admin-profile` Firestore/Storage rules mismatch, unwired `SessionTimeoutService`, non-transactional room transfer approvals, missing GitHub Pages CORS origin & production environment replacement) and documented live repository/Pages URLs. | Front Matter, Sections 3.2, 3.3, 4.1, 4.2, 6.2, 7.2.4, 8.2, 9 | Updated `firestore.rules`, `storage.rules`, `storage.cors.json`, `src/environments/environment.prod.ts`, `angular.json`, `session-timeout.service.ts`, `admin-dashboard`, `tenant-dashboard`, `transfer.service.ts`, and `admin-profile.component.ts`; verified **165/165** Angular Karma/Jasmine specs + **26/26** Node backend tests + clean `ng build`. | Development Team (Codebase Audit v2.0) |

---

## Appendix B: Minutes of Meetings

> TODO: Populate the table below with the team's actual dated, signed Minutes of Meetings from Prelim, Midterm, and Final Defense planning sessions (normally stored in the team's shared Google Drive / ENGGSF2 portfolio; `MBHMS_ENGGSF2_SDD_Template_IEEE1016.docx` contained an empty Appendix B section). Remove unused placeholder rows prior to Final Defense print submission so no blank trailing pages appear.

| Meeting Date | Attendees | Agenda / Topics Discussed | Key Decisions & Action Items | Recorded By |
|---|---|---|---|---|
| `> TODO: YYYY-MM-DD` | `> TODO: List attending team members` | `> TODO: Prelim / Midterm / Final Defense design alignment agenda` | `> TODO: Concrete decisions & assigned owners` | `> TODO: Secretary / Member` |
