
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, HttpUrl
from playwright.sync_api import sync_playwright
from urllib.parse import urlparse
import socket
import ipaddress
import time


# ==========================================
# 1. APPLICATION CONFIGURATION
# ==========================================

app = FastAPI(
    title="IntentLens AI",
    description=(
        "AI-powered website usability and accessibility analyzer "
        "with personalized user persona recommendations."
    ),
    version="4.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_methods=["*"],
    allow_headers=["*"],
)


class AnalyzeRequest(BaseModel):
    url: HttpUrl


# ==========================================
# 2. WEBSITE URL VALIDATION
# ==========================================

def check_public_url(url):

    parsed = urlparse(str(url))

    if parsed.scheme not in ["http", "https"]:
        raise ValueError("Only HTTP and HTTPS websites are allowed.")

    if parsed.username or parsed.password:
        raise ValueError("URLs containing login credentials are not allowed.")

    hostname = parsed.hostname

    if not hostname:
        raise ValueError("Invalid website address.")

    try:
        addresses = socket.getaddrinfo(hostname, None)

        for address in addresses:
            ip = ipaddress.ip_address(address[4][0])

            if not ip.is_global:
                raise ValueError("Private or local websites are not allowed.")

    except socket.gaierror:
        raise ValueError("Website address could not be found.")

    return str(url)


# ==========================================
# 3. SCORE CALCULATIONS
# ==========================================

def calculate_accessibility_score(violations):

    score = 100

    impact_weights = {
        "critical": 15,
        "serious": 8,
        "moderate": 4,
        "minor": 2
    }

    for violation in violations:

        impact = violation.get("severity", "moderate")
        affected = violation.get("affected_elements", 1)

        weight = impact_weights.get(impact, 3)

        score -= min(weight * affected, weight * 3)

    return max(0, min(100, score))


def calculate_usability_score(data):

    score = 100

    if not data["title"]:
        score -= 20

    if data["h1_count"] == 0:
        score -= 15

    if data["h1_count"] > 1:
        score -= 10

    if data["links"] == 0:
        score -= 15

    if data["unnamed_links"] > 0:
        score -= min(data["unnamed_links"] * 5, 20)

    if data["buttons"] == 0:
        score -= 5

    if data["navigation"] == 0:
        score -= 10

    if not data["language"]:
        score -= 10

    return max(0, min(100, score))


def calculate_performance_score(load_time):

    if load_time <= 1:
        return 100
    elif load_time <= 2:
        return 90
    elif load_time <= 3:
        return 80
    elif load_time <= 5:
        return 65
    elif load_time <= 8:
        return 45
    else:
        return 25


def calculate_overall_score(accessibility, usability, performance):

    score = (
        accessibility * 0.50
        + usability * 0.30
        + performance * 0.20
    )

    return round(score)


def get_rating(score):

    if score >= 90:
        return "Excellent"
    elif score >= 75:
        return "Good"
    elif score >= 60:
        return "Average"
    elif score >= 40:
        return "Needs Improvement"
    else:
        return "Poor"


# ==========================================
# 4. AUTOMATED USABILITY CHECKS
# ==========================================

