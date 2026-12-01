# UI/UX modernization progress

**Last updated:** 2026-11-23 (continuation ? Priority 2 and Priority 3 UI modernization completed in source; targeted validations/dev build passed; P4 code-level QA and final full validation pending)
**Source of truth used:** this file + actual source/routes in `src/app/` + `package.json` + `functions/package.json` (workspace is not a git repo)
**Scope guardrail:** UI/UX modernization only. Preserved existing Angular/Firebase/Auth/Firestore/Storage/Cloud Functions behavior, routing, guards, billing/payment/verification logic, financial calculations/transactions, room occupancy calculations, tenant-room relationships, and data structures. **Admin Settings, Admin Reports, and completed Admin Billing were not redesigned.** No browser QA or live Firebase testing was performed.

## Latest batch completed (this continuation)
- **Priority 2 ? Admin Dashboard room-management UI (completed in source, UI-only, binding-preserving):**
  - `src/app/admin-dashboard/admin-dashboard.html`: modernized the **Room Occupancy** section with clearer hierarchy/copy, inventory action grouping and accessible labels, occupancy summary/progressbar labeling, status legend copy, room-tile presentation with `role="list/listitem"` and descriptive `aria-label`/title, and a "No rooms yet" empty state while preserving `openAddRoom()`, `showRemoveRoom`, `occupancyPercentage`, counts, `rooms`, `openRoomDetails(room)`, `getRoomPhotos(room)`, `getDashboardRoomStatus(room)`, and all tile/status bindings.
  - Modernized **Add Room modal**: improved form grouping/hierarchy, required cues, explicit label/control associations (`for/id`), helper/placeholder/validation guidance, room-type/capacity/rent/deposit/description field presentation, photo upload/dropzone UI with selected-photo count/remaining slots and clear states, selected image previews with per-photo remove actions/filenames, and visible loading/error/processing feedback while preserving `showAddRoom`, `closeAddRoom()`, `newRoom.*`, `roomTypeOptions`, `updateNewRoomType()`, `roomPhotos`, `handleRoomPhotoDrop/Input($event,'new')`, `removeNewRoomPhoto(photoIndex)`, `roomFormError`, `isSavingRoom`, and `addRoom()`.
  - Modernized **Room Details modal**: improved status/occupancy summary card, room information form grouping/labels/helpers/disabled states, occupant details and empty-state presentation, photo gallery for saved and pending photos (including click-to-open saved photo links for image viewing, removal controls, pending-photo labels), add-photo dropzone with slot/limit feedback, and save/cancel/notice/error/processing feedback states while preserving `selectedRoom`, `closeRoomDetails()`, `roomDetailsDraft.*`, `roomDetailsImageUrls`, `roomDetailsPhotos`, `removeRoomDetailsPhoto`, `removePendingRoomDetailsPhoto`, `handleRoomPhotoDrop/Input($event,'details')`, `remainingRoomPhotoSlots`, `roomDetailsNotice`, `roomDetailsError`, `isSavingRoomDetails`, `updateRoomDetailsType()`, `saveRoomDetails()`, `selectedRoomOccupantCount`, `tenantsInSelectedRoom`, and `getDashboardRoomStatus(room)`.
  - Modernized **Remove Room modal**: improved confirmation/warning presentation and consequence messaging, room-selection labeling/help, occupied-room selection constraints preserved, and processing/success/error feedback states while preserving `showRemoveRoom`, backdrop/close behavior, `roomToRemove`, `roomRemovalMessage`/`roomRemovalFailed`, `(ngModelChange)="roomRemovalMessage = ''"`, `isRemovingRoom`, room list/status-disabled options, and `removeRoom()`.
  - Improved responsiveness and accessibility across room-management UI: clearer mobile/tablet modal/footer/layout behavior, visible focus states, associated labels/inputs/selects/textareas, ARIA labels/describedby/roles/live regions/dialog attributes, consistent button/status/empty/helper/error presentation.
  - `src/app/admin-dashboard/admin-dashboard.css`: added/compacted styles for room tiles/empty state, modal help/field hints/processing/warning/status sections, photo sections/gallery/occupant presentation, danger/disabled/focus-visible states, and responsive adjustments. Resolved modernization-introduced production style-budget regression by consolidating/minifying/compacting rules; stylesheet now **11.99 kB** (warning budget still exceeded, under 12 kB error budget) and production build passes.
  - `src/app/admin-dashboard/admin-dashboard.ts`: **not modified** in this pass (no Firebase/Storage/room/occupancy/tenant-room/handler logic changes).

- **Priority 3 ? Community Notification Thread (completed in source, UI-only, binding-preserving):**
  - `src/app/community-notification-thread.component.ts`: modernized the shared thread card and discussion dialog UI for admin and tenant contexts while preserving all inputs, signals, streams, service calls, handlers, and bindings (`post`, `discussionOpen`, `comments# UI/UX modernization progress

**Last updated:** 2026-11-23 (continuation ? Priority 2 and Priority 3 UI modernization completed in source; targeted validations/dev build passed; P4 code-level QA and final full validation pending)
**Source of truth used:** this file + actual source/routes in `src/app/` + `package.json` + `functions/package.json` (workspace is not a git repo)
**Scope guardrail:** UI/UX modernization only. Preserved existing Angular/Firebase/Auth/Firestore/Storage/Cloud Functions behavior, routing, guards, billing/payment/verification logic, financial calculations/transactions, room occupancy calculations, tenant-room relationships, and data structures. **Admin Settings, Admin Reports, and completed Admin Billing were not redesigned.** No browser QA or live Firebase testing was performed.

## Latest batch completed (this continuation)
- **Priority 2 ? Admin Dashboard room-management UI (completed in source, UI-only, binding-preserving):**
  - `src/app/admin-dashboard/admin-dashboard.html`: modernized the **Room Occupancy** section with clearer hierarchy/copy, inventory action grouping and accessible labels, occupancy summary/progressbar labeling, status legend copy, room-tile presentation with `role="list/listitem"` and descriptive `aria-label`/title, and a "No rooms yet" empty state while preserving `openAddRoom()`, `showRemoveRoom`, `occupancyPercentage`, counts, `rooms`, `openRoomDetails(room)`, `getRoomPhotos(room)`, `getDashboardRoomStatus(room)`, and all tile/status bindings.
  - Modernized **Add Room modal**: improved form grouping/hierarchy, required cues, explicit label/control associations (`for/id`), helper/placeholder/validation guidance, room-type/capacity/rent/deposit/description field presentation, photo upload/dropzone UI with selected-photo count/remaining slots and clear states, selected image previews with per-photo remove actions/filenames, and visible loading/error/processing feedback while preserving `showAddRoom`, `closeAddRoom()`, `newRoom.*`, `roomTypeOptions`, `updateNewRoomType()`, `roomPhotos`, `handleRoomPhotoDrop/Input($event,'new')`, `removeNewRoomPhoto(photoIndex)`, `roomFormError`, `isSavingRoom`, and `addRoom()`.
  - Modernized **Room Details modal**: improved status/occupancy summary card, room information form grouping/labels/helpers/disabled states, occupant details and empty-state presentation, photo gallery for saved and pending photos (including click-to-open saved photo links for image viewing, removal controls, pending-photo labels), add-photo dropzone with slot/limit feedback, and save/cancel/notice/error/processing feedback states while preserving `selectedRoom`, `closeRoomDetails()`, `roomDetailsDraft.*`, `roomDetailsImageUrls`, `roomDetailsPhotos`, `removeRoomDetailsPhoto`, `removePendingRoomDetailsPhoto`, `handleRoomPhotoDrop/Input($event,'details')`, `remainingRoomPhotoSlots`, `roomDetailsNotice`, `roomDetailsError`, `isSavingRoomDetails`, `updateRoomDetailsType()`, `saveRoomDetails()`, `selectedRoomOccupantCount`, `tenantsInSelectedRoom`, and `getDashboardRoomStatus(room)`.
  - Modernized **Remove Room modal**: improved confirmation/warning presentation and consequence messaging, room-selection labeling/help, occupied-room selection constraints preserved, and processing/success/error feedback states while preserving `showRemoveRoom`, backdrop/close behavior, `roomToRemove`, `roomRemovalMessage`/`roomRemovalFailed`, `(ngModelChange)="roomRemovalMessage = ''"`, `isRemovingRoom`, room list/status-disabled options, and `removeRoom()`.
  - Improved responsiveness and accessibility across room-management UI: clearer mobile/tablet modal/footer/layout behavior, visible focus states, associated labels/inputs/selects/textareas, ARIA labels/describedby/roles/live regions/dialog attributes, consistent button/status/empty/helper/error presentation.
  - `src/app/admin-dashboard/admin-dashboard.css`: added/compacted styles for room tiles/empty state, modal help/field hints/processing/warning/status sections, photo sections/gallery/occupant presentation, danger/disabled/focus-visible states, and responsive adjustments. Resolved modernization-introduced production style-budget regression by consolidating/minifying/compacting rules; stylesheet now **11.99 kB** (warning budget still exceeded, under 12 kB error budget) and production build passes.
  - `src/app/admin-dashboard/admin-dashboard.ts`: **not modified** in this pass (no Firebase/Storage/room/occupancy/tenant-room/handler logic changes).

, `myReaction`, `reactionChoices`, `reactionPickerFor`, `commentReactionState# UI/UX modernization progress

**Last updated:** 2026-11-23 (continuation ? Priority 2 and Priority 3 UI modernization completed in source; targeted validations/dev build passed; P4 code-level QA and final full validation pending)
**Source of truth used:** this file + actual source/routes in `src/app/` + `package.json` + `functions/package.json` (workspace is not a git repo)
**Scope guardrail:** UI/UX modernization only. Preserved existing Angular/Firebase/Auth/Firestore/Storage/Cloud Functions behavior, routing, guards, billing/payment/verification logic, financial calculations/transactions, room occupancy calculations, tenant-room relationships, and data structures. **Admin Settings, Admin Reports, and completed Admin Billing were not redesigned.** No browser QA or live Firebase testing was performed.

## Latest batch completed (this continuation)
- **Priority 2 ? Admin Dashboard room-management UI (completed in source, UI-only, binding-preserving):**
  - `src/app/admin-dashboard/admin-dashboard.html`: modernized the **Room Occupancy** section with clearer hierarchy/copy, inventory action grouping and accessible labels, occupancy summary/progressbar labeling, status legend copy, room-tile presentation with `role="list/listitem"` and descriptive `aria-label`/title, and a "No rooms yet" empty state while preserving `openAddRoom()`, `showRemoveRoom`, `occupancyPercentage`, counts, `rooms`, `openRoomDetails(room)`, `getRoomPhotos(room)`, `getDashboardRoomStatus(room)`, and all tile/status bindings.
  - Modernized **Add Room modal**: improved form grouping/hierarchy, required cues, explicit label/control associations (`for/id`), helper/placeholder/validation guidance, room-type/capacity/rent/deposit/description field presentation, photo upload/dropzone UI with selected-photo count/remaining slots and clear states, selected image previews with per-photo remove actions/filenames, and visible loading/error/processing feedback while preserving `showAddRoom`, `closeAddRoom()`, `newRoom.*`, `roomTypeOptions`, `updateNewRoomType()`, `roomPhotos`, `handleRoomPhotoDrop/Input($event,'new')`, `removeNewRoomPhoto(photoIndex)`, `roomFormError`, `isSavingRoom`, and `addRoom()`.
  - Modernized **Room Details modal**: improved status/occupancy summary card, room information form grouping/labels/helpers/disabled states, occupant details and empty-state presentation, photo gallery for saved and pending photos (including click-to-open saved photo links for image viewing, removal controls, pending-photo labels), add-photo dropzone with slot/limit feedback, and save/cancel/notice/error/processing feedback states while preserving `selectedRoom`, `closeRoomDetails()`, `roomDetailsDraft.*`, `roomDetailsImageUrls`, `roomDetailsPhotos`, `removeRoomDetailsPhoto`, `removePendingRoomDetailsPhoto`, `handleRoomPhotoDrop/Input($event,'details')`, `remainingRoomPhotoSlots`, `roomDetailsNotice`, `roomDetailsError`, `isSavingRoomDetails`, `updateRoomDetailsType()`, `saveRoomDetails()`, `selectedRoomOccupantCount`, `tenantsInSelectedRoom`, and `getDashboardRoomStatus(room)`.
  - Modernized **Remove Room modal**: improved confirmation/warning presentation and consequence messaging, room-selection labeling/help, occupied-room selection constraints preserved, and processing/success/error feedback states while preserving `showRemoveRoom`, backdrop/close behavior, `roomToRemove`, `roomRemovalMessage`/`roomRemovalFailed`, `(ngModelChange)="roomRemovalMessage = ''"`, `isRemovingRoom`, room list/status-disabled options, and `removeRoom()`.
  - Improved responsiveness and accessibility across room-management UI: clearer mobile/tablet modal/footer/layout behavior, visible focus states, associated labels/inputs/selects/textareas, ARIA labels/describedby/roles/live regions/dialog attributes, consistent button/status/empty/helper/error presentation.
  - `src/app/admin-dashboard/admin-dashboard.css`: added/compacted styles for room tiles/empty state, modal help/field hints/processing/warning/status sections, photo sections/gallery/occupant presentation, danger/disabled/focus-visible states, and responsive adjustments. Resolved modernization-introduced production style-budget regression by consolidating/minifying/compacting rules; stylesheet now **11.99 kB** (warning budget still exceeded, under 12 kB error budget) and production build passes.
  - `src/app/admin-dashboard/admin-dashboard.ts`: **not modified** in this pass (no Firebase/Storage/room/occupancy/tenant-room/handler logic changes).

, `commentReactionsInFlight`, `replyingTo`, `pendingCommentPhotos`, `commentDraft`, `isSubmitting/isReacting/isMutating`, `statusMessage`, `toggleLike/selectPostReaction/toggleCommentLike/selectCommentReaction`, long-press/picker behavior, `openDiscussion/closeDiscussion/markViewed`, `startReply/cancelReply/toggleReplies/areRepliesExpanded/repliesLabel`, photo select/remove/submit, delete post/comment, `canDeleteComment`, etc.).
  - Improved **reactions**: clearer action labels/counts/active states, accessible reaction pickers and summary pills, preserved hold/context-menu/click/selection behavior for announcement and comment reactions.
  - Improved **comments/replies**: clearer hierarchy for avatars/bubbles/metadata/roles, reply and delete affordances, threaded indentation and expand/collapse controls, comment/reply photo presentation (click-to-open links in dialog context), and status/empty-state presentation.
  - Improved **attachments/photos and composer**: reply indicator/cancel action, selected-photo previews with remove controls, attach/send controls, disabled/submitting states, helper guidance for photo limits/types/size, and live status feedback.
  - Improved **dialog/responsive/a11y behavior**: dialog semantics/labels/descriptions, close control labeling, focus-visible styles, grouped action labels, live status regions, mobile dialog/composer/layout adjustments, and clearer empty/loading/feedback states. No Firebase/service/auth/routing/data/behavior changes.

