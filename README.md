# IntentLens AI

### AI-Powered Website Usability and Accessibility Analyzer

IntentLens AI is an intelligent web application designed to analyze websites based on usability, accessibility, and performance. It helps developers identify potential website issues and understand how different users experience a website.

The application evaluates website structure, navigation, accessibility elements, and loading performance. It also simulates different user personas and generates recommendations to improve usability and create more inclusive digital experiences.

---

## Project Screenshot

### IntentLens AI Dashboard

![IntentLens AI Dashboard](intentlens_dashboard.png)

---

## Key Features

- **Website Analyzer:** Analyze supported websites using their URLs.
- **Accessibility Analysis:** Identify common accessibility issues.
- **Usability Analysis:** Evaluate website structure, navigation, and user experience.
- **Performance Analysis:** Examine website loading performance.
- **User Persona Simulation:** Evaluate websites from five different user perspectives:
  - Elderly User
  - Visually Impaired User
  - Non-Native Speaker
  - Slow Internet User
  - Beginner User
- **Analysis Dashboard:** Display website analysis statistics and scores.
- **Analysis History:** Save and view previous website analysis reports.
- **Website Comparison:** Compare two analyzed websites.
- **PDF Reports:** Generate professional website analysis and comparison reports.
- **AI-Based Recommendations:** Provide suggestions to improve website usability and accessibility.

## Technologies Used

### Frontend
- React.js
- JavaScript
- HTML5
- CSS3
- Vite

### Backend
- Python
- FastAPI
- Playwright

### Development Tools
- Visual Studio Code
- Git
- GitHub
- npm

---

## Project Structure

```text
intentlens-ai-project-2026/
│
├── backend/
│   ├── main.py
│   └── requirements.txt
│
├── frontend/
│   ├── public/
│   ├── src/
│   ├── package.json
│   ├── package-lock.json
│   └── vite.config.js
│
├── intentlens_dashboard.png
│
└── README.md
```

---

## Installation and Setup

Follow these steps to run IntentLens AI on your local machine.

### Prerequisites

- Python installed
- Node.js and npm installed
- Git installed

### 1. Clone the Repository

```bash
git clone https://github.com/harini8361/intentlens-ai-project-2026.git
```

Navigate to the project folder:

```bash
cd intentlens-ai-project-2026
```

### 2. Backend Setup

Navigate to the backend directory:

```bash
cd backend
```

Create a Python virtual environment:

```bash
python -m venv venv
```

Activate the virtual environment on Windows:

```powershell
venv\Scripts\activate
```

Install the required dependencies:

```bash
pip install -r requirements.txt
```

Install Playwright Chromium:

```bash
playwright install chromium
```

Start the backend server:

```bash
python -m uvicorn main:app --reload --host 127.0.0.1 --port 8000
```

Backend API documentation:

http://127.0.0.1:8000/docs

### 3. Frontend Setup

Open a new terminal and navigate to the frontend directory:

```bash
cd frontend
```

Install the required packages:

```bash
npm install
```

Start the frontend development server:

```bash
npm run dev
```

Open the local URL displayed in the terminal, usually:

http://localhost:5173/

---

## Project Objective

The main objective of IntentLens AI is to improve website usability and accessibility by identifying potential barriers experienced by users with different needs and browsing conditions.

The application aims to help developers understand user experience challenges and create websites that are easier to understand, navigate, and use.

---

## Future Enhancements

- Advanced AI-powered recommendations.
- Detailed WCAG accessibility evaluation.
- Improved website performance analysis.
- Additional user persona simulations.
- Enhanced analytics and reporting.
- Integration of more advanced accessibility testing techniques.

---

## Author

**Harini R**

B.Tech – Artificial Intelligence and Data Science

GitHub: [harini8361](https://github.com/harini8361)

---

## Project Repository

[IntentLens AI – GitHub Repository](https://github.com/harini8361/intentlens-ai-project-2026)

---

**IntentLens AI – Building More Accessible and Inclusive Web Experiences.**