def run_usability_checks(page):

    return page.evaluate("""
    () => {

        // TEXT READABILITY

        const textElements = Array.from(
            document.querySelectorAll(
                'p, li, a, button, label, span, h1, h2, h3, h4'
            )
        ).filter(el => {

            const style = getComputedStyle(el);

            return el.innerText.trim() &&
                   style.display !== 'none' &&
                   style.visibility !== 'hidden';
        });

        const smallText = [];
        const fontSizes = [];

        textElements.forEach(el => {

            const size = parseFloat(
                getComputedStyle(el).fontSize
            );

            if (!isNaN(size)) {

                fontSizes.push(size);

                if (size < 14) {

                    smallText.push({
                        element: el.tagName.toLowerCase(),
                        text: el.innerText.trim().slice(0, 80),
                        font_size_px: Math.round(size * 100) / 100
                    });
                }
            }
        });

        const averageFontSize = fontSizes.length
            ? fontSizes.reduce((a, b) => a + b, 0) / fontSizes.length
            : 0;


        // COLOUR CONTRAST

        function parseColor(color) {

            const match = color.match(
                /rgba?\\(([^)]+)\\)/
            );

            if (!match) return null;

            const values = match[1].split(',').map(
                value => parseFloat(value)
            );

            return {
                r: values[0],
                g: values[1],
                b: values[2],
                a: values.length > 3 ? values[3] : 1
            };
        }

        function composite(fg, bg) {

            const alpha = fg.a;

            return {
                r: fg.r * alpha + bg.r * (1 - alpha),
                g: fg.g * alpha + bg.g * (1 - alpha),
                b: fg.b * alpha + bg.b * (1 - alpha),
                a: 1
            };
        }

        function luminance(color) {

            const channels = [
                color.r,
                color.g,
                color.b
            ].map(value => {

                value = value / 255;

                return value <= 0.04045
                    ? value / 12.92
                    : Math.pow((value + 0.055) / 1.055, 2.4);
            });

            return (
                0.2126 * channels[0] +
                0.7152 * channels[1] +
                0.0722 * channels[2]
            );
        }

        function getContrastRatio(fg, bg) {

            const l1 = luminance(fg);
            const l2 = luminance(bg);

            return (
                (Math.max(l1, l2) + 0.05) /
                (Math.min(l1, l2) + 0.05)
            );
        }

        function getBackground(el) {

            let current = el;

            while (
                current &&
                current !== document.documentElement
            ) {

                const bg = parseColor(
                    getComputedStyle(current).backgroundColor
                );

                if (bg && bg.a >= 0.99) {
                    return bg;
                }

                current = current.parentElement;
            }

            return {
                r: 255,
                g: 255,
                b: 255,
                a: 1
            };
        }

        const contrastProblems = [];
        let contrastChecked = 0;

        textElements.forEach(el => {

            const style = getComputedStyle(el);
            const fg = parseColor(style.color);

            if (!fg || fg.a === 0) return;

            const bg = getBackground(el);
            const finalFg = composite(fg, bg);

            const ratio = getContrastRatio(finalFg, bg);

            const fontSize = parseFloat(style.fontSize);
            const isBold = parseInt(style.fontWeight) >= 700;

            const isLargeText =
                fontSize >= 24 ||
                (fontSize >= 18.66 && isBold);

            const requiredRatio = isLargeText ? 3 : 4.5;

            contrastChecked++;

            if (ratio < requiredRatio) {

                contrastProblems.push({
                    element: el.tagName.toLowerCase(),
                    text: el.innerText.trim().slice(0, 60),
                    contrast_ratio: Math.round(ratio * 100) / 100,
                    required_ratio: requiredRatio
                });
            }
        });


        // BUTTON SIZE

        const buttonElements = Array.from(
            document.querySelectorAll(
                'button, input[type="button"], ' +
                'input[type="submit"], [role="button"]'
            )
        ).filter(el => {

            const rect = el.getBoundingClientRect();
            const style = getComputedStyle(el);

            return rect.width > 0 &&
                   rect.height > 0 &&
                   style.visibility !== 'hidden';
        });

        const smallButtons = [];

        buttonElements.forEach(el => {

            const rect = el.getBoundingClientRect();

            if (rect.width < 24 || rect.height < 24) {

                smallButtons.push({
                    text: (
                        el.innerText ||
                        el.value ||
                        ''
                    ).trim().slice(0, 60),

                    width_px: Math.round(rect.width),
                    height_px: Math.round(rect.height)
                });
            }
        });


        // KEYBOARD ACCESSIBILITY

        const interactiveElements = Array.from(
            document.querySelectorAll(
                'a[href], button, input, select, textarea, ' +
                '[role="button"], [role="link"], [onclick]'
            )
        ).filter(el => {

            const rect = el.getBoundingClientRect();

            return rect.width > 0 && rect.height > 0;
        });

        const notKeyboardFocusable = [];

        interactiveElements.forEach(el => {

            const tag = el.tagName.toLowerCase();

            const isNativeFocusable = [
                'a',
                'button',
                'input',
                'select',
                'textarea'
            ].includes(tag);

            const isFocusable = el.tabIndex >= 0;

            if (!isNativeFocusable && !isFocusable) {

                notKeyboardFocusable.push({
                    element: tag,
                    role: el.getAttribute('role'),
                    text: (el.innerText || '').trim().slice(0, 60)
                });
            }
        });


        // FINAL RESULTS

        return {

            readability: {
                elements_checked: textElements.length,

                average_font_size_px:
                    Math.round(averageFontSize * 100) / 100,

                small_text_count: smallText.length,

                small_text_examples: smallText.slice(0, 10)
            },

            color_contrast: {
                elements_checked: contrastChecked,

                problems_count: contrastProblems.length,

                problems: contrastProblems.slice(0, 15)
            },

            button_metrics: {
                buttons_checked: buttonElements.length,

                small_buttons_count: smallButtons.length,

                small_buttons: smallButtons.slice(0, 15)
            },

            keyboard_accessibility: {
                interactive_elements_checked:
                    interactiveElements.length,

                non_focusable_count:
                    notKeyboardFocusable.length,

                non_focusable_elements:
                    notKeyboardFocusable.slice(0, 15)
            }
        };
    }
    """)


# ==========================================
# 5. SMART RECOMMENDATION ENGINE
# ==========================================

def generate_recommendations(data, violations):

    recommendations = []

    if not data["title"]:

        recommendations.append({
            "category": "SEO & Usability",
            "priority": "High",
            "recommendation": "Add a descriptive page title.",
            "solution": "Use a meaningful HTML title element."
        })

    if data["h1_count"] == 0:

        recommendations.append({
            "category": "Page Structure",
            "priority": "High",
            "recommendation": "Add a main heading.",
            "solution": "Use an H1 element to describe the main page content."
        })

    if data["h1_count"] > 1:

        recommendations.append({
            "category": "Page Structure",
            "priority": "Medium",
            "recommendation": "Review multiple main headings.",
            "solution": "Organize the page using a clear heading hierarchy."
        })

    if data["images_missing_alt"] > 0:

        recommendations.append({
            "category": "Accessibility",
            "priority": "High",
            "recommendation": "Add alternative text to informative images.",
            "solution": "Use descriptive alt attributes. Decorative images can use alt=''."
        })

    if data["unnamed_buttons"] > 0:

        recommendations.append({
            "category": "Accessibility",
            "priority": "High",
            "recommendation": "Improve button accessible names.",
            "solution": "Add meaningful button text or an appropriate aria-label."
        })

    if data["unnamed_links"] > 0:

        recommendations.append({
            "category": "Accessibility",
            "priority": "High",
            "recommendation": "Improve link descriptions.",
            "solution": "Give links meaningful text or an accessible name."
        })

    if data["navigation"] == 0:

        recommendations.append({
            "category": "Navigation",
            "priority": "Medium",
            "recommendation": "Add a navigation landmark.",
            "solution": "Use a semantic nav element for important navigation links."
        })

    if not data["language"]:

        recommendations.append({
            "category": "Accessibility",
            "priority": "Medium",
            "recommendation": "Specify the page language.",
            "solution": "Add a suitable lang attribute to the HTML element."
        })

    if data["load_time"] > 3:

        recommendations.append({
            "category": "Performance",
            "priority": "Medium",
            "recommendation": "Improve website loading speed.",
            "solution": "Optimize images, reduce unnecessary scripts and enable caching."
        })

    for violation in violations:

        recommendations.append({
            "category": "WCAG Accessibility",
            "priority": violation["severity"].capitalize(),
            "recommendation": violation["help"],
            "solution": violation["description"],
            "help_url": violation["help_url"],
            "rule": violation["issue"]
        })

    if not recommendations:

        recommendations.append({
            "category": "General",
            "priority": "Low",
            "recommendation": "Your website passed the current automated checks.",
            "solution": "Continue testing with real users and assistive technologies."
        })

    return recommendations


# ==========================================
# 6. PERSONA-BASED AI RECOMMENDATION ENGINE
# ==========================================

def generate_persona_recommendations(data, usability_checks, violations):

    personas = {
        "Elderly User": [],
        "Visually Impaired User": [],
        "Non-Native Speaker": [],
        "Slow Internet User": [],
        "Beginner User": []
    }

    def add(persona, category, priority, finding, solution):

        personas[persona].append({
            "category": category,
            "priority": priority,
            "finding": finding,
            "recommendation": solution
        })


    # --------------------------------------
    # ELDERLY USER
    # --------------------------------------

    readability = usability_checks["readability"]

    if readability["small_text_count"] > 0:

        add(
            "Elderly User",
            "Readability",
            "High",
            f'{readability["small_text_count"]} small text elements detected.',
            "Increase font size, use readable fonts and provide comfortable spacing."
        )

    else:

        add(
            "Elderly User",
            "Readability",
            "Medium",
            "No major small-text issue was detected, but readability needs manual validation.",
            "Use clear fonts, comfortable font sizes and sufficient line spacing."
        )

    contrast = usability_checks["color_contrast"]

    if contrast["problems_count"] > 0:

        add(
            "Elderly User",
            "Colour Contrast",
            "High",
            f'{contrast["problems_count"]} possible colour contrast problems detected.',
            "Improve text and background contrast to meet WCAG contrast requirements."
        )

    else:

        add(
            "Elderly User",
            "Colour Contrast",
            "Medium",
            "Automated contrast checks did not identify problems, but visual validation is still needed.",
            "Maintain strong contrast and avoid relying on colour alone."
        )

    button_metrics = usability_checks["button_metrics"]

    if button_metrics["small_buttons_count"] > 0:

        add(
            "Elderly User",
            "Button Accessibility",
            "High",
            f'{button_metrics["small_buttons_count"]} small interactive controls detected.',
            "Increase button dimensions and provide sufficient spacing."
        )

    else:

        add(
            "Elderly User",
            "Button Accessibility",
            "Medium",
            "No undersized buttons were detected by the current automated check.",
            "Use large, clearly labelled controls and test them with older users."
        )

    if data["navigation"] > 5:

        add(
            "Elderly User",
            "Navigation",
            "Medium",
            "Multiple navigation landmarks were detected.",
            "Keep navigation simple, consistent and grouped into meaningful sections."
        )

    else:

        add(
            "Elderly User",
            "Navigation",
            "Medium",
            "Navigation complexity requires manual review.",
            "Keep important navigation options easy to locate and understand."
        )

    keyboard = usability_checks["keyboard_accessibility"]

    if keyboard["non_focusable_count"] > 0:

        add(
            "Elderly User",
            "Keyboard Accessibility",
            "High",
            f'{keyboard["non_focusable_count"]} interactive elements may not be keyboard accessible.',
            "Ensure all interactive elements can be reached and operated using a keyboard."
        )

    else:

        add(
            "Elderly User",
            "Keyboard Accessibility",
            "Medium",
            "No obvious non-focusable custom controls were detected.",
            "Manually test keyboard navigation and visible focus indicators."
        )


    # --------------------------------------
    # VISUALLY IMPAIRED USER
    # --------------------------------------

    if data["images_missing_alt"] > 0:

        add(
            "Visually Impaired User",
            "Image Accessibility",
            "High",
            f'{data["images_missing_alt"]} images have missing or empty alt text.',
            "Add meaningful alternative text to informative images. "
            "Use empty alt attributes for decorative images."
        )

    else:

        add(
            "Visually Impaired User",
            "Image Accessibility",
            "Medium",
            "No images with missing or empty alt attributes were detected.",
            "Verify that image descriptions are meaningful and decorative images are correctly ignored."
        )

    if data["unnamed_buttons"] > 0:

        add(
            "Visually Impaired User",
            "Screen Reader Accessibility",
            "High",
            f'{data["unnamed_buttons"]} buttons have no detected accessible name.',
            "Add descriptive button text or suitable aria-label attributes."
        )

    else:

        add(
            "Visually Impaired User",
            "Screen Reader Accessibility",
            "Medium",
            "No unnamed buttons were detected by the current check.",
            "Test button names and interactions using a screen reader."
        )

    if data["unnamed_links"] > 0:

        add(
            "Visually Impaired User",
            "Link Accessibility",
            "High",
            f'{data["unnamed_links"]} links have no detected accessible name.',
            "Provide meaningful link text or accessible labels for every link."
        )

    else:

        add(
            "Visually Impaired User",
            "Link Accessibility",
            "Medium",
            "No unnamed links were detected by the current check.",
            "Ensure link descriptions communicate their destinations clearly."
        )

    if not data["language"]:

        add(
            "Visually Impaired User",
            "Screen Reader Support",
            "Medium",
            "The page language is not declared.",
            "Add the correct lang attribute to the HTML element."
        )

    else:

        add(
            "Visually Impaired User",
            "Screen Reader Support",
            "Low",
            f'Page language is declared as {data["language"]}.',
            "Verify that language changes within the page are also correctly identified."
        )

    add(
        "Visually Impaired User",
        "Screen Reader Testing",
        "Medium",
        "Automated checks cannot fully reproduce screen-reader experiences.",
        "Manually test headings, landmarks, forms, images and interactive controls with a screen reader."
    )


    # --------------------------------------
    # NON-NATIVE SPEAKER
    # --------------------------------------

    if not data["language"]:

        add(
            "Non-Native Speaker",
            "Language Support",
            "High",
            "The page language is not declared.",
            "Declare the correct language using the HTML lang attribute."
        )

    else:

        add(
            "Non-Native Speaker",
            "Language Support",
            "Low",
            f'Page language is declared as {data["language"]}.',
            "Provide language options where appropriate and identify language changes within content."
        )

    add(
        "Non-Native Speaker",
        "Content Clarity",
        "Medium",
        "Reading difficulty and translation support are not measured.",
        "Use simple sentences, explain unfamiliar terms and provide language options where appropriate."
    )

    add(
        "Non-Native Speaker",
        "Content Organization",
        "Medium",
        f'{len(data.get("headings", []))} headings were detected.',
        "Use descriptive headings, short paragraphs, bullet points and clear instructions."
    )


    # --------------------------------------
    # SLOW INTERNET USER
    # --------------------------------------

    if data["load_time"] > 3:

        add(
            "Slow Internet User",
            "Loading Performance",
            "High",
            f'Page loading time is {data["load_time"]} seconds.',
            "Compress images, reduce unnecessary scripts and enable browser caching."
        )

    else:

        add(
            "Slow Internet User",
            "Loading Performance",
            "Low",
            f'Page loading time is {data["load_time"]} seconds.',
            "Continue optimizing loading performance and test the website on slower networks."
        )

    performance_score = calculate_performance_score(data["load_time"])

    add(
        "Slow Internet User",
        "Performance Optimization",
        "Medium" if performance_score < 90 else "Low",
        f"Current performance score is {performance_score}/100.",
        "Use caching, optimize network requests and minimize unnecessary resources."
    )

    add(
        "Slow Internet User",
        "Low Bandwidth",
        "Medium",
        f'{data["images"]} images were detected, but total transferred bytes are not measured.',
        "Measure image sizes and total page resource weight. Test using network throttling."
    )


    # --------------------------------------
    # BEGINNER USER
    # --------------------------------------

    if data["navigation"] == 0:

        add(
            "Beginner User",
            "Navigation",
            "High",
            "No navigation landmark was detected.",
            "Provide a clearly labelled and consistent navigation area."
        )

    else:

        add(
            "Beginner User",
            "Navigation",
            "Low",
            f'{data["navigation"]} navigation landmarks were detected.',
            "Keep navigation labels familiar and organize related options together."
        )

    if data["unnamed_buttons"] > 0 or data["unnamed_links"] > 0:

        add(
            "Beginner User",
            "Understandable Controls",
            "High",
            "Some interactive controls do not have clear accessible names.",
            "Use descriptive labels that explain what happens when a control is selected."
        )

    else:

        add(
            "Beginner User",
            "Understandable Controls",
            "Low",
            "No unnamed buttons or links were detected by the current checks.",
            "Use familiar labels and explain important actions clearly."
        )

    if data["h1_count"] != 1:

        add(
            "Beginner User",
            "Page Structure",
            "Medium",
            f'{data["h1_count"]} main H1 headings were detected.',
            "Use one clear main heading and meaningful section headings."
        )

    else:

        add(
            "Beginner User",
            "Page Structure",
            "Low",
            "One main H1 heading was detected.",
            "Maintain a logical heading hierarchy throughout the page."
        )

    add(
        "Beginner User",
        "Ease of Use",
        "Medium",
        "First-time visitor understanding cannot be fully measured automatically.",
        "Use simple instructions, familiar icons, helpful messages and a consistent layout."
    )


    # --------------------------------------
    # WCAG ISSUES FOR ALL PERSONAS
    # --------------------------------------

    for violation in violations:

        for persona in personas:

            add(
                persona,
                "WCAG Accessibility",
                violation.get("severity", "Medium").capitalize(),
                violation.get("help", "Accessibility issue detected."),
                violation.get("description", "Review this accessibility issue.")
            )


    # --------------------------------------
    # RETURN DIRECT LISTS FOR FRONTEND
    # --------------------------------------

    return personas


# ==========================================
# 7. HOME AND HEALTH ENDPOINTS
# ==========================================

@app.get("/")
def home():

    return {
        "message": "Welcome to IntentLens AI!",
        "version": "4.0.0",
        "status": "Backend is running successfully"
    }


@app.get("/health")
def health_check():

    return {
        "status": "healthy",
        "version": "4.0.0"
    }


# ==========================================
# 8. MAIN WEBSITE ANALYZER
# ==========================================

@app.post("/api/analyze")
def analyze_website(request: AnalyzeRequest):

    try:

        website_url = check_public_url(str(request.url))

        with sync_playwright() as p:

            browser = p.chromium.launch(headless=True)

            try:

                page = browser.new_page(
                    viewport={
                        "width": 1366,
                        "height": 768
                    }
                )

                start_time = time.time()

                page.goto(
                    website_url,
                    wait_until="domcontentloaded",
                    timeout=30000
                )

                load_time = round(
                    time.time() - start_time,
                    2
                )

                title = page.title()

                headings = page.locator(
                    "h1, h2, h3"
                ).all_text_contents()

                h1_count = page.locator("h1").count()

                links = page.locator("a").count()

                buttons = page.locator("button").count()

                images = page.locator("img").count()

                navigation = page.locator(
                    "nav, [role='navigation']"
                ).count()

                language = page.locator(
                    "html"
                ).get_attribute("lang")

                missing_alt = page.locator(
                    "img:not([alt]), img[alt='']"
                ).count()

                unnamed_buttons = page.locator(
                    "button:not([aria-label])"
                ).evaluate_all("""
                    elements => elements.filter(
                        element => !element.innerText.trim()
                    ).length
                """)

                unnamed_links = page.locator(
                    "a"
                ).evaluate_all("""
                    elements => elements.filter(element => {

                        const text = element.innerText.trim();

                        const aria = element.getAttribute("aria-label");

                        const title = element.getAttribute("title");

                        const hasImageAlt = Array.from(
                            element.querySelectorAll("img")
                        ).some(img => img.alt.trim());

                        return !text && !aria && !title && !hasImageAlt;
                    }).length
                """)

                screenshot_path = "backend_screenshot.png"

                page.screenshot(
                    path=screenshot_path,
                    full_page=True
                )


                # AUTOMATED USABILITY ANALYSIS

                usability_checks = run_usability_checks(page)


                # AXE-CORE ACCESSIBILITY TESTING

                axe_results = {

                    "violations": [],

                    "passes": 0,

                    "incomplete": 0,

                    "inapplicable": 0
                }

                axe_status = "unavailable"

                try:

                    page.add_script_tag(
                        url="https://cdnjs.cloudflare.com/ajax/libs/axe-core/4.10.3/axe.min.js"
                    )

                    axe_results = page.evaluate("""
                        async () => {

                            const results = await axe.run(document, {

                                runOnly: {

                                    type: "tag",

                                    values: [
                                        "wcag2a",
                                        "wcag2aa",
                                        "wcag21a",
                                        "wcag21aa"
                                    ]
                                }
                            });

                            return {

                                violations: results.violations.map(v => ({

                                    id: v.id,

                                    impact: v.impact,

                                    description: v.description,

                                    help: v.help,

                                    helpUrl: v.helpUrl,

                                    nodes: v.nodes.map(node => ({

                                        target: node.target,

                                        summary: node.failureSummary
                                    }))
                                })),

                                passes: results.passes.length,

                                incomplete: results.incomplete.length,

                                inapplicable: results.inapplicable.length
                            };
                        }
                    """)

                    axe_status = "completed"

                except Exception as axe_error:

                    print("Axe-core testing unavailable:", axe_error)

                    axe_status = "unavailable"

            finally:

                browser.close()


        # ==================================
        # BASIC ISSUES
        # ==================================

        issues = []

        if missing_alt > 0:

            issues.append({

                "issue": "Images missing alternative text",

                "count": missing_alt,

                "severity": "Medium"
            })

        if unnamed_buttons > 0:

            issues.append({

                "issue": "Buttons without accessible names",

                "count": unnamed_buttons,

                "severity": "High"
            })

        if unnamed_links > 0:

            issues.append({

                "issue": "Links without accessible names",

                "count": unnamed_links,

                "severity": "High"
            })


        # ==================================
        # ADVANCED ACCESSIBILITY RESULTS
        # ==================================

        axe_violations = []

        for violation in axe_results["violations"]:

            axe_violations.append({

                "issue": violation["id"],

                "description": violation["description"],

                "severity": violation["impact"] or "Unknown",

                "help": violation["help"],

                "help_url": violation["helpUrl"],

                "affected_elements": len(violation["nodes"]),

                "details": violation["nodes"]
            })


        # ==================================
        # CALCULATE ALL SCORES
        # ==================================

        page_data = {

            "title": title,

            "headings": headings,

            "h1_count": h1_count,

            "links": links,

            "buttons": buttons,

            "images": images,

            "images_missing_alt": missing_alt,

            "unnamed_buttons": unnamed_buttons,

            "unnamed_links": unnamed_links,

            "navigation": navigation,

            "language": language,

            "load_time": load_time
        }

        accessibility_score = calculate_accessibility_score(
            axe_violations
        )

        usability_score = calculate_usability_score(
            page_data
        )

        performance_score = calculate_performance_score(
            load_time
        )

        overall_score = calculate_overall_score(
            accessibility_score,
            usability_score,
            performance_score
        )

        rating = get_rating(overall_score)


        # ==================================
        # GENERAL RECOMMENDATIONS
        # ==================================

        recommendations = generate_recommendations(
            page_data,
            axe_violations
        )


        # ==================================
        # PERSONA-BASED RECOMMENDATIONS
        # ==================================

        persona_recommendations = generate_persona_recommendations(
            page_data,
            usability_checks,
            axe_violations
        )


        # ==================================
        # FINAL API RESPONSE
        # ==================================

        return {

            "status": "success",

            "version": "4.0.0",

            "website": website_url,

            "title": title,

            "loading_time_seconds": load_time,

            "overall_score": overall_score,

            "rating": rating,

            "scores": {

                "accessibility": accessibility_score,

                "usability": usability_score,

                "performance": performance_score
            },

            "page_structure": {

                "headings": headings,

                "h1_count": h1_count,

                "links": links,

                "buttons": buttons,

                "images": images,

                "navigation": navigation,

                "language": language
            },

            "accessibility": {

                "images_missing_alt": missing_alt,

                "unnamed_buttons": unnamed_buttons,

                "unnamed_links": unnamed_links
            },

            "usability_checks": usability_checks,

            "issues": issues,

            "advanced_accessibility": {

                "status": axe_status,

                "total_violations": len(axe_violations),

                "passes": axe_results["passes"],

                "incomplete": axe_results["incomplete"],

                "inapplicable": axe_results["inapplicable"],

                "violations": axe_violations
            },

            "recommendations": recommendations,

            "persona_recommendations": persona_recommendations,

            "screenshot": screenshot_path
        }


    except ValueError as error:

        raise HTTPException(
            status_code=400,
            detail=str(error)
        )

    except Exception as error:

        raise HTTPException(
            status_code=500,
            detail=f"Website analysis failed: {str(error)}"
        )
