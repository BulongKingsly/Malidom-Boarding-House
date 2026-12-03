# FinLab1

This project was generated using [Angular CLI](https://github.com/angular/angular-cli) version 20.3.8.

## Development server

To start a local development server, run:

```bash
ng serve
```

Once the server is running, open your browser and navigate to `http://localhost:4200/`. The application will automatically reload whenever you modify any of the source files.

## Firebase setup

The application is configured for the Firebase project `mbhms-5c6e4`. Firebase Authentication (Email/Password), Cloud Firestore, Cloud Storage, and callable Cloud Functions must be enabled in that project. Add the local and production web domains to Firebase Authentication's authorized domains.

The administrator account must exist in Firebase Authentication and have a matching Firestore document at `users/{auth-uid}`. Create that document in the Firebase console with these fields:

```json
{
  "email": "admin@example.com",
  "fullname": "Administrator",
  "role": "admin",
  "accountStatus": "active",
  "createdAt": "2026-01-01T00:00:00.000Z",
  "updatedAt": "2026-01-01T00:00:00.000Z"
}
```

Use the actual administrator email, Firebase Authentication UID, and current timestamps. The document ID must be the Auth UID. Admin operations are denied until this profile is present and active.

Tenant applications are submitted through Cloud Functions. Approval provisions the tenant's Auth account and UID-keyed profile. Applicants can check their latest application status using their email address; because this lookup does not require authentication, anyone who knows that email can view the limited status result. Password setup and password reset use Firebase Authentication emails.

Submitting an application creates an admin notification in Firestore. The admin sidebar badges show pending applications and transfers, tenants with an outstanding balance, unresolved maintenance requests and reports, and the total published announcements.

Application approval creates a random Firebase Auth password that is never shown or emailed, then asks Firebase Authentication to send its password-reset email to the approved applicant so they can securely choose their own password. Configure the password-reset email template and authorized domains under Firebase Authentication before using this flow. If the password email fails after approval, the admin screen directs the applicant to use Forgot password on the login page.

Application approval and rejection SMS notifications use the Semaphore API from administrator-only Cloud Functions. Applicants must opt in on the application form. Store the API key as the Firebase secret `SEMAPHORE_API_KEY`; never put it in client code, logs, source control, or chat. Set the active Semaphore sender name in `functions/src/index.ts` (`semaphoreSenderName`) to match the sender name configured in the Semaphore account. Semaphore may charge your account balance per SMS, and Cloud Functions usage may be billable. Test using your own opted-in number first. A Semaphore `Queued`, `Pending`, or `Sent` response means the provider accepted the request; it does not guarantee delivery to the handset.

Tenant records, rooms, announcements, maintenance requests, complaints, bills, payments, notifications, and room transfers are stored in Firestore. Local browser records are not migrated. Seed public room documents in the `rooms` collection if applicants should be able to select rooms; use the room number as the document ID and set its `status` to `vacant`.

New rooms are added to the live room list only after Firestore confirms the write. If the room does not appear in Firestore, check the form's displayed Firebase error. Permission errors commonly mean the signed-in admin UID does not have an active `users/{uid}` profile, or that the Firestore rules in the Firebase project have not been deployed.

Room profiles support up to eight JPG, PNG, or WebP photos. Photos are resized and converted to JPEG in the browser before upload, targeting less than 1 MB per photo. Storage rules enforce the compressed upload size and require an active administrator.

Cloud Functions use Node.js 22 and require a Firebase project with Cloud Functions billing enabled. To prepare or test locally:

```bash
npm install --prefix functions
npm run build --prefix functions
ng serve
```

No Firebase deployment is performed as part of local development. Before deploying, validate Firestore and Storage rules with the Firebase emulators, confirm the administrator UID profile, and review the project configuration. Deployment requires explicit authorization:

```bash
firebase deploy --only firestore:rules,firestore:indexes,storage,functions
```

## Code scaffolding

Angular CLI includes powerful code scaffolding tools. To generate a new component, run:

```bash
ng generate component component-name
```

For a complete list of available schematics (such as `components`, `directives`, or `pipes`), run:

```bash
ng generate --help
```

## Building

To build the project run:

```bash
ng build
```

This will compile your project and store the build artifacts in the `dist/` directory. By default, the production build optimizes your application for performance and speed.

## Running unit tests

To execute unit tests with the [Karma](https://karma-runner.github.io) test runner, use the following command:

```bash
ng test
```

## Running end-to-end tests

For end-to-end (e2e) testing, run:

```bash
ng e2e
```

Angular CLI does not come with an end-to-end testing framework by default. You can choose one that suits your needs.

## Additional Resources

For more information on using the Angular CLI, including detailed command references, visit the [Angular CLI Overview and Command Reference](https://angular.dev/tools/cli) page.
