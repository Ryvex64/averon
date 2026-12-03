/**
 * Every word in the README at the top of this repository. Edit here, then run `npm run build` in
 * this folder (.github/readme): it redraws the pictures in assets/ and rewrites the README.
 *
 * Pictures carry outlined text, so screen readers get alt text instead; it's written from these
 * same words.
 */

export const HERO = {
  hello: "HELLO, I'M AVERON",
  // one array per line; `accent` names the portfolio site's gradient for those words (g1 or g2)
  title: [
    [{ text: 'Building ' }, { text: 'Intelligent', accent: 'g1' }],
    [{ text: 'Solutions for a' }],
    [{ text: 'Smarter Tomorrow.', accent: 'g2' }],
  ],
  roles: ['AI Engineer', 'Full-Stack Developer', 'Mobile App Developer'],
  lead: 'I transform ambitious ideas into intelligent digital products through AI, modern web technologies, and cross-platform mobile experiences.',
};

/** The few lines under the banner, one string per line (GitHub would otherwise leave an orphan). */
export const ABOUT = [
  "I'm a passionate AI engineer and full-stack developer, focused on creating innovative solutions",
  'that bridge technology and human potential, with expertise in modern web technologies,',
  'AI integration, and immersive digital experiences.',
];

/** Section headings (section-<key>-<theme>.svg). */
export const SECTIONS = {
  build: { eyebrow: 'What I Do', lead: 'What I', accent: 'Build' },
  skills: { eyebrow: 'My Skills', lead: 'Technologies', accent: 'I Work With' },
  experience: { eyebrow: 'My Journey', accent: 'Experience' },
};

/**
 * What I build: one card per kind of work (card-<key>-<theme>.svg), three to a row.
 * `icon` is one of scripts/pictures/card.mjs's; the tools fit on one line or the build says so.
 */
export const BUILD = [
  {
    key: 'ai',
    icon: 'ai',
    title: 'AI & LLM apps',
    body: 'Assistants and agents on the OpenAI and Claude APIs, with retrieval over your own data through LangChain and vector search.',
    tools: ['LLM APIs', 'LangChain', 'RAG'],
  },
  {
    key: 'ml',
    icon: 'model',
    title: 'Machine learning',
    body: 'Training and fine-tuning models in PyTorch and TensorFlow, and exploring data with pandas, NumPy and scikit-learn in Jupyter.',
    tools: ['PyTorch', 'TensorFlow', 'pandas'],
  },
  {
    key: 'web',
    icon: 'web',
    title: 'Full-stack web',
    body: 'Fast, accessible products end to end: React and Next.js interfaces in TypeScript, Node.js behind them, Tailwind CSS for the look.',
    tools: ['Next.js', 'React', 'Node.js'],
  },
  {
    key: 'mobile',
    icon: 'mobile',
    title: 'Mobile apps',
    body: 'Cross-platform apps in Flutter and React Native, and native iOS and Android apps in Swift and Kotlin.',
    tools: ['Flutter', 'React Native', 'Swift'],
  },
  {
    key: '3d',
    icon: 'cube',
    title: 'Immersive 3D & motion',
    body: 'Real-time 3D for the web with Three.js, hand-written WebGL shaders and GSAP motion, like the scenes in my portfolio site.',
    tools: ['Three.js', 'GLSL', 'GSAP'],
  },
  {
    key: 'ship',
    icon: 'edge',
    title: 'Shipping to the cloud',
    body: 'Web apps deployed to Vercel and to Cloudflare Workers at the edge, with Git and GitHub behind every release.',
    tools: ['Vercel', 'Cloudflare', 'GitHub'],
  },
];

/**
 * The skills, a row per field (label-<key>-<theme>.svg names each row). An icon is a
 * skillicons.dev id, or a key of scripts/tiles.mjs for the logos it doesn't have; the second
 * string is the name screen readers get.
 */
export const SKILLS = [
  {
    key: 'ai',
    label: 'AI & Data',
    icons: [
      ['py', 'Python'],
      ['claude', 'Claude'],
      ['langchain', 'LangChain'],
      ['pytorch', 'PyTorch'],
      ['tensorflow', 'TensorFlow'],
      ['sklearn', 'scikit-learn'],
      ['pandas', 'pandas'],
      ['numpy', 'NumPy'],
      ['jupyter', 'Jupyter'],
    ],
  },
  {
    key: 'web',
    label: 'Web',
    icons: [
      ['ts', 'TypeScript'],
      ['js', 'JavaScript'],
      ['react', 'React'],
      ['nextjs', 'Next.js'],
      ['nodejs', 'Node.js'],
      ['tailwind', 'Tailwind CSS'],
      ['html', 'HTML'],
      ['css', 'CSS'],
    ],
  },
  {
    key: 'mobile',
    label: 'Mobile',
    icons: [
      ['flutter', 'Flutter'],
      ['dart', 'Dart'],
      ['react', 'React Native'],
      ['swift', 'Swift'],
      ['kotlin', 'Kotlin'],
    ],
  },
  {
    key: 'motion',
    label: '3D & Motion',
    icons: [
      ['threejs', 'Three.js'],
      ['webgl', 'WebGL'],
      ['gsap', 'GSAP'],
    ],
  },
  {
    key: 'cloud',
    label: 'Cloud & Tools',
    icons: [
      ['vercel', 'Vercel'],
      ['cloudflare', 'Cloudflare'],
      ['git', 'Git'],
      ['github', 'GitHub'],
      ['vscode', 'VS Code'],
    ],
  },
];

/**
 * Roles, newest first. While this is empty, the Experience section isn't drawn. Each role:
 *   { years: '2023 – Present', title: 'AI Engineer', place: 'Company, or Freelance',
 *     summary: 'One or two sentences.', icon: 'rocket' }
 * `icon` is briefcase, code or rocket, as on the portfolio site; `place` is optional.
 */
export const EXPERIENCE = [];

export const FOOTER = {
  eyebrow: 'Thanks for Stopping By',
  lead: "Let's Create Something",
  accent: 'Amazing',
};

/**
 * Links under the sign-off, e.g. { label: 'LinkedIn', href: 'https://www.linkedin.com/in/…' }.
 * While this is empty, the row isn't drawn.
 */
export const LINKS = [];
