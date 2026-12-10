# IntentLens AI

### AI-Powered Website Usability and Accessibility Analyzer

IntentLens AI is an intelligent web application that analyzes websites based on usability, accessibility, and performance. It helps developers identify website issues and understand how different types of users experience a website.

The application simulates different user personas and generates recommendations to improve website usability and create more inclusive digital experiences.

## Features

- **Website Analyzer:** Analyze any supported website using its URL.
- **Accessibility Analysis:** Identify common accessibility problems.
- **Usability Analysis:** Evaluate website structure, navigation, and user experience.
- **Performance Analysis:** Analyze website loading performance.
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

## Technologies Used

### Frontend
- React.js
- JavaScript
- HTML
- CSS
- Vite

### Backend
- Python
- FastAPI
- Playwright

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
└── README.md
```

## Installation and Setup

### 1. Clone the Repository

```bash
git clone https://github.com/harini8361/intentlens-ai-project-2026.git
cd intentlens-ai-project-2026
```

### 2. Backend Setup

Open a terminal:

```bash
cd backend
python -m venv venv
```

Activate the virtual environment on Windows:

```bash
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

Open another terminal:

```bash
cd frontend
npm install
npm run dev
```

Open the local URL displayed in the terminal, usually:

http://localhost:5173

## Project Objective

The objective of IntentLens AI is to improve website usability and accessibility by identifying potential barriers experienced by users with different needs and browsing conditions.

It aims to help developers create websites that are easier to understand, navigate, and use.

## Future Enhancements

- Advanced AI-powered recommendations.
- Detailed WCAG accessibility evaluation.
- Improved website performance analysis.
- Additional user persona simulations.
- Enhanced analytics and reporting.

## Author

**Harini R**

B.Tech – Artificial Intelligence and Data Science

GitHub: [harini8361](https://github.com/harini8361)

## Project Repository

[IntentLens AI – GitHub](https://github.com/harini8361/intentlens-ai-project-2026)

---

**IntentLens AI – Building More Accessible and Inclusive Web Experiences.**</Writing
## Project Screenshot

![IntentLens AI Backend Screenshot](backend_screenshot.png)