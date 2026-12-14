import json
import logging
import os
import uuid
from datetime import timedelta

from sqlalchemy.orm import Session

from app.categories_data import CATEGORY_BY_NAME, resolve_category_name
from app.models import (
    Achievement,
    Booking,
    Member,
    MemberAchievement,
    MemberInterest,
    Message,
    Notification,
    Offer,
    Rating,
    TimeSlot,
    Transaction,
    Wallet,
)
from app.services.auth_service import hash_password
from app.utils.time_utils import now_ist

logger = logging.getLogger("skillswap")

DEMO_DEFAULT_PASSWORD_PLAIN = os.getenv("SKILLSWAP_DEMO_PASSWORD", "SkillSwap@123")

DEMO_MEMBERS = [
    {
        "id": "mem-ankit",
        "name": "Ankit",
        "email": "ankit@skillswap.edu",
        "department": "Computer Science & Engineering",
        "year_of_study": "3rd Year",
        "bio": "Backend systems enthusiast, FastAPI builder, and React & Cloud peer mentor.",
        "avatar_url": "/src/assets/images/avatar_ankit_1797238565194.jpg",
        "teaching_experience": "Lead Coding Club Mentor · 2+ years Python & Web Systems",
    },
    {
        "id": "mem-rahul",
        "name": "Rahul",
        "email": "rahul@skillswap.edu",
        "department": "Information Technology",
        "year_of_study": "3rd Year",
        "bio": "Competitive programmer, DSA coach, and creative video & photography storyteller.",
        "avatar_url": "/src/assets/images/avatar_rahul_1797238564873.jpg",
        "teaching_experience": "ICPC Regionalist · Peer DSA & Media Workshop Coach",
    },
    {
        "id": "mem-priya",
        "name": "Priya",
        "email": "priya@skillswap.edu",
        "department": "Computer Science & Analytics",
        "year_of_study": "4th Year",
        "bio": "Frontend & data engineer, startup club strategist, and campus placement mentor.",
        "avatar_url": "/src/assets/images/avatar_priya_1797238567286.jpg",
        "teaching_experience": "Senior Analytics Mentor · 3x Hackathon Winner",
    },
    {
        "id": "mem-aman",
        "name": "Aman",
        "email": "aman@skillswap.edu",
        "department": "Software Engineering",
        "year_of_study": "4th Year",
        "bio": "Systems programmer focused on Java, C++, Cybersecurity, and Database internals.",
        "avatar_url": "/src/assets/images/avatar_aman_1797238565171.jpg",
        "teaching_experience": "Systems & Security TA · Backend Architecture Mentor",
    },
    {
        "id": "mem-neha",
        "name": "Neha",
        "email": "neha@skillswap.edu",
        "department": "Human-Computer Interaction",
        "year_of_study": "2nd Year",
        "bio": "Product designer passionate about UI/UX systems, graphic branding, and writing.",
        "avatar_url": "/src/assets/images/avatar_neha_1797238567304.jpg",
        "teaching_experience": "Design Society Lead · UI/UX & Brand Systems Mentor",
    },
]

ACHIEVEMENTS_CATALOG = [
    {
        "id": "ach-first-lesson",
        "code": "first_lesson",
        "title": "First Lesson",
        "description": "Complete your first peer learning session.",
        "icon": "BookOpen",
        "target_value": 1,
        "metric_key": "completed_as_learner",
    },
    {
        "id": "ach-first-mentor",
        "code": "first_mentor",
        "title": "First Mentor",
        "description": "Complete your first teaching session as a mentor.",
        "icon": "GraduationCap",
        "target_value": 1,
        "metric_key": "completed_as_mentor",
    },
    {
        "id": "ach-skill-explorer",
        "code": "skill_explorer",
        "title": "Skill Explorer",
        "description": "Complete sessions across 3 different skills.",
        "icon": "Compass",
        "target_value": 3,
        "metric_key": "unique_skills_learned",
    },
    {
        "id": "ach-fast-learner",
        "code": "fast_learner",
        "title": "Fast Learner",
        "description": "Complete 5 learning sessions on SkillSwap.",
        "icon": "Zap",
        "target_value": 5,
        "metric_key": "completed_as_learner",
    },
    {
        "id": "ach-knowledge-sharer",
        "code": "knowledge_sharer",
        "title": "Knowledge Sharer",
        "description": "Complete 5 teaching sessions to help peers grow.",
        "icon": "Award",
        "target_value": 5,
        "metric_key": "completed_as_mentor",
    },
    {
        "id": "ach-community-star",
        "code": "community_star",
        "title": "Community Star",
        "description": "Achieve an average rating of 4.5+ across at least 2 reviews.",
        "icon": "Star",
        "target_value": 45,
        "metric_key": "community_star_score",
    },
    {
        "id": "ach-super-mentor",
        "code": "super_mentor",
        "title": "Super Mentor",
        "description": "Complete 10 teaching sessions as a mentor.",
        "icon": "Trophy",
        "target_value": 10,
        "metric_key": "completed_as_mentor",
    },
]


def _cat_img(cat_name: str) -> str:
    return CATEGORY_BY_NAME[cat_name]["image_url"]


DEMO_OFFERS = [
    # Original 12 core skills (updated to 20 canonical categories + rich outcomes + images)
    {
        "id": "off-python",
        "mentor_id": "mem-ankit",
        "title": "Python",
        "category": "Programming & Development",
        "description": "Hands-on session covering Pythonic problem solving, list comprehensions, decorators, file I/O, and building clean REST APIs with FastAPI.",
        "level": "Beginner",
        "duration_minutes": 60,
        "credit_cost": 3,
        "mentor_experience_level": "Senior Peer Mentor",
        "learning_outcomes": [
            "Write clean Python functions, comprehensions, and modules",
            "Structure FastAPI endpoints with Pydantic validation",
            "Handle errors and file/database operations cleanly",
        ],
        "slot_offsets": [(0, 18, 0), (1, 10, 0), (2, 16, 0), (4, 11, 0)],
    },
    {
        "id": "off-java",
        "mentor_id": "mem-aman",
        "title": "Java",
        "category": "Programming & Development",
        "description": "Master object-oriented design, collections framework, exception handling, and multithreading fundamentals for technical interviews.",
        "level": "Intermediate",
        "duration_minutes": 60,
        "credit_cost": 4,
        "mentor_experience_level": "Lead Backend Mentor",
        "learning_outcomes": [
            "Design clean OOP hierarchies and interfaces in Java",
            "Select optimal collections (HashMap, TreeMap, ArrayDeque)",
            "Avoid common concurrency pitfalls in multithreaded code",
        ],
        "slot_offsets": [(1, 14, 0), (2, 18, 0), (3, 11, 0), (5, 15, 0)],
    },
    {
        "id": "off-javascript",
        "mentor_id": "mem-priya",
        "title": "JavaScript",
        "category": "Web Development",
        "description": "Deep dive into ES6+, closures, promises, async/await, event loop internals, and practical DOM manipulation patterns.",
        "level": "Intermediate",
        "duration_minutes": 60,
        "credit_cost": 3,
        "mentor_experience_level": "Senior Frontend Mentor",
        "learning_outcomes": [
            "Understand closures, lexical scope, and this-binding",
            "Master async/await error handling and Promise combinators",
            "Debug event loop microtask vs macrotask execution",
        ],
        "slot_offsets": [(1, 11, 0), (2, 14, 0), (4, 17, 0), (6, 10, 0)],
    },
    {
        "id": "off-react",
        "mentor_id": "mem-ankit",
        "title": "React",
        "category": "Web Development",
        "description": "Learn component composition, hooks, state lifting, API data fetching, and building snappy single-page web applications.",
        "level": "Intermediate",
        "duration_minutes": 60,
        "credit_cost": 4,
        "mentor_experience_level": "Senior Peer Mentor",
        "learning_outcomes": [
            "Architect reusable functional components and custom hooks",
            "Manage async REST API loading, error, and empty states",
            "Eliminate unnecessary re-renders in React trees",
        ],
        "slot_offsets": [(1, 16, 0), (3, 15, 0), (5, 11, 0), (6, 16, 0)],
    },
    {
        "id": "off-html-css",
        "mentor_id": "mem-neha",
        "title": "HTML/CSS",
        "category": "Web Development",
        "description": "Semantic HTML5 markup, Flexbox, CSS Grid layouts, responsive breakpoints, and accessible typography from scratch.",
        "level": "Beginner",
        "duration_minutes": 30,
        "credit_cost": 2,
        "mentor_experience_level": "Design Systems Mentor",
        "learning_outcomes": [
            "Build responsive page layouts with CSS Grid & Flexbox",
            "Apply semantic HTML landmarks and accessible contrast",
            "Craft dark/light mode CSS variables cleanly",
        ],
        "slot_offsets": [(1, 9, 30), (2, 11, 30), (3, 17, 0), (5, 10, 0)],
    },
    {
        "id": "off-cpp",
        "mentor_id": "mem-aman",
        "title": "C++",
        "category": "Programming & Development",
        "description": "Pointers, references, memory management, STL containers, iterators, and writing fast algorithmic solutions in modern C++.",
        "level": "Advanced",
        "duration_minutes": 60,
        "credit_cost": 5,
        "mentor_experience_level": "Lead Backend Mentor",
        "learning_outcomes": [
            "Use RAII, smart pointers, and references safely",
            "Apply STL algorithms, custom comparators, and iterators",
            "Optimize C++ runtime complexity for lab & contest problems",
        ],
        "slot_offsets": [(1, 19, 0), (3, 19, 0), (4, 15, 0), (6, 14, 0)],
    },
    {
        "id": "off-excel",
        "mentor_id": "mem-priya",
        "title": "Excel",
        "category": "Microsoft Office & Excel",
        "description": "Pivot tables, XLOOKUP, conditional formatting, data cleaning workflows, and dynamic KPI dashboards for academic & internship projects.",
        "level": "Beginner",
        "duration_minutes": 30,
        "credit_cost": 2,
        "mentor_experience_level": "Senior Analytics Mentor",
        "learning_outcomes": [
            "Build dynamic PivotTables and lookup formulas (XLOOKUP)",
            "Clean raw CSV datasets using Power Query basics",
            "Create clean executive summary charts in minutes",
        ],
        "slot_offsets": [(1, 15, 0), (2, 10, 0), (4, 13, 0), (5, 16, 0)],
    },
    {
        "id": "off-graphic-design",
        "mentor_id": "mem-neha",
        "title": "Graphic Design",
        "category": "Graphic Design",
        "description": "Visual hierarchy, color contrast, poster composition, grid discipline, and creating crisp campus event & club identity kits.",
        "level": "Beginner",
        "duration_minutes": 30,
        "credit_cost": 2,
        "mentor_experience_level": "Design Systems Mentor",
        "learning_outcomes": [
            "Pair display and body typography with strong hierarchy",
            "Apply 60-30-10 color balance across posters & decks",
            "Export crisp print-ready and social media assets",
        ],
        "slot_offsets": [(1, 17, 30), (3, 10, 30), (4, 18, 0), (6, 11, 30)],
    },
    {
        "id": "off-ui-ux",
        "mentor_id": "mem-neha",
        "title": "UI/UX",
        "category": "UI/UX Design",
        "description": "User flows, wireframing, Figma auto-layout systems, usability heuristics, and turning rough ideas into interactive prototypes.",
        "level": "Intermediate",
        "duration_minutes": 60,
        "credit_cost": 4,
        "mentor_experience_level": "Design Systems Mentor",
        "learning_outcomes": [
            "Map end-to-end user journeys and low-fi wireframes",
            "Build responsive components with Figma Auto Layout",
            "Run quick 5-minute usability critiques on prototypes",
        ],
        "slot_offsets": [(1, 13, 0), (2, 17, 0), (4, 14, 0), (6, 15, 0)],
    },
    {
        "id": "off-video-editing",
        "mentor_id": "mem-rahul",
        "title": "Video Editing",
        "category": "Video Editing",
        "description": "Timeline pacing, audio ducking, color grading basics, B-roll storytelling, and crisp export settings for college reels and demos.",
        "level": "Beginner",
        "duration_minutes": 30,
        "credit_cost": 1,
        "mentor_experience_level": "Media Workshop Coach",
        "learning_outcomes": [
            "Cut tight pacing and J/L-cut audio transitions",
            "Balance dialogue loudness and background music",
            "Apply clean color correction and 1080p60 export presets",
        ],
        "slot_offsets": [(1, 18, 30), (2, 19, 30), (4, 19, 0), (5, 18, 0)],
    },
    {
        "id": "off-communication",
        "mentor_id": "mem-priya",
        "title": "Communication Skills",
        "category": "Communication Skills",
        "description": "Structured technical storytelling, placement HR interview framing, confident slide delivery, and concise group discussion techniques.",
        "level": "Beginner",
        "duration_minutes": 30,
        "credit_cost": 2,
        "mentor_experience_level": "Placement Prep Coach",
        "learning_outcomes": [
            "Structure STAR behavioral answers clearly under 90 seconds",
            "Explain complex technical projects to non-technical panels",
            "Deliver persuasive slides without reading bullet walls",
        ],
        "slot_offsets": [(1, 12, 0), (3, 14, 0), (5, 12, 0), (6, 12, 0)],
    },
    {
        "id": "off-dsa",
        "mentor_id": "mem-rahul",
        "title": "Data Structures",
        "category": "Competitive Programming",
        "description": "Trees, graphs, sliding window, recursion, and dynamic programming patterns solved step-by-step with time-space complexity analysis.",
        "level": "Advanced",
        "duration_minutes": 60,
        "credit_cost": 5,
        "mentor_experience_level": "ICPC Regionalist",
        "learning_outcomes": [
            "Recognize sliding-window, BFS/DFS, and DP state patterns",
            "Prove time & space complexity before coding solutions",
            "Debug edge cases cleanly under timed interview pressure",
        ],
        "slot_offsets": [(1, 20, 0), (3, 16, 0), (4, 16, 0), (5, 19, 0)],
    },
    # 20 Additional Offers covering all remaining categories (total 32 offers!)
    {
        "id": "off-ml-foundations",
        "mentor_id": "mem-priya",
        "title": "Machine Learning with scikit-learn",
        "category": "Data Science & AI",
        "description": "Train, evaluate, and tune regression, classification, and clustering pipelines using pandas, scikit-learn, and cross-validation.",
        "level": "Intermediate",
        "duration_minutes": 60,
        "credit_cost": 4,
        "mentor_experience_level": "Senior Analytics Mentor",
        "learning_outcomes": [
            "Prevent data leakage with scikit-learn Pipelines",
            "Interpret precision, recall, F1, and ROC-AUC curves",
            "Tune hyperparameters cleanly using GridSearchCV",
        ],
        "slot_offsets": [(1, 10, 30), (3, 12, 30), (5, 14, 30)],
    },
    {
        "id": "off-llm-prompting",
        "mentor_id": "mem-ankit",
        "title": "Applied AI & RAG Pipelines",
        "category": "Data Science & AI",
        "description": "Build structured LLM workflows, vector embeddings, document chunking, and evaluation harnesses for student AI projects.",
        "level": "Advanced",
        "duration_minutes": 60,
        "credit_cost": 5,
        "mentor_experience_level": "Senior Peer Mentor",
        "learning_outcomes": [
            "Design clean JSON-schema structured model outputs",
            "Implement document chunking & semantic retrieval basics",
            "Evaluate prompt accuracy and latency trade-offs",
        ],
        "slot_offsets": [(2, 19, 0), (4, 18, 30), (6, 17, 0)],
    },
    {
        "id": "off-flutter-apps",
        "mentor_id": "mem-ankit",
        "title": "Flutter Mobile Apps",
        "category": "Mobile App Development",
        "description": "Build cross-platform Android and iOS interfaces with Dart, widget trees, navigation, and REST API state management.",
        "level": "Beginner",
        "duration_minutes": 60,
        "credit_cost": 3,
        "mentor_experience_level": "Senior Peer Mentor",
        "learning_outcomes": [
            "Compose clean Material 3 widget hierarchies in Dart",
            "Connect Flutter screens to FastAPI REST backends",
            "Handle form validation and responsive mobile layouts",
        ],
        "slot_offsets": [(1, 17, 0), (3, 18, 0), (5, 17, 0)],
    },
    {
        "id": "off-react-native",
        "mentor_id": "mem-priya",
        "title": "React Native Fundamentals",
        "category": "Mobile App Development",
        "description": "Turn React web knowledge into native mobile apps with Expo Router, FlatList optimization, and device storage.",
        "level": "Intermediate",
        "duration_minutes": 60,
        "credit_cost": 4,
        "mentor_experience_level": "Senior Frontend Mentor",
        "learning_outcomes": [
            "Navigate multi-tab & stack screens with Expo Router",
            "Optimize long lists and keyboard-avoiding forms",
            "Package preview builds for Android testing",
        ],
        "slot_offsets": [(2, 15, 0), (4, 11, 0), (6, 13, 0)],
    },
    {
        "id": "off-sql-design",
        "mentor_id": "mem-aman",
        "title": "PostgreSQL & SQL Mastery",
        "category": "Database & SQL",
        "description": "Master normalization, foreign keys, complex JOINs, window functions, CTEs, and query indexing for real applications.",
        "level": "Intermediate",
        "duration_minutes": 60,
        "credit_cost": 3,
        "mentor_experience_level": "Lead Backend Mentor",
        "learning_outcomes": [
            "Design 3NF relational schemas with proper constraints",
            "Write analytical window functions and recursive CTEs",
            "Diagnose slow queries with EXPLAIN ANALYZE",
        ],
        "slot_offsets": [(1, 11, 30), (3, 13, 0), (5, 19, 30)],
    },
    {
        "id": "off-sqlite-orm",
        "mentor_id": "mem-ankit",
        "title": "SQLAlchemy ORM & Transactions",
        "category": "Database & SQL",
        "description": "Learn safe SQLAlchemy 2.0 modeling, atomic transactions, concurrency locking, and schema migrations.",
        "level": "Intermediate",
        "duration_minutes": 30,
        "credit_cost": 2,
        "mentor_experience_level": "Senior Peer Mentor",
        "learning_outcomes": [
            "Avoid N+1 queries using joinedload and selectinload",
            "Implement atomic rollback-safe wallet transactions",
            "Add non-destructive schema migrations safely",
        ],
        "slot_offsets": [(2, 12, 0), (4, 10, 0), (6, 12, 30)],
    },
    {
        "id": "off-figma-systems",
        "mentor_id": "mem-neha",
        "title": "Figma Design Systems",
        "category": "UI/UX Design",
        "description": "Create reusable design tokens, component variants, interactive states, and developer handoff specs in Figma.",
        "level": "Advanced",
        "duration_minutes": 60,
        "credit_cost": 4,
        "mentor_experience_level": "Design Systems Mentor",
        "learning_outcomes": [
            "Structure color & spacing variables for light/dark themes",
            "Build multi-variant button and card components",
            "Prepare clean Tailwind-ready developer handoff specs",
        ],
        "slot_offsets": [(1, 15, 30), (3, 16, 30), (5, 15, 0)],
    },
    {
        "id": "off-brand-identity",
        "mentor_id": "mem-neha",
        "title": "Logo & Brand Identity Kit",
        "category": "Graphic Design",
        "description": "Craft memorable minimalist marks, SVG vector grids, and cohesive typography guidelines for student startups.",
        "level": "Intermediate",
        "duration_minutes": 30,
        "credit_cost": 3,
        "mentor_experience_level": "Design Systems Mentor",
        "learning_outcomes": [
            "Sketch geometric logo concepts on a clean grid",
            "Export crisp scalable SVGs for web headers",
            "Build a 1-page brand style sheet",
        ],
        "slot_offsets": [(2, 13, 30), (4, 12, 30), (6, 16, 30)],
    },
    {
        "id": "off-portrait-photo",
        "mentor_id": "mem-rahul",
        "title": "DSLR & Portrait Photography",
        "category": "Photography",
        "description": "Master aperture, shutter speed, ISO triangle, natural window lighting, and framing crisp campus portraits.",
        "level": "Beginner",
        "duration_minutes": 60,
        "credit_cost": 2,
        "mentor_experience_level": "Media Workshop Coach",
        "learning_outcomes": [
            "Shoot confidently in full Manual (M) camera mode",
            "Use natural window light and rule-of-thirds framing",
            "Edit clean skin tones and contrast in Lightroom",
        ],
        "slot_offsets": [(1, 16, 0), (3, 17, 30), (6, 9, 30)],
    },
    {
        "id": "off-seo-growth",
        "mentor_id": "mem-priya",
        "title": "SEO & Product Growth",
        "category": "Digital Marketing",
        "description": "Keyword intent mapping, OpenGraph meta optimization, landing page conversion funnels, and Google Analytics tracking.",
        "level": "Beginner",
        "duration_minutes": 30,
        "credit_cost": 2,
        "mentor_experience_level": "Growth Strategy Mentor",
        "learning_outcomes": [
            "Audit on-page headings, semantic meta tags, and Core Web Vitals",
            "Build measurable signup conversion funnels",
            "Structure content clusters for organic search discovery",
        ],
        "slot_offsets": [(2, 16, 30), (4, 15, 30), (5, 13, 30)],
    },
    {
        "id": "off-startup-pitch",
        "mentor_id": "mem-priya",
        "title": "Startup MVP & Pitch Decks",
        "category": "Business & Entrepreneurship",
        "description": "Validate problem statements, size campus/B2B markets, and design crisp 10-slide investor & hackathon pitch decks.",
        "level": "Intermediate",
        "duration_minutes": 60,
        "credit_cost": 3,
        "mentor_experience_level": "3x Hackathon Winner",
        "learning_outcomes": [
            "Frame crisp problem-solution-traction narratives",
            "Design clean 10-slide pitch decks without clutter",
            "Handle tough judge Q&A on unit economics",
        ],
        "slot_offsets": [(1, 13, 30), (3, 11, 0), (5, 14, 0)],
    },
    {
        "id": "off-finance-modeling",
        "mentor_id": "mem-priya",
        "title": "Financial Statements & Modeling",
        "category": "Finance & Accounting",
        "description": "Read P&L, Balance Sheet, and Cash Flow statements, compute unit economics, and build 3-year startup forecast models.",
        "level": "Beginner",
        "duration_minutes": 60,
        "credit_cost": 3,
        "mentor_experience_level": "Senior Analytics Mentor",
        "learning_outcomes": [
            "Link Income Statement, Balance Sheet, and Cash Flows",
            "Calculate CAC, LTV, burn rate, and break-even point",
            "Build clean sensitivity tables for project forecasts",
        ],
        "slot_offsets": [(2, 11, 0), (4, 16, 0), (6, 11, 0)],
    },
    {
        "id": "off-powerpoint-story",
        "mentor_id": "mem-neha",
        "title": "Executive PowerPoint & Decks",
        "category": "Microsoft Office & Excel",
        "description": "Transform dense project reports into clean visual slide decks with master templates, aligned grids, and data callouts.",
        "level": "Beginner",
        "duration_minutes": 30,
        "credit_cost": 1,
        "mentor_experience_level": "Design Systems Mentor",
        "learning_outcomes": [
            "Use Slide Masters and consistent 12-column grids",
            "Visualize numbers with clean charts instead of bullet lists",
            "Present academic capstone demos with visual polish",
        ],
        "slot_offsets": [(1, 14, 30), (3, 14, 30), (5, 11, 30)],
    },
    {
        "id": "off-graph-dp",
        "mentor_id": "mem-rahul",
        "title": "Dynamic Programming & Graphs",
        "category": "Competitive Programming",
        "description": "Solve state-compression DP, Dijkstra, Union-Find (DSU), and tree DP challenges for coding contests & placements.",
        "level": "Advanced",
        "duration_minutes": 60,
        "credit_cost": 5,
        "mentor_experience_level": "ICPC Regionalist",
        "learning_outcomes": [
            "Convert recursive memoization into bottom-up DP tables",
            "Implement Union-Find, Dijkstra, and Topological Sort quickly",
            "Spot greedy vs DP transitions in contest problems",
        ],
        "slot_offsets": [(2, 20, 0), (4, 20, 0), (6, 18, 0)],
    },
    {
        "id": "off-web-appsec",
        "mentor_id": "mem-aman",
        "title": "Web App Security & OWASP",
        "category": "Cybersecurity",
        "description": "Defend web applications against SQL injection, XSS, CSRF, broken access control, and insecure session configurations.",
        "level": "Intermediate",
        "duration_minutes": 60,
        "credit_cost": 4,
        "mentor_experience_level": "Systems & Security TA",
        "learning_outcomes": [
            "Audit APIs for IDOR, privilege escalation, and injection",
            "Configure strict CORS, CSP, and secure session headers",
            "Write automated security regression tests",
        ],
        "slot_offsets": [(1, 18, 0), (3, 18, 30), (5, 16, 30)],
    },
    {
        "id": "off-linux-pentest",
        "mentor_id": "mem-aman",
        "title": "Linux Hardening & Networking",
        "category": "Cybersecurity",
        "description": "SSH key hardening, UFW firewall rules, TLS certificates, packet inspection with tcpdump, and secure port hygiene.",
        "level": "Beginner",
        "duration_minutes": 30,
        "credit_cost": 2,
        "mentor_experience_level": "Systems & Security TA",
        "learning_outcomes": [
            "Inspect open ports and active sockets safely",
            "Harden SSH configuration and firewall rules",
            "Trace HTTP/TLS handshakes for debugging",
        ],
        "slot_offsets": [(2, 17, 30), (4, 17, 30), (6, 15, 30)],
    },
    {
        "id": "off-docker-cloud",
        "mentor_id": "mem-ankit",
        "title": "Docker & Render Deployment",
        "category": "Cloud Computing",
        "description": "Containerize Python FastAPI and React apps with multi-stage Dockerfiles, persistent disks, and zero-downtime deploys.",
        "level": "Intermediate",
        "duration_minutes": 60,
        "credit_cost": 3,
        "mentor_experience_level": "Senior Peer Mentor",
        "learning_outcomes": [
            "Write lean multi-stage Dockerfiles for Python & Node",
            "Attach persistent volumes for SQLite in production",
            "Configure health checks and environment variables safely",
        ],
        "slot_offsets": [(1, 19, 30), (3, 20, 0), (5, 18, 30)],
    },
    {
        "id": "off-unity-2d",
        "mentor_id": "mem-rahul",
        "title": "2D Game Dev with Unity & C#",
        "category": "Game Development",
        "description": "Build a playable 2D platformer with sprite animation, rigidbody physics, collision triggers, and clean game state loops.",
        "level": "Beginner",
        "duration_minutes": 60,
        "credit_cost": 3,
        "mentor_experience_level": "Media & Game Coach",
        "learning_outcomes": [
            "Write responsive C# character movement scripts",
            "Configure 2D colliders, tilemaps, and camera follow",
            "Build score HUDs and restart state transitions",
        ],
        "slot_offsets": [(2, 16, 0), (4, 17, 0), (6, 17, 30)],
    },
    {
        "id": "off-tech-writing",
        "mentor_id": "mem-neha",
        "title": "Technical Docs & README Craft",
        "category": "Content Writing",
        "description": "Write crystal-clear API documentation, architecture guides, and portfolio case studies that recruiters love to read.",
        "level": "Beginner",
        "duration_minutes": 30,
        "credit_cost": 1,
        "mentor_experience_level": "Design & Docs Mentor",
        "learning_outcomes": [
            "Structure scannable READMEs with setup & API sections",
            "Edit wordy technical prose for clarity and precision",
            "Document architecture decisions with concise diagrams",
        ],
        "slot_offsets": [(1, 11, 0), (3, 12, 0), (5, 13, 0)],
    },
    {
        "id": "off-public-speaking",
        "mentor_id": "mem-rahul",
        "title": "Deep Work & Spoken Fluency",
        "category": "Languages & Personal Development",
        "description": "Build daily focus blocks, structured Cornell study notes, and confident English speaking clarity for campus presentations.",
        "level": "Beginner",
        "duration_minutes": 30,
        "credit_cost": 1,
        "mentor_experience_level": "Campus Mentor",
        "learning_outcomes": [
            "Eliminate filler words with deliberate pacing drills",
            "Run 90-minute distraction-free study sprints",
            "Organize exam & interview notes for rapid recall",
        ],
        "slot_offsets": [(2, 9, 30), (4, 9, 30), (6, 10, 30)],
    },
]


def seed_achievements(db: Session) -> None:
    for ach_data in ACHIEVEMENTS_CATALOG:
        existing = (
            db.query(Achievement).filter(Achievement.code == ach_data["code"]).first()
        )
        if not existing:
            db.add(Achievement(**ach_data))
        else:
            existing.title = ach_data["title"]
            existing.description = ach_data["description"]
            existing.icon = ach_data["icon"]
            existing.target_value = ach_data["target_value"]
            existing.metric_key = ach_data["metric_key"]
    db.flush()


def seed_database(db: Session, force_reset: bool = False) -> dict:
    """Seed or safely upgrade demo members, wallets, 32 skill offers across 20 categories, and achievements.
    Never erases existing data unless force_reset=True.
    """
    if force_reset:
        db.query(Message).delete()
        db.query(Notification).delete()
        db.query(MemberAchievement).delete()
        db.query(MemberInterest).delete()
        db.query(Rating).delete()
        db.query(Transaction).delete()
        db.query(Booking).delete()
        db.query(TimeSlot).delete()
        db.query(Offer).delete()
        db.query(Wallet).delete()
        db.query(Member).delete()
        db.flush()

    now = now_ist()
    base_day = now.replace(minute=0, second=0, microsecond=0)

    members_created = 0
    for m_data in DEMO_MEMBERS:
        existing_m = db.query(Member).filter(Member.id == m_data["id"]).first()
        if not existing_m:
            member = Member(
                **m_data,
                password_hash=hash_password(DEMO_DEFAULT_PASSWORD_PLAIN),
                role="student",
            )
            db.add(member)
            wallet = Wallet(
                id=f"wal-{m_data['id'].replace('mem-', '')}",
                member_id=m_data["id"],
                starting_credits=10,
                balance=10,
            )
            db.add(wallet)
            members_created += 1
        else:
            if not existing_m.teaching_experience or existing_m.teaching_experience == "Peer Mentor · Campus Workshop Lead":
                existing_m.teaching_experience = m_data["teaching_experience"]
            if not existing_m.avatar_url:
                existing_m.avatar_url = m_data["avatar_url"]
            if not existing_m.email:
                existing_m.email = m_data["email"]
            if not existing_m.password_hash:
                existing_m.password_hash = hash_password(DEMO_DEFAULT_PASSWORD_PLAIN)
            if not existing_m.role:
                existing_m.role = "student"

    db.flush()
    seed_achievements(db)

    offers_created = 0
    slots_created = 0

    for o_data in DEMO_OFFERS:
        existing_offer = db.query(Offer).filter(Offer.id == o_data["id"]).first()
        img_url = _cat_img(o_data["category"])
        outcomes_json = json.dumps(o_data["learning_outcomes"])

        if existing_offer:
            # Safe non-destructive upgrade for existing records
            existing_offer.category = resolve_category_name(o_data["category"])
            if not existing_offer.image_url:
                existing_offer.image_url = img_url
            if not existing_offer.learning_outcomes or existing_offer.learning_outcomes == "[]":
                existing_offer.learning_outcomes = outcomes_json
            if not existing_offer.mentor_experience_level or existing_offer.mentor_experience_level == "Peer Mentor":
                existing_offer.mentor_experience_level = o_data["mentor_experience_level"]
            continue

        offer = Offer(
            id=o_data["id"],
            mentor_id=o_data["mentor_id"],
            title=o_data["title"],
            category=o_data["category"],
            description=o_data["description"],
            level=o_data["level"],
            duration_minutes=o_data["duration_minutes"],
            credit_cost=o_data["credit_cost"],
            average_rating=0.0,
            rating_count=0,
            image_url=img_url,
            learning_outcomes=outcomes_json,
            mentor_experience_level=o_data["mentor_experience_level"],
        )
        db.add(offer)
        db.flush()
        offers_created += 1

        for idx, (day_offset, hour, minute) in enumerate(o_data["slot_offsets"]):
            candidate = (base_day + timedelta(days=day_offset)).replace(
                hour=hour, minute=minute, second=0, microsecond=0
            )
            if candidate <= now + timedelta(minutes=30):
                candidate = candidate + timedelta(days=1)
            if (candidate - now).days >= 7:
                candidate = now + timedelta(days=6, hours=1 + idx)
                candidate = candidate.replace(minute=0, second=0, microsecond=0)

            end_time = candidate + timedelta(minutes=o_data["duration_minutes"])
            slot = TimeSlot(
                id=f"slot-{o_data['id'].replace('off-', '')}-{idx + 1}-{uuid.uuid4().hex[:6]}",
                offer_id=offer.id,
                start_time=candidate,
                end_time=end_time,
                is_booked=False,
            )
            db.add(slot)
            slots_created += 1

    # Also normalize any custom user-created offers that used legacy category names
    all_offers = db.query(Offer).all()
    for off in all_offers:
        resolved = resolve_category_name(off.category)
        if resolved != off.category:
            off.category = resolved
        if not off.image_url and resolved in CATEGORY_BY_NAME:
            off.image_url = CATEGORY_BY_NAME[resolved]["image_url"]

    db.commit()
    if members_created or offers_created:
        logger.info(
            "Seed/upgrade complete: %d members created, %d offers created, %d slots created.",
            members_created,
            offers_created,
            slots_created,
        )
    return {
        "seeded": True,
        "members": db.query(Member).count(),
        "offers": db.query(Offer).count(),
        "slots": slots_created,
    }