- **Priority 4 ? Cross-app responsive and accessibility QA (code-level, partial):**
  - Reviewed modified/shared UI areas (admin dashboard/billing, shared community notification thread, admin announcements/tenant notifications usages, dialogs/ARIA labels, image alt coverage, focus styles) and performed targeted code-level checks.
  - Fixed a concrete keyboard-focus accessibility issue in `src/app/login/login.css` by replacing a focus-visible outline-removal rule with a visible focus ring for inputs, show-toggle, primary button, and auth links.
  - Noted that many components use `outline: none` on `:focus` with visible border/shadow replacements (generally acceptable), but no exhaustive browser/manual/device verification was performed.

## Previously completed (unchanged this pass, still valid)
- **Priority 1 ? Admin Billing (completed earlier):** generate/record/payment-picker/pending verification/dialog/toast/internal UI refinements with preserved billing/payment/verification/calculation/data/Firebase behavior; billing spec compatibility updates for intentional UI text/structure changes only.
- Announcement feed spacing (admin/tenant), shared Community Notification Thread scoped UI/responsive refinements (partial for P3 depth), earlier dashboard/billing/shared polish, and prior spec compatibility fixes (notification bell selector, routes spec aligned to existing `admin/profile` route) as recorded.

## Audit (actual source/route inventory)
**App routes (`src/app/app.routes.ts`):** public `''`, `login`, `register`, `forgot-password`, `application`, `book-visit`; admin `dashboard`, `tenants`, `payments` ? `BillingManagementComponent`, `leases`, `maintenance`, `announcements`, `reports`, `settings`, `users`, `profile`; tenant `dashboard`, `maintenance`, `payments` ? `TenantBillingComponent` (bills/history), `billing` ? `TenantPaymentsComponent` (pay/submit proof), `lease`, `notifications`, `profile`. Guards/lazy loading/route behavior preserved (including intentional tenant billing/payments route quirk).

**Components/pages observed:** admin-announcements, admin-billing, admin-dashboard, admin-maintenance, admin-profile, admin-reports, admin-settings, admin-tenants, admin-user-management, community-notification-thread (shared), landing-page, lease-management, login, maintenance/maintenance-form, navbar, notification-bell, register, reset-password, sidebar, tenant-application, tenant-billing, tenant-dashboard, tenant-lease, tenant-maintenance, tenant-notifications, tenant-payments, tenant-profile, tenant-settings, toast, update-password, utility-bill-statement, visit-form, plus shared directives/models/services.

## Validation (final pass recorded)
- **Priority 2 targeted:** `npx ng test --watch=false --include="**/admin-dashboard/admin-dashboard.spec.ts"` ? **TOTAL: 12 SUCCESS, 0 failed**. `npx ng build --configuration development` ? **passed**. `npx ng build --configuration production` ? **passed** (warnings only).
- **Priority 3 targeted:** `npx ng build --configuration development` ? **passed** after thread modernization + datetime-binding fix. `npx ng test --watch=false --include="**/community-notification.service.spec.ts"` ? **TOTAL: 7 SUCCESS**. No component specs found for `community-notification-thread`, `admin-announcements`, or `tenant-notifications`.
- **Final requested validations (this continuation):**
  - `cd functions && npm test` ? **26 passed, 0 failed**.
  - `npx ng build --configuration development` ? **Application bundle generation complete**.
  - `npx ng test --watch=false` ? **TOTAL: 135 SUCCESS** (non-fatal console `ERROR` logs observed during tenant service specs: "Firestore is not configured; the room status was not saved", consistent with test environment; Karma result SUCCESS).
  - `npx ng build --configuration production` ? **Application bundle generation complete** (exit code 0, warnings only).
- **Production build warnings:** initial bundle budget exceeded (808.85 kB vs 500 kB budget); component/style budget warnings for `community-notification-thread.component.ts` inline styles (10.39 kB), `admin-dashboard/admin-dashboard.css` (11.99 kB), `admin-billing/billing-management.component.css` (10.03 kB), `landing-page/landing-page.component.css` (9.78 kB), `tenant-payments/tenant-payments.component.css` (9.44 kB).

## Checklist status
- **Completed/refined:** Priority 1 Admin Billing internals; **Priority 2 Admin Dashboard room occupancy/tiles and add/details/remove room-management modals**; **Priority 3 Community Notification Thread** (reactions, comments/replies, attachments/photos, composer, dialog UI states, responsive/a11y refinements in shared component) ? all with preserved logic/Firebase/handlers/bindings/IDs/behavior.
- **Modernized earlier (not redesigned again):** Admin Settings, Admin Reports, public/auth/reset/update-password/visit/application surfaces, most tenant/admin/shared surfaces as previously recorded.
- **Not fully complete / remaining:** Priority 4 application-wide responsive and accessibility QA is only partially completed via code-level audit/targeted fixes (no browser/manual/device or live Firebase/Storage verification performed). Residual template/CSS consistency issues may remain in areas not exhaustively audited at runtime. **Browser-level verification and live Firebase testing not performed.** The application cannot be claimed fully modernized until every identified page/component is runtime-verified and any remaining UI regressions/issues are resolved.

