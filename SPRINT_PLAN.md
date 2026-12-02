# StudyHub MVP Sprint Plan

## 1. Delivery objectives

- Deliver the complete MVP journey: register → sign in → create/add a course → upload or add a resource → organise → search → open → save.
- Complete all P0 backlog items before pilot release.
- Complete P1 items where feasible without blocking core validation.
- Enforce private ownership for accounts, courses, resources, and uploaded files.
- Deliver a tested pilot deployment on Vercel with Supabase Auth, PostgreSQL, and private Storage.

The implementation is organised into **two equal sprints of three weeks each**.

## 2. Current implementation baseline

The repository already contains:

- Next.js dashboard and responsive interface
- Supabase Auth integration
- Course and resource database migrations
- Private Storage migration
- Course, resource, and upload API routes
- Signed upload and download flows
- CCMAS curriculum catalogue
- Basic search, filters, tags, and saved resources

The remaining work should close feature gaps, add test coverage, verify security, and prepare the pilot.

## 3. Sprint distribution

| Sprint | Duration | Share | Primary outcome |
|---|---|---|---|
| Sprint 1 | 3 weeks | 50% | Functional, secured core MVP |
| Sprint 2 | 3 weeks | 50% | Integrated, tested, and pilot-ready MVP |

## 4. Sprint 1 — Core MVP implementation

**Duration:** 3 weeks
**Epics:** EP-01, EP-02, EP-03, EP-04, EP-07

### Goals

- Establish the clean database and deployment baseline.
- Complete authentication and profile flows.
- Deliver the dashboard and course management.
- Deliver links and private file resources.
- Establish responsive core screens.

### Week 1 — Foundations and account access

| Work package | Priority | Acceptance outcome |
|---|---|---|
| Apply and verify migrations | P0 | Clean database setup, constraints, RLS, and private bucket |
| Configure environments | P0 | Local and pilot environment variables are documented |
| Test registration and sign-in | P0 | Valid accounts work; invalid and duplicate inputs fail safely |
| Implement session and sign-out | P0 | Sessions terminate and protected data remains inaccessible |
| Implement password recovery | P1 | Reset email, callback, and password update work |
| Implement profile updates | P1 | Valid profile changes persist |

### Week 2 — Dashboard and course management

| Work package | Priority | Acceptance outcome |
|---|---|---|
| Dashboard layout and empty states | P0 | Authenticated and unauthenticated states are clear |
| Personal course list | P0 | Students see only owner-scoped courses |
| Curriculum course addition | P0 | Catalogue courses can be added once per student |
| Custom course creation | P0 | Title and code create a persistent course |
| Course detail and navigation | P0 | Resources appear only for the selected course |
| Course edit/delete | P1 | Course changes persist; deletion is blocked while resources remain attached |
| Mobile and desktop navigation | P0 | Core screens remain usable across target layouts |

### Week 3 — Resource management

| Work package | Priority | Acceptance outcome |
|---|---|---|
| External resource links | P0 | HTTP/HTTPS links validate and persist with course metadata |
| PDF, DOCX, PPTX, and TXT upload | P0 | Supported files upload successfully |
| Signed upload preparation | P0 | Browser receives a short-lived, owner-scoped upload URL |
| Upload completion | P0 | Storage object and PostgreSQL metadata are reconciled |
| Private download | P0 | Authorised students receive short-lived signed URLs |
| Resource edit/delete | P1 | Metadata updates; deletion applies retention behavior |
| File and ownership validation | P0 | Invalid types, oversized files, and cross-owner access fail |

### Sprint 1 definition of done

- A student can register, sign in, create/add a course, and sign out.
- A student can add a link or upload a supported file.
- Uploaded files remain private and owner-scoped.
- A student cannot access another student's course or resource.
- Unsupported files and files above 25 MB are rejected.
- The core responsive interface is working.
- Unit and integration tests cover the critical happy paths and major failures.

### Sprint 1 exit evidence

- Core-feature demo
- Migration verification record
- Authentication, course, and resource test cases
- Cross-owner security test results
- Sprint defect and P1 backlog

## 5. Sprint 2 — Organisation, quality, and pilot

**Duration:** 3 weeks
**Epics:** EP-05, EP-06, EP-08

### Goals

- Complete search, tags, and saved resources.
- Complete responsive and usability refinement.
- Run integration, security, accessibility, and pilot testing.
- Deploy a production-like pilot candidate.
- Deliver the pilot evaluation and final backlog.

### Week 1 — Search and organisation

| Work package | Priority | Acceptance outcome |
|---|---|---|
| Search by title | P0 | Matching personal resources are returned |
| Search by course name | P0 | Course results remain owner-scoped |
| Topic and keyword search | P0 | Title, course, and tag metadata are searchable |
| Resource-type filter | P1 | Selected type is displayed |
| Tag assignment and tag filter | P1 | Tags persist and filter resources correctly |
| Save/unsave resource | P0 | Saved status persists without deleting the source |
| Saved-resource view | P1 | Saved items are visible after logout/login |
| Empty results | P0 | Clear and actionable empty state is displayed |
| Dashboard recent resources | P1 | Latest personal resources appear correctly |

