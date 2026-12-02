# Student Course Management System (SCMS)

A full-stack web application built with React, Express, Node.js, and Supabase PostgreSQL for managing student course enrollments.

## Features

### Authentication
- User registration (Student/Teacher/Admin)
- Secure login with JWT tokens
- Password hashing with bcryptjs
- Protected routes

### Student Features
- Browse available courses
- Search and filter courses by semester
- Enroll in courses
- View enrolled courses on dashboard
- Unenroll from courses
- View grades
- View course meetings, events, exams, and assignment deadlines on a monthly calendar
- Receive in-app notifications for schedules, events, assignment deadlines, and semester fee reminders
- Check in to an open attendance session using the teacher's password
- View attendance history and status
- View per-course grades and semester fee status; submit payment references for admin verification

### Teacher Features
- Create and manage courses
- View enrolled students
- Assign grades
- Manage course capacity
- Set recurring class days, times, and term dates; schedule course events, exams, and assignment deadlines
- Open password-protected attendance sessions for assigned courses
- Review attendance and finalize sessions

### Admin Features
- Create courses, assign them to faculty, and assign students to courses by semester
- Manage all students and teachers
- Review student academic profiles, course enrollments, faculty details, and teacher-course assignments
- View recorded results, course schedules, events, exams, and assignment deadlines
- View system statistics
- Change user roles
- Delete users
- Review attendance session summaries
- Configure semester fees and verify student payment references

### Frontend Workspace
- Public landing page with separate Student, Teacher, and Admin portals
- Login choice between a prefilled development demo account and an existing account
- Responsive navigation with persistent dark/light appearance
- Student course and enrollment overview; teacher course and capacity overview
- Course creation and editing for teachers/admins; course removal for admins
- Live administrator statistics, student/teacher account permissions, and CSV system reports
- Profile editing for date of birth and student-only college/university and URN details, plus sign-out and client session cleanup

The current API does not provide course categories, reviews/ratings, certificates, an academic calendar, or file storage. These are not presented as working controls in the frontend.

## Tech Stack

- **Frontend:** React 18, Vite, Tailwind CSS, Axios, React Router
- **Backend:** Node.js, Express.js, Supabase JavaScript client
- **Authentication:** JWT, bcryptjs
- **Database:** Supabase PostgreSQL

## Project Structure

```
scms-project/
├── server/                    # Node.js/Express Backend
│   ├── config/               # Supabase client configuration
│   ├── supabase/schema.sql   # PostgreSQL tables, triggers, and RPC functions
│   ├── utils/                # Database response mapping
│   ├── controllers/          # Business logic
│   ├── routes/               # API routes
│   ├── middleware/           # Authentication & error handling
│   ├── server.js            # Main server file
│   ├── package.json
│   ├── .env.example
│   └── .env
│
└── client/                    # React Frontend
    ├── src/
    │   ├── components/       # React components
    │   ├── services/         # API services
    │   ├── context/          # React context
    │   ├── pages/            # Page components
    │   ├── styles/           # CSS files
    │   ├── App.jsx
    │   └── main.jsx
    ├── index.html
    ├── package.json
    ├── vite.config.js
    └── .env
```

## Installation & Setup

### Prerequisites

