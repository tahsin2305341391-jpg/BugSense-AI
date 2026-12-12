/** Static project facts. Model metrics are NOT stored here — they come from /api/metrics. */
export const PROJECT = {
  name: "BugSense AI",
  title: "Deep Learning-Based Intelligent Software Bug Classification and Issue Triage System",
  course: "Machine Learning II — university course project",
  repo: "https://github.com/tahsin2305341391-jpg/BugSense-AI",
  dataset: "https://huggingface.co/datasets/victor-betus/github-issues-dataset",
  team: [
    {
      name: "Tahsin",
      github: "tahsin2305341391-jpg",
      role: "Model inference engine, backend API, database, backend tests and deployment",
    },
    {
      name: "Tasmim Jewel Joya",
      github: "joya2305341509-lab",
      studentId: "232-35-509",
      role: "Frontend, UI/UX, dashboard, model comparison visualisation, frontend tests and deployment",
    },
  ],
};

/** Real issues written for demonstration; they are inputs only — outputs always come from the API. */
export const EXAMPLES = [
  {
    label: "Login crash",
    title: "Application crashes after clicking the login button",
    body: "The app closes every time I submit valid login credentials.",
  },
  {
    label: "API 500 error",
    title: "Server returns 500 when uploading files larger than 10MB",
    body: "POST /api/upload fails with a 500 error and the backend log shows a database timeout. Started after upgrading to v2.3.1.",
  },
  {
    label: "Feature request",
    title: "Add support for dark mode in the settings page",
    body: "It would be great to have a theme toggle. Proposal: follow the OS preference by default and allow overriding it per user.",
  },
  {
    label: "Docs typo",
    title: "Broken link in installation documentation",
    body: "The README section 'Getting started' links to docs/install.md which returns 404. The docs should point to docs/setup.md instead.",
  },
  {
    label: "Usage question",
    title: "How do I configure a proxy for the CLI?",
    body: "I am behind a corporate proxy and cannot find where to set it. Is there an environment variable or config option? Any help appreciated.",
  },
];

export const LIMITATIONS = [
  "These are experimental baseline models trained for a course project, not production triage systems.",
  "Issue category is a weak label derived from GitHub label keywords (bug, enhancement, question, docs…). Issues without a matching label become “other”.",
  "Per the dataset card, some priority and severity values were inferred by ML models rather than assigned by maintainers.",
  "Labels are heavily imbalanced (89% of issues are low priority), so accuracy alone is misleading — read macro-F1 too.",
  "Confidence is the softmax probability of the predicted class. It reflects the model's relative preference, not a calibrated probability of being correct.",
  "Team assignment is a transparent keyword rule applied after prediction. It is not a trained model.",
];
