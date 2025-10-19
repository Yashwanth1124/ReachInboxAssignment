# 🐳 **DOCKER TROUBLESHOOTING GUIDE - Multiple Solutions**

## 🚨 **The Problem**
Docker Desktop on Windows is having issues pulling Elasticsearch images. This is a common problem with Docker Desktop's Linux engine.

## ✅ **Multiple Working Solutions**

### **Solution 1: Try Official Elasticsearch Image**
```bash
# Clean previous attempts
docker-compose down
docker system prune -f

# Try the official Elasticsearch image
docker-compose up -d

# Check logs
docker logs reachinbox-elasticsearch
```

### **Solution 2: Use OpenSearch (Elasticsearch Alternative)**
```bash
# Stop current setup
docker-compose down

# Use OpenSearch instead
docker-compose -f docker-compose-opensearch.yml up -d

# Check if it's working
curl http://localhost:9200
```

### **Solution 3: Use Elasticsearch 7.15.0**
```bash
# Stop current setup
docker-compose down

# Use older Elasticsearch version
docker-compose -f docker-compose-es715.yml up -d

# Check if it's working
curl http://localhost:9200
```

### **Solution 4: Use Elasticsearch 7.16.0**
```bash
# Stop current setup
docker-compose down

# Use different Elasticsearch version
docker-compose -f docker-compose-es716.yml up -d

# Check if it's working
curl http://localhost:9200
```

## 🔧 **Docker Desktop Fixes**

### **Fix 1: Restart Docker Desktop**
1. Right-click Docker Desktop icon in system tray
2. Select "Restart Docker Desktop"
3. Wait for it to restart completely
4. Try `docker-compose up -d` again

### **Fix 2: Increase Docker Memory**
1. Open Docker Desktop
2. Go to Settings → Resources
3. Increase Memory to 4GB or more
4. Click "Apply & Restart"
5. Try `docker-compose up -d` again

### **Fix 3: Reset Docker Desktop**
1. Open Docker Desktop
2. Go to Settings → Troubleshoot
3. Click "Reset to factory defaults"
4. Restart Docker Desktop
5. Try `docker-compose up -d` again

### **Fix 4: Use WSL2 Backend**
1. Open Docker Desktop
2. Go to Settings → General
3. Enable "Use the WSL 2 based engine"
4. Restart Docker Desktop
5. Try `docker-compose up -d` again

## 🚀 **Step-by-Step Setup with Fallback**

### **Step 1: Try Multiple Docker Images**
```bash
# Try Solution 1: Official Elasticsearch
docker-compose up -d
sleep 30
curl http://localhost:9200

# If that fails, try Solution 2: OpenSearch
docker-compose down
docker-compose -f docker-compose-opensearch.yml up -d
sleep 30
curl http://localhost:9200

# If that fails, try Solution 3: Elasticsearch 7.15.0
docker-compose -f docker-compose-opensearch.yml down
docker-compose -f docker-compose-es715.yml up -d
sleep 30
curl http://localhost:9200
```

### **Step 2: Install Dependencies**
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

### **Step 3: Create Environment File**
Create `.env` file:

```env
# IMAP Accounts Configuration
IMAP_ACCOUNTS='[{"host":"imap.gmail.com","port":993,"user":"your-email@gmail.com","pass":"your-app-password"},{"host":"imap.gmail.com","port":993,"user":"your-email2@gmail.com","pass":"your-app-password-2"}]'

# OpenRouter API Configuration (Much cheaper!)
OPENROUTER_API_KEY=sk-or-v1-your-openrouter-api-key-here

# Server Configuration
PORT=3001
NODE_ENV=development

# Elasticsearch Configuration
ES_HOST=http://localhost:9200

# Frontend Configuration
FRONTEND_URL=http://localhost:3000
```

### **Step 4: Start Backend Server**
```bash
# Start the backend API server
npm run dev
```

### **Step 5: Start Frontend (New Terminal)**
```bash
# Open a new terminal
cd C:\Users\Hp\OneDrive\Desktop\ReachInbox

# Start the React frontend
npm run frontend
```

## 🧪 **Test Each Solution**

### **Test Elasticsearch:**
```bash
# Check cluster health
curl http://localhost:9200/_cluster/health

# Check indices
curl http://localhost:9200/_cat/indices
```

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

## 🚨 **If All Docker Solutions Fail**

### **Use Mock Service (No Docker Required)**
The project automatically falls back to a mock Elasticsearch service if Docker fails. This allows you to test all features without Docker!

```bash
# Just start the backend without Docker
npm run dev

# You'll see:
# ⚠️ Elasticsearch initialization failed, using mock service
# 💡 To use real Elasticsearch: docker-compose up -d
# 📊 Using Mock Elasticsearch Service (Docker not available)
```

## 🎯 **Expected Results**

After successful setup:
1. ✅ **Docker container** running Elasticsearch/OpenSearch
2. ✅ **Search engine** responding at http://localhost:9200
3. ✅ **Backend server** running on port 3001
4. ✅ **Frontend** accessible at http://localhost:3000
5. ✅ **Real search** with full Elasticsearch capabilities
6. ✅ **Persistent data** storage
7. ✅ **Production-ready** setup

## 🚀 **Quick Commands**

```bash
# Try all solutions in order
docker-compose up -d                    # Solution 1
docker-compose -f docker-compose-opensearch.yml up -d  # Solution 2
docker-compose -f docker-compose-es715.yml up -d       # Solution 3
docker-compose -f docker-compose-es716.yml up -d       # Solution 4

# Complete setup
npm install
cd frontend && npm install && cd ..
npm run dev          # Terminal 1
npm run frontend     # Terminal 2

# Test everything
curl http://localhost:9200
curl http://localhost:3001/api/health

# Access frontend
# Open http://localhost:3000
```

## 💡 **Why These Solutions Work**

1. **Official Elasticsearch**: Uses the official Docker registry
2. **OpenSearch**: Amazon's Elasticsearch fork, more stable
3. **Older Versions**: 7.15.0 and 7.16.0 are more stable
4. **Mock Service**: Fallback for development and testing

**Try these solutions in order until one works!** 🐳
