INSERT INTO "courses"
  ("id", "slug", "title", "description", "level", "durationWeeks", "isPublished", "priceCents", "createdAt", "updatedAt")
VALUES
  (
    '2e5adf3a-fdd4-4c79-8f66-fcd4dd85c001',
    'data-analytics-excel',
    'Data Analytics & Excel',
    'Build spreadsheet models, learn SQL basics, and create practical business dashboards for entry-level office and operations roles.',
    'BEGINNER_INTERMEDIATE',
    8,
    true,
    0,
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP
  ),
  (
    '2e5adf3a-fdd4-4c79-8f66-fcd4dd85c002',
    'digital-marketing-ecommerce',
    'Digital Marketing & E-Commerce',
    'Learn social media strategy, search engine visibility, and how to set up online storefronts with M-Pesa payment integration for small businesses.',
    'BEGINNER',
    6,
    true,
    0,
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP
  ),
  (
    '2e5adf3a-fdd4-4c79-8f66-fcd4dd85c003',
    'ui-ux-graphic-design',
    'UI/UX & Graphic Design',
    'Practice visual branding and Figma prototyping while designing accessible, mobile-first interfaces.',
    'BEGINNER_INTERMEDIATE',
    8,
    true,
    0,
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP
  ),
  (
    '2e5adf3a-fdd4-4c79-8f66-fcd4dd85c004',
    'it-support-networking',
    'IT Support & Networking',
    'Prepare for helpdesk roles through hardware troubleshooting, local network setup, and support scenarios for schools and SMEs.',
    'BEGINNER_INTERMEDIATE',
    10,
    true,
    0,
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP
  ),
  (
    '2e5adf3a-fdd4-4c79-8f66-fcd4dd85c005',
    'freelancing-digital-entrepreneurship',
    'Freelancing & Digital Entrepreneurship',
    'Build skills for every experience level in client pitching, remote contracts, service pricing, and creating an online work profile.',
    'ALL_LEVELS',
    4,
    true,
    0,
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP
  )
ON CONFLICT ("slug") DO NOTHING;
