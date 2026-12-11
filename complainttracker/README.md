# Complaint Management System

A full-stack complaint tracking system with real-time updates, automatic prioritization, and separate user and management interfaces.

## Features

### User Interface
- ✅ User registration and authentication
- ✅ Submit complaints with title, description, category, and priority
- ✅ Upload attachments (images, PDFs, documents)
- ✅ View complaint status (Pending, In Progress, Resolved)
- ✅ Real-time notifications
- ✅ Track complaint history and updates
- ✅ Filter and search complaints

### Management Interface
- ✅ Dashboard with analytics and statistics
- ✅ View all complaints in real-time
- ✅ Filter by category, priority, status, and date
- ✅ Update complaint status
- ✅ Assign complaints to staff members
- ✅ Add comments and resolutions
- ✅ Update priority levels
- ✅ View activity logs for each complaint
- ✅ Analytics dashboard with charts

### System Features
- ✅ **Automatic Prioritization**: Keywords like "urgent", "not working", "failure", "critical" automatically set priority to High or Critical
- ✅ **Real-time Updates**: Socket.io for instant notifications
- ✅ **Unique Complaint IDs**: Format: CMP-2024-00001
- ✅ **Role-based Access**: Admin, Staff, and User roles
- ✅ **Activity Logging**: Complete history of all actions
- ✅ **File Attachments**: Support for images, PDFs, and documents (max 5MB each)
- ✅ **Responsive Design**: Works on desktop and mobile

## Tech Stack

**Frontend:**
- React 19
- React Router v7
- Tailwind CSS v4
- Socket.io Client
- Axios
- React Hot Toast
- Recharts (analytics)
- Lucide React (icons)
- date-fns

**Backend:**
- Node.js + Express
- Socket.io (real-time)
- lowdb (JSON database)
- JWT authentication
- bcryptjs (password hashing)
- Multer (file uploads)

## Installation

### Prerequisites
- Node.js 18+ installed
- npm or yarn

### Setup Instructions

1. **Clone or extract the project**
```bash
cd complainttracker
```

2. **Install backend dependencies**
```bash
npm install
```

3. **Install frontend dependencies**
```bash
cd client
npm install
cd ..
```

4. **Start the backend server**
```bash
npm start
```
Server will run on http://localhost:5000

5. **Start the frontend (in a new terminal)**
```bash
cd client
npm start
```
Frontend will run on http://localhost:3000

## Default Accounts

The system comes with pre-configured accounts:

| Role | Email | Password |
|------|-------|----------|
| Admin | admin@cms.com | admin123 |
| Staff | staff@cms.com | staff123 |

**Note:** Regular users can register through the registration page.

## Usage

### For Users:
1. Register a new account or login
2. Click "Submit Complaint" to create a new complaint
3. Fill in the details (title, description, category, priority)
4. Optionally attach files
5. Submit and track your complaint status
6. Receive real-time notifications on updates

### For Management (Admin/Staff):
1. Login with admin or staff credentials
2. View the management dashboard with statistics
3. Click on any complaint to view details
4. Update status, priority, or assign to staff
5. Add comments or resolution notes
6. View analytics and reports (Admin only)

## Auto-Prioritization

The system automatically detects urgent keywords in complaint titles and descriptions:

**Critical Keywords:**
- critical, emergency, system down, complete failure, data loss, security breach, hacked, breach, outage, total failure, cannot access, locked out, production down

**High Keywords:**
- urgent, not working, failure, broken, error, crash, failed, issue, problem, bug, down, unavailable, cannot, can't, unable, stopped working, not responding, asap, immediately, serious

When detected, the system automatically sets the priority to High or Critical and notifies management immediately.

## API Endpoints

### Authentication
- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - Login
- `GET /api/auth/me` - Get current user
- `PUT /api/auth/change-password` - Change password

### Complaints
- `POST /api/complaints` - Submit complaint
- `GET /api/complaints` - List complaints (with filters)
- `GET /api/complaints/:id` - Get complaint details
- `PATCH /api/complaints/:id/status` - Update status (staff/admin)
- `PATCH /api/complaints/:id/priority` - Update priority (staff/admin)
- `PATCH /api/complaints/:id/assign` - Assign complaint (admin)
- `POST /api/complaints/:id/comments` - Add comment