- Node.js v22 or later (https://nodejs.org/)
- A Supabase project
- npm or yarn

### Backend Setup

1. In Supabase, create a project and run `server/supabase/schema.sql` in the SQL Editor. This creates a fresh schema; it does not migrate existing MongoDB data.

After the base schema has been created, run `server/supabase/migrations/attendance.sql` in the SQL Editor to add attendance sessions and records. The migration uses the existing `set_updated_at()` function from the base schema.

Run `server/supabase/migrations/fees.sql` as well to add semester fee schedules and manual payment verification. Admins configure each semester's fee; students submit an external payment reference for an admin to verify. This does not process or collect payments online.

Run `server/supabase/migrations/calendar_events.sql` after the fees migration to add recurring course schedules, events, assignment deadlines, and scheduled in-app notifications. Notifications are shown in the app when their scheduled time arrives; no email service is used.

Run `server/supabase/migrations/profile_details.sql` to add optional date of birth and student college/university and URN fields to existing installations.

Run `server/supabase/migrations/student_semester_assignment.sql` on existing installations to restrict course enrollments to the student's administrator-assigned semester. Admins assign the semester from the student's administration record; students can browse courses and submit fees only for that semester.

2. Navigate to the server directory:
```bash
cd server
```

3. Install dependencies:
```bash
npm install
```

4. Add the Supabase settings from `.env.example` to `server/.env` (keep your existing JWT settings) and set your project values:
```
SUPABASE_URL=https://YOUR_PROJECT_ID.supabase.co
SUPABASE_SERVICE_ROLE_KEY=YOUR_SERVICE_ROLE_KEY
JWT_SECRET=replace_with_a_long_random_secret
JWT_EXPIRE=7d
PORT=5000
NODE_ENV=development
CLIENT_URL=http://localhost:5173
```
Keep `SUPABASE_SERVICE_ROLE_KEY` in the backend `.env` only; never put it in the frontend.

5. Start the backend:
```bash
npm run dev
```

Backend will run on `http://localhost:5000`

### Frontend Setup

1. Navigate to client directory:
```bash
cd client
```

2. Install dependencies:
```bash
npm install
```

3. Create `.env` file:
```
VITE_API_URL=http://localhost:5000/api
```

4. Start the frontend:
```bash
npm run dev
```

Frontend will run on `http://localhost:5173`

## API Endpoints

### Authentication
- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - User login (accepts an optional `role` to verify the selected portal)
- `GET /api/auth/profile` - Get user profile, including date of birth and student-only college/URN details
- `PUT /api/auth/profile` - Update profile and optional date of birth; students may also update college/university and URN
- `GET /api/auth/logout` - Logout

### Courses
- `GET /api/courses` - Get all courses (with filters)
- `GET /api/courses/:id` - Get single course
- `POST /api/courses` - Create course (teacher/admin); admins must assign an active teacher
- `PUT /api/courses/:id` - Update course (teacher/admin); only teachers can change course scheduling
- `DELETE /api/courses/:id` - Delete course (admin)

### Enrollments
- `GET /api/enrollments` - Get user enrollments
- `GET /api/enrollments/my-course-rosters` - Get enrolled student names and statuses for the authenticated teacher's courses (teacher)
- `POST /api/enrollments` - Enroll in course
- `DELETE /api/enrollments/:id` - Unenroll from course
- `PUT /api/enrollments/:id/grade` - Assign grade

### Admin
- `GET /api/admin/students` - Get all students
- `GET /api/admin/teachers` - Get all teachers
- `GET /api/admin/statistics` - Get system statistics
- `GET /api/admin/academic-overview` - Get student profiles, faculty assignments, enrollments, results, events, and deadlines (admin)
- `GET /api/admin/users/:id/details` - Get a student's academic record or a teacher's profile, courses, and rosters (admin)
- `PUT /api/admin/students/:studentId/semester` - Assign an active student to a semester (admin)
- `POST /api/admin/enrollments` - Assign an active student to a course in their assigned semester (admin)
- `PUT /api/admin/teachers/:teacherId/courses/:courseId` - Assign or reassign an active course to a teacher (admin)
- `PUT /api/admin/users/:id/role` - Update user role
- `DELETE /api/admin/users/:id` - Delete user

### Fees
- `GET /api/fees` - Get the fee schedule and payment status for the student's assigned semester
- `POST /api/fees/:semester/payments` - Submit an external payment reference for the assigned semester
- `GET /api/fees/admin/overview` - Get semester fee settings and pending payment references (admin)
- `PUT /api/fees/admin/semesters/:semester` - Set a semester fee (admin)
- `PUT /api/fees/admin/payments/:paymentId/review` - Verify or reject a payment reference (admin)

### Calendar and notifications
- `GET /api/calendar?from=<ISO>&to=<ISO>` - Get the current user's courses, events, assignments, semester fee due dates, and attendance deadlines for a date range of up to 93 days
- `POST /api/calendar/events` - Schedule a course event, exam, or practical (course teacher)
- `POST /api/calendar/assignments` - Set a course assignment deadline (course teacher)
- `GET /api/notifications` - Get notifications that are due for the current user
- `PATCH /api/notifications/:id/read` - Mark a notification as read
- `POST /api/notifications/read-all` - Mark all due notifications as read

### Attendance
- `GET /api/attendance/sessions` - List sessions for the current role
- `POST /api/attendance/sessions` - Open a session for a teacher's course
- `GET /api/attendance/sessions/:id/records` - View the enrolled roster and attendance
- `POST /api/attendance/sessions/:id/check-in` - Student check-in with the attendance password
- `POST /api/attendance/sessions/:id/close` - Close a session and mark non-check-ins absent

## Demo Login

In development, choose a role-specific portal and select **Demo account** to have credentials filled in automatically. Demo accounts are accepted only when the backend has `NODE_ENV=development`. Choose **Existing account** to enter credentials created through registration.

## Running Both Servers

### Terminal 1 - Backend
```bash
npm run dev:server
```

### Terminal 2 - Frontend
```bash
npm run client
```

Run both commands from the project root. The frontend is served at `http://localhost:5173` and the backend at `http://localhost:5000`.

In development, the demo option is available for student, teacher, and admin roles. Attendance, fee, and calendar features require their respective migrations described above; until applied, those APIs will report a database error.

## Troubleshooting

### Supabase Connection Error
- Confirm `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` in `server/.env`
- Ensure `server/supabase/schema.sql` has been run in the Supabase SQL Editor
- Keep the service role key on the server; do not use it as a `VITE_` variable

### Port Already in Use
```bash
# Kill process on port 5000 (Mac/Linux)
lsof -i :5000 | grep LISTEN | awk '{print $2}' | xargs kill -9

# Windows
netstat -ano | findstr :5000
taskkill /PID <PID> /F
```

### CORS Error
- Ensure backend is running on port 5000
- Check `CLIENT_URL` in backend `.env`
- Restart backend server

### Build Issues
```bash
# Clear node_modules and reinstall
rm -rf node_modules package-lock.json
npm install
```

## Deployment

### Backend Deployment (Render/Railway)
1. Push code to GitHub
2. Connect repository to Render/Railway
3. Set environment variables
4. Deploy

### Frontend Deployment (Vercel/Netlify)
1. Push code to GitHub
2. Connect repository to Vercel/Netlify
3. Set `VITE_API_URL` to backend URL
4. Deploy

## Database Schema

The SQL schema, foreign keys, profile triggers, enrollment count trigger, and transactional enrollment function are defined in [`server/supabase/schema.sql`](server/supabase/schema.sql).

## Features Roadmap

- [ ] Email notifications
- [ ] Course prerequisites
- [ ] Student transcript generation
- [ ] Real-time notifications with WebSockets
- [ ] Course categories
- [ ] Course ratings and reviews
- [ ] Course completion certificates
- [ ] Academic calendar
- [ ] Secure file uploads for profiles and course materials
- [ ] Payment integration
- [ ] Advanced scheduling system

## Contributing

This is a training project. Feel free to fork and improve!

## License

ISC

## Author

Harmanpreet Singh (URN: 2435005)
GNDEC - B.Tech CSE 4th Semester

## Support

For issues or questions, please create an issue in the repository.

---

Happy coding! 🚀
