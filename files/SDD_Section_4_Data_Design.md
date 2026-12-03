# 4 DATA DESIGN

**System:** Malidom Boarding House Management System (MBHMS)  
**Database Platform:** Google Cloud Firestore (NoSQL Document Database) with Firebase Authentication and Firebase Cloud Storage  
**Format Reference:** Modeled after Section 4 (*Data Design*) of the *Software Design Descriptor Document* (`reference.pdf`, pp. 38–42)

---

## 4.1 Data Description

### Entity Relationship Diagrams (ERD)

> [!TIP]
> **Using the ERDs in your SDD document:** Below is the complete system-wide ERD (**Figure 1**) followed by four modular domain ERDs (**Figures 1A–1D**) sized cleanly for portrait A4 pages. A matching DBML source file has also been exported to [mbhms_erd.dbml](file:///c:/Users/kings/Documents/final/files/mbhms_erd.dbml) so you can paste it directly into [dbdiagram.io](https://dbdiagram.io) to export high-resolution PNG/SVG/PDF diagrams in the exact Crow's Foot box style of `reference.pdf`.

#### Figure 1. Integrated ERD – Malidom Boarding House Management System (MBHMS)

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

##### Figure 1A. Identity, Onboarding, Rooms & Occupancy Domain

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

##### Figure 1B. Billing, Security Deposits & Payment Verification Domain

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

##### Figure 1C. Tenant Requests, Reports & Room Transfers Domain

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

##### Figure 1D. Community Announcements, Threads & Notification Delivery Domain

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

### Data Description Narrative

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

## 4.2 Data Dictionary

**Table 1. MBHMS Data Dictionary**

*Notation Key for "Unique Value?" column:*  
- `Y (PK)` = Primary Key (Firestore Document ID, unique within collection)  
- `Y (PK/FK)` = Primary Key that also acts as a 1:1 Foreign Key or Composite Parent-Child Key  
- `Y (UK)` = Unique Key constraint enforced via application/Firebase Auth/Cloud Functions  
- `N (FK)` = Foreign Key reference (non-unique in 1:N / M:N relationships)  
- `N` = Non-unique attribute

### A. Identity, Onboarding, Rooms & Occupancy (`DD001`–`DD062`)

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

### B. Billing, Security Deposits & Payment Verification (`DD063`–`DD161`)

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

### C. Tenant Requests, Maintenance, Reports & Room Transfers (`DD162`–`DD216`)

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

### D. Community Announcements, Threads & Notification Delivery (`DD217`–`DD265`)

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

### E. Supporting Cloud Storage Media Paths (`storage.rules`)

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