### Users
- `GET /api/users` - List all users (staff/admin)
- `GET /api/users/staff` - List staff members (admin)
- `GET /api/users/notifications` - Get notifications
- `PATCH /api/users/notifications/:id/read` - Mark notification as read

### Analytics
- `GET /api/analytics/summary` - Dashboard statistics (staff/admin)

## Database Schema

The system uses lowdb (JSON-based) with the following collections:

### users
- id, uuid, name, email, password (hashed), role, created_at, updated_at

### complaints
- id, complaint_id, title, description, category, priority, status, user_id, assigned_to, auto_prioritized, created_at, updated_at, resolved_at

### attachments
- id, complaint_id, filename, original_name, mimetype, size, uploaded_at

### complaint_logs
- id, complaint_id, user_id, action, comment, old_value, new_value, created_at

### notifications
- id, user_id, complaint_id, message, type, is_read, created_at

## File Structure

```
complainttracker/
├── server/
│   ├── db/
│   │   ├── database.js          # Database initialization
│   │   └── db.json              # JSON database file
│   ├── middleware/
│   │   ├── auth.js              # JWT authentication
│   │   └── upload.js            # File upload handling
│   ├── routes/
│   │   ├── auth.js              # Authentication routes
│   │   ├── complaints.js        # Complaint management
│   │   ├── users.js             # User management
│   │   └── analytics.js         # Analytics endpoints
│   ├── utils/
│   │   ├── priorityDetector.js  # Auto-prioritization logic
│   │   └── notifications.js     # Notification helpers
│   ├── uploads/                 # Uploaded files directory
│   └── index.js                 # Express server
├── client/
│   ├── src/
│   │   ├── api/
│   │   │   ├── axios.js         # API client
│   │   │   └── socket.js        # Socket.io client
│   │   ├── components/
│   │   │   ├── common/          # Reusable components
│   │   │   └── layout/          # Layout components
│   │   ├── context/
│   │   │   ├── AuthContext.js   # Authentication state
│   │   │   └── NotificationContext.js
│   │   ├── pages/
│   │   │   ├── auth/            # Login, Register
│   │   │   ├── user/            # User dashboard, Submit
│   │   │   ├── management/      # Management pages
│   │   │   ├── ComplaintDetail.js
│   │   │   └── Profile.js
│   │   ├── App.js               # Main app component
│   │   ├── index.js             # React entry point
│   │   └── index.css            # Tailwind styles
│   └── public/
├── package.json
└── README.md
```

## Features Breakdown

### Automatic Prioritization
- Scans complaint title and description for urgent keywords
- Automatically sets priority to High or Critical
- Highlights auto-prioritized complaints
- Shows matched keyword to management

### Real-time Updates
- Socket.io connection for instant updates
- New complaints appear immediately in management dashboard
- Status changes notify users instantly
- Live notification badges

### Role-based Access Control
- **User**: Submit and view own complaints
- **Staff**: View all complaints, update status, add comments
- **Admin**: All staff permissions + assign complaints, view analytics

### Analytics Dashboard (Admin Only)
- Total, pending, in-progress, and resolved counts
- Complaints by category and priority (charts)
- Average resolution time
- Last 7 days trend
- Top assignees

## Security Features

- JWT-based authentication
- Password hashing with bcryptjs
- Role-based authorization
- Input validation
- File type and size restrictions
- CORS configuration
- SQL injection prevention (using lowdb)

## Troubleshooting

### Port already in use
If port 5000 or 3000 is already in use:
- Backend: Set `PORT` environment variable
- Frontend: Create `.env` file with `PORT=3001`

### Database not initializing
- Delete `server/db/db.json` and restart the server
- Default accounts will be recreated

### Socket.io connection issues
- Check that both frontend and backend are running
- Verify CORS settings in `server/index.js`
- Check browser console for connection errors

## Future Enhancements

- Email/SMS notifications
- Export complaints to PDF/CSV
- Advanced search with filters
- Complaint templates
- SLA tracking
- Multi-language support
- Dark mode
- Mobile app

## License

MIT License - feel free to use this project for learning or commercial purposes.

## Support

For issues or questions, please create an issue in the repository or contact the development team.

---

**Built with ❤️ using React, Node.js, and Socket.io**
