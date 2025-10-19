# 🚀 **FIXED SETUP GUIDE - Docker Issues Resolved**

## 🔧 **Docker Elasticsearch Issues Fixed**

The Docker error you encountered is common. I've created multiple solutions:

### **Option 1: Try Fixed Docker Compose (Recommended)**
```bash
# Stop any running containers
docker-compose down

# Try the fixed version
docker-compose up -d

# Check if it's working
curl http://localhost:9200
```

### **Option 2: Use Mock Service (No Docker Required)**
The project now automatically falls back to a mock Elasticsearch service if Docker fails. This allows you to test all features without Elasticsearch!

## 📋 **Complete Step-by-Step Setup**

### **Step 1: Install Dependencies**
```bash
# Clean previous installations
rm -rf node_modules package-lock.json
rm -rf frontend/node_modules frontend/package-lock.json

# Install backend dependencies
npm install

# Install frontend dependencies
cd frontend
npm install
cd ..
```

### **Step 2: Create Environment File**
Create `.env` file in the root directory:

```env
# IMAP Accounts Configuration
IMAP_ACCOUNTS='[{"host":"imap.gmail.com","port":993,"user":"your-email@gmail.com","pass":"your-app-password"},{"host":"imap.gmail.com","port":993,"user":"your-email2@gmail.com","pass":"your-app-password-2"}]'

# OpenRouter API Configuration (Much cheaper!)
OPENROUTER_API_KEY=sk-or-v1-your-openrouter-api-key-here

# Slack Integration (Optional)
SLACK_WEBHOOK=https://hooks.slack.com/services/YOUR/SLACK/WEBHOOK

# Webhook.site for testing (Optional)
WEBHOOK_URL=https://webhook.site/your-unique-url

# Server Configuration
PORT=3001
NODE_ENV=development

# Elasticsearch Configuration
ES_HOST=http://localhost:9200

# Frontend Configuration
FRONTEND_URL=http://localhost:3000
```

### **Step 3: Try Elasticsearch (Optional)**
```bash
# Try the fixed Docker setup
docker-compose up -d

# Wait 30 seconds, then check
curl http://localhost:9200

# If it works, you'll see Elasticsearch info
# If it fails, the app will use mock service automatically
```

### **Step 4: Start Backend Server**
```bash
# Start the backend API server
npm run dev
```

**Expected Output:**
```
🚀 Starting ReachInbox Email Onebox...
📊 Initializing Elasticsearch...
✅ Elasticsearch initialized successfully
# OR
⚠️ Elasticsearch initialization failed, using mock service
💡 To use real Elasticsearch: docker-compose up -d
📊 Using Mock Elasticsearch Service (Docker not available)
⚠️ This is for testing only. For production, use real Elasticsearch.

🧠 Initializing ChromaDB...
✅ ChromaDB initialized successfully
📧 Starting email sync service...
✅ Server running on port 3001
🌐 API available at http://localhost:3001
```

### **Step 5: Start Frontend (New Terminal)**
```bash
# Open a new terminal/command prompt
cd C:\Users\Hp\OneDrive\Desktop\ReachInbox

# Start the React frontend
npm run frontend
```

**Expected Output:**
```
Compiled successfully!
You can now view reachinbox-email-onebox in the browser.
Local:            http://localhost:3000
```

## 🌐 **Access the Application**

- **Frontend**: http://localhost:3000
- **Backend API**: http://localhost:3001
- **Health Check**: http://localhost:3001/api/health

## 🧪 **Test the Features**

### **Test Backend API:**
```bash
# Test health endpoint
curl http://localhost:3001/api/health

# Test AI categorization
curl -X POST http://localhost:3001/api/categorize \
  -H "Content-Type: application/json" \
  -d '{"subject":"Interested in your services","body":"Hi, I am very interested in learning more about your product. Can we schedule a call?"}'
```

### **Test Frontend:**
1. Open http://localhost:3000
2. You should see the email interface
3. Try searching for emails
4. Use the filters

## 🔑 **Get Your API Keys**

### **OpenRouter API Key (Much Cheaper!):**
1. Go to https://openrouter.ai/keys
2. Sign up/login
3. Create a new API key
4. Copy the key (starts with `sk-or-v1-`)

### **Gmail App Passwords:**
1. Enable 2FA on your Gmail accounts
2. Go to https://support.google.com/mail/answer/185833
3. Generate app passwords for each account
4. Save the passwords (16 characters)

## 🚨 **Troubleshooting**

### **Docker Issues:**
```bash
# If Docker still fails, try:
docker system prune -f
docker-compose down
docker-compose up -d

# Or use alternative Elasticsearch image:
# Edit docker-compose.yml and change image to: elasticsearch:7.17.0
```

### **Dependencies Issues:**
```bash
# If npm install fails:
npm cache clean --force
npm install --legacy-peer-deps
```

### **Port Issues:**
```bash
# If ports are occupied:
# Change PORT in .env to 3002
# Or kill processes using ports 3001/3000
```

## 🎯 **Expected Results**

After successful setup:

1. ✅ **Backend server** running on port 3001
2. ✅ **Frontend** accessible at http://localhost:3000
3. ✅ **Elasticsearch** OR **Mock service** working
4. ✅ **IMAP connections** established (check console logs)
5. ✅ **AI categorization** working (test with sample emails)
6. ✅ **Search and filters** functional in frontend

## 💡 **Mock Service Benefits**

The mock service allows you to:
- ✅ Test all features without Docker
- ✅ See how the app works
- ✅ Develop and debug
- ✅ Demo the functionality

**For production, you'll want real Elasticsearch, but for development and testing, the mock service is perfect!**

## 🚀 **Quick Start Commands**

```bash
# Complete setup in one go
npm install
cd frontend && npm install && cd ..
npm run dev          # Terminal 1
npm run frontend     # Terminal 2

# Test API
curl http://localhost:3001/api/health

# Access frontend
# Open http://localhost:3000
```

**The project is now ready to run with or without Docker!** 🎉
