CATEGORIES_CATALOG = [
    {
        "slug": "programming-development",
        "name": "Programming & Development",
        "description": "Core software engineering, Python, Java, C++, and clean code architectures.",
        "icon": "Code2",
        "image_url": "/src/assets/images/cat_programming_dev_1797240474983.jpg",
    },
    {
        "slug": "data-science-ai",
        "name": "Data Science & AI",
        "description": "Machine learning, Python data pipelines, statistics, and practical AI models.",
        "icon": "BrainCircuit",
        "image_url": "/src/assets/images/cat_data_science_ai_1797240474824.jpg",
    },
    {
        "slug": "web-development",
        "name": "Web Development",
        "description": "Modern HTML/CSS, JavaScript, React, TypeScript, and full-stack web apps.",
        "icon": "Globe",
        "image_url": "/assets/categories/web-development.svg",
    },
    {
        "slug": "mobile-app-development",
        "name": "Mobile App Development",
        "description": "Cross-platform mobile apps with Flutter, React Native, and Android fundamentals.",
        "icon": "Smartphone",
        "image_url": "/assets/categories/mobile-app-development.svg",
    },
    {
        "slug": "database-sql",
        "name": "Database & SQL",
        "description": "Relational schema design, PostgreSQL/SQLite querying, joins, and indexing.",
        "icon": "Database",
        "image_url": "/assets/categories/database-sql.svg",
    },
    {
        "slug": "graphic-design",
        "name": "Graphic Design",
        "description": "Visual hierarchy, typography, brand identity kits, and digital illustration.",
        "icon": "Palette",
        "image_url": "/assets/categories/graphic-design.svg",
    },
    {
        "slug": "ui-ux-design",
        "name": "UI/UX Design",
        "description": "User flows, wireframing, interactive Figma prototypes, and usability heuristics.",
        "icon": "Layers",
        "image_url": "/src/assets/images/cat_uiux_design_1797240476217.jpg",
    },
    {
        "slug": "video-editing",
        "name": "Video Editing",
        "description": "Timeline pacing, color grading, audio mixing, and storytelling cuts.",
        "icon": "Film",
        "image_url": "/src/assets/images/cat_video_photo_1797240476190.jpg",
    },
    {
        "slug": "photography",
        "name": "Photography",
        "description": "Manual exposure, framing, portrait lighting, and Lightroom post-processing.",
        "icon": "Camera",
        "image_url": "/assets/categories/photography.svg",
    },
    {
        "slug": "digital-marketing",
        "name": "Digital Marketing",
        "description": "Technical SEO, social growth loops, campaign analytics, and copy testing.",
        "icon": "TrendingUp",
        "image_url": "/assets/categories/digital-marketing.svg",
    },
    {
        "slug": "communication-skills",
        "name": "Communication Skills",
        "description": "Technical storytelling, interview presence, group discussions, and public speaking.",
        "icon": "MessageSquare",
        "image_url": "/assets/categories/communication-skills.svg",
    },
    {
        "slug": "business-entrepreneurship",
        "name": "Business & Entrepreneurship",
        "description": "MVP validation, pitch decks, product strategy, and campus venture planning.",
        "icon": "Briefcase",
        "image_url": "/src/assets/images/cat_business_finance_1797240477849.jpg",
    },
    {
        "slug": "finance-accounting",
        "name": "Finance & Accounting",
        "description": "Financial statements, budgeting models, valuation fundamentals, and ratio analysis.",
        "icon": "Calculator",
        "image_url": "/assets/categories/finance-accounting.svg",
    },
    {
        "slug": "microsoft-office-excel",
        "name": "Microsoft Office & Excel",
        "description": "Pivot tables, XLOOKUP, Power Query, and crisp executive presentation decks.",
        "icon": "Table",
        "image_url": "/assets/categories/microsoft-office-excel.svg",
    },
    {
        "slug": "competitive-programming",
        "name": "Competitive Programming",
        "description": "Data structures, graphs, dynamic programming, and timed contest strategy.",
        "icon": "Cpu",
        "image_url": "/assets/categories/competitive-programming.svg",
    },
    {
        "slug": "cybersecurity",
        "name": "Cybersecurity",
        "description": "OWASP top-10 defense, web app security, authentication, and network hardening.",
        "icon": "Shield",
        "image_url": "/assets/categories/cybersecurity.svg",
    },
    {
        "slug": "cloud-computing",
        "name": "Cloud Computing",
        "description": "Docker containers, Linux deployment, CI/CD pipelines, and cloud architectures.",
        "icon": "Cloud",
        "image_url": "/src/assets/images/cat_cloud_cyber_1797240476978.jpg",
    },
    {
        "slug": "game-development",
        "name": "Game Development",
        "description": "2D/3D game loops, Unity C# scripting, collision physics, and level design.",
        "icon": "Gamepad2",
        "image_url": "/assets/categories/game-development.svg",
    },
    {
        "slug": "content-writing",
        "name": "Content Writing",
        "description": "Technical documentation, clarity editing, blog narratives, and README craft.",
        "icon": "PenTool",
        "image_url": "/assets/categories/content-writing.svg",
    },
    {
        "slug": "languages-personal-development",
        "name": "Languages & Personal Development",
        "description": "Spoken fluency, time blocking, note systems, and deep-work study habits.",
        "icon": "Sparkles",
        "image_url": "/assets/categories/languages-personal-development.svg",
    },
]

CATEGORY_BY_NAME = {c["name"]: c for c in CATEGORIES_CATALOG}
VALID_CATEGORY_NAMES = [c["name"] for c in CATEGORIES_CATALOG]

LEGACY_CATEGORY_MAP = {
    "Programming": "Programming & Development",
    "Data & Analytics": "Microsoft Office & Excel",
    "Design": "Graphic Design",
    "Creative Media": "Video Editing",
    "Communication": "Communication Skills",
    "Computer Science": "Competitive Programming",
}


def resolve_category_name(raw_name: str) -> str:
    cleaned = raw_name.strip()
    return LEGACY_CATEGORY_MAP.get(cleaned, cleaned)
