// Facts and links transcribed from the CV provided by Daniil on 24 October 2026.
export const person = {
  name: 'Daniil Dovbii', role: 'Product Data Scientist',
  intro: 'I work on experiments, machine learning, and product decisions at Cian. Off the clock, I like making sense of my own data, too.',
  email: 'bearandv@gmail.com',
  linkedin: 'https://www.linkedin.com/in/daniil-dovbiy-b9a065254',
  github: 'https://github.com/husaker',
};

export const experience = [
  {
    id: 'cian', company: 'Cian PLC', role: 'Data Scientist', dates: 'Aug 2024 — Present', location: 'Remote',
    description: 'Short-term rental marketplace connecting guests and hosts.', color: 'cian',
    tracks: [
      { title: 'Payment-intent proxy model', impact: '~20% shorter A/B tests',
        text: 'Built and deployed an XGBoost model predicting pay-button clicks from behavioral and booking-history features, with temporal train/validation/test splits. Integrated it into the experimentation platform, shortening mobile-app A/B tests by approximately 20% through higher metric sensitivity.' },
      { title: 'Host quality & booking cancellations', impact: '10% relative reduction', qualifier: 'Estimated with CausalImpact',
        text: 'Analyzed booking patterns to identify inactive and repeat high-cancellation hosts, informing listing cleanup and stronger host sanctions. Used CausalImpact to estimate a 10% relative reduction in booking cancellation rate after the sanctions rollout.' },
      { title: 'Experiments, from design to decision', impact: '30+ A/B tests',
        text: 'Owned end-to-end design and analysis for 30+ A/B tests: power and sample-size planning (MDE), sample-ratio checks, significance testing, and ship/no-ship recommendations. Ran cross-team experiments on redesigns of the app homepage and property listing card.' },
      { title: 'What users ask before they book', impact: '~1% potential lost bookings', qualifier: 'Estimated opportunity; A/B test planned',
        text: 'Combined BERT-based chat topic analysis with behavioral data. Two-thirds of users asking about date availability had not opened the listing calendar. Estimated potential bookings lost to unanswered chats at approximately 1% of the vertical’s completed bookings. Proposed a pre-chat date-selection prompt, with an A/B test planned.' },
      { title: 'Metrics that the product can run on', impact: 'KPIs · retention · LTV',
        text: 'Owned definitions and calculation logic for product KPIs, retention and LTV. Built and maintained Fine-BI dashboards backed by SQL marts and Airflow pipelines. Rebuilt Jenkins deployment pipelines for SQL and DAGs to support the analytics repository migration.' },
      { title: 'LLM-assisted analytics workflows', impact: '2–3 extra analyses / week',
        text: 'Built reusable LLM-assisted analytics workflows adopted across teams, enabling the analytics team to complete 2–3 additional ad hoc analyses per week with the same headcount.' },
    ],
  },
  {
    id: 'deloitte', company: 'Deloitte', role: 'Intern Data Analyst', dates: 'Oct 2023 — Jul 2024', location: 'Moscow, Russia',
    description: 'Data analysis and automated accounting-journal testing for audit teams.', color: 'deloitte',
    tracks: [
      { title: 'Automated journal-entry testing', impact: '13 audit projects',
        text: 'Completed 13 projects focused on automated testing of accounting journal entries for the audit team.' },
      { title: 'From raw journals to test-ready data', impact: 'Data preparation & EDA',
        text: 'Cleaned and explored data, and prepared and processed financial-statement data for testing at audited companies.' },
    ],
  },
];

export const projects = [
  { id: 'spotify', title: 'On Repeat Dashboard', coverTitle: ['ON', 'REPEAT', 'DASHBOARD'], meta: '2025 · Personal project',
    description: 'My listening history, turned into something I can explore.', href: '/spotify_dashboard',
    tags: ['Spotify API', 'React', 'TypeScript', 'Google Sheets'] },

];

export const skills = [
  { title: 'Machine learning', items: 'Python · pandas · NumPy · scikit-learn · XGBoost · CatBoost / LightGBM · Feature engineering · Temporal validation · BERT-based text analysis' },
  { title: 'Statistics & experimentation', items: 'A/B testing · Hypothesis testing · Power analysis & MDE · CUPED · CausalImpact · Difference-in-Differences · Geo experiments · Uplift modeling' },
  { title: 'Data & engineering', items: 'SQL · Trino · Greenplum · Airflow · Hadoop · Git · Jenkins · Model deployment · LLM-assisted analytics' },
  { title: 'Product analytics', items: 'Proxy metrics · Funnel analysis · Cohorts · Retention · LTV · Segmentation · Fine-BI · Tableau' },
];
export const certificates = [
  { title: 'Hard Analytics', provider: 'karpov.courses', date: 'Apr 2026', href: 'https://lab.karpov.courses/certificate/e93f78b8-dc4b-4f97-8d22-874b5e0d2c9d/en/' },
  { title: 'Applied Data Science Lab', provider: 'WorldQuant University', date: 'Jul 2025', href: 'https://www.credly.com/badges/2f35fe94-0689-4dc0-bf94-a083771531c1/linked_in_profile' },
  { title: 'Advanced Data Analytics', provider: 'Google · Coursera', date: 'Nov 2023', href: 'https://www.coursera.org/account/accomplishments/specialization/certificate/ZAW5CPYZDXA4' },
];
