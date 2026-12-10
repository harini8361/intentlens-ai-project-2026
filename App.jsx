
import { useState, useEffect } from "react";

const API_URL = "http://127.0.0.1:8000";
const HISTORY_KEY = "intentlens_history";

const personas = [
  { name: "Elderly User", icon: "👵", description: "Evaluates readability, navigation and ease of interaction." },
  { name: "Visually Impaired User", icon: "👁️", description: "Checks image descriptions, accessible names and accessibility." },
  { name: "Non-Native Speaker", icon: "🌍", description: "Reviews language declarations and content clarity." },
  { name: "Slow Internet User", icon: "📶", description: "Evaluates loading speed and low-bandwidth usability." },
  { name: "Beginner User", icon: "🧑‍💻", description: "Checks page structure, navigation and ease of use." },
];

const getScore = (item, key) =>
  Number(item?.result?.scores?.[key] ?? 0);

const escapeHTML = (value) =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");

function App() {
  const [url, setUrl] = useState("https://example.com/");
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [activePage, setActivePage] = useState("dashboard");
  const [simulation, setSimulation] = useState(null);
  const [simulationHistory, setSimulationHistory] = useState([]);

  const [analysisHistory, setAnalysisHistory] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(HISTORY_KEY)) || [];
    } catch {
      return [];
    }
  });

  const [compareFirst, setCompareFirst] = useState("");
  const [compareSecond, setCompareSecond] = useState("");

  useEffect(() => {
    try {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(analysisHistory));
    } catch {
      console.error("Unable to save analysis history.");
    }
  }, [analysisHistory]);

  const getValue = (...values) => {
    for (const value of values) {
      if (value !== undefined && value !== null) return value;
    }
    return 0;
  };

  // DASHBOARD ANALYTICS
  const totalWebsites = analysisHistory.length;

  const averageScore = totalWebsites
    ? Math.round(
        analysisHistory.reduce((sum, item) => sum + Number(item.score || 0), 0) /
          totalWebsites
      )
    : 0;

  const highestWebsite = analysisHistory.length
    ? analysisHistory.reduce((best, item) =>
        Number(item.score || 0) > Number(best.score || 0) ? item : best
      )
    : null;

  const averageMetric = (metric) => {
    const validItems = analysisHistory.filter(
      (item) => item.result?.scores?.[metric] !== undefined
    );

    if (!validItems.length) return 0;

    return Math.round(
      validItems.reduce(
        (sum, item) => sum + Number(item.result.scores[metric] || 0),
        0
      ) / validItems.length
    );
  };

  const analyticsMetrics = [
    { label: "Accessibility", value: averageMetric("accessibility"), icon: "♿" },
    { label: "Usability", value: averageMetric("usability"), icon: "✨" },
    { label: "Performance", value: averageMetric("performance"), icon: "⚡" },
  ];

  const chartHistory = [...analysisHistory].slice(0, 8).reverse();

  // WEBSITE ANALYSIS
  const analyzeWebsite = async () => {
    if (!url.trim()) {
      setError("Please enter a website URL.");
      return;
    }

    let formattedUrl = url.trim();

    if (!/^https?:\/\//i.test(formattedUrl)) {
      formattedUrl = "https://" + formattedUrl;
    }

    try {
      new URL(formattedUrl);
    } catch {
      setError("Please enter a valid website URL.");
      return;
    }

    setLoading(true);
    setError("");
    setSimulation(null);
    setSimulationHistory([]);
    setResult(null);

    try {
      const response = await fetch(`${API_URL}/api/analyze`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({ url: formattedUrl }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.detail || data.message || "Website analysis failed."
        );
      }

      setResult(data);
      setUrl(formattedUrl);

      const historyItem = {
        id: Date.now(),
        title: data.title || formattedUrl,
        url: formattedUrl,
        score: Number(data.overall_score ?? data.score ?? 0),
        analyzedAt: new Date().toLocaleString(),
        result: data,
      };

      setAnalysisHistory((previous) =>
        [historyItem, ...previous].slice(0, 20)
      );

      setActivePage("results");
    } catch (err) {
      setError(
        err.message ||
          "Unable to connect to backend. Check whether your backend server is running."
      );
    } finally {
      setLoading(false);
    }
  };

  // HISTORY
  const openHistoryItem = (item) => {
    setResult(item.result);
    setUrl(item.url);
    setSimulation(null);
    setSimulationHistory([]);
    setError("");
    setActivePage("results");
  };

  const deleteHistoryItem = (id) => {
    setAnalysisHistory((previous) =>
      previous.filter((item) => item.id !== id)
    );

    if (String(compareFirst) === String(id)) setCompareFirst("");
    if (String(compareSecond) === String(id)) setCompareSecond("");
  };

  const clearAllHistory = () => {
    if (window.confirm("Are you sure you want to delete all analysis history?")) {
      setAnalysisHistory([]);
      setCompareFirst("");
      setCompareSecond("");
    }
  };

  // COMPARISON
  const firstWebsite = analysisHistory.find(
    (item) => String(item.id) === String(compareFirst)
  );

  const secondWebsite = analysisHistory.find(
    (item) => String(item.id) === String(compareSecond)
  );

  const comparisonMetrics = [
    {
      label: "Overall Score",
      first: Number(firstWebsite?.score ?? 0),
      second: Number(secondWebsite?.score ?? 0),
    },
    {
      label: "Accessibility",
      first: getScore(firstWebsite, "accessibility"),
      second: getScore(secondWebsite, "accessibility"),
    },
    {
      label: "Usability",
      first: getScore(firstWebsite, "usability"),
      second: getScore(secondWebsite, "usability"),
    },
    {
      label: "Performance",
      first: getScore(firstWebsite, "performance"),
      second: getScore(secondWebsite, "performance"),
    },
  ];

  const comparisonWinner =
    firstWebsite && secondWebsite
      ? firstWebsite.score > secondWebsite.score
        ? firstWebsite
        : secondWebsite.score > firstWebsite.score
          ? secondWebsite
          : null
      : null;

  // PERSONA SIMULATION
  const simulatePersona = (personaName) => {
    if (!result) {
      setError("Please analyze a website before running a simulation.");
      return;
    }

    const structure = result.page_structure || {};
    const accessibility = result.accessibility || {};
    const scores = result.scores || {};
    const checks = result.usability_checks || {};

    const readability = checks.readability || {};
    const contrast = checks.color_contrast || {};
    const buttonMetrics = checks.button_metrics || {};
    const keyboard = checks.keyboard_accessibility || {};

    const audit =
      result.advanced_accessibility ||
      result.axe_audit ||
      result.accessibility_audit ||
      {};

    const headings = Number(structure.h1_count || 0);
    const links = Number(structure.links || 0);
    const buttons = Number(structure.buttons || 0);
    const images = Number(structure.images || 0);
    const navigation = Number(structure.navigation || 0);

    const missingAlt = Number(accessibility.images_missing_alt || 0);
    const unnamedButtons = Number(accessibility.unnamed_buttons || 0);
    const unnamedLinks = Number(accessibility.unnamed_links || 0);

    const loadingTime = Number(
      getValue(result.loading_time_seconds, result.loading_time, 0)
    );

    const performanceScore = Number(
      getValue(scores.performance, result.performance_score, 0)
    );

    const language = getValue(structure.language, "Not detected");

    const violations = Number(
      getValue(audit.total_violations, audit.violations?.length, 0)
    );

    const findings = [];

    const addFinding = (title, status, recommendation) => {
      findings.push({ title, status, recommendation });
    };

    if (personaName === "Elderly User") {
      addFinding(
        "Main heading detection",
        headings > 0 ? "Looks good" : "Needs attention",
        headings > 0
          ? `${headings} main heading(s) detected.`
          : "No main heading detected. Add a clear heading near the top of the page."
      );

      addFinding(
        "Navigation complexity",
        "Manual review needed",
        `${links} link(s) detected. Review whether navigation is simple and understandable.`
      );

      addFinding(
        "Page loading experience",
        loadingTime > 0 && loadingTime <= 3 ? "Looks good" : "Needs attention",
        loadingTime > 0
          ? `Measured loading time: ${loadingTime.toFixed(2)} seconds.`
          : "Loading time measurement is unavailable."
      );

      const checkedText = Number(readability.elements_checked || 0);
      const smallText = Number(readability.small_text_count || 0);

      addFinding(
        "Text readability",
        checkedText === 0
          ? "Manual review needed"
          : smallText > 0
            ? "Needs attention"
            : "Looks good",
        checkedText > 0
          ? `${checkedText} text elements checked. Average font size: ${readability.average_font_size_px ?? "Not available"} px. Small text elements: ${smallText}.`
          : "Readability measurements are unavailable. Check font size and line spacing manually."
      );

      const contrastChecked = Number(contrast.elements_checked || 0);
      const contrastProblems = Number(contrast.problems_count || 0);

      addFinding(
        "Colour contrast",
        contrastChecked === 0
          ? "Manual review needed"
          : contrastProblems > 0
            ? "Needs attention"
            : "Looks good",
        `${contrastChecked} elements checked. Contrast problems detected: ${contrastProblems}.`
      );

      const buttonsChecked = Number(buttonMetrics.buttons_checked || 0);
      const smallButtons = Number(buttonMetrics.small_buttons_count || 0);

      addFinding(
        "Button size",
        buttonsChecked === 0
          ? "Not applicable"
          : smallButtons > 0
            ? "Needs attention"
            : "Looks good",
        buttonsChecked === 0
          ? "No buttons were detected."
          : `${buttonsChecked} buttons checked. Small buttons: ${smallButtons}.`
      );

      const keyboardChecked = Number(
        keyboard.interactive_elements_checked || 0
      );
      const nonFocusable = Number(keyboard.non_focusable_count || 0);

      addFinding(
        "Keyboard navigation",
        keyboardChecked === 0
          ? "Manual review needed"
          : nonFocusable > 0
            ? "Needs attention"
            : "Looks good",
        keyboardChecked > 0
          ? `${keyboardChecked} interactive elements checked. Non-focusable elements: ${nonFocusable}.`
          : "Keyboard accessibility measurements are unavailable."
      );
    }

    if (personaName === "Visually Impaired User") {
      addFinding(
        "Image alternative text",
        images === 0
          ? "Not applicable"
          : missingAlt > 0
            ? "Needs attention"
            : "Looks good",
        images === 0
          ? "No images were detected."
          : `${missingAlt} image(s) missing alternative text.`
      );

      addFinding(
        "Button accessible names",
        buttons === 0
          ? "Not applicable"
          : unnamedButtons > 0
            ? "Needs attention"
            : "Looks good",
        buttons === 0
          ? "No buttons were detected."
          : `${unnamedButtons} button(s) have missing accessible names.`
      );

      addFinding(
        "Link accessible names",
        links === 0
          ? "Not applicable"
          : unnamedLinks > 0
            ? "Needs attention"
            : "Looks good",
        links === 0
          ? "No links were detected."
          : `${unnamedLinks} link(s) have missing accessible names.`
      );

      addFinding(
        "Automated accessibility audit",
        audit.status === "completed"
          ? violations > 0
            ? "Needs attention"
            : "Automated checks passed"
          : "Manual review needed",
        audit.status === "completed"
          ? `${violations} automated violation(s) detected. Automated checks do not guarantee complete accessibility.`
          : "Automated audit was not completed. Manual accessibility testing is required."
      );

      addFinding(
        "Screen reader experience",
        "Manual review needed",
        "Test headings, landmarks, images and interactive controls with a screen reader."
      );
    }

    if (personaName === "Non-Native Speaker") {
      addFinding(
        "Language declaration",
        language && language !== "Not detected"
          ? "Looks good"
          : "Needs attention",
        language && language !== "Not detected"
          ? `Detected page language: ${language}. Verify that it matches the actual content.`
          : "The page language was not detected."
      );

      addFinding(
        "Content clarity",
        "Manual review needed",
        "Reading difficulty and translation support are not measured. Use simple sentences and clear instructions."
      );

      addFinding(
        "Heading structure",
        headings > 0 ? "Looks good" : "Needs attention",
        headings > 0
          ? `${headings} main heading(s) detected. Review their clarity.`
          : "Add descriptive headings and organize content into clear sections."
      );
    }

    if (personaName === "Slow Internet User") {
      addFinding(
        "Page loading speed",
        loadingTime > 0 && loadingTime <= 3
          ? "Looks good"
          : "Needs attention",
        loadingTime > 0
          ? `Page loaded in ${loadingTime.toFixed(2)} seconds.`
          : "Loading time measurement is unavailable."
      );

      addFinding(
        "Performance score",
        performanceScore >= 75 ? "Looks good" : "Needs attention",
        `Reported performance score: ${performanceScore}/100.`
      );

      addFinding(
        "Low bandwidth compatibility",
        "Manual review needed",
        `Total transferred bytes are not measured. ${images} image(s) detected. Test using network throttling.`
      );
    }

    if (personaName === "Beginner User") {
      addFinding(
        "Navigation landmarks",
        navigation > 0 ? "Looks good" : "Needs attention",
        navigation > 0
          ? `${navigation} navigation landmark(s) detected.`
          : "No navigation landmark detected. Provide a clear navigation area."
      );

      addFinding(
        "Heading structure",
        headings === 1
          ? "Looks good"
          : headings === 0
            ? "Needs attention"
            : "Manual review needed",
        headings === 1
          ? "One main heading detected."
          : headings === 0
            ? "No main heading detected. Add a clear page heading."
            : `${headings} main headings detected. Review the heading hierarchy.`
      );

      const controls = buttons + links;

      addFinding(
        "Interactive elements",
        controls === 0
          ? "Not applicable"
          : unnamedButtons + unnamedLinks > 0
            ? "Needs attention"
            : "Looks good",
        controls === 0
          ? "No buttons or links detected."
          : `${controls} interactive elements detected. Check whether labels are understandable.`
      );

      addFinding(
        "Ease of use",
        "Manual review needed",
        "Test whether first-time visitors can understand the website without extra guidance."
      );
    }

    const recommendations =
      result.persona_recommendations?.[personaName] || [];

    const report = {
      personaName,
      findings,
      recommendations,
      generatedAt: new Date().toLocaleString(),
      website: result.title || url,
    };

    setSimulation(report);

    setSimulationHistory((previous) => [
      ...previous.filter((item) => item.personaName !== personaName),
      report,
    ]);

    setActivePage("personas");
    setError("");
  };

  const findingColor = (status) => {
    if (status === "Needs attention") return "high";
    if (status === "Manual review needed") return "medium";
    return "low";
  };

  const score = Number(getValue(result?.overall_score, result?.score, 0));
  const title = getValue(result?.title, "Analyzed Website");

  // PRINT WINDOW
  const openPrintWindow = (html, message) => {
    const printWindow = window.open("", "_blank");

    if (!printWindow) {
      setError(message);
      return null;
    }

    printWindow.document.open();
    printWindow.document.write(html);
    printWindow.document.close();
    setError("");
    return printWindow;
  };

  // PROFESSIONAL PERSONA PDF
  const downloadPDF = () => {
    if (!result) {
      setError("Please analyze a website before generating a report.");
      return;
    }

    if (simulationHistory.length !== 5) {
      setError(
        `Please complete all five persona simulations first. Completed: ${simulationHistory.length}/5.`
      );
      return;
    }

    const reportDate = new Date().toLocaleString();

    const personaHTML = simulationHistory
      .map(
        (persona) => `
        <section class="page">
          <div class="eyebrow">INCLUSIVE USER EXPERIENCE</div>
          <h1>${escapeHTML(persona.personaName)}</h1>
          <p class="muted">Simulation generated: ${escapeHTML(persona.generatedAt)}</p>
          <h2>Simulation Findings</h2>
          ${persona.findings
            .map(
              (finding, index) => `
              <div class="finding">
                <strong>${index + 1}. ${escapeHTML(finding.title)}</strong>
                <span class="status">${escapeHTML(finding.status)}</span>
                <p>${escapeHTML(finding.recommendation)}</p>
              </div>
            `
            )
            .join("")}
          <h2>Backend Intelligence Recommendations</h2>
          ${
            persona.recommendations.length
              ? persona.recommendations
                  .map(
                    (recommendation) => `
                    <div class="recommendation">
                      <strong>${escapeHTML(recommendation.category || "Recommendation")}</strong>
                      <p>${escapeHTML(recommendation.finding || "")}</p>
                      <p>${escapeHTML(recommendation.recommendation || recommendation)}</p>
                      ${
                        recommendation.solution
                          ? `<p><strong>Solution:</strong> ${escapeHTML(recommendation.solution)}</p>`
                          : ""
                      }
                    </div>
                  `
                  )
                  .join("")
              : "<p>No additional backend recommendations.</p>"
          }
        </section>
      `
      )
      .join("");

    const reportHTML = `
      <!DOCTYPE html>
      <html>
      <head>
        <title>IntentLens AI - Website Analysis Report</title>
        <meta charset="UTF-8" />
        <style>
          * { box-sizing: border-box; }
          body { font-family: Arial, sans-serif; color: #29243b; margin: 0; line-height: 1.55; }
          .page { padding: 42px; page-break-after: always; }
          .cover {
            min-height: 95vh; background: #29213e; color: white;
            display: flex; flex-direction: column; justify-content: center;
            padding: 60px; page-break-after: always;
          }
          .cover h1 { font-size: 42px; color: white; }
          .cover p { color: #ded6f2; }
          .brand { font-size: 15px; letter-spacing: 4px; color: #c3aaff; font-weight: bold; }
          .eyebrow { color: #7055b8; font-size: 11px; letter-spacing: 2px; font-weight: bold; }
          h1 { font-size: 29px; color: #29213e; }
          h2 { font-size: 18px; margin-top: 28px; border-bottom: 1px solid #e8e3f0; padding-bottom: 8px; }
          .muted { color: #777286; font-size: 12px; }
          .score { font-size: 58px; font-weight: bold; margin: 15px 0 0; }
          .score-label { color: #d8c9ff; }
          .metrics { display: grid; grid-template-columns: repeat(3,1fr); gap: 12px; margin: 25px 0; }
          .metric { background: #f5f2fb; border: 1px solid #e9e3f3; border-radius: 10px; padding: 15px; }
          .metric strong { display: block; font-size: 22px; color: #7055b8; }
          .metric span { color: #777286; font-size: 11px; }
          .info { border: 1px solid #e8e3f0; padding: 16px; border-radius: 10px; margin-top: 18px; overflow-wrap: anywhere; }
          .finding { border-bottom: 1px solid #eeeaf4; padding: 13px 0; }
          .status { font-size: 10px; color: #7055b8; background: #f0ebff; padding: 4px 8px; border-radius: 20px; margin-left: 8px; }
          .finding p, .recommendation p { font-size: 12px; color: #625d70; margin: 7px 0 0; }
          .recommendation { background: #f7f5fc; padding: 12px; margin: 10px 0; border-radius: 8px; font-size: 12px; }
          .footer { border-top: 1px solid #eee; padding-top: 12px; color: #999; font-size: 10px; margin-top: 35px; }
          @page { size: A4; margin: 0; }
          @media print { body { print-color-adjust: exact; -webkit-print-color-adjust: exact; } }
        </style>
      </head>
      <body>
        <section class="cover">
          <div class="brand">INTENTLENS AI</div>
          <h1>Website Usability &amp;<br/>Accessibility Report</h1>
          <p>Inclusive Intelligence for Everyone</p>
          <div class="score">${escapeHTML(score)}/100</div>
          <div class="score-label">${escapeHTML(result.rating || "Overall Website Score")}</div>
          <p style="margin-top:40px"><strong>Website:</strong> ${escapeHTML(title)}</p>
          <p><strong>URL:</strong> ${escapeHTML(url)}</p>
          <p><strong>Generated:</strong> ${escapeHTML(reportDate)}</p>
        </section>

        <section class="page">
          <div class="eyebrow">WEBSITE OVERVIEW</div>
          <h1>Analysis Summary</h1>
          <p class="muted">A consolidated overview of website usability, accessibility and performance.</p>
          <div class="metrics">
            <div class="metric"><strong>${escapeHTML(result.scores?.accessibility ?? "--")}/100</strong><span>Accessibility</span></div>
            <div class="metric"><strong>${escapeHTML(result.scores?.usability ?? "--")}/100</strong><span>Usability</span></div>
            <div class="metric"><strong>${escapeHTML(result.scores?.performance ?? "--")}/100</strong><span>Performance</span></div>
          </div>
          <div class="info">
            <h3>Website Information</h3>
            <p><strong>Title:</strong> ${escapeHTML(title)}</p>
            <p><strong>URL:</strong> ${escapeHTML(url)}</p>
            <p><strong>Headings:</strong> ${escapeHTML(result.page_structure?.h1_count ?? 0)}</p>
            <p><strong>Links:</strong> ${escapeHTML(result.page_structure?.links ?? 0)}</p>
            <p><strong>Buttons:</strong> ${escapeHTML(result.page_structure?.buttons ?? 0)}</p>
            <p><strong>Images:</strong> ${escapeHTML(result.page_structure?.images ?? 0)}</p>
            <p><strong>Loading time:</strong> ${escapeHTML(result.loading_time_seconds ?? "Not available")} seconds</p>
            <p><strong>Language:</strong> ${escapeHTML(result.page_structure?.language ?? "Not detected")}</p>
          </div>
          <h2>General Recommendations</h2>
          ${(result.recommendations || [])
            .map(
              (item) => `
              <div class="recommendation">
                <strong>${escapeHTML(item.category || "Recommendation")} · ${escapeHTML(item.priority || "Info")}</strong>
                <p>${escapeHTML(item.recommendation || "")}</p>
                <p><strong>Solution:</strong> ${escapeHTML(item.solution || "")}</p>
              </div>
            `
            )
            .join("") || "<p>No general recommendations were returned.</p>"}
          <div class="footer">IntentLens AI · Automated analysis should be complemented by manual testing.</div>
        </section>

        ${personaHTML}

        <section class="page">
          <div class="eyebrow">FINAL SUMMARY</div>
          <h1>Inclusive Experience Coverage</h1>
          <p>This report includes all five user persona simulations.</p>
          ${simulationHistory
            .map(
              (persona) => `
              <div class="finding">
                <strong>${escapeHTML(persona.personaName)}</strong>
                <p>${persona.findings.length} findings recorded.</p>
              </div>
            `
            )
            .join("")}
          <div class="info">
            <strong>Important limitation</strong>
            <p>Automated results do not replace assistive technology testing, human usability studies or real network-condition testing. Findings marked for manual review require additional validation.</p>
          </div>
          <div class="footer">End of report · IntentLens AI © 2026</div>
        </section>

        <script>
          window.onload = () => setTimeout(() => window.print(), 700);
        <\/script>
      </body>
      </html>
    `;

    openPrintWindow(
      reportHTML,
      "Your browser blocked the report window. Please allow pop-ups and try again."
    );
  };

  // COMPARISON PDF
  const downloadComparisonPDF = () => {
    if (!firstWebsite || !secondWebsite) {
      setError("Please select two websites first.");
      return;
    }

    if (firstWebsite.id === secondWebsite.id) {
      setError("Please select two different websites.");
      return;
    }

    const differenceRows = comparisonMetrics
      .map((metric) => {
        const difference = metric.first - metric.second;
        const comparison =
          difference > 0
            ? `${firstWebsite.title} leads by ${difference} points`
            : difference < 0
              ? `${secondWebsite.title} leads by ${Math.abs(difference)} points`
              : "Both websites have equal scores";

        return `
          <tr>
            <td>${escapeHTML(metric.label)}</td>
            <td>${metric.first}/100</td>
            <td>${metric.second}/100</td>
            <td>${escapeHTML(comparison)}</td>
          </tr>
        `;
      })
      .join("");

    const winnerText = comparisonWinner
      ? `${comparisonWinner.title} is the overall winner with ${comparisonWinner.score}/100.`
      : "Both websites have the same overall score.";

    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <title>IntentLens AI - Website Comparison Report</title>
        <meta charset="UTF-8">
        <style>
          * { box-sizing: border-box; }
          body { font-family: Arial, sans-serif; padding: 35px; color: #29243b; line-height: 1.6; }
          h1 { color: #493574; }
          h2 { margin-top: 30px; color: #493574; }
          .header { background: #29213e; color: white; padding: 30px; border-radius: 12px; }
          .header h1, .header h2 { color: white; }
          .winner { background: #eee8ff; padding: 18px; border-radius: 10px; margin-top: 20px; }
          .cards { display: grid; grid-template-columns: 1fr 1fr; gap: 15px; margin-top: 20px; }
          .card { border: 1px solid #ddd5ee; border-radius: 10px; padding: 18px; overflow-wrap: anywhere; }
          .score { font-size: 35px; font-weight: bold; color: #7055b8; }
          table { width: 100%; border-collapse: collapse; margin-top: 18px; }
          th, td { border: 1px solid #ddd5ee; padding: 12px; text-align: left; font-size: 12px; }
          th { background: #eee8ff; }
          .footer { margin-top: 35px; color: #777; font-size: 11px; }
          @page { size: A4; margin: 15mm; }
          @media print { body { print-color-adjust: exact; -webkit-print-color-adjust: exact; } }
        </style>
      </head>
      <body>
        <div class="header">
          <h1>IntentLens AI</h1>
          <h2>Website Comparison Report</h2>
          <p>Usability · Accessibility · Performance</p>
          <p>Generated: ${escapeHTML(new Date().toLocaleString())}</p>
        </div>
        <h2>Websites Compared</h2>
        <div class="cards">
          <div class="card">
            <h3>${escapeHTML(firstWebsite.title)}</h3>
            <p>${escapeHTML(firstWebsite.url)}</p>
            <div class="score">${firstWebsite.score}/100</div>
            <strong>Website One</strong>
          </div>
          <div class="card">
            <h3>${escapeHTML(secondWebsite.title)}</h3>
            <p>${escapeHTML(secondWebsite.url)}</p>
            <div class="score">${secondWebsite.score}/100</div>
            <strong>Website Two</strong>
          </div>
        </div>
        <div class="winner">
          <h2>Comparison Winner</h2>
          <p>${escapeHTML(winnerText)}</p>
        </div>
        <h2>Detailed Performance Comparison</h2>
        <table>
          <thead>
            <tr><th>Category</th><th>Website One</th><th>Website Two</th><th>Difference</th></tr>
          </thead>
          <tbody>${differenceRows}</tbody>
        </table>
        <h2>Conclusion</h2>
        <p>This report compares overall, accessibility, usability and performance scores generated by IntentLens AI.</p>
        <p>Higher reported scores indicate better results in the measured categories. Manual testing is recommended for complete validation.</p>
        <div class="footer">IntentLens AI © 2026 · Inclusive Intelligence for Everyone</div>
        <script>
          window.onload = () => setTimeout(() => window.print(), 700);
        <\/script>
      </body>
      </html>
    `;

    openPrintWindow(
      html,
      "Please allow pop-ups in your browser and try again."
    );
  };

  // REUSABLE COMPONENTS
  const StatCard = ({ label, value, icon, detail }) => (
    <div className="stat-card">
      <div className="stat-icon">{icon}</div>
      <div className="stat-content">
        <p>{label}</p>
        <h2>{value}</h2>
        {detail && <small>{detail}</small>}
      </div>
    </div>
  );

  const MetricBar = ({ label, value, icon }) => (
    <div className="metric-bar-item">
      <div className="metric-bar-heading">
        <span>{icon} {label}</span>
        <strong>{value}/100</strong>
      </div>
      <div className="chart-track">
        <div
          className="chart-fill"
          style={{ width: `${Math.min(100, Math.max(0, value))}%` }}
        />
      </div>
    </div>
  );

  const navItems = [
    { id: "dashboard", icon: "◫", label: "Dashboard" },
    { id: "analyzer", icon: "⌕", label: "Website Analyzer" },
    { id: "personas", icon: "♙", label: "User Personas" },
    { id: "results", icon: "▤", label: "Analysis Results" },
    { id: "history", icon: "◷", label: "Analysis History" },
    { id: "comparison", icon: "⚖", label: "Website Comparison" },
  ];

  const pageTitles = {
    dashboard: "Dashboard",
    analyzer: "Website Analyzer",
    personas: "User Personas",
    results: "Analysis Results",
    history: "Analysis History",
    comparison: "Website Comparison",
  };

  return (
    <div className="app">
      <style>{`
        * { box-sizing: border-box; }
        body {
          margin: 0;
          font-family: Inter, "Segoe UI", Arial, sans-serif;
          background: #f5f4fa;
          color: #29243b;
        }
        button, input, select { font: inherit; }
        button:focus-visible, input:focus-visible, select:focus-visible {
          outline: 3px solid #b8a5ed;
          outline-offset: 3px;
        }
        .app { display: flex; min-height: 100vh; }
        .sidebar {
          width: 250px;
          min-height: 100vh;
          background: #211c35;
          color: white;
          padding: 28px 18px;
          flex-shrink: 0;
          display: flex;
          flex-direction: column;
        }
        .brand { font-size: 24px; font-weight: 800; letter-spacing: -.8px; }
        .brand span { color: #b69aff; }
        .brand-sub {
          font-size: 10px;
          letter-spacing: 2px;
          color: #aaa2c2;
          margin: 7px 0 35px;
        }
        .nav-title {
          color: #928aa9;
          font-size: 10px;
          letter-spacing: 1.5px;
          margin: 12px 12px 13px;
        }
        .nav-btn {
          display: flex;
          align-items: center;
          gap: 12px;
          width: 100%;
          border: 0;
          padding: 13px 14px;
          color: #c8c2d9;
          background: transparent;
          border-radius: 10px;
          cursor: pointer;
          text-align: left;
          margin-bottom: 7px;
          font-size: 13px;
          transition: .2s ease;
        }
        .nav-btn:hover, .nav-btn.active {
          background: #39304f;
          color: white;
        }
        .nav-btn.active {
          border-left: 3px solid #b69aff;
          padding-left: 11px;
        }
        .sidebar-bottom {
          margin-top: auto;
          border-top: 1px solid #423b56;
          padding: 18px 8px 5px;
          color: #aaa2c2;
          font-size: 12px;
        }
        .sidebar-bottom p { line-height: 1.5; }
        .main {
          flex: 1;
          min-width: 0;
          padding: 32px 40px;
          max-width: 1700px;
        }
        .topbar {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 30px;
          gap: 15px;
        }
        .topbar p { color: #858096; margin: 7px 0 0; font-size: 13px; }
        h1, h2, h3 { letter-spacing: -.35px; }
        h1 { font-size: 29px; margin: 0; font-weight: 750; }
        .status {
          background: #e5f8ee;
          color: #16834b;
          border-radius: 30px;
          padding: 9px 15px;
          font-size: 12px;
          font-weight: 700;
          white-space: nowrap;
        }
        .welcome {
          background: linear-gradient(120deg,#57438f,#8065c1 58%,#9a83d5);
          border-radius: 20px;
          padding: 34px;
          color: white;
          margin-bottom: 24px;
          position: relative;
          overflow: hidden;
          box-shadow: 0 12px 30px rgba(80,59,135,.12);
        }
        .welcome:after {
          content: "✦";
          position: absolute;
          right: 48px;
          top: 20px;
          font-size: 100px;
          color: rgba(255,255,255,.09);
          pointer-events: none;
        }
        .welcome h2 { font-size: 28px; margin: 0 0 12px; }
        .welcome p {
          color: #eee8ff;
          line-height: 1.7;
          margin: 0;
          max-width: 650px;
          font-size: 14px;
        }
        .welcome-label {
          font-size: 10px;
          letter-spacing: 2px;
          font-weight: 700;
          color: #e5dafa;
          margin-bottom: 12px;
        }
        .primary-btn, .secondary-btn, .pdf-btn {
          border-radius: 9px;
          padding: 12px 18px;
          font-weight: 700;
          cursor: pointer;
          transition: .2s ease;
          font-size: 12px;
        }
        .primary-btn { background: #7055b8; color: white; border: 1px solid #7055b8; }
        .primary-btn:hover { background: #5b429d; transform: translateY(-1px); }
        .primary-btn:disabled { opacity: .6; cursor: wait; transform: none; }
        .secondary-btn { background: white; color: #7055b8; border: 1px solid #ded7ee; }
        .secondary-btn:hover { background: #f5f1ff; border-color: #b8a5ed; }
        .pdf-btn { background: #263b62; color: white; border: 1px solid #263b62; }
        .pdf-btn:hover { background: #182b4e; }
        .pdf-btn:disabled { opacity: .5; cursor: not-allowed; }
        .stats-grid {
          display: grid;
          grid-template-columns: repeat(4,minmax(0,1fr));
          gap: 16px;
          margin: 22px 0;
        }
        .stat-card, .panel, .persona-card, .report-card, .chart-card {
          background: white;
          border: 1px solid #ebe8f2;
          border-radius: 15px;
          padding: 21px;
          box-shadow: 0 4px 15px rgba(40,30,70,.025);
        }
        .stat-card {
          display: flex;
          align-items: center;
          gap: 14px;
          min-width: 0;
          transition: .2s ease;
        }
        .stat-card:hover {
          transform: translateY(-3px);
          box-shadow: 0 9px 22px rgba(40,30,70,.07);
        }
        .stat-icon {
          width: 46px;
          height: 46px;
          display: grid;
          place-items: center;
          background: #f0ebff;
          border-radius: 13px;
          font-size: 21px;
          flex-shrink: 0;
        }
        .stat-content { min-width: 0; }
        .stat-card p { font-size: 11px; color: #898398; margin: 0 0 7px; }
        .stat-card h2 { margin: 0; font-size: 23px; overflow-wrap: anywhere; }
        .stat-card small { display: block; color: #9992a8; margin-top: 5px; font-size: 10px; }
        .section-title { margin: 30px 0 16px; font-size: 19px; }
        .panel { margin-bottom: 20px; }
        .panel h3 { margin: 0 0 8px; font-size: 17px; }
        .panel p { color: #777286; line-height: 1.7; font-size: 13px; }
        .analyzer-input { display: flex; gap: 10px; margin-top: 20px; }
        .analyzer-input input {
          flex: 1;
          min-width: 0;
          padding: 14px;
          border: 1px solid #dcd7e9;
          border-radius: 9px;
          outline: none;
          color: #252037;
          background: white;
        }
        .analyzer-input input:focus, .comparison-select:focus {
          border-color: #8b70d1;
          box-shadow: 0 0 0 3px #eee9fb;
        }
        .error {
          color: #bd3030;
          background: #fff0f0;
          border: 1px solid #f5d6d6;
          padding: 12px;
          border-radius: 9px;
          margin-top: 14px;
          font-size: 13px;
        }
        .persona-grid {
          display: grid;
          grid-template-columns: repeat(2,minmax(0,1fr));
          gap: 16px;
        }
        .persona-card { cursor: pointer; transition: .2s ease; }
        .persona-card:hover {
          border-color: #a18add;
          transform: translateY(-3px);
          box-shadow: 0 9px 22px rgba(40,30,70,.07);
        }
        .persona-card h3 { margin: 12px 0 6px; font-size: 16px; }
        .persona-card p { color: #777286; font-size: 13px; line-height: 1.6; }
        .persona-icon { font-size: 30px; }
        .report-header {
          background: linear-gradient(120deg,#29213e,#493574);
          color: white;
          border-radius: 15px;
          padding: 25px;
          margin-bottom: 18px;
        }
        .report-header p { color: #d0c8e4; font-size: 12px; overflow-wrap: anywhere; }
        .report-header h2 { overflow-wrap: anywhere; }
        .score { font-size: 38px; font-weight: 800; }
        .score-caption { color: #ded6f2; font-size: 12px; }
        .score-track { background: #e9e5f1; border-radius: 20px; height: 8px; overflow: hidden; margin-top: 10px; }
        .score-fill { height: 100%; background: #9a7ee0; border-radius: 20px; }
        .finding { border-bottom: 1px solid #eeeaf4; padding: 17px 0; }
        .finding:last-child { border: 0; }
        .finding-top { display: flex; justify-content: space-between; gap: 12px; align-items: center; }
        .finding h4 { margin: 0; font-size: 14px; }
        .priority { border-radius: 30px; padding: 5px 10px; font-size: 10px; font-weight: 700; white-space: nowrap; }
        .priority.high { background: #ffe5e5; color: #bd3030; }
        .priority.medium { background: #fff1d8; color: #a56a0b; }
        .priority.low { background: #e5f8ed; color: #16834b; }
        .finding p { color: #777286; font-size: 13px; line-height: 1.6; margin-bottom: 0; }
        .recommendation { background: #f7f5fc; padding: 13px; border-radius: 9px; margin-top: 12px; font-size: 13px; color: #544a70; }
        .empty { text-align: center; padding: 40px 20px; color: #858096; }
        .empty-icon { font-size: 38px; }
        .footer { text-align: center; color: #a09aad; font-size: 11px; padding: 30px 0 10px; }
        .progress-box { background: #f0ebff; border: 1px solid #e7defb; border-radius: 10px; padding: 15px; margin: 18px 0; color: #544a70; font-size: 13px; line-height: 1.6; }
        .report-actions { display: flex; gap: 12px; flex-wrap: wrap; margin: 18px 0; }
        .history-item {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 15px;
          padding: 18px;
          margin-top: 15px;
          border: 1px solid #ebe8f2;
          border-radius: 12px;
          background: #faf9fd;
        }
        .history-item h3 { margin: 0 0 8px; overflow-wrap: anywhere; }
        .history-item p { margin: 5px 0; overflow-wrap: anywhere; }
        .history-actions { display: flex; gap: 8px; flex-wrap: wrap; }
        .history-heading { display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; }
        .comparison-select {
          width: 100%;
          padding: 13px;
          margin-top: 9px;
          border: 1px solid #dcd7e9;
          border-radius: 9px;
          color: #29243b;
          background: white;
          outline: none;
        }
        .comparison-card {
          background: #faf9fd;
          border: 1px solid #ebe8f2;
          border-radius: 13px;
          padding: 20px;
          text-align: center;
          min-width: 0;
        }
        .comparison-card h3 { overflow-wrap: anywhere; }
        .comparison-score { font-size: 38px; font-weight: 800; color: #7055b8; margin: 15px 0 5px; }
        .comparison-bar { height: 9px; border-radius: 20px; background: #e5e0ef; overflow: hidden; margin-top: 9px; }
        .comparison-fill { height: 100%; border-radius: 20px; }
        .comparison-row { background: #f7f5fc; border-radius: 10px; padding: 16px; margin-top: 13px; }
        .comparison-winner { border: 2px solid #8b70d1 !important; background: #f4efff !important; }
        .winner-label { display: inline-block; background: #e5f8ed; color: #16834b; padding: 7px 13px; border-radius: 20px; font-size: 11px; font-weight: 800; margin-top: 10px; }
        .comparison-difference { font-size: 12px; color: #7055b8; font-weight: 700; margin-top: 10px; }
        .comparison-download { margin-top: 22px; display: flex; justify-content: flex-end; }
        .analytics-grid { display: grid; grid-template-columns: repeat(2,minmax(0,1fr)); gap: 18px; margin-top: 20px; }
        .chart-card { min-width: 0; }
        .chart-card h3 { margin: 0 0 5px; font-size: 16px; }
        .chart-subtitle { color: #9992a8; font-size: 11px; margin: 0 0 22px; }
        .metric-bar-item { margin: 20px 0; }
        .metric-bar-heading { display: flex; justify-content: space-between; gap: 10px; font-size: 13px; margin-bottom: 9px; }
        .metric-bar-heading strong { color: #7055b8; }
        .chart-track { height: 12px; background: #eeeaf5; border-radius: 20px; overflow: hidden; }
        .chart-fill { height: 100%; border-radius: 20px; background: linear-gradient(90deg,#7055b8,#a58be6); transition: width .5s ease; }
        .history-chart { height: 210px; display: flex; align-items: flex-end; gap: 12px; padding: 15px 5px 0; border-bottom: 1px solid #e9e5f0; }
        .history-chart-column { flex: 1; min-width: 0; height: 100%; display: flex; flex-direction: column; justify-content: flex-end; align-items: center; gap: 8px; }
        .history-chart-value { font-size: 11px; color: #7055b8; font-weight: 700; }
        .history-chart-bar { width: min(42px,85%); min-height: 3px; border-radius: 7px 7px 0 0; background: linear-gradient(180deg,#a58be6,#7055b8); transition: height .4s ease; }
        .history-chart-label { font-size: 10px; color: #898398; text-align: center; width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .chart-legend { color: #9992a8; font-size: 10px; margin-top: 12px; }
        .top-website { background: linear-gradient(120deg,#f3efff,#faf8ff); border: 1px solid #e9e2fa; border-radius: 12px; padding: 18px; margin-top: 15px; }
        .top-website h3 { margin: 8px 0; overflow-wrap: anywhere; }
        .top-score { color: #7055b8; font-size: 31px; font-weight: 800; }
        .top-website p { overflow-wrap: anywhere; }
        .analytics-empty { min-height: 190px; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; color: #928ba1; gap: 8px; }
        .analytics-empty span { font-size: 32px; }
        .analytics-empty p { font-size: 12px; margin: 0; }
        @media(max-width:1100px) {
          .stats-grid { grid-template-columns: repeat(2,minmax(0,1fr)); }
          .main { padding: 28px 25px; }
        }
        @media(max-width:850px) {
          .sidebar { width: 205px; }
          .main { padding: 24px 18px; }
        }
        @media(max-width:700px) {
          .analytics-grid { grid-template-columns: 1fr; }
        }
        @media(max-width:600px) {
          .app { display: block; }
          .sidebar { width: 100%; min-height: auto; padding: 17px; }
          .brand-sub { margin-bottom: 15px; }
          .nav-title, .sidebar-bottom { display: none; }
          .sidebar nav { display: flex; flex-wrap: wrap; gap: 5px; }
          .nav-btn { width: auto; margin: 0; padding: 9px; font-size: 11px; }
          .main { padding: 22px 15px; }
          .topbar { align-items: flex-start; }
          h1 { font-size: 23px; }
          .status { font-size: 10px; padding: 8px 10px; }
          .stats-grid, .persona-grid { grid-template-columns: 1fr; }
          .analyzer-input { flex-direction: column; }
          .welcome { padding: 24px; }
          .welcome h2 { font-size: 23px; }
          .finding-top { align-items: flex-start; flex-direction: column; }
          .history-item { flex-direction: column; align-items: flex-start; }
          .comparison-download { justify-content: flex-start; }
        }
      `}</style>

      {/* SIDEBAR */}
      <aside className="sidebar">
        <div className="brand">IntentLens <span>AI</span></div>
        <div className="brand-sub">INCLUSIVE INTELLIGENCE</div>

        <nav aria-label="Main navigation">
          <div className="nav-title">WORKSPACE</div>

          {navItems.map((item) => (
            <button
              key={item.id}
              className={`nav-btn ${activePage === item.id ? "active" : ""}`}
              onClick={() => {
                setActivePage(item.id);
                setError("");
              }}
            >
              <span>{item.icon}</span>
              {item.label}
            </button>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div>✦ IntentLens AI v7.0</div>
          <p>Making the web better for everyone.</p>
        </div>
      </aside>

      {/* MAIN CONTENT */}
      <main className="main">
        <header className="topbar">
          <div>
            <h1>{pageTitles[activePage]}</h1>
            <p>AI-powered website usability and accessibility analyzer</p>
          </div>
          <span className="status">● Analyzer Ready</span>
        </header>

        {/* DASHBOARD */}
        {activePage === "dashboard" && (
          <>
            <section className="welcome">
              <div className="welcome-label">INTELLIGENT WEBSITE ANALYTICS</div>
              <h2>Welcome to IntentLens AI ✨</h2>
              <p>
                Discover how people with different abilities and needs
                experience your website. Analyze usability, accessibility
                and inclusive user experience.
              </p>
              <br />
              <button
                className="secondary-btn"
                onClick={() => setActivePage("analyzer")}
              >
                Start Website Analysis →
              </button>
            </section>

            <div className="stats-grid">
              <StatCard label="Websites Analyzed" value={totalWebsites} icon="🌐" detail="Saved analysis reports" />
              <StatCard label="Average Website Score" value={totalWebsites ? `${averageScore}/100` : "--"} icon="📊" detail="Across saved analyses" />
              <StatCard label="Personas Completed" value={`${simulationHistory.length}/5`} icon="👥" detail="Current website simulation" />
              <StatCard
                label="Simulation Findings"
                value={simulationHistory.reduce(
                  (total, item) => total + item.findings.length,
                  0
                )}
                icon="🔍"
                detail="Current simulation findings"
              />
            </div>

            <h2 className="section-title">Analytics Overview</h2>

            <div className="analytics-grid">
              <section className="chart-card">
                <h3>📊 Average Performance Scores</h3>
                <p className="chart-subtitle">
                  Average category scores from your saved website analyses
                </p>

                {totalWebsites === 0 ? (
                  <div className="analytics-empty">
                    <span>📈</span>
                    <strong>No analytics available yet</strong>
                    <p>Analyze websites to see your performance metrics.</p>
                  </div>
                ) : (
                  analyticsMetrics.map((metric) => (
                    <MetricBar
                      key={metric.label}
                      label={metric.label}
                      value={metric.value}
                      icon={metric.icon}
                    />
                  ))
                )}
              </section>

              <section className="chart-card">
                <h3>📈 Website Score Trends</h3>
                <p className="chart-subtitle">
                  Overall scores from your latest saved analyses
                </p>

                {chartHistory.length === 0 ? (
                  <div className="analytics-empty">
                    <span>📉</span>
                    <strong>Your score chart will appear here</strong>
                    <p>Complete your first website analysis.</p>
                  </div>
                ) : (
                  <>
                    <div className="history-chart">
                      {chartHistory.map((item) => {
                        const value = Math.min(
                          100,
                          Math.max(0, Number(item.score || 0))
                        );

                        return (
                          <div className="history-chart-column" key={item.id}>
                            <span className="history-chart-value">{value}</span>
                            <div
                              className="history-chart-bar"
                              title={`${item.title}: ${value}/100`}
                              style={{ height: `${Math.max(3, value)}%` }}
                            />
                            <span className="history-chart-label">{item.title}</span>
                          </div>
                        );
                      })}
                    </div>
                    <div className="chart-legend">
                      ● Overall website score · Scale: 0–100
                    </div>
                  </>
                )}
              </section>

              <section className="chart-card">
                <h3>🏆 Highest-Scoring Website</h3>
                <p className="chart-subtitle">
                  Your best-performing analyzed website
                </p>

                {highestWebsite ? (
                  <div className="top-website">
                    <div>BEST ANALYSIS</div>
                    <h3>{highestWebsite.title}</h3>
                    <p>{highestWebsite.url}</p>
                    <div className="top-score">{highestWebsite.score}/100</div>
                    <p>Analyzed: {highestWebsite.analyzedAt}</p>
                    <button
                      className="primary-btn"
                      onClick={() => openHistoryItem(highestWebsite)}
                    >
                      View Best Report →
                    </button>
                  </div>
                ) : (
                  <div className="analytics-empty">
                    <span>🏆</span>
                    <strong>No top website yet</strong>
                    <p>Your highest score will appear here.</p>
                  </div>
                )}
              </section>

              <section className="chart-card">
                <h3>🕘 Recent Analyses</h3>
                <p className="chart-subtitle">
                  Your latest website analysis activity
                </p>

                {analysisHistory.length === 0 ? (
                  <div className="analytics-empty">
                    <span>🌐</span>
                    <strong>No recent activity</strong>
                    <p>Your analysis history will appear here.</p>
                  </div>
                ) : (
                  analysisHistory.slice(0, 5).map((item) => (
                    <div className="finding" key={item.id}>
                      <div className="finding-top">
                        <h4>{item.title}</h4>
                        <span className="priority low">{item.score}/100</span>
                      </div>
                      <p>{item.analyzedAt}</p>
                      <button
                        className="secondary-btn"
                        onClick={() => openHistoryItem(item)}
                      >
                        View Report
                      </button>
                    </div>
                  ))
                )}

                <button
                  className="primary-btn"
                  style={{ marginTop: 15 }}
                  onClick={() => setActivePage("history")}
                >
                  View All History →
                </button>
              </section>
            </div>

            <h2 className="section-title">Explore IntentLens AI</h2>

            <div className="persona-grid">
              <div className="panel">
                <h3>🌐 Website Analysis</h3>
                <p>Analyze website structure, accessibility and performance.</p>
                <button className="primary-btn" onClick={() => setActivePage("analyzer")}>Open Analyzer</button>
              </div>
              <div className="panel">
                <h3>👥 Inclusive Personas</h3>
                <p>Simulate five different user experiences.</p>
                <button className="primary-btn" onClick={() => setActivePage("personas")}>Explore Personas</button>
              </div>
              <div className="panel">
                <h3>🕘 Analysis History</h3>
                <p>Reopen your previous website analysis reports.</p>
                <button className="primary-btn" onClick={() => setActivePage("history")}>View History</button>
              </div>
              <div className="panel">
                <h3>⚖️ Website Comparison</h3>
                <p>Compare the scores of two analyzed websites.</p>
                <button className="primary-btn" onClick={() => setActivePage("comparison")}>Compare Websites</button>
              </div>
            </div>
          </>
        )}

        {/* WEBSITE ANALYZER */}
        {activePage === "analyzer" && (
          <section className="panel">
            <h3>Analyze Your Website</h3>
            <p>
              Enter a publicly accessible website URL to evaluate its
              usability, accessibility and performance.
            </p>

            <div className="analyzer-input">
              <input
                type="text"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !loading) analyzeWebsite();
                }}
                placeholder="Enter website URL..."
                aria-label="Website URL"
              />
              <button
                className="primary-btn"
                onClick={analyzeWebsite}
                disabled={loading}
              >
                {loading ? "Analyzing..." : "Analyze Website →"}
              </button>
            </div>

            {error && <div className="error">{error}</div>}

            {loading && (
              <div className="empty">
                <div className="empty-icon">🔍</div>
                <h3>Analyzing your website...</h3>
                <p>Please wait while IntentLens AI collects website information.</p>
              </div>
            )}

            <div className="recommendation">
              <strong>Tip:</strong> Try a public website such as
              https://www.wikipedia.org/ for a more detailed analysis.
            </div>
          </section>
        )}

        {/* ANALYSIS HISTORY */}
        {activePage === "history" && (
          <section className="panel">
            <div className="history-heading">
              <div>
                <h3>🕘 Previous Website Analyses</h3>
                <p>
                  View and reopen your previously analyzed websites.
                  Your latest 20 analyses are saved in this browser.
                </p>
              </div>

              {analysisHistory.length > 0 && (
                <button className="secondary-btn" onClick={clearAllHistory}>
                  Clear All History
                </button>
              )}
            </div>

            {analysisHistory.length === 0 ? (
              <div className="empty">
                <div className="empty-icon">📂</div>
                <h3>No Analysis History Yet</h3>
                <p>Analyze your first website to save its report here.</p>
                <button className="primary-btn" onClick={() => setActivePage("analyzer")}>
                  Analyze Website
                </button>
              </div>
            ) : (
              analysisHistory.map((item) => (
                <div className="history-item" key={item.id}>
                  <div>
                    <h3>{item.title}</h3>
                    <p>{item.url}</p>
                    <p>📅 {item.analyzedAt}</p>
                    <strong>Score: {item.score}/100</strong>
                  </div>
                  <div className="history-actions">
                    <button className="primary-btn" onClick={() => openHistoryItem(item)}>
                      View Report
                    </button>
                    <button className="secondary-btn" onClick={() => deleteHistoryItem(item.id)}>
                      Delete
                    </button>
                  </div>
                </div>
              ))
            )}
          </section>
        )}

        {/* WEBSITE COMPARISON */}
        {activePage === "comparison" && (
          <section className="panel">
            <h3>⚖️ Compare Website Performance</h3>
            <p>
              Compare two analyzed websites and identify differences in
              accessibility, usability and performance.
            </p>

            {analysisHistory.length < 2 ? (
              <div className="empty">
                <div className="empty-icon">🌐</div>
                <h3>Not Enough Website Analyses</h3>
                <p>
                  You need at least two saved website analyses to use
                  the comparison dashboard.
                </p>
                <button className="primary-btn" onClick={() => setActivePage("analyzer")}>
                  Analyze Another Website
                </button>
              </div>
            ) : (
              <>
                <div style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit,minmax(220px,1fr))",
                  gap: 15,
                  marginTop: 22
                }}>
                  <div>
                    <label><strong>First Website</strong></label>
                    <select
                      className="comparison-select"
                      value={compareFirst}
                      onChange={(e) => setCompareFirst(e.target.value)}
                    >
                      <option value="">Select first website</option>
                      {analysisHistory.map((item) => (
                        <option key={item.id} value={String(item.id)}>
                          {item.title} · {item.analyzedAt}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label><strong>Second Website</strong></label>
                    <select
                      className="comparison-select"
                      value={compareSecond}
                      onChange={(e) => setCompareSecond(e.target.value)}
                    >
                      <option value="">Select second website</option>
                      {analysisHistory.map((item) => (
                        <option key={item.id} value={String(item.id)}>
                          {item.title} · {item.analyzedAt}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {firstWebsite && secondWebsite && (
                  <>
                    {firstWebsite.id === secondWebsite.id ? (
                      <div className="error">
                        Please select two different analyses.
                      </div>
                    ) : (
                      <>
                        <h3 style={{ marginTop: 30 }}>🏆 Comparison Results</h3>

                        <div style={{
                          display: "grid",
                          gridTemplateColumns: "repeat(auto-fit,minmax(200px,1fr))",
                          gap: 15,
                          marginTop: 18
                        }}>
                          {[firstWebsite, secondWebsite].map((item) => {
                            const isWinner = comparisonWinner?.id === item.id;

                            return (
                              <div
                                className={`comparison-card ${isWinner ? "comparison-winner" : ""}`}
                                key={item.id}
                              >
                                {isWinner && (
                                  <div className="winner-label">🏆 OVERALL WINNER</div>
                                )}
                                <h3>{item.title}</h3>
                                <p style={{ overflowWrap: "anywhere" }}>{item.url}</p>
                                <div className="comparison-score">{item.score}/100</div>
                                <span style={{ color: "#777286", fontSize: 12 }}>Overall Score</span>
                              </div>
                            );
                          })}
                        </div>

                        <h3 style={{ marginTop: 28 }}>📊 Detailed Performance Breakdown</h3>

                        {comparisonMetrics.map((metric) => {
                          const difference = Math.abs(metric.first - metric.second);
                          const metricWinner =
                            metric.first > metric.second
                              ? firstWebsite.title
                              : metric.second > metric.first
                                ? secondWebsite.title
                                : null;

                          return (
                            <div className="comparison-row" key={metric.label}>
                              <strong>{metric.label}</strong>

                              <div style={{
                                display: "grid",
                                gridTemplateColumns: "1fr 1fr",
                                gap: 15,
                                marginTop: 12
                              }}>
                                <div>
                                  <p style={{ margin: "0 0 6px", fontSize: 12 }}>{firstWebsite.title}</p>
                                  <strong style={{ color: "#7055b8", fontSize: 20 }}>{metric.first}/100</strong>
                                </div>
                                <div>
                                  <p style={{ margin: "0 0 6px", fontSize: 12 }}>{secondWebsite.title}</p>
                                  <strong style={{ color: "#25a58a", fontSize: 20 }}>{metric.second}/100</strong>
                                </div>
                              </div>

                              <div style={{ marginTop: 12 }}>
                                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, color: "#777286" }}>
                                  <span>{firstWebsite.title}</span>
                                  <span>{metric.first}/100</span>
                                </div>
                                <div className="comparison-bar">
                                  <div className="comparison-fill" style={{ width: `${Math.min(100, Math.max(0, metric.first))}%`, background: "#8064c6" }} />
                                </div>
                              </div>

                              <div style={{ marginTop: 10 }}>
                                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, color: "#777286" }}>
                                  <span>{secondWebsite.title}</span>
                                  <span>{metric.second}/100</span>
                                </div>
                                <div className="comparison-bar">
                                  <div className="comparison-fill" style={{ width: `${Math.min(100, Math.max(0, metric.second))}%`, background: "#25a58a" }} />
                                </div>
                              </div>

                              <div className="comparison-difference">
                                {metricWinner
                                  ? `${metricWinner} leads by ${difference} points.`
                                  : "Both websites have equal scores."}
                              </div>
                            </div>
                          );
                        })}

                        <div className="progress-box" style={{ marginTop: 22 }}>
                          <h3>🏆 Overall Comparison Summary</h3>
                          {comparisonWinner ? (
                            <p>
                              <strong>{comparisonWinner.title}</strong> is the overall winner
                              with a score of <strong>{comparisonWinner.score}/100</strong>.
                              The score difference is{" "}
                              <strong>{Math.abs(firstWebsite.score - secondWebsite.score)} points</strong>.
                            </p>
                          ) : (
                            <p>Both websites have the same overall score. This comparison is a tie.</p>
                          )}
                          <p>
                            Review the individual category differences to understand each
                            website's strengths and areas that need improvement.
                          </p>
                        </div>

                        <div className="comparison-download">
                          <button className="pdf-btn" onClick={downloadComparisonPDF}>
                            📄 Download Comparison PDF
                          </button>
                        </div>
                      </>
                    )}
                  </>
                )}

                {error && <div className="error">{error}</div>}
              </>
            )}
          </section>
        )}

        {/* ANALYSIS RESULTS */}
        {activePage === "results" && (
          <>
            {!result ? (
              <div className="panel empty">
                <div className="empty-icon">📊</div>
                <h3>No analysis results yet</h3>
                <p>Analyze a website to view its report here.</p>
                <button className="primary-btn" onClick={() => setActivePage("analyzer")}>
                  Analyze Website
                </button>
              </div>
            ) : (
              <>
                <section className="report-header">
                  <p>WEBSITE ANALYSIS REPORT</p>
                  <h2>{title}</h2>
                  <p>{url}</p>
                  <div className="score">{score}/100</div>
                  <div className="score-caption">{result.rating || "Overall Website Score"}</div>
                  <div className="score-track">
                    <div className="score-fill" style={{ width: `${Math.min(100, Math.max(0, score))}%` }} />
                  </div>
                </section>

                <div className="stats-grid">
                  <StatCard label="Accessibility" value={`${result.scores?.accessibility ?? "--"}/100`} icon="♿" />
                  <StatCard label="Usability" value={`${result.scores?.usability ?? "--"}/100`} icon="✨" />
                  <StatCard label="Performance" value={`${result.scores?.performance ?? "--"}/100`} icon="⚡" />
                  <StatCard label="Loading Time" value={result.loading_time_seconds != null ? `${result.loading_time_seconds}s` : "--"} icon="⏱️" />
                </div>

                <section className="panel">
                  <h3>Website Information</h3>
                  <p><strong>Website:</strong> {title}</p>
                  <p><strong>URL:</strong> {url}</p>
                  <p><strong>Headings:</strong> {getValue(result.page_structure?.h1_count, 0)}</p>
                  <p><strong>Links:</strong> {getValue(result.page_structure?.links, 0)}</p>
                  <p><strong>Buttons:</strong> {getValue(result.page_structure?.buttons, 0)}</p>
                  <p><strong>Images:</strong> {getValue(result.page_structure?.images, 0)}</p>
                </section>

                <div className="report-actions">
                  <button className="primary-btn" onClick={() => setActivePage("personas")}>
                    Simulate User Experience →
                  </button>
                  <button className="pdf-btn" onClick={downloadPDF} disabled={simulationHistory.length !== 5}>
                    📄 Generate PDF Report
                  </button>
                </div>

                <div className="progress-box">
                  Persona simulations completed: <strong>{simulationHistory.length}/5</strong>.
                  Complete all five simulations to generate the consolidated PDF.
                </div>

                {error && <div className="error">{error}</div>}
              </>
            )}
          </>
        )}

        {/* USER PERSONAS */}
        {activePage === "personas" && (
          <>
            {!result && (
              <div className="panel">
                <h3>First, analyze a website</h3>
                <p>You need an analysis result before running persona simulations.</p>
                <button className="primary-btn" onClick={() => setActivePage("analyzer")}>
                  Go to Website Analyzer
                </button>
              </div>
            )}

            <h2 className="section-title">Choose a User Persona</h2>
            <p style={{ color: "#777286", fontSize: 13, marginBottom: 18 }}>
              Select a persona to simulate how that user may experience the analyzed website.
            </p>

            <div className="progress-box">
              <strong>{simulationHistory.length}/5</strong> persona simulations completed.
              {simulationHistory.length === 5
                ? " All personas are ready for your PDF report!"
                : " Complete the remaining simulations to unlock the PDF report."}
            </div>

            <div className="persona-grid">
              {personas.map((persona) => {
                const completed = simulationHistory.some(
                  (item) => item.personaName === persona.name
                );

                return (
                  <div
                    className="persona-card"
                    key={persona.name}
                    onClick={() => result && simulatePersona(persona.name)}
                    role="button"
                    tabIndex={result ? 0 : -1}
                    aria-disabled={!result}
                    onKeyDown={(e) => {
                      if (result && (e.key === "Enter" || e.key === " ")) {
                        e.preventDefault();
                        simulatePersona(persona.name);
                      }
                    }}
                    style={{
                      opacity: result ? 1 : 0.55,
                      cursor: result ? "pointer" : "not-allowed",
                    }}
                  >
                    <div className="persona-icon">{persona.icon}</div>
                    <h3>{persona.name}</h3>
                    <p>{persona.description}</p>
                    <span style={{ color: "#7055b8", fontWeight: 700, fontSize: 12 }}>
                      {completed ? "✓ Completed · Run again →" : "Simulate Experience →"}
                    </span>
                  </div>
                );
              })}
            </div>

            {simulation && (
              <section style={{ marginTop: 28 }}>
                <div className="report-header">
                  <p>SIMULATION REPORT</p>
                  <h2>{simulation.personaName} Experience</h2>
                  <p>{simulation.website} · Generated {simulation.generatedAt}</p>
                  <div className="score">{simulation.findings.length}</div>
                  <div className="score-caption">Simulation Findings</div>
                </div>

                <div className="report-card">
                  <h3>Simulation Findings</h3>
                  {simulation.findings.map((finding, index) => (
                    <div className="finding" key={`${finding.title}-${index}`}>
                      <div className="finding-top">
                        <h4>{index + 1}. {finding.title}</h4>
                        <span className={`priority ${findingColor(finding.status)}`}>
                          {finding.status}
                        </span>
                      </div>
                      <p>{finding.recommendation}</p>
                    </div>
                  ))}
                </div>

                <div className="report-card" style={{ marginTop: 18 }}>
                  <h3>Backend Intelligence Recommendations</h3>
                  {simulation.recommendations.length > 0 ? (
                    simulation.recommendations.map((recommendation, index) => (
                      <div className="recommendation" key={index}>
                        <strong>{recommendation.category || "Recommendation"}</strong>
                        <p>{recommendation.finding || ""}</p>
                        <p>{recommendation.recommendation || recommendation}</p>
                        {recommendation.solution && (
                          <p><strong>Solution:</strong> {recommendation.solution}</p>
                        )}
                      </div>
                    ))
                  ) : (
                    <p>No additional backend recommendations were returned.</p>
                  )}
                </div>

                <div className="report-actions">
                  <button className="secondary-btn" onClick={() => setSimulation(null)}>
                    Clear Current Report
                  </button>
                  <button className="pdf-btn" onClick={downloadPDF} disabled={simulationHistory.length !== 5}>
                    📄 Generate Professional PDF
                  </button>
                </div>

                {error && <div className="error">{error}</div>}
              </section>
            )}
          </>
        )}

        <div className="footer">
          IntentLens AI © 2026 · Inclusive Intelligence for Everyone
        </div>
      </main>
    </div>
  );
}

export default App;
