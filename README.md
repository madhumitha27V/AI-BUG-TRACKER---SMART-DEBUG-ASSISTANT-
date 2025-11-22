# AI Bug Tracker - Smart Debug Assistant

A sophisticated web application that uses AI to analyze error logs, providing intelligent insights, root cause analysis, and actionable solutions. Built with React.js frontend and Node.js backend, featuring advanced security measures, duplicate detection, and smart caching.

## 🚀 Features

### Core Functionality
- **AI-Powered Analysis**: Uses OpenAI GPT-4 to provide intelligent log analysis
- **Sensitive Data Redaction**: Automatically detects and redacts sensitive information
- **Duplicate Detection**: SHA-256 hashing to identify duplicate logs
- **Smart Caching**: Reuses AI responses for similar logs to improve efficiency
- **Real-time Dashboard**: Monitor upload history, severity distribution, and system stats

### Security Features
- **Data Sanitization**: Removes file paths, IPs, usernames, API keys, URLs, timestamps
- **Input Validation**: Comprehensive file type and size validation
- **Rate Limiting**: Protection against abuse
- **Secure Storage**: API keys stored securely in environment variables

### User Experience
- **Drag & Drop Upload**: Intuitive file upload interface
- **Responsive Design**: Works seamlessly on desktop and mobile
- **Real-time Notifications**: Toast notifications for user feedback
- **Export Functionality**: Export analysis results in JSON/CSV formats

## 🏗️ Architecture

```
intelligent-log-analyzer/
├── backend/                 # Node.js Express server
│   ├── src/
│   │   ├── controllers/     # API route handlers
│   │   ├── services/        # Business logic layer
│   │   ├── models/          # Database models
│   │   ├── utils/           # Utility functions
│   │   └── server.js        # Express server entry point
│   ├── uploads/             # Uploaded files storage
│   ├── database/            # SQLite database files
│   └── package.json
├── frontend/                # React.js application
│   ├── src/
│   │   ├── components/      # Reusable UI components
│   │   ├── pages/           # Application pages
│   │   ├── services/        # API communication
│   │   ├── utils/           # Helper functions
│   │   └── main.jsx         # React entry point
│   ├── public/              # Static assets
│   └── package.json
└── README.md
```

## 🛠️ Tech Stack

### Frontend
- **React 18** - Modern React with hooks
- **Vite** - Fast build tool and dev server
- **Tailwind CSS** - Utility-first styling
- **React Router** - Client-side routing
- **Heroicons** - Beautiful SVG icons
- **Axios** - HTTP client for API calls
- **React Hot Toast** - Notification system
- **React Dropzone** - File upload with drag & drop

### Backend
- **Node.js** - JavaScript runtime
- **Express.js** - Web application framework
- **SQLite** - Lightweight database
- **Multer** - File upload middleware
- **OpenAI API** - AI-powered log analysis
- **Helmet** - Security headers
- **Rate Limiting** - Request throttling
- **Joi** - Input validation

## 📋 Prerequisites

Before you begin, ensure you have the following installed:
- **Node.js** (version 16.x or higher)
- **npm** or **yarn** package manager
- **OpenAI API Key** (get one at [platform.openai.com](https://platform.openai.com/api-keys))

## ⚡ Quick Start

### 1. Clone the Repository
```bash
git clone https://github.com/madhumitha27V/AI-BUG-TRACKER---SMART-DEBUG-ASSISTANT-.git
cd AI-BUG-TRACKER---SMART-DEBUG-ASSISTANT-
```

### 2. Backend Setup
```bash
# Navigate to backend directory
cd backend

# Install dependencies
npm install

# Copy environment template
cp .env.example .env

# Edit .env file with your settings
# At minimum, add your OpenAI API key:
# OPENAI_API_KEY=your_openai_api_key_here
```

### 3. Frontend Setup
```bash
# Navigate to frontend directory (from project root)
cd frontend

# Install dependencies
npm install
```

### 4. Initialize Database
```bash
# From backend directory
npm run init-db
```

### 5. Start the Application

**Terminal 1 - Backend:**
```bash
cd backend
npm run dev
```

**Terminal 2 - Frontend:**
```bash
cd frontend
npm run dev
```

### 6. Access the Application
- **Frontend**: http://localhost:3000
- **Backend API**: http://localhost:5000
- **Health Check**: http://localhost:5000/api/health

## 🔧 Configuration

### Environment Variables (.env)
```bash
# Server Configuration
NODE_ENV=development
PORT=5000

# OpenAI Configuration
OPENAI_API_KEY=your_openai_api_key_here

# Database Configuration
DATABASE_PATH=./database/logs.db

# Security Configuration
JWT_SECRET=your_jwt_secret_here
RATE_LIMIT_WINDOW_MS=900000    # 15 minutes
RATE_LIMIT_MAX_REQUESTS=100    # Max requests per window

# File Upload Configuration
MAX_FILE_SIZE=5242880          # 5MB in bytes
UPLOAD_DIR=./uploads
```

## 📖 API Documentation

### Core Endpoints

#### Upload Log File
```http
POST /api/logs/upload
Content-Type: multipart/form-data

Body:
- logFile: File (required) - Log file to upload
- description: String (optional) - Description of the issue
- environment: String (optional) - Environment type
- tags: String (optional) - Comma-separated tags
```

#### Get All Logs
```http
GET /api/logs?page=1&limit=20
```

#### Get Log Details
```http
GET /api/logs/:id
```

#### Reanalyze Log
```http
POST /api/logs/:id/reanalyze
```

#### Delete Log
```http
DELETE /api/logs/:id
```

#### Dashboard Statistics
```http
GET /api/logs/dashboard/stats
```

#### Search Logs
```http
GET /api/logs/search?q=keyword&severity=High&page=1&limit=20
```

#### Export Logs
```http
GET /api/logs/export/json
GET /api/logs/export/csv
```

### Response Format

**Success Response:**
```json
{
  "success": true,
  "data": {
    // Response data
  },
  "message": "Operation completed successfully"
}
```

**Error Response:**
```json
{
  "success": false,
  "error": "Error message describing what went wrong"
}
```

## 🛡️ Security Features

### Sensitive Data Redaction
The application automatically redacts the following sensitive information:
- **File Paths**: Windows and Unix paths
- **IP Addresses**: IPv4 and IPv6 addresses
- **Email Addresses**: User email addresses
- **API Keys**: Various API key patterns
- **URLs**: HTTP/HTTPS URLs
- **Timestamps**: Various timestamp formats
- **Database Connections**: Connection strings
- **Session IDs**: Session identifiers

### Input Validation
- File type validation (.log, .txt, .json)
- File size limits (5MB default)
- Content sanitization
- Request rate limiting

## 🎯 Usage Examples

### 1. Basic Log Upload
1. Navigate to the Upload page
2. Drag and drop your log file or click to browse
3. Optionally add description, environment, and tags
4. Click "Upload & Analyze"
5. View the AI analysis results

### 2. Viewing Analysis Results
- **Issue Type**: Category of the problem
- **Root Cause**: Detailed explanation of what caused the issue
- **Suggested Fix**: Step-by-step solution
- **Severity Rating**: Critical, High, Medium, or Low
- **Affected Components**: System components involved
- **Next Steps**: Immediate actions to take
- **Prevention Tips**: How to prevent similar issues

### 3. Dashboard Monitoring
- View total logs uploaded
- Monitor analysis completion rate
- Track critical issues requiring attention
- Check AI cache efficiency

## 📊 Database Schema

### Tables
- **logs**: Stores uploaded log files and metadata
- **analysis_results**: AI analysis results for each log
- **ai_cache**: Caches AI responses for similar content
- **duplicate_logs**: Tracks duplicate file detection

## 🔧 Development

### Project Scripts

**Backend:**
```bash
npm run dev        # Start development server with nodemon
npm start          # Start production server
npm run init-db    # Initialize database tables
```

**Frontend:**
```bash
npm run dev        # Start development server with Vite
npm run build      # Build for production
npm run preview    # Preview production build
```

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## 📄 License

This project is licensed under the MIT License. See the [LICENSE](LICENSE) file for details.

## 🙏 Acknowledgments

- **OpenAI** for providing the GPT-4 API
- **React Team** for the excellent frontend framework
- **Express.js** for the robust backend framework
- **Tailwind CSS** for the utility-first styling approach

---

**Built with ❤️ for developers who need intelligent log analysis**