# CRM App — Node.js + MySQL (RDS)

A lightweight Customer CRM web app with full CRUD, connected to MySQL / Amazon RDS.

---

## Stack
- **Backend** — Node.js, Express
- **Frontend** — Vanilla HTML / CSS / JS (no build step)
- **Database** — MySQL 8 / Amazon RDS MySQL

---

## Project Structure

```
crm-app/
├── src/
│   ├── server.js                  # Express entry point
│   ├── config/
│   │   └── db.js                  # MySQL connection pool + table init
│   ├── routes/
│   │   └── customers.js           # API routes
│   └── controllers/
│       └── customerController.js  # CRUD logic
├── public/
│   ├── index.html                 # Single-page UI
│   ├── css/
│   │   └── style.css              # All styles
│   └── js/
│       └── app.js                 # Frontend logic
├── Dockerfile
├── docker-compose.yml             # Local dev with MySQL container
├── .env.example
├── .dockerignore
└── package.json
```

---

## Quickstart

### 1. Local (with Docker Compose)
```bash
docker-compose up --build
```
Open http://localhost:3000

### 2. Local (without Docker)
```bash
cp .env.example .env
# Edit .env with your DB credentials
npm install
npm run dev
```

### 3. Deploy to ECS (with RDS)
```bash
# Build & push to ECR
docker build -t crm-app .
docker tag crm-app:latest <AWS_ACCOUNT>.dkr.ecr.<REGION>.amazonaws.com/crm-app:latest
docker push <AWS_ACCOUNT>.dkr.ecr.<REGION>.amazonaws.com/crm-app:latest
```

Then set these env vars in your ECS Task Definition:
| Variable      | Value                                  |
|---------------|----------------------------------------|
| `DB_HOST`     | your-db.xxxx.rds.amazonaws.com         |
| `DB_PORT`     | 3306                                   |
| `DB_USER`     | admin                                  |
| `DB_PASSWORD` | (use Secrets Manager)                  |
| `DB_NAME`     | crm_db                                 |

---

## API Endpoints

| Method | Path                   | Description        |
|--------|------------------------|--------------------|
| GET    | /api/customers         | List all customers |
| GET    | /api/customers/stats   | Dashboard stats    |
| POST   | /api/customers         | Create customer    |
| PUT    | /api/customers/:id     | Update customer    |
| DELETE | /api/customers/:id     | Delete customer    |
| GET    | /api/health            | Health check       |