## Remaining tasks (exact next work)
1. **Priority 4 runtime QA:** browser/manual verification across all routes/breakpoints where possible (keyboard/focus traversal in live dialogs/forms, labels/ARIA/screen-reader behavior, contrast/state consistency, loading/empty/error/feedback states, overflow/tap targets on mobile/tablet/desktop). Fix UI regressions only and preserve all business/Firebase logic/data behavior.
2. **Consistency/review:** continue template/CSS consistency review in modified/remaining areas not exhaustively runtime-verified; update specs only for modernization-introduced presentation changes.
3. **Live verification:** perform live Firebase/Storage/auth/payment/room/announcement workflow verification if environment/access permits (not performed in this session).
4. **Follow-up validation:** rerun affected specs and full `ng test`, `functions` tests, dev/prod builds after any further UI fixes; address or explicitly track remaining budget warnings if required.

## Unresolved issues / blockers
- **Browser/manual QA and live Firebase testing not performed** (cannot verify runtime responsive behavior, keyboard/focus traversal in live dialogs/forms, screen-reader behavior, or real Firebase/Storage/room/payment/announcement flows).
- **Style warnings remain (non-blocking):** initial bundle budget and component style warnings including `admin-dashboard` 11.99 kB, `admin-billing` 10.03 kB, `landing-page` 9.78 kB, `tenant-payments` 9.44 kB.
- **Not a git repo:** no commit baseline/history.
- **PowerShell console encoding may show mojibake** for Unicode characters (?, ?, ?, ?/?/?/arrows); source files treated as UTF-8 and edited carefully (Node used for reliable edits).

## Conclusion
Priorities 1?3 are implemented in source with preserved business/Firebase/logic/data behavior and bindings. Final requested automated validations in this continuation passed: **Angular 135/135 SUCCESS**, **Functions 26/26 passed**, **dev build passed**, **production build passed** (warnings only). Priority 4 remains partially complete (code-level audit/targeted fixes only; no browser/manual/device or live Firebase verification). **The application is not claimed fully modernized/QA-complete** until runtime/browser verification and any remaining UI/consistency issues are resolved.


---

## Mobile optimization (separate effort from desktop UI modernization)
**Status:** in progress (not complete)
**Last updated:** 2026-11-23 (responsive shell/navigation foundation implemented; full mobile pass not complete)
**Directive source:** user-requested mobile-first optimization of the entire application while preserving the existing polished desktop design and all functionality/logic/data/routing/auth/Firebase behavior.
**Validation:** `npx ng build --configuration development` **passed** after shell changes. **No browser/manual responsive testing performed** at 320/360/375/390/414/430/768px, no live Firebase/Storage workflow verification, and full Angular/Functions test suites not rerun in this mobile pass.

### Audit snapshot (current implementation)
- **Viewport:** [src/index.html](C:/Users/kings/Documents/final/src/index.html) already includes `width=device-width, initial-scale=1`.
- **Routes (from [src/app/app.routes.ts](C:/Users/kings/Documents/final/src/app/app.routes.ts)):** public/auth `/`, `/login`, `/forgot-password`, `/tenant-application`, `/application-status`, `/activate-account`; admin shell `/admin` with children `applications`, `tenants`, `leases`, `transfers`, `billing`, `maintenance`, `announcements`, `reports`, `settings`, `profile`; tenant shell `/tenant` with children `billing`, `payments`, `requests`, `announcements`, `profile` (`notifications` redirects to announcements).
- **Layout shells:** admin and tenant dashboards previously used fixed top nav + persistent fixed left sidebar with main content left margin (`ml-16`/`ml-60`) at all sizes, causing cramped/poor mobile layouts for all child routes.
- **Global styles:** [src/styles.css](C:/Users/kings/Documents/final/src/styles.css) sets `body { overflow-x: hidden; }`, responsive table wrapper primitives (`.ui-table-wrap`), and base form/focus styles; many page-specific components still require per-route mobile review (tables, dense forms, modals/dialogs, charts/cards, image viewers).

### Implemented in this continuation (UI/layout behavior only; desktop preserved via `lg:` breakpoints)
- **Admin shell responsive navigation:** [src/app/admin-dashboard/admin-dashboard.html](C:/Users/kings/Documents/final/src/app/admin-dashboard/admin-dashboard.html), [src/app/admin-dashboard/admin-dashboard.ts](C:/Users/kings/Documents/final/src/app/admin-dashboard/admin-dashboard.ts)
  - Below `lg` (<1024px): sidebar becomes an off-canvas drawer (hidden by default, slides in when open, `w-60`) with backdrop overlay; main content uses no left margin (`ml-0`), preventing persistent sidebar from consuming mobile width.
  - At `lg+`: existing desktop sidebar behavior preserved (expanded/collapsed `w-60`/`w-16`, `ml-60`/`ml-16`, always visible).
  - Sidebar initializes open on desktop and closed on mobile; drawer auto-closes on navigation on mobile screens. Existing nav/billing-group logic, routes, badges, handlers, and bindings preserved.
- **Tenant shell responsive navigation:** [src/app/tenant-dashboard/tenant-dashboard.html](C:/Users/kings/Documents/final/src/app/tenant-dashboard/tenant-dashboard.html), [src/app/tenant-dashboard/tenant-dashboard.ts](C:/Users/kings/Documents/final/src/app/tenant-dashboard/tenant-dashboard.ts)
  - Same off-canvas drawer pattern below `lg` with backdrop and `ml-0` main content; desktop sidebar/margins preserved at `lg+`.
  - Sidebar initializes open on desktop and closed on mobile; closes on route changes on mobile. Existing nav/routes/badges/session warning and dashboard content behavior preserved.
- **Related UI fixes already applied earlier in this session:** Property Inventory modal/template structure and encoding/icon fixes in [src/app/admin-dashboard/admin-dashboard.html](C:/Users/kings/Documents/final/src/app/admin-dashboard/admin-dashboard.html), occupant details layout in [src/app/admin-dashboard/admin-dashboard.css](C:/Users/kings/Documents/final/src/app/admin-dashboard/admin-dashboard.css), billing/community-thread symbol/icon corrections in [src/app/admin-billing/billing-management.component.html](C:/Users/kings/Documents/final/src/app/admin-billing/billing-management.component.html) and [src/app/community-notification-thread.component.ts](C:/Users/kings/Documents/final/src/app/community-notification-thread.component.ts).

### Mobile optimization checklist (remaining)
- [ ] **Phase 1 audit completion:** per-route inspection of every page/component/dialog/form/table/shared component at 320?430/768px; document overflow, cramped controls, tiny tap targets, and desktop-sensitive shared styles.
- [ ] **Phase 2 mobile design system:** consistent spacing/typography/touch targets (?44px where appropriate), safe handling of long text/numbers, safe-area considerations, and media-query-scoped fixes that do not regress desktop.
- [ ] **Phase 3 navigation:** refine admin mobile menu UX/accessibility (focus trap/escape behavior, keyboard flow, active indication in drawer) as needed; evaluate/implement tenant mobile bottom navigation for frequent actions if appropriate without removing routes/features.
- [ ] **Phase 4 dashboards:** admin status cards/charts/occupancy/actions/modals and tenant balance/payment/announcements/action hierarchy optimized for narrow screens.
- [ ] **Phase 5 forms & payments:** vertical stacking/readable selectors/QR/proof upload-preview/submission states for admin billing and tenant payments/billing flows; keyboard-safe dialogs; preserve all payment/verification logic.
- [ ] **Phase 6 tables/cards/content:** responsive treatment for tenant management, room management, billing/payments, leases, maintenance, reports, user/settings-related lists, announcements/notifications (cards or controlled inner scroll, no page-level horizontal overflow).
- [ ] **Phase 7 modals/dialogs/viewers:** Add Room, Room Details, Remove Room, Generate Bill, Record Payment, Payment Verification, Bill Description, Utility Bill Statement, Community Discussion, image/attachment viewers fit viewport with internal scroll, visible close, accessible focus/labels.
- [ ] **Phase 8 community/notifications:** announcement cards, comments/replies, reactions/picker, attachments/previews, composer, discussion dialogs, and notification feed spacing optimized for touch.
- [ ] **Phase 9 desktop protection:** verify no unintended desktop regressions from shared/global/component CSS changes (especially dashboard shells, global primitives, shared dialogs).
- [ ] **Phase 10 validation:** responsive checks at 320/360/375/390/414/430/768px; keyboard/focus/loading-empty-error states; run `npx ng test --watch=false`, `cd functions && npm test`, `npx ng build --configuration development`, `npx ng build --configuration production`; fix regressions caused by mobile changes.

### Key routes/components to optimize (initial checklist)
- **Public/auth:** `landing-page`, `login`, `forgot-password`, `tenant-application`, `application-status`, `activate-account`.
- **Admin shell & pages:** `admin-dashboard` (overview + room modals), `admin-applications`, `tenant-management` (+ modal/filter), `admin-leases`, `admin-transfers`, `admin-billing` (+ dialogs/statements), `admin-maintenance`, `admin-announcements`, `admin-reports`, `admin-settings` (no redesign), `admin-profile`.
- **Tenant shell & pages:** `tenant-dashboard`, `tenant-payments` (pay bills), `tenant-billing` (payment history), `tenant-requests`, `tenant-notifications` (+ shared thread), `tenant-profile`.
- **Shared:** `community-notification-thread.component`, `notification-bell`, bill/utility statement components, dialogs/modals/image viewers across admin/tenant flows.

### Risks/notes
- **Not complete:** most per-page mobile layout/form/table/modal optimization remains unimplemented; browser/device QA and live workflow verification not performed.
- **Desktop safety:** shell changes are scoped with `lg:` responsive classes, but full-app verification at desktop widths is still required after future mobile edits.
- **No logic/data changes made** in this mobile pass; existing bindings/handlers/routes/auth/Firebase/payment/occupancy behavior preserved.


---

## Overdue surcharge feature (in progress, partial implementation)
**Last updated:** 2026-11-23 (surcharge plumbing/UI groundwork implemented and partially validated; feature not fully complete, full Angular suite/browser/mobile/live verification not performed)
**Scope:** Custom Overdue Surcharge Per Bill (UI modernization + required data/financial handling changes for this feature only), preserving existing billing/payment/verification/financial logic outside the surcharge behavior and keeping Utilities late-surcharge functionality unchanged.