### Week 2 — Quality and pilot candidate

| Work package | Priority | Acceptance outcome |
|---|---|---|
| End-to-end core journey testing | P0 | Register through save/open completes successfully |
| API validation testing | P0 | Invalid payloads return safe, consistent errors |
| Cross-account security testing | P0 | Courses, resources, downloads, and uploads remain isolated |
| Storage security testing | P0 | MIME, size, path, and deletion checks pass |
| Responsive browser testing | P0 | Mobile, tablet, and desktop core flows work |
| Accessibility review | P1 | Forms, dialogs, navigation, and status feedback are usable |
| Build and lint verification | P0 | Application builds and passes repository checks |
| Pilot deployment | P0 | Clean migration and environment setup work on Vercel |
| Backup and recovery verification | P1 | Restore process is documented and tested |

### Week 3 — Pilot and handover

| Work package | Priority | Acceptance outcome |
|---|---|---|
| Recruit pilot participants | P0 | Representative undergraduate users are available |
| Run usability task script | P0 | Core journey task success is measured |
| Record usability feedback | P0 | Friction and participant comments are prioritised |
| Fix pilot blockers | P0 | Critical/high-impact defects are resolved |
| Re-run core acceptance tests | P0 | Critical tests pass after fixes |
| Prioritise next backlog | P1 | Findings drive a documented improvement backlog |
| Technical handover | P0 | Setup, architecture, tests, and deployment are documented |

### Pilot task script

1. Register and confirm an account.
2. Sign in to the dashboard.
3. Add or create a course.
4. Upload one supported document.
5. Add one external resource link.
6. Assign tags to the resources.
7. Search for each resource.
8. Open or download the resources.
9. Save and unsave a resource.
10. Sign out and sign back in.

### Sprint 2 definition of done

- All P0 stories pass.
- Search, tags, saved resources, and responsive flows work.
- No unresolved critical or high-severity defect remains.
- Cross-user access attempts fail.
- Build, lint, migration, deployment, and core acceptance tests pass.
- A pilot group completes the main journey.
- Pilot findings and the next backlog are documented.

### Sprint 2 exit evidence

- Pilot deployment
- Test and security reports
- Usability/task-completion report
- Defect and improvement backlog
- README, architecture, deployment, and handover package

## 6. Backlog sequencing

### P0 sequence

1. Supabase setup, migrations, RLS, and private Storage
2. Registration, sign-in, session, recovery, and sign-out
3. Dashboard and personal course management
4. External and uploaded resources
5. Ownership and private-storage enforcement
6. Search and saved resources
7. Responsive core flows
8. Integration, security, and pilot testing

### P1 sequence

- Profile updates
- Password recovery
- Course editing/deletion with retention policy
- Resource editing/deletion
- Resource-type and tag filtering
- Recent and saved dashboard views
- Pagination if pilot usage requires it
- Backup verification and accessibility polish

### Deferred P2/P3 backlog

- Offline access
- AI explanations and examination generation
- Live lectures
- Discussion forums
- Advanced analytics
- Paid subscriptions
- Institutional integrations

## 7. Definition of done for the MVP

The MVP is ready for pilot release when:

- All P0 backlog items are implemented.
- Students can register and authenticate.
- Students can create and manage private course folders.
- Students can upload supported materials and save external links.
- Students can search, open/download, and save resources.
- Core functions work on smartphones and computers.
- Access-control and upload-security tests pass.
- No critical or high-severity defects remain unresolved.
- Core user acceptance tests pass.
- A pilot group can complete the complete resource-management journey.

## 8. Minimum test coverage

| Area | Required cases |
|---|---|
| Authentication | Register, duplicate, sign in, invalid credentials, reset, sign out |
| Courses | Add/create, list, edit/delete, cross-owner denial |
| Resources | Link create/edit/delete, file upload/download/delete |
| Storage | Supported/unsupported MIME, 25 MB limit, missing object, cross-owner denial |
| Search | Title, course, tag, kind, saved, combined filters, empty result |
| Responsive | Mobile, tablet, and desktop navigation and resource actions |

## 9. Open decisions

Before or during Sprint 1, confirm:

- Storage quota per student
- Whether course deletion should remain blocked until resources are removed, or support moving resources
- Whether basic reporting/removal procedures belong in the pilot
- Minimum supported browser/device matrix
- Pilot participant count and recruitment method
- Production backup schedule and restoration owner

## 10. Sprint ceremonies

- Sprint planning: at the start of each three-week sprint
- Weekly progress and backlog review
- Daily implementation check: 15 minutes
- Sprint review: working, demonstrated increment
- Sprint retrospective: 30–45 minutes
- Security/quality checkpoints: at the end of Weeks 3 and 5
- Pilot review: Week 6
