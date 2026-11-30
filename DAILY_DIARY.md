# SCMS Training Daily Diary

**Student Name:** Harmanpreet Singh  
**Department:** Computer Science & Engineering (B.Tech CSE)  
**Institution:** Guru Nanak Dev Engineering College (GNDEC), Ludhiana  
**Training Period:** 22 June 2026 – 21 July 2026  
**Diary Entries:** 22 documented workdays  
**Project:** Student Course Management System (SCMS)

## Training Overview

During this training, I worked on extending a full-stack Student Course Management System (SCMS). The system supports student, teacher, and administrator roles. My work focused on improving login usability, course and fee workflows, scheduling, calendars, notifications, administrator oversight, and user profiles.

The project uses React 18, Vite, Tailwind CSS, and React Router for the client; Node.js and Express for the API; and Supabase PostgreSQL for data storage. Authentication uses JWTs and bcryptjs, and the client communicates with the API through Axios.

## Weekly Schedule

| Period | Dates | Focus |
|---|---|---|
| Week 1 | 22–26 June 2026 | Project orientation, roles and authentication, login usability, and course results and fees |
| Week 2 | 29 June–3 July 2026 | Fee verification and database work, recurring schedules, and course events |
| Week 3 | 6–10 July 2026 | Assignment deadlines, calendar views and filters, and in-app notifications |
| Week 4 | 13–17 July 2026 | Administrator oversight, course allocation, user details, and profile updates |
| Final review | 20–21 July 2026 | Integration checks, documentation, and final review |

## Detailed Daily Log

### Week 1: Project Orientation, Authentication, and Course Workflows

#### Day 1 — Monday, 22 June 2026
**Focus:** Project orientation and SCMS structure

- Reviewed the SCMS user roles and the existing student, teacher, and administrator workflows.
- Traced how the React client communicates with the Express API and Supabase database.
- Identified the course, enrollment, and profile areas related to the requested improvements.

**Learning:** Understanding the existing role and data flows helps add features without duplicating existing functionality.

#### Day 2 — Tuesday, 23 June 2026
**Focus:** Authentication and role-based access

- Reviewed how the application authenticates users and protects role-specific pages.
- Followed the use of JWT authentication and bcrypt password hashing in the application.
- Documented how administrator access is managed through account roles.

**Learning:** Role checks need to be enforced by both the interface and the API.

#### Day 3 — Wednesday, 24 June 2026
**Focus:** Account access and password support

- Reviewed the administrator account workflow and the existing login experience.
- Confirmed that passwords are stored as hashes and cannot be retrieved as readable text.
- Documented that a password reset must be handled through the administrator because a self-service reset flow was not present.

**Learning:** Password recovery must reset credentials securely rather than attempt to reveal a stored password.

#### Day 4 — Thursday, 25 June 2026
**Focus:** Login password visibility

- Added a show/hide control to the login password field.
- Used an accessible button and visibility icons so users can check their entry before signing in.
- Built the client to confirm the login change compiled successfully.

**Learning:** Small accessibility and usability improvements can reduce avoidable sign-in errors.

#### Day 5 — Friday, 26 June 2026
**Focus:** Course results and fee requirements

- Reviewed how students already view grades for their enrolled courses.
- Avoided adding a duplicate results control where the existing course view already provided the information.
- Planned a semester-fee workflow that would show students the fee status and let administrators review payment references.

**Learning:** Checking existing screens first prevents redundant features and inconsistent user experiences.

### Week 2: Fees, Database Work, and Course Scheduling

#### Day 6 — Monday, 29 June 2026
**Focus:** Semester fee configuration

- Added administrator controls to configure a fee amount for a semester.
- Included a due date and time so reminders could be scheduled.
- Kept fee configuration under administrator permissions.

**Learning:** Fee amounts and deadlines should be configured centrally and consistently for each semester.

#### Day 7 — Tuesday, 30 June 2026
**Focus:** Student payment-reference workflow

- Added a student flow to view fee information and submit an external payment reference.
- Added administrator actions to verify or reject a submitted reference.
- Made clear that the application records and reviews references but does not process payments.

**Learning:** Payment status tracking should not imply that the application collects money when it does not.

#### Day 8 — Wednesday, 1 July 2026
**Focus:** Fee status and persistence

- Connected the fee screens to the API and persisted semester fee and payment-review data.
- Added statuses for pending, paid, and rejected references.
- Updated the setup documentation with the required database migration.

**Learning:** UI status changes need corresponding database state and documented deployment steps.

#### Day 9 — Thursday, 2 July 2026
**Focus:** Recurring course schedules

- Added weekly class days, class times, and term start/end dates to course scheduling.
- Validated that a schedule includes the required dates and times.
- Prepared recurring schedule data for use in calendar views.

**Learning:** Recurring class meetings need both a weekly pattern and a bounded academic term.

#### Day 10 — Friday, 3 July 2026
**Focus:** Course events and exams

- Added teacher-managed course events, including exam and practical-exam event types.
- Stored event titles, descriptions, start times, and end times by course.
- Restricted event creation to the teacher responsible for the course.

**Learning:** Course ownership rules should apply to scheduling actions as well as course data.

### Week 3: Assignments, Calendar, and Notifications

#### Day 11 — Monday, 6 July 2026
**Focus:** Assignment deadlines

- Added teacher-created assignment deadlines for individual courses.
- Stored assignment titles, descriptions, and due times.
- Limited student visibility to courses in which they are enrolled.

**Learning:** An assignment deadline is most useful when it is associated with the relevant course and visible to its students.

#### Day 12 — Tuesday, 7 July 2026
**Focus:** Monthly calendar

- Built a calendar view that brings together recurring course meetings, events, exams, and assignment deadlines.
- Added controls for moving between calendar months.
- Displayed the relevant date and time for each scheduled item.

**Learning:** A shared calendar makes it easier to understand academic commitments across different courses.

#### Day 13 — Wednesday, 8 July 2026
**Focus:** Course-specific calendar filter

- Added a course selector to filter calendar items to a particular course.
- Applied the filter to class meetings, events, and assignment deadlines.
- Included loading and empty states when course data or matching items were unavailable.

**Learning:** Filters should provide clear feedback when data is still loading or when no items match.

#### Day 14 — Thursday, 9 July 2026
**Focus:** Calendar interaction refinements

- Investigated why the calendar course selector and scheduling controls were not consistently interactive.
- Adjusted the calendar layout and control behavior so users could select courses and open the relevant actions.
- Rechecked the calendar with and without course data.

**Learning:** A visible control is not useful unless it remains reachable and responsive in the actual page layout.

#### Day 15 — Friday, 10 July 2026
**Focus:** In-app notifications

- Added student notifications for published course schedules, events, and assignment deadlines.
- Scheduled event and assignment reminders for publication, 24 hours before, and at the scheduled time when applicable.
- Kept notification delivery in-app rather than introducing an external email or push service.

**Learning:** Notifications need clear timing rules and should match the delivery channels the application actually supports.

### Week 4: Administrator Oversight, Allocations, and Profiles

#### Day 16 — Monday, 13 July 2026
**Focus:** Administrator academic overview

- Added an administrator view of student and faculty accounts, course allocations, and teaching assignments.
- Included access to academic results and scheduled course activity for administrative review.
- Kept the overview read-only for scheduling actions reserved for teachers.

**Learning:** Administrative visibility and permission to change academic schedules are separate responsibilities.

#### Day 17 — Tuesday, 14 July 2026
**Focus:** Course creation and allocation permissions

- Updated administrator course management so administrators can create courses and assign them to teachers.
- Added student course allocation by semester.
- Kept recurring schedules, events, exams, and assignment scheduling under teacher control.

**Learning:** Clear role boundaries help prevent conflicting ownership of academic information.

#### Day 18 — Wednesday, 15 July 2026
**Focus:** Student and teacher detail pages

- Added administrator detail pages opened from student and teacher names.
- Displayed the relevant profile, course, and academic information for each account type.
- Added controls for assigning an existing course to a student or teacher without changing the course-creation flow.

**Learning:** Dedicated detail pages make administrative records easier to review and update in context.

#### Day 19 — Thursday, 16 July 2026
**Focus:** Profile information

- Replaced the profile-picture URL option with an optional date-of-birth field.
- Added college or university information and a student-only identification field.
- Updated profile display and API handling to keep student-only fields limited to student accounts.

**Learning:** Profile forms should collect only relevant information and apply role-specific fields consistently.

#### Day 20 — Friday, 17 July 2026
**Focus:** Database migrations and integration

- Updated the base database schema and added migrations for the new fee, calendar, notification, and profile data.
- Resolved a missing-table schema-cache issue by applying the required course-events database migration.
- Updated the setup documentation with the migration order for existing installations.

**Learning:** Application changes that add database tables or columns require matching migrations and clear deployment instructions.

### Final Review

#### Day 21 — Monday, 20 July 2026
**Focus:** Build and API checks

- Ran the frontend production build after the SCMS feature updates.
- Ran Node.js syntax checks on the related backend controllers and routes.
- Reviewed role restrictions for administrator course management and teacher scheduling.

**Learning:** Targeted build and syntax checks catch integration mistakes before final review.

#### Day 22 — Tuesday, 21 July 2026
**Focus:** Documentation and project review

- Reviewed the student, teacher, and administrator workflows across courses, fees, calendar, notifications, and profiles.
- Checked that the README describes the required Supabase migrations and supported application behavior.
- Summarized the completed feature work and remaining database verification needs.

**Learning:** A final workflow review and accurate setup notes are important parts of delivering a full-stack project.

## Project Summary

The SCMS application supports students, teachers, and administrators in managing courses and academic activity.

**Key areas improved during training:**
- Login password visibility and role-based account workflows.
- Existing per-course result display and semester fee tracking with administrator review of payment references.
- Administrator course creation, teacher assignment, and semester-based student allocation.
- Teacher-managed recurring course schedules, events, exams, and assignment deadlines.
- Monthly calendar with a course-specific filter.
- Scheduled in-app notifications for academic events and fee reminders.
- Administrator views for student and faculty details, academic records, and course assignments.
- Profile editing with optional date of birth and student-specific profile details.

**Technologies used:** React 18, Vite, Tailwind CSS, React Router, Axios, Node.js, Express, Supabase PostgreSQL, JWT, and bcryptjs.

## Conclusion

The training period from 22 June to 21 July 2026 provided practical experience extending a full-stack student course management system. The work covered role-aware authentication, course and fee workflows, scheduling, calendars, notifications, administrator tools, profile updates, database migrations, and integration checks.