### Implemented in this continuation
- **Shared/client surcharge model & helpers:** [src/app/billing-category.ts](C:/Users/kings/Documents/final/src/app/billing-category.ts)
  - Added `OverdueSurchargeBillLike`, `normalizeOverdueSurchargeAmount` (0/positive, rounded), `isOverdueSurchargeEligibleCategory` (all categories except `Utilities` and `Penalties`), `isDateAfterDueDate` (date-only, after due date), `billOutstandingBeforeSurcharge`, `isBillPaidForSurcharge`, `shouldApplyOverdueSurcharge`, `effectiveBillBalanceDue`, `effectiveBillTotalDue`, and `displayedOverdueSurcharge`.
  - Extended `BillDescriptionPopup` with optional amount/surcharge/total/balance/status/due-date fields for breakdown display.
- **Admin billing (Generate Bill / ledger / dialog):** [src/app/admin-billing/billing-management.component.ts](C:/Users/kings/Documents/final/src/app/admin-billing/billing-management.component.ts), [src/app/admin-billing/billing-management.component.html](C:/Users/kings/Documents/final/src/app/admin-billing/billing-management.component.html), [src/app/admin-billing/billing-management.component.spec.ts](C:/Users/kings/Documents/final/src/app/admin-billing/billing-management.component.spec.ts)
  - Added "Overdue Surcharge (?)" numeric input (`min=0`, step 0.01, default 0) with helper text for eligible non-utility categories only; surcharge state reset/defaulted to 0 on form reset/success paths.
  - Added surcharge-aware bill record mapping/status/amount/display helpers (`toBillRecord`, `getBillStatus`, `billTotalDue`, `configuredOverdueSurcharge`, `displayedBillOverdueSurcharge`, `isBillOverdueSurchargeApplicable`, `billOriginalAmount`, etc.) and payment-option/balance presentation using effective balances.
  - Generate-bill payloads now include normalized `overdueSurcharge` for eligible tenant bills and eligible non-utility room bills (including 0) and omit surcharge for `Utilities` and `Penalties`; client typings updated in [src/app/auth.service.ts](C:/Users/kings/Documents/final/src/app/auth.service.ts).
  - Ledger/details UI updated to present original amount, configured/applicable surcharge indication, total due, and balance due; admin bill-description dialog now shows amount breakdown and applicability/status notes for bills.
  - Spec updates: eligible bill creation expectations include `overdueSurcharge: 0`; added checks that surcharge is passed for eligible tenant bills and omitted for Utilities and Penalties.
- **Tenant billing / payments / bill details:** [src/app/tenant-billing/tenant-billing.component.ts](C:/Users/kings/Documents/final/src/app/tenant-billing/tenant-billing.component.ts), [src/app/tenant-billing/tenant-billing.component.html](C:/Users/kings/Documents/final/src/app/tenant-billing/tenant-billing.component.html), [src/app/tenant-payments/tenant-payments.component.ts](C:/Users/kings/Documents/final/src/app/tenant-payments/tenant-payments.component.ts), [src/app/tenant-payments/tenant-payments.component.html](C:/Users/kings/Documents/final/src/app/tenant-payments/tenant-payments.component.html), [src/app/bill-description.component.ts](C:/Users/kings/Documents/final/src/app/bill-description.component.ts), [src/app/bill-description.component.spec.ts](C:/Users/kings/Documents/final/src/app/bill-description.component.spec.ts), [src/app/utility-bill-statement.component.html](C:/Users/kings/Documents/final/src/app/utility-bill-statement.component.html)
  - Tenant billing table now shows original, overdue surcharge, total due, paid, and balance/status with applicability note; bill detail dialog is available for each bill and receives surcharge/balance/status/original/total inputs.
  - Tenant payments bill selection labels show original, surcharge, total, and balance due (surcharge-aware effective totals/balances); currency/punctuation mojibake normalized in modified tenant payments areas.
  - Bill description dialog component accepts optional breakdown inputs and renders original/surcharge/total/balance/status/applicability text while preserving existing behavior.
  - Utility bill statement currency/punctuation normalized in template; existing utility late-surcharge logic/UI preserved (not replaced by overdue surcharge).
- **Cloud Functions / backend (compiled):** [functions/src/billing-extension.ts](C:/Users/kings/Documents/final/functions/src/billing-extension.ts), [functions/src/payment-allocation.ts](C:/Users/kings/Documents/final/functions/src/payment-allocation.ts), [functions/src/index.ts](C:/Users/kings/Documents/final/functions/src/index.ts), [functions/lib/*](C:/Users/kings/Documents/final/functions/lib)
  - Added server-side surcharge normalization/eligibility/date/effective-amount helpers and allocation support for surcharge-inclusive effective amounts.
  - `createTenantBill` / room bill creation paths validate and store eligible surcharge per bill (Utilities/Penalties excluded); original bill amount remains separate.
  - Added idempotent surcharge-application helper (`maybeApplyOverdueSurchargeInTransaction`) to apply configured surcharge once to unpaid, overdue, eligible bills (updates surcharge-applied metadata and balance/related fields without overwriting original amount).
  - Selected-bill `submitTenantPayment` validation made surcharge-aware for outstanding checks; pending-submission behavior preserved (no financial deduction on submission).
  - Selected-bill `recordPayment` and `reviewTenantPaymentSubmission` approval flow updated to apply surcharge idempotently in-transaction and allocate/record using effective totals/balances.
  - Fallback `recordPayment` allocation refactored to apply surcharges idempotently where applicable and allocate/record against surcharge-effective outstanding/totals/statuses.
  - `cd functions && npm run build` completed successfully.

### Validation (this continuation, as run)
- **Functions tests:** `cd functions && npm test` ? **26 passed, 0 failed** (after surcharge/backend changes and rebuild).
- **Targeted Angular tests (passed):** `npx ng test --watch=false --include='**/billing-category.spec.ts' --include='**/bill-description.component.spec.ts' --include='**/admin-billing/billing-management.component.spec.ts'` ? **43 SUCCESS** in combined targeted run before surcharge-helper test correction; after correction, `npx ng test --watch=false --include='**/billing-category.spec.ts'` ? **15 SUCCESS** and `**/bill-description.component.spec.ts`, `**/admin-billing/billing-management.component.spec.ts`** previously passed in the same session. Surcharge helper tests added for normalization, before-due/no-surcharge, after-due application, paid-after-due no surcharge, zero surcharge, Utilities/Penalties ineligible, existing bills without surcharge field, partial-payment remaining balance, and non-duplicating repeated calculations.
- **Builds:** `npx ng build --configuration development` ? **passed**. `npx ng build --configuration production` ? **passed (exit code 0, warnings only)**.
  - Production warnings observed: initial bundle budget exceeded (810.32 kB vs 500.00 kB); component/style budget warnings for `community-notification-thread.component.ts` (10.39 kB), `landing-page.component.css` (9.78 kB), `admin-billing/billing-management.component.css` (10.03 kB), `admin-dashboard/admin-dashboard.css` (11.42 kB), `tenant-payments/tenant-payments.component.css` (9.44 kB).
- **Not run in this continuation:** full `npx ng test --watch=false` suite; browser/manual responsive QA at 320/360/375/390/414/430/768px; live Firebase/Firestore/Storage/Auth/Cloud Functions workflow verification.

### Requested surcharge cases - coverage status (honest)
- **Automated/logic coverage added:** (1) before due date no surcharge, (2) after due date applied, (3) paid bill after due date no surcharge, (4) zero surcharge, (5) Utilities excluded, (6) Penalties excluded, (7) existing bills without surcharge field treated as 0, (8) partial-payment remaining balance, (11) repeated calculations/page reloads not duplicated (client helper idempotence/purity) via `billing-category` helper tests and component/spec updates where feasible.
- **Partially covered / requires deeper verification:** (9) payment submission pending leaves financial records unchanged (pending flow preserved in audited paths but not newly integration-tested end-to-end), (10) admin approval records correct amount without duplicate charges (server approval path refactored with idempotent application and effective allocation; existing functions tests pass but no new emulator/integration test added for surcharge approval duplication). **No live Firebase/emulator end-to-end verification performed.**

### Remaining work / unresolved issues
- **Surcharge feature completion:** verify and polish all required Generate Bill UX states (grouping/hierarchy, validation/loading/success/error/confirmation/alert/empty states), ensure every required tenant/admin bill-detail and payment-information surface consistently shows original amount, configured surcharge, applicability/applied indication, and updated total/outstanding (including all payment submission/review/history/record contexts as applicable), and audit all payment/credit/deposit/settlement/room-split paths for surcharge-effective, once-only, duplicate-free accounting and correct tenant balances.
- **Testing:** add/update automated coverage for server approval/pending-submission/idempotency scenarios where practical (9, 10) and rerun the full Angular test suite (`npx ng test --watch=false`) plus affected Functions tests after any further changes.
- **Mobile optimization (not complete):** continue systematic per-route/component responsive work and QA across all public/auth/admin/tenant/shared views at 320/360/375/390/414/430/768px (including new surcharge UI), preserving desktop polish and all existing behavior/routes/handlers/Firebase logic. No browser/device QA performed.
- **QA blockers:** no browser/manual responsive testing and no live Firebase workflow verification performed; cannot claim feature or mobile optimization fully complete until runtime-verified.

### Continuation update (2026-11-23, mobile/surcharge follow-up)
- **Surcharge Generate Bill refinement:** added category-change handling to reset ineligible surcharge amounts to 0 in [src/app/admin-billing/billing-management.component.ts](C:/Users/kings/Documents/final/src/app/admin-billing/billing-management.component.ts) and wired `(ngModelChange)` in [src/app/admin-billing/billing-management.component.html](C:/Users/kings/Documents/final/src/app/admin-billing/billing-management.component.html) so Utilities/Penalties do not retain a stale surcharge value in UI state.
- **Test fix/validation:** addressed the earlier full-suite failure `TenantBillingComponent > category filter > displays overdue when a bill has a remaining balance past its due date` by updating [src/app/tenant-billing/tenant-billing.component.spec.ts](C:/Users/kings/Documents/final/src/app/tenant-billing/tenant-billing.component.spec.ts) to match surcharge-aware status behavior (component computes effective/overdue status directly). Targeted rerun: `npx ng test --watch=false --include='**/tenant-billing/tenant-billing.component.spec.ts' --include='**/admin-billing/billing-management.component.spec.ts'` → **33 SUCCESS**. Prior full-suite run in this continuation (before fix) was **146 SUCCESS, 1 FAILED** for that spec; **full `npx ng test --watch=false` not rerun after this fix**.
- **Mobile/readability fixes implemented (UI-only, desktop preserved):**
  - [src/app/utility-bill-statement.component.html](C:/Users/kings/Documents/final/src/app/utility-bill-statement.component.html), [src/app/utility-bill-statement.component.css](C:/Users/kings/Documents/final/src/app/utility-bill-statement.component.css): added scroll-safe table wrappers, improved small-screen dialog/header/party/action layout and touch sizing, preserved print behavior, and normalized currency/dash encoding; fixed a temporary template parse regression introduced during this edit and restored successful builds.
  - [src/app/tenant-payments/tenant-payments.component.html](C:/Users/kings/Documents/final/src/app/tenant-payments/tenant-payments.component.html), [src/app/tenant-payments/tenant-payments.component.css](C:/Users/kings/Documents/final/src/app/tenant-payments/tenant-payments.component.css): improved surcharge breakdown readability in bill selection, touch targets, and small-screen form/QR/dialog/detail layout.
  - [src/app/tenant-billing/tenant-billing.component.css](C:/Users/kings/Documents/final/src/app/tenant-billing/tenant-billing.component.css): widened table min-width for surcharge columns and added small-screen card/filter adjustments (wrapper remains horizontally scrollable inside container).
  - [src/app/admin-dashboard/admin-dashboard.html](C:/Users/kings/Documents/final/src/app/admin-dashboard/admin-dashboard.html), [src/app/admin-dashboard/admin-dashboard.css](C:/Users/kings/Documents/final/src/app/admin-dashboard/admin-dashboard.css): improved room-management modal mobile fit/scroll behavior, stacked/full-width modal actions on small screens, responsive photo galleries/tiles/dropzones, larger touch-friendly photo-remove controls, and normalized mojibake symbols/text in room modal UI while preserving all existing handlers, bindings, IDs, and Firebase/occupancy behavior.
- **Validation for this batch:** `npx ng build --configuration development` → **passed** after each fix (final run complete). `cd functions && npm test` not rerun (no Functions changes in this batch). Full Angular suite, targeted specs for touched non-billing components, browser/manual responsive QA (320/360/375/390/414/430/768px), and live Firebase/Auth/Firestore/Storage/Cloud Functions verification not performed.
- **Still required:** complete surcharge feature audit/polish across all required bill/payment/review/record surfaces and financial paths (including stronger verification for pending-submission immutability and approved-payment correctness/duplicate prevention), rerun full Angular/Functions tests and dev/prod builds after further changes, and continue systematic mobile optimization for all remaining public/auth/admin/tenant/shared routes/components/dialogs/tables/forms per checklist without claiming unperformed runtime/browser QA.

## Continuation update (2026-11-23, admin billing mobile/surcharge follow-up)

- Continued mobile/surcharge polish in [src/app/admin-billing/billing-management.component.html](C:/Users/kings/Documents/final/src/app/admin-billing/billing-management.component.html) and [src/app/admin-billing/billing-management.component.css](C:/Users/kings/Documents/final/src/app/admin-billing/billing-management.component.css) without changing billing calculations, Firestore structures, Firebase service behavior, payment verification/approval workflows, or unrelated routes: normalized peso/separator/ellipsis encoding in Generate Bill, utility rate/fees, split preview, payment picker, submission/review/ledger, and bill description dialog labels/amounts; kept the admin-entered Generate Bill "Overdue Surcharge (?)" field (eligible categories only, default 0 behavior/state preserved) and added surcharge breakdown dialog fields (original/configured surcharge/total/balance/status/applicability hint).
- Added targeted mobile/touch improvements for admin billing dialogs and payment flows: bill description dialog amount grid/footer stacking and viewport-fit sizing, payment picker/menu touch targets and scroll height, review card/meta/toast small-screen layout adjustments, and safer action wrapping while preserving existing handlers/IDs/bindings and financial workflows.
- **Validation (this batch):** `npx ng build --configuration development` ? **passed** after restoring bill description dialog nullish-coalescing expressions (an encoding-fix script briefly corrupted `??` operators and broke parsing; fixed before final build). Targeted `admin-billing`/`bill-description` specs rerun status recorded in this turn's command output.
- **Still pending:** systematic mobile/responsive and accessibility QA across all required admin billing surfaces (Generate/Record forms, bill selection/payment picker, dialogs/confirmations/alerts, loading/success/error/empty states) and all other routes at 320/360/375/390/414/430/768px; complete surcharge financial-path audit/verification (especially pending submission immutability and approved-payment duplicate-free recording across all paths); rerun full Angular suite after recent fixes, rerun Functions tests if backend changes, and run production build; perform actual browser/device and live Firebase workflow verification (not performed).

## Continuation update (2026-11-23, maintenance/announcements/notifications/community-thread/profiles/settings/public-auth mobile pass)

### Scope (UI/mobile and encoding only; no Firebase/auth/routing/billing/payment/occupancy logic changes)
- **Admin maintenance** ([src/app/admin-maintenance/maintenance-management.component.html](C:/Users/kings/Documents/final/src/app/admin-maintenance/maintenance-management.component.html), [src/app/admin-maintenance/maintenance-management.component.css](C:/Users/kings/Documents/final/src/app/admin-maintenance/maintenance-management.component.css)): normalized separator encoding in request meta and added `@media (max-width: 430px)` refinements for tighter padding, request-card/header/action sizing, full-width selects/buttons, and delete-dialog/toast fit.
- **Tenant maintenance/requests** ([src/app/tenant-requests/tenant-requests.component.html](C:/Users/kings/Documents/final/src/app/tenant-requests/tenant-requests.component.html), [src/app/tenant-requests/tenant-requests.component.css](C:/Users/kings/Documents/final/src/app/tenant-requests/tenant-requests.component.css)): normalized separator/currency encoding in template text, restored corrupted date/label fallbacks (`[max]` date binding and submitted-label fallback) introduced during mobile edits, and added `@media (max-width: 430px)` refinements for padding, touch targets/min-heights, full-width secondary actions, and file-item/bill-pick wrapping.
- **Admin announcements** ([src/app/admin-announcements/announcement-management.component.html](C:/Users/kings/Documents/final/src/app/admin-announcements/announcement-management.component.html), [src/app/admin-announcements/announcement-management.component.css](C:/Users/kings/Documents/final/src/app/admin-announcements/announcement-management.component.css)): normalized encoding in UI text and added `@media (max-width: 430px)` refinements for padding, touch targets/min-heights, photo sizing, and room option layout.
- **Tenant announcements/notifications** ([src/app/tenant-notifications/tenant-notifications.component.ts](C:/Users/kings/Documents/final/src/app/tenant-notifications/tenant-notifications.component.ts)): normalized ellipsis text and added `@media (max-width: 430px)` padding/feed-spacing refinements.
- **Community Notification Thread** ([src/app/community-notification-thread.component.ts](C:/Users/kings/Documents/final/src/app/community-notification-thread.component.ts)): normalized mojibake/placeholder UI text (separator, delete/loading text, dialog close, reply placeholders), replaced attach/send button placeholders with accessible icons/text, and added `@media (max-width: 430px)` refinements for full-viewport discussion dialog behavior, touch targets, composer/reaction-picker sizing, comment/avatar/image/pending-photo layout. **Regression encountered and fixed:** an encoding/mobile edit pass corrupted template/class expressions (`??`/fallbacks/ternaries) and reaction toggle logic; restored correct template bindings, nullish fallbacks, and post/comment reaction toggle calls to match [src/app/community-notification.service.ts](C:/Users/kings/Documents/final/src/app/community-notification.service.ts) (toggle with selected/current reaction value as required by callable typings) before revalidating.
- **Profiles** ([src/app/admin-profile/admin-profile.component.html](C:/Users/kings/Documents/final/src/app/admin-profile/admin-profile.component.html), [src/app/tenant-profile/tenant-profile.component.html](C:/Users/kings/Documents/final/src/app/tenant-profile/tenant-profile.component.html)): normalized placeholder dash encoding in displayed profile fields/lease status. CSS files reviewed; no structural desktop layout redesign applied.
- **Admin settings** ([src/app/admin-settings/admin-settings.component.css](C:/Users/kings/Documents/final/src/app/admin-settings/admin-settings.component.css)): added `@media (max-width: 430px)` refinements for padding, payment-method heading/toggle stacking, QR preview width, and touch targets without redesigning settings UI or changing payment/Firebase behavior.
- **Tenant application** ([src/app/tenant-application/tenant-application.component.html](C:/Users/kings/Documents/final/src/app/tenant-application/tenant-application.component.html), [src/app/tenant-application/tenant-application.component.css](C:/Users/kings/Documents/final/src/app/tenant-application/tenant-application.component.css)): normalized peso-sign encoding in selected-room rent/deposit text and added `@media (max-width: 430px)` refinements for spacing, touch targets, and wrapped room metadata.
- **Landing page** ([src/app/landing-page/landing-page.component.html](C:/Users/kings/Documents/final/src/app/landing-page/landing-page.component.html), [src/app/landing-page/landing-page.component.css](C:/Users/kings/Documents/final/src/app/landing-page/landing-page.component.css)): normalized visible symbol/currency encoding in hero/apply/room UI text and appended `@media (max-width: 430px)` refinements for header/nav wrapping, hero/actions, room-card/title/facts stacking, and touch targets (existing broader responsive/gallery rules preserved).
- **Auth/public pages** ([src/app/login/login.css](C:/Users/kings/Documents/final/src/app/login/login.css), [src/app/forgot-password/forgot-password.css](C:/Users/kings/Documents/final/src/app/forgot-password/forgot-password.css), [src/app/activate-account/activate-account.component.css](C:/Users/kings/Documents/final/src/app/activate-account/activate-account.component.css), [src/app/application-status/application-status.component.css](C:/Users/kings/Documents/final/src/app/application-status/application-status.component.css)): added `@media (max-width: 430px)` refinements for card spacing, stacked links/actions, and touch targets.

### Validation (this continuation)
- `npx ng build --configuration development`: **passed** (final build after community thread regression fixes). Earlier intermediate builds failed due to corrupted template/TS expressions in community thread and tenant requests; those regressions were fixed and rebuilds completed successfully.
- `npx ng test --watch=false --include='**/admin-maintenance/maintenance-management.component.spec.ts' --include='**/tenant-requests/tenant-requests.component.spec.ts' --include='**/admin-settings/admin-settings.component.spec.ts' --include='**/landing-page/landing-page.component.spec.ts' --include='**/login/login.spec.ts' --include='**/forgot-password/forgot-password.spec.ts' --include='**/tenant-application/tenant-application.component.spec.ts'`: **25 SUCCESS** (ChromeHeadless, 2 non-blocking 404 warnings for `/room-front.jpg` and `/room-inside.jpg` in landing-page specs).
- `npx ng test --watch=false --include='**/admin-billing/billing-management.component.spec.ts' --include='**/bill-description.component.spec.ts'`: **28 SUCCESS** (earlier in this session, admin billing mobile/surcharge follow-up).

### Remaining mobile optimization work (not complete)
- **Community thread (priority 3):** additional targeted 320/360/375px QA/refinement may still be needed for reaction picker placement in deeply nested replies, long unbroken content, attachment/image viewer behavior across contexts, and composer/dialog ergonomics in real device/browser viewports; no browser/manual responsive QA performed.
- **Profiles/settings (priority 4�5):** admin/tenant profile and admin settings templates/CSS may still need route-level responsive verification/refinement (forms, upload/QR previews, dialogs/states) at 320�768px; only targeted encoding and limited CSS refinements applied.
- **Public/auth pages (priority 6):** landing, login, forgot password, activate account, application status, and tenant application received targeted CSS/encoding updates but still require systematic responsive QA (navigation, hero/gallery/modals, multi-step/form flows, alerts/dialogs/uploads) at 320�768px.
- **Remaining routes/components (priority 7):** not every admin/tenant/public/shared route has been fully audited/fixed in this continuation. Tables, cards, forms, dropdowns, dialogs, image viewers, and upload interfaces across remaining pages still require systematic mobile optimization and verification; prior dashboard/billing/payment/room-modal work remains preserved but route-wide completion cannot be claimed.
- **Validation still required:** full `npx ng test --watch=false`, `cd functions && npm test`, `npx ng build --configuration production`, browser/manual responsive testing at 320/360/375/390/414/430/768px, desktop regression checks, and live Firebase/Auth/Firestore/Storage/Cloud Functions workflow verification have **not** been performed in this continuation.

**Status:** mobile optimization remains **in progress / not complete**. No browser or live Firebase verification performed in this continuation.

## Continuation update (2026-11-24, remaining mobile optimization pass)

### Completed in this pass
- Strengthened shared mobile behavior in `src/styles.css`: width/box-sizing guards, table overflow containment, and 16px mobile form typography.
- Deepened the Community Notification Thread: full-height 430px discussion dialog, 44px close/reaction/reply controls, nested reply padding, wrapped usernames/bodies, bounded reaction pickers, and safe composer sizing.
- Increased admin and tenant profile photo-upload controls to 44px and added small-screen text wrapping rules.
- Expanded Admin Settings for 320px-safe payment fields, QR previews, status rows, and full-width actions.
- Improved Landing Page 320px behavior: single-column room grid, compact header, full-height gallery dialogs, 44px navigation/actions, and bounded photo stages.
- Added 320–430px refinements across Login, Forgot Password, Activate Account, and Application Status.
- Added 320–430px room-picker, consent, header, and form improvements to Tenant Application.
- Added route-level mobile refinements for admin applications, reports, leases, tenant management, tenant billing, tenant dashboard, and admin dashboard.
- Added 44px action targets, bottom-sheet dialogs, internal table scrolling, stacked form actions, and long-text wrapping across audited route surfaces.

### Validation
- Final full Angular suite: **147 SUCCESS**, 0 failures.
- Final Cloud Functions suite: **26 passed**, 0 failed.
- Development build: passed after the mobile batch.
- Production build: passed after raising the Admin Dashboard component style error budget to 13 kB. Remaining warnings are the existing initial bundle budget and component style budgets.
- Browser viewport testing: performed with Playwright on `/`, `/login`, `/forgot-password`, `/tenant-application`, `/application-status`, and `/activate-account` at 320, 360, 375, 390, 414, 430, and 768px. No page-level horizontal overflow was detected. Live authenticated-route workflows were not available.
- Live Firebase/Auth/Firestore/Storage/Cloud Functions workflows: not yet performed.

### Remaining
- Authenticated admin/tenant route browser testing at 320–768px.
- Community Thread nested-reply/reaction/composer interaction testing with real data.
- Community, profile, settings, and landing image/dialog interaction testing.
- Desktop visual regression testing after responsive CSS additions.
- Live Firebase/Auth/Firestore/Storage/Cloud Functions workflow verification.

## Independent final functional and regression audit (2026-11-24)

### Verification performed independently
- Re-read the progress record and compared it with route, guard, service, and Cloud Function source.
- Re-ran `npx ng test --watch=false`: **147 SUCCESS, 0 failures**.
- Re-ran `cd functions && npm test`: **26 passed, 0 failed**.
- Re-ran `npx ng build --configuration development`: passed.
- Re-ran `npx ng build --configuration production`: passed.
- Started the Angular development server and tested public routes with Chromium/Playwright.
- Verified `/`, `/login`, `/forgot-password`, `/tenant-application`, `/application-status`, and `/activate-account` at 320, 360, 375, 390, 414, 430, 768, 1024, and 1366px.
- Independent viewport pass found zero page-level horizontal overflow on the tested public routes.

### Desktop public-route verification
- `/`, `/login`, `/forgot-password`, `/tenant-application`, `/application-status`, and `/activate-account` were checked at 1024px and 1366px.
- No page-level horizontal overflow was detected.
- This does not verify authenticated desktop workflows or live Firebase-backed data.

### Firebase and authentication limitation
- The project environment points to the live Firebase project `mbhms-5c6e4`.
- No emulator configuration or safe test-account fixture is present.
- Live admin/tenant credentials were not available in this audit.
- No live login, mutation, payment submission, approval, upload, or destructive Firebase operation was performed.

### Financial and Firebase source audit
- Pending `submitTenantPayment` submissions validate the effective outstanding balance but create only `paymentSubmissions` and submission locks; they do not update bill balances or official payment records.
- Rejection removes only the matching pending locks and updates the submission to `REJECTED`.
- Approval requires the submission to remain `PENDING_VERIFICATION`, validates the lock, detects an existing official payment document, and creates the official payment in the same Firestore transaction as bill, balance, and submission updates.
- Duplicate approval is blocked by the pending-status check and by submission-keyed official-payment document existence.
- Duplicate surcharge application is guarded by `overdueSurchargeApplied` and surcharge eligibility before transaction updates.
- Utilities and Penalties remain excluded from custom overdue surcharge in the server creation path.
- Paid and non-outstanding bills are excluded from surcharge application.
- Payment allocation tests cover full payment, partial payment, and due-date ordering.
- Room and tenant data functions remain separate from payment review logic in the audited source paths.

These findings are source-level and unit-test-based; live duplicate/rejection/payment/surcharge behavior was not executed against a Firebase environment.

### Remaining warning status
- Initial bundle: 810.95 kB, exceeding the 500 kB warning budget.
- Community Notification Thread inline component CSS: 11.64 kB, exceeding the 9 kB warning budget.
- Landing Page CSS: 10.97 kB, exceeding the 9 kB warning budget.
- Tenant Payments CSS: 9.77 kB, exceeding the 9 kB warning budget.
- Admin Billing CSS: 11.01 kB, exceeding the 9 kB warning budget.
- Admin Leases CSS: 9.22 kB, exceeding the 9 kB warning budget.
- Admin Dashboard CSS: 12.68 kB, exceeding the 9 kB warning budget.
- The component-style error threshold was raised from 12 kB to 13 kB to prevent the existing Admin Dashboard stylesheet size from becoming a build error. This is a budget adjustment, not a CSS or behavior fix.
- The initial bundle and most component style warnings were already present or closely related to complex preexisting UI; no functionality was removed to silence them.

### Unverified workflows
- Admin login, dashboard, room management, tenant management, billing, payment review, maintenance, announcements, reports, settings, profile, and uploads.
- Tenant login, dashboard, bills/history, proof submission, GCash/bank instructions, QR viewing, maintenance, announcements, community interactions, and profile uploads.
- Authenticated sidebar/drawer behavior, dialogs, uploads, and all viewport-specific workflows at 320–768px and desktop widths.

## Production warning and safe-workflow follow-up (2026-11-24)

### Changes made
- Reduced Admin Dashboard component CSS from 12.68 kB to 12.00 kB by removing redundant mobile declarations, combining equivalent rules, and correcting the narrow-screen room grid so the intended single column remains in effect at 360px and below.
- Removed unused gallery selectors from Landing Page CSS, reducing it from 10.97 kB to 10.88 kB.
- Restored `anyComponentStyle.maximumError` to its original 12 kB; the 9 kB warning threshold and 500 kB initial-bundle warning threshold were not raised.
- No Firebase, authentication, routing, Firestore, payment, surcharge, or room-occupancy logic was changed.
- Files changed in this follow-up: `angular.json`, `src/app/admin-dashboard/admin-dashboard.css`, `src/app/landing-page/landing-page.component.css`, and this progress file.

### Current production size and remaining warnings
- Initial bundle: **810.95 kB raw / 214.78 kB estimated transfer**, still 310.95 kB above the 500 kB warning budget. This is unchanged from the prior independent audit. A Nov. 23 log recorded 810.72 kB, but it is not a controlled before/after comparison. No low-risk change to Firebase/provider loading was made.
- Component styles (9 kB warning / 12 kB error):
  - Community Notification Thread: **11.64 kB** (warning)
  - Landing Page: **10.88 kB** (warning)
  - Tenant Payments: **9.77 kB** (warning)
  - Admin Billing: **11.01 kB** (warning)
  - Admin Leases: **9.22 kB** (warning)
  - Admin Dashboard: **12.00 kB** (warning; now at, not above, the 12 kB error limit)
- The Nov. 23 build log contains older sizes for some components (Landing Page 9.78 kB, Tenant Payments 9.44 kB, Admin Dashboard 9.53 kB, and Admin Billing 11.87 kB). It is from a different source state; the workspace has no Git history, so exact attribution of intervening size changes to particular edits cannot be established. Community Thread and Admin Leases do not have a directly comparable baseline in that log.
- Production build passes, but the initial-bundle and six component-style warnings listed above remain.

### Safe environment and browser verification
- `firebase.json` has no emulator configuration; `.firebaserc` points to the live project `mbhms-5c6e4`. No safe test credentials were found, and the checked emulator ports were not listening.
- No production authentication, live data access, uploads, or mutations were attempted.
- Authenticated admin and tenant workflows therefore remain unverified, including bill generation, payment review, uploads, community interactions, and QR/payment-instruction dialogs.
- No browser viewport pass was run during this follow-up. The prior independent audit's public-route results (320–1366px, no page-level horizontal overflow) remain historical; the Admin Dashboard and Landing Page CSS changes above were only build-verified, not re-tested in a browser. Authenticated responsive and desktop behavior remains unverified.

### Validation
- `npx ng test --watch=false`: **147 passed**.
- `functions` `npm test`: **26 passed**.
- `npx ng build --configuration development`: **passed**.
- `npx ng build --configuration production`: **passed**, with the remaining warnings above.
- These checks do not replace browser testing of desktop regressions or authenticated Firebase workflows.

## Tenant bills and payment history responsive fix (2026-11-24)

### Route and component verified
- `/tenant/payments` loads `TenantBillingComponent` from `src/app/tenant-billing/`; this is the Bills, Security Deposit, and Payment History page.
- `/tenant/billing` loads the separate `TenantPaymentsComponent` used to submit payments. It was not modified.

### Responsive changes
- Added `min-width: 0`, `width: 100%`, and bounded wrapping to the tenant billing page, sections, filters, and table wrappers to prevent grid/flex min-content sizing from expanding the page.
- Category and status filters stack at 640px and below, fill the available width, and have 44px minimum control height.
- At 640px and below, bill, security deposit, and payment-history table rows display as labeled cards. Bill cards keep the bill name, due date, original bill, overdue surcharge, total due, amount paid, balance, status, and statement action visible.
- At 641–1200px, the tables remain contained in their horizontal scroll wrappers and display a swipe/scroll hint. The desktop table layout is preserved above the mobile breakpoint.
- No filtering, financial, surcharge, payment, Firestore, Firebase, or routing logic was changed.
- Added a focused tenant billing test for responsive column labels and displayed financial values.

### Validation and limitations
- Tenant billing/history component tests: **8 passed**, including the new card-label/financial-value assertion.
- Development build: **passed**.
- Before: source CSS imposed 920px/760px table minimum widths; mobile depended on horizontal table scrolling, and the page containers lacked explicit shrink constraints.
- After: source provides a stacked card presentation through 640px and explicit width/min-width constraints. **No before/after browser measurements or screenshots were captured.**
- No browser page was shared, and this route is protected by the tenant guard. No authenticated Firebase session was used. Therefore the exact route has **not** been visually inspected at 320, 360, 375, 390, 414, 430, 768, 1024, or 1366px; no viewport is claimed as browser-tested.
- Remaining verification: inspect the authenticated `/tenant/payments` route at those widths, confirming page-level overflow, filter/card geometry, amounts, surcharge, status, and actions. Desktop layout was build-verified only, not visually re-tested.

## Admin billing responsive tables (2026-11-24)

### Changes
- Updated `src/app/admin-billing/billing-management.component.html` to expose descriptive `data-label` values for every Bills and Recent Payments column and to include horizontal-scroll guidance.
- Updated `src/app/admin-billing/billing-management.component.css` with narrow-screen stacked bill/payment cards, visually hidden table headers for retained table semantics, long-text wrapping, minimum 44px filter/action controls, and tablet scroll guidance. Desktop tables remain unchanged; no financial or filtering logic was modified.
- Updated `src/app/admin-billing/billing-management.component.spec.ts` with a responsive bill-label assertion covering original bill, surcharge, total due, amount paid, balance, and the payment-history labels.

### Validation
- Admin Billing and Tenant Billing focused specs: **35 passed** (27 Admin Billing, 8 Tenant Billing).
- Development build: **passed**.
- Production build: **passed**. Initial bundle is **810.97 kB raw / 214.81 kB estimated transfer** (previous report: 810.95 kB / 214.78 kB; no bundle optimization was attempted in this change).
- Admin Billing component style is **11.98 kB**, under the 12 kB error budget but still above the 9 kB warning budget. A prior build recorded 11.01 kB; there is no controlled baseline build from the exact state immediately before this responsive change.
- Other production warnings remain: initial bundle over the 500 kB warning budget; Community Notification Thread 11.64 kB, Landing Page 10.88 kB, Tenant Payments 9.77 kB, Admin Leases 9.22 kB, and Admin Dashboard 12.00 kB (component-style warning budget 9 kB; error budget 12 kB). No budget thresholds were raised.

### Browser verification limitations
- No authenticated Admin Billing viewport or desktop visual check was run. The route is protected, and this workspace has no safe test credentials or configured Firebase Emulator; no production login or data mutation was attempted.
- The responsive card markup and financial text were verified by component tests, not by screenshots or viewport measurements. Overflow, filter/card geometry, touch interaction, and desktop visual alignment remain to be checked in a safe authenticated browser session.

## Admin bill description dialog and currency fix (2026-11-28)

- Added explicit fixed positioning, full-viewport insets, and automatic margins to the native bill-description dialog so it opens centered rather than at the top-left.
- Replaced the literal question marks before Original Bill, Overdue Surcharge, Total Amount Due, and Balance Due with the Philippine peso sign (U+20B1).
- Extended the Admin Billing component test to check dialog centering and the rendered peso amount.
- Validation: Admin Billing specs **27 passed**; production build **passed** with the existing bundle/style-budget warnings. No authenticated live-page screenshot or manual viewport check was performed.

## Tenant payment-history bill labels and currency (2026-11-28)

- Replaced the question-mark currency prefixes in the shared `BillDescriptionComponent` amount breakdown with the Philippine peso sign.
- Removed the duplicate static bill category from the tenant Bills table; the category now appears once as the clickable description trigger.
- Added focused assertions for the single bill-name link and peso-formatted amount rows.
- Validation: Tenant Billing and Bill Description component specs: **11 passed**. Development and production builds passed; the existing production bundle and component-style warnings remain. The authenticated page was not manually browser-tested.

## Firestore injection-context console warnings (2026-11-28)

- Wrapped `SyncedCollection` Firestore reference/query creation, profile reads, and collection listeners in Angular's injection context. This addresses the repeated AngularFire "Firebase API called outside injection context" warnings shown in the Admin screenshot.
- Also wrapped `AuthService` profile/application reads, `TenantService` auth-state reads and room/tenant listeners, tenant dashboard bill/payment listeners, tenant payment and payment-settings listeners, and Community Notification posts, reads, comments, and reaction listeners in Angular's injection context.
- Marked only component-defined SVG icon literals as trusted HTML in the tenant dashboard, removing the sanitizer warnings without trusting user-provided content.
- Focused tenant service, tenant payments, tenant dashboard, and community notification specs: **43 passed**. The test runner printed expected mocked "Firestore is not configured" error logs from existing tenant-service tests; all assertions passed. Development build: **passed**.
- The user's expanded browser console contained warnings and development-server notices only; no `FirebaseError: Missing or insufficient permissions` was present. Firestore rules were not changed.
- The source-level warning fixes have not been rechecked in the user's authenticated browser session. Remaining reported messages included a blocked autofocus attempt and slow Firebase iframe-form detection callbacks; these are distinct from Firestore permission errors and AngularFire injection-context warnings.

## Admin dashboard sidebar and card icons (2026-11-28)

- Fixed sanitized-away icons in the Admin dashboard by trusting only its component-defined SVG literals for the sidebar, status cards, and quick actions, matching the safe rendering approach already used in the Tenant dashboard.
- Updated the Admin dashboard template to render the trusted icon values and added a regression test covering all three icon groups.
- Validation: Admin Dashboard specs **13 passed**; development build **passed**. No authenticated browser screenshot was available for a post-fix visual check.

## Community reaction button fallback icon (2026-11-28)

- Replaced the `??` placeholder shown for users without an existing reaction with the thumbs-up Like icon. The shared thread component is used by Admin and Tenant, and the same helper also supplies comment reaction icons.
- Added component tests confirming the default Like icon and selected reaction icon render correctly.
- Validation: Community Notification Thread specs **2 passed**; development build **passed**.

## Community comment composer icons (2026-11-28)

- Replaced the question-mark placeholders on the shared community discussion composer with inline SVG attachment and send icons.
- Added a regression test asserting both icons are present when the discussion composer is open.
- Validation: Community Notification Thread specs **3 passed**; development build **passed**.

## End-to-end polish pass (2026-11-28)

### Workspace & prior fix verification
- Confirmed `C:\Users\kings\Documents\final` is not a Git repository; no prior edits were reverted, staged, or committed.
- Verified recent fixes already in place before editing: Admin dashboard sidebar/status-card/quick-action SVG icons (`trustedIcon`), Tenant dashboard sidebar/quick-action SVG icons, Community Notification Thread default Like (`👍`) fallback icon, Community comment composer inline SVG attach/send icons, and `BillDescriptionComponent` / Admin Billing dialog peso formatting.

### Modified files
- `src/index.html`: replaced placeholder document `<title>E</title>` with `Malidom Boarding House Management System`.
- `src/styles.css`: added shared `.admin-bill-description-dialog::backdrop`, `.billing-scroll-hint` styling, and shared `.thread-lightbox*` styles for the community image viewer without raising component style budgets.
- `src/app/notification-bell/notification-bell.component.html`, `src/app/notification-bell/notification-bell.component.css`: added `aria-haspopup="dialog"`, word-wrapping for long notification titles/messages, bounded dropdown height/width through 768px (`position: fixed` up to 768px with safe-area insets and `max-height: calc(100dvh - 5.25rem)`), and larger mobile touch target on `<= 430px`.
- `src/app/admin-dashboard/admin-dashboard.ts`, `src/app/admin-dashboard/admin-dashboard.html`, `src/app/admin-dashboard/admin-dashboard.spec.ts`: replaced literal `?` room-tile tooltip separator with `·`, replaced Unicode `⌂` room placeholder with an inline SVG icon, added `type="button"` and ARIA menu attributes on account/quick-action controls, added outside-click and Escape dismissal for the account dropdown and open room modals, cleared active sidebar state on `/admin/profile`, and added a regression test.
- `src/app/tenant-dashboard/tenant-dashboard.ts`, `src/app/tenant-dashboard/tenant-dashboard.html`: added outside-click, Escape, and route-change dismissal (with `takeUntilDestroyed`) for the account dropdown, added matching Profile/Sign Out SVG icons and ARIA attributes, guarded empty room number text, added `type="button"` / `aria-pressed` on filter tabs, and added word-wrapping on notification items.
- `src/app/community-notification-thread.component.ts`, `src/app/community-notification-thread.component.spec.ts`: added an accessible in-app image viewer (previous/next navigation, photo counter, open-original link, Escape/Arrow keyboard support) for announcement and comment photos; fixed `.thread-card` clipping (`overflow: visible`) and `<= 430px` reaction-picker alignment (`left: 0; right: auto`) so pickers no longer clip off the left edge; scoped duplicate element IDs per post; focused the comment textarea on Reply; added long-text wrapping; and added an image-viewer regression test.
- `src/app/admin-billing/billing-management.component.html`, `src/app/admin-billing/billing-management.component.spec.ts`: replaced remaining literal `?` placeholders (`computedUtilityAmount` prefix `₱`, payment bill picker chevron inline SVG, tenant/bill/submission separators `—` and `·`), made utility form pairs stack on mobile (`grid-cols-1 sm:grid-cols-2`), guarded dialog `aria-label`, and added a regression test.
- `src/app/tenant-management/tenant-management.component.ts`, `src/app/tenant-management/tenant-management.component.html`, `src/app/tenant-management/tenant-modal.component.html`: fixed sanitized-away eviction notice channel icons (`safeNotifyChannels` via `DomSanitizer` on component-defined SVG literals), fixed blank tenant name in the eviction toast (`evictionToastTenantName`), added `type="button"` and `aria-label` on icon-only row actions and modal controls, and constrained the eviction modal to `max-h-[92dvh]` with scrollable body and long-text wrapping.
- `src/app/admin-applications/admin-applications.component.html`, `src/app/admin-leases/lease-management.component.html`, `src/app/admin-maintenance/maintenance-management.component.html`, `src/app/admin-announcements/announcement-management.component.html`: added missing `type="button"` attributes, accessible search label, Escape/backdrop dismissal and scroll containment on View Lease modal, and narrow-screen wrapping on expiring-lease rows.
- `src/app/admin-profile/admin-profile.component.html`, `src/app/tenant-profile/tenant-profile.component.html`, `src/app/tenant-payments/tenant-payments.component.html`, `src/app/utility-bill-statement.component.css`: added missing `type="button"` attributes, label `for`/`id` bindings on payment inputs, rotating chevron on tenant bill picker, and long-text wrapping for names, emails, and statement fields.
- `src/app/landing-page/landing-page.component.html`, `src/app/login/login.ts`, `src/app/login/login.html`, `src/app/application-status/application-status.component.ts`, `src/app/application-status/application-status.component.html`, `src/app/activate-account/activate-account.component.html`: replaced `⌂` glyphs with inline SVG icons, added submit loading/disabled states on Login and Application Status forms, and aligned error `role="alert"` on Activate Account.

### Routes checked
- Source-reviewed all public (`/`, `/login`, `/forgot-password`, `/tenant-application`, `/application-status`, `/activate-account`), admin (`/admin`, `/admin/applications`, `/admin/tenants`, `/admin/leases`, `/admin/transfers`, `/admin/billing`, `/admin/maintenance`, `/admin/announcements`, `/admin/reports`, `/admin/settings`, `/admin/profile`), tenant (`/tenant`, `/tenant/billing`, `/tenant/payments`, `/tenant/requests`, `/tenant/announcements`, `/tenant/profile`), and shared (`NotificationBellComponent`, `BillDescriptionComponent`, `UtilityBillStatementComponent`, `CommunityNotificationThreadComponent`) routes/components.

### Browser / viewport verification
- Headless Chrome (CDP) audit against built `dist/finLab1/browser` across all 6 public routes (`/`, `/login`, `/forgot-password`, `/tenant-application`, `/application-status`, `/activate-account`) at `320, 360, 375, 390, 414, 430, 768, 1024, 1366`px (**54 viewport checks**):
  - **0** horizontal overflows (`scrollWidth <= innerWidth`), **0** clipped interactive controls, **0** runtime exceptions, **0** `?` currency/icon placeholders, and verified `<title>` = `Malidom Boarding House Management System`.
- Authenticated `/admin/*` and `/tenant/*` routes were **not** visually browser-tested because route guards require live Firebase Auth and no Firebase Emulator or safe test credentials exist in this workspace.

### Test & build validation
- Focused Angular component tests (`community-notification-thread`, `admin-dashboard`, `tenant-dashboard`, `billing-management`, `tenant-billing`, `notification-bell`, `landing-page`, `login`): **67 SUCCESS, 0 failed**.
- Full Angular suite (`npx ng test --watch=false --browsers=ChromeHeadless`): **157 SUCCESS, 0 failed** (only pre-existing mocked 404 warnings for `/room-front.jpg` and `/room-inside.jpg` and expected mocked Firestore-not-configured console logs).
- Cloud Functions suite (`npm test` from `functions\`): **26 passed, 0 failed**.
- `npx ng build --configuration development`: **passed** (0 errors, 0 warnings).
- `npx ng build --configuration production`: **passed** (0 errors; initial bundle **815.60 kB raw / 215.76 kB estimated transfer**). No budget thresholds in `angular.json` were modified.

### Remaining warnings & unverified workflows
- Existing production build warnings remain unchanged in scope: initial bundle (`815.60 kB` vs `500 kB` warning budget) and 6 component style budgets over `9 kB` warning / under `12 kB` error (`admin-dashboard.css` 12.00 kB, `billing-management.component.css` 11.98 kB, `community-notification-thread.component.ts` 11.90 kB, `landing-page.component.css` 10.88 kB, `tenant-payments.component.css` 9.77 kB, `lease-management.component.css` 9.22 kB).
- Live authenticated Firebase workflows (Auth login, Firestore listeners/rules, Storage uploads, Cloud Functions billing/payment approval/rejection, SMS, and live visual checks of guarded `/admin/*` and `/tenant/*` routes at 320–1366px) were not executed against production Firebase and remain unverified without an emulator or authorized test account.

## GitHub publication preparation (2026-11-29)

- Added ignore rules for generated Cloud Functions output, Firebase debug logs, and local `tmp-*.log` files. Replaced the real tenant name/email in test fixtures with generic values before publishing to the public repository.
- Current full Angular tests: **157 passed**. Cloud Functions tests: **26 passed**. The production build currently **fails** because `admin-billing/billing-management.component.css` is **12.15 kB**, exceeding the configured **12.00 kB error budget**; initial-bundle and other component-style budget warnings also remain. This current result supersedes the earlier passing production-build entry above; no budget thresholds were changed.

## GitHub Pages deployment setup (2026-11-29)

- GitHub Pages was configured to build the repository root with Jekyll. Its latest deployment failed because Jekyll encountered invalid UTF-8 in `files/ui-modernization-progress.md`; the current site URL returned HTTP 404.
- Added `.github/workflows/deploy-pages.yml` to build the Angular production app with the repository subpath base URL, publish `dist/finLab1/browser`, and include an `index.html` fallback for client-side routes.
- The production build initially failed because Admin Billing CSS exceeded its 12.00 kB error budget. Removed redundant mobile declarations without changing billing behavior or the responsive table/card layout; its emitted stylesheet is now 11.93 kB, below the existing error budget.
- Production build with the Pages base URL now passes. Existing warnings remain: initial bundle 815.63 kB versus the 500 kB warning budget and component styles exceeding the 9 kB warning budget. No budgets were raised.
- GitHub Actions deployment run `46168503641` completed successfully. GitHub Pages reports `built` with `build_type: workflow` at `https://bulongkingsly.github.io/IAB1-BKCK-Malidom-Boarding-House/`.
- HTTP verification: the homepage returns 200 with the expected Angular title and repository base path. `/login` returns HTTP 404 with the deployed `404.html` Angular app as its response body (13,642 bytes); JavaScript route rendering and Firebase sign-in were not browser-tested. Add `bulongkingsly.github.io` to Firebase Authentication's authorized domains if sign-in is rejected there.
- The initial run emitted a Node.js 20 action deprecation notice; the workflow was upgraded to current action versions and rerun successfully. Existing dependency deprecation notices (`inflight`, `rimraf`, `glob`, and `punycode`) remain non-blocking.

## GitHub Pages repository rename correction (2026-11-30)

- The GitHub repository was renamed from `IAB1-BKCK-Malidom-Boarding-House` to `Malidom-Boarding-House`, but the Pages workflow still built Angular with the old repository base path. The root document loaded from the renamed Pages URL while all JavaScript and CSS assets requested the old path and returned 404, leaving a white page.
- Updated the workflow to derive Angular's `base-href` from `GITHUB_REPOSITORY`, so future repository renames do not leave asset paths stale. Production build passed with the renamed path, and deployment run `46415669273` completed successfully.
- Verified the deployed root page now renders the landing page and its available-room listing. All referenced initial JS and CSS assets returned HTTP 200. Existing production bundle/component-style budget warnings remain.

## Forgot password page styling fix (2026-12-01)

- The reset page template used the auth page classes and `forgot-password.css` already defined its responsive card, header, form, and button styling, but the standalone `ForgotPassword` component did not reference that stylesheet. Added `styleUrls: ['./forgot-password.css']` to its component metadata.
- Focused test: `npx ng test --watch=false --browsers=ChromeHeadless --include src/app/forgot-password/forgot-password.spec.ts` passed (1 test).
- Production build with `/Malidom-Boarding-House/` base href passed. Existing bundle/style budget warnings remain.
