/** @type {Record<string, [string, string, string]>} */
const projects = {
  bumpnotes: ['BumpNotes', 'Helping women capture what matters and communicate it clearly throughout pregnancy.', ''],
  aurelle: ['Aurelle', 'Learning by doing, not just reading.', ''],
  'result-doctor': ['Result Doctor', 'Clearer results. More confident decisions.', ''],
  'mission-control': ['Mission Control', 'Complex systems made easier to understand.', 'Verified project details and visuals will be added here.'],
  'common-ground': ['Common Ground', 'Better questions. Stronger connections.', ''],
  'big-picture-planner': ['Big Picture Planner', 'Weekly planning that helps you focus on what actually matters.', ''],
  mybishbash: ['myBishBash', 'Helping you use your phone intentionally, so it supports the life you actually want.', ''],
};

const slug = location.pathname.split('/').pop()?.replace('.html', '') ?? '';
const project = projects[slug];
const year = document.querySelector('[data-year]');
if (year) year.textContent = String(new Date().getFullYear());
if (project) {
  const [name, summary, detail] = project;
  document.title = `${name} | Dr Lizzie Soyode`;
  const nameElement = document.querySelector('[data-project-name]');
  const summaryElement = document.querySelector('[data-project-summary]');
  const detailElement = document.querySelector('[data-project-detail]');
  if (nameElement) nameElement.textContent = name;
  if (summaryElement) summaryElement.textContent = summary;
  if (detailElement) detailElement.textContent = detail;
}
