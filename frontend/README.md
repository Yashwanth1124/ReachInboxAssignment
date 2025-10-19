# ReachInbox Frontend - Beautiful Email UI

A modern, clean, and neat "Onebox" Email UI built with React, TypeScript, and Tailwind CSS.

## Features

- **Modern Design**: Clean, professional interface with Tailwind CSS
- **Responsive Layout**: Works seamlessly across different screen sizes
- **Email Management**: View, search, and categorize emails
- **AI Integration**: AI-powered reply suggestions
- **Multi-Account Support**: Manage multiple email accounts
- **Real-time Updates**: Dynamic email loading and filtering

## Tech Stack

- **React 19** - Modern React with hooks
- **TypeScript** - Type-safe development
- **Tailwind CSS** - Utility-first CSS framework
- **Axios** - HTTP client for API communication
- **React Icons** - Beautiful icon library

## Setup Instructions

1. **Install Dependencies**:
   ```bash
   npm install
   ```

2. **Start Development Server**:
   ```bash
   npm start
   ```

3. **Build for Production**:
   ```bash
   npm run build
   ```

## Project Structure

```
src/
├── api/
│   └── emailApi.ts          # API communication layer
├── components/
│   ├── Sidebar.tsx          # Account and folder navigation
│   ├── SearchBar.tsx        # Email search and filtering
│   ├── EmailList.tsx        # Email list display
│   └── EmailDetails.tsx     # Email detail view
├── pages/
│   └── InboxPage.tsx        # Main inbox page
├── App.tsx                  # Main app component
└── index.tsx               # App entry point
```

## API Integration

The frontend connects to the backend API at `http://localhost:3001/api` with the following endpoints:

- `GET /emails` - Fetch emails with filters
- `POST /categorize` - Categorize emails
- `POST /suggest-reply` - Generate AI reply suggestions

## Styling

The UI uses Tailwind CSS for:
- **Colors**: Professional blue, green, and gray palette
- **Layout**: Flexbox-based responsive design
- **Animations**: Smooth transitions and hover effects
- **Typography**: Clean, readable font hierarchy

## Demo Accounts

The application includes demo accounts:
- knr73374@gmail.com
- yashwanth73374@gmail.com

Each account has Inbox and Sent folders for testing.

## Development

The application runs on `http://localhost:3000` by default and automatically connects to the backend API. Make sure your backend server is running on `http://localhost:3001` for full functionality.