import type { AquariumTopic, CertificateEntry, ProjectEntry } from '../types/portfolio';

export const PROFILE = {
  name: 'Muhammad Shaff',
  handle: 'm-sh4ff-overclocked',
  university: 'MAJU',
  location: 'Karachi',
  introHeadline: 'Muhammad Shaff',
  introSubline:
    'A student of Computer Science at Muhammad Ali Jinnah University in Karachi. Currently diving deep into Cyber Security, Generative AI, and ML.',
  githubUrl: 'https://github.com/m-sh4ff-overclocked',
  linkedinUrl: 'https://www.linkedin.com/in/muhammad-shaff-b45578384',
};

export const STORY_CONTENT = {
  heading: 'About Me',
  paragraphs: [
    "I'm a curious thinker & maybe sometimes a Curious Overthinker. I like to take things apart, to see how they work, and I usually stop at when I'm either satisfied or exhausted. Mostly exhausted!.",
    "Before I touch a problem, I want to see the whole thing first. How does it fit together, and I like to think where would it break?",
    "These habits pulled me toward two fields that I'm looking at right now. Cybersecurity along with AI & ML. I'm early in both. I picked them because they're the two areas where I keep wanting to open things up and see what's going on inside.",
    "If I had to be honest about my cons too. I'd say I'm a bit of a lazy type. I can see how a solution should look faster than I'll sit down and build it, and I procrastinate more than I'd like. I would like to keep getting better at actually solving problems, not just understanding them, It's something I'm working on.",
    "Even when I'm just scrolling, I end up on channels that explain how tech works under the hood. I like watching it, so can't really complain about it.",
  ],
};

/**
 * Insertion-sort registry helper: inserts any newly added AI, ML, or Cybersecurity
 * certificate cleanly into its sorted position by `orderRank`.
 */
export function insertCertificateSorted(
  existing: CertificateEntry[],
  incoming: CertificateEntry
): CertificateEntry[] {
  const result = [...existing];
  result.push(incoming);
  let i = result.length - 1;
  while (i > 0 && result[i - 1].orderRank > result[i].orderRank) {
    const temp = result[i];
    result[i] = result[i - 1];
    result[i - 1] = temp;
    i -= 1;
  }
  return result;
}

const RAW_CERTIFICATES: CertificateEntry[] = [
  {
    id: 'coursera-8QOT9TMFXMKQ',
    orderRank: 10,
    title: 'Hands-on Introduction to Linux Commands and Shell Scripting',
    issuer: 'IBM · Coursera',
    category: 'Dec 2026',
    credentialCode: '8QOT9TMFXMKQ',
    verifyUrl: 'https://coursera.org/verify/8QOT9TMFXMKQ',
    imageSrc: './assets/certificates/coursera-8QOT9TMFXMKQ.png',
    accentHex: '#2563EB',
    takeaway:
      'Covered navigating files, permissions, piping, and bash scripts. It made the terminal feel less like a black box and more like a faster way to talk to the OS.',
  },
  {
    id: 'coursera-KOEXSBQ3KFGA',
    orderRank: 20,
    title: 'Operating System Foundations',
    issuer: 'Infosec · Coursera',
    category: 'Nov 2026',
    credentialCode: 'KOEXSBQ3KFGA',
    verifyUrl: 'https://coursera.org/verify/KOEXSBQ3KFGA',
    imageSrc: './assets/certificates/coursera-KOEXSBQ3KFGA.png',
    accentHex: '#3B82F6',
    takeaway:
      "Covered how kernels, processes, memory, and file systems hold an OS together, an operating system is mostly a referee. It decides who gets the processor, who gets memory, and who gets to touch which file. Bugs usually appear when two programs both think they're in charge.",
  },
  {
    id: 'coursera-C3K46HP9GEWH',
    orderRank: 30,
    title: 'Linux: Processes & System Resource Management for DevOps',
    issuer: 'Coursera Project Network',
    category: 'Oct 2026',
    credentialCode: 'C3K46HP9GEWH',
    verifyUrl: 'https://coursera.org/verify/C3K46HP9GEWH',
    imageSrc: './assets/certificates/coursera-C3K46HP9GEWH.png',
    accentHex: '#6366F1',
    takeaway:
      'Covered inspecting running processes, signals, and resource limits on Linux, showing how easily one misbehaving process can starve everything else.',
  },
  {
    id: 'coursera-GM4RYUN313A2',
    orderRank: 40,
    title: 'Introduction to Bash Shell Scripting',
    issuer: 'Coursera Project Network',
    category: 'Sep 2026',
    credentialCode: 'GM4RYUN313A2',
    verifyUrl: 'https://coursera.org/verify/GM4RYUN313A2',
    imageSrc: './assets/certificates/coursera-GM4RYUN313A2.png',
    accentHex: '#2563EB',
    takeaway:
      'Covered loops, conditionals, and automating repetitive file chores in bash. Short, practical, and got me out of clicking through folders by hand.',
  },
  {
    id: 'coursera-KHSZ8BRX4TCO',
    orderRank: 50,
    title: 'Machine Learning Introduction for Everyone',
    issuer: 'IBM · Coursera',
    category: 'Sep 2026',
    credentialCode: 'KHSZ8BRX4TCO',
    verifyUrl: 'https://coursera.org/verify/KHSZ8BRX4TCO',
    imageSrc: './assets/certificates/coursera-KHSZ8BRX4TCO.png',
    accentHex: '#3B82F6',
    takeaway:
      'Covered supervised models, training splits, and misleading metrics, stripping away the hype and showing how much depends on clean data.\nA model can score 99% and still be useless. The number matters less than what it was tested on and what mistakes cost.',
  },
  {
    id: 'coursera-923MMXT3TV31',
    orderRank: 60,
    title: 'Advanced Relational Database and SQL',
    issuer: 'Coursera Project Network',
    category: 'Jul 2026',
    credentialCode: '923MMXT3TV31',
    verifyUrl: 'https://coursera.org/verify/923MMXT3TV31',
    imageSrc: './assets/certificates/coursera-923MMXT3TV31.png',
    accentHex: '#6366F1',
    takeaway:
      'Covered multi table joins, indexing, views, and complex SQL queries, making it obvious how fast a careless query slows down once data grows.',
  },
  {
    id: 'saylor-9402579891MS',
    orderRank: 70,
    title: 'CS403: Introduction to Modern Database Systems',
    issuer: 'Saylor Academy',
    category: 'Jul 2026',
    credentialCode: '9402579891MS',
    verifyUrl: 'https://learn.saylor.org/admin/tool/certificate/index.php?code=9402579891MS',
    imageSrc: './assets/certificates/saylor-9402579891MS.png',
    accentHex: '#10B981',
    takeaway:
      'Covered relational algebra, normalization, and transactions from scratch. Dry at times, but it explained why databases do not silently lose data mid crash.',
  },
  {
    id: 'credly-industrial-networking',
    orderRank: 80,
    title: 'Industrial Networking Essentials',
    issuer: 'Cisco Networking Academy · Credly',
    category: 'Dec 2025',
    credentialCode: '989e5574-9e8a-4de7-9f02-0e03bba8cada',
    verifyUrl: 'https://www.credly.com/badges/989e5574-9e8a-4de7-9f02-0e03bba8cada',
    imageSrc: './assets/certificates/cisco-industrial-networking.png',
    accentHex: '#0EA5E9',
    takeaway:
      'Covered industrial Ethernet, VLANs, and IP addressing across factory hardware. Networking is not my favorite area, yet seeing how operational devices get exposed stuck with me.',
  },
];

export const CERTIFICATES: CertificateEntry[] = RAW_CERTIFICATES.reduce<CertificateEntry[]>(
  (acc, item) => insertCertificateSorted(acc, item),
  []
);

export const PROJECTS: ProjectEntry[] = [
  {
    id: 'adaptive-hybrid-sort',
    title: 'Adaptive Hybrid Sort',
    kind: 'Project',
    paragraphs: [
      "A replication study from our algorithms course. Intro sort is a well known Algorithm that mixes several Sorting Algorithms. Me and my team took three of them and tried to rebuild that idea with a trained model choosing which one to use, depending on how big and how messy the data is. We weren't designing something new. We were checking whether the idea holds up, and it mostly did.",
      "Honestly, it wasn't a course we were all that excited about. We're including it because it's real work we tested, and it taught us how to test an idea instead of just trusting it.",
    ],
    stack: ['Python', 'C++', 'DAA'],
    repoUrl: 'https://github.com/m-sh4ff-overclocked/AHS.git',
    role: 'Student Team',
    focus: 'Replication Study · Sorting Benchmarks · Model Selection',
    whyBuilt:
      "We wanted to see if swapping Intro sort's fixed switching rules for a trained model actually held up across messy and ordered inputs, rather than just assuming it would.",
    architectureNotes: [
      'Mixed three sorting algorithms and measured runtime across different input sizes and disorder levels.',
      'Trained a selector model to pick the sorting strategy based on array size and how scrambled the input was.',
      'Checked the model choices against fixed sorting baselines to verify where the idea worked and where it did not.',
    ],
    benchmarks: [
      { label: 'Nearly Sorted · 10k', disorder: 8, size: 10000, selectedAlgo: 'Insertion / Run Hybrid', hybridMs: 0.9, baselineMs: 3.4 },
      { label: 'Random Uniform · 100k', disorder: 92, size: 100000, selectedAlgo: 'Introsort / Quicksort', hybridMs: 11.8, baselineMs: 16.5 },
      { label: 'Reverse Ordered · 50k', disorder: 100, size: 50000, selectedAlgo: 'Merge Path', hybridMs: 6.4, baselineMs: 14.2 },
      { label: 'Small Partition · 512', disorder: 45, size: 512, selectedAlgo: 'Insertion Sort', hybridMs: 0.14, baselineMs: 0.42 },
    ],
  },
  {
    id: 'ai-markaz',
    title: 'AIMarkaz',
    kind: 'Team Project',
    paragraphs: [
      "A demo online store where the products are AI agents instead of physical things. We built it as a team for our entrepreneurship course. You can browse agents, see what each one does, and go through a store-style flow. It works as a demo, but there's no real business behind it.",
    ],
    stack: ['JavaScript','React','AI Agent Store Demo', 'Entrepreneurship'],
    liveUrl: 'https://ai-markaz-updated.vercel.app/',
    role: 'Team Builder',
    focus: 'Storefront Flow · Agent Listings · Course Demo',
    whyBuilt:
      'Built together as a team for an entrepreneurship project to pitch and demonstrate how an online store for AI agents could look and work.',
    architectureNotes: [
      'Lets visitors browse agent listings, read what each one does, and click through a store style checkout flow.',
      'Deployed live on Vercel for class demonstration.',
      'Strictly a course demo with no real business or payment backend behind it.',
    ],
  },
];

export const SKILLS_TOPICS: AquariumTopic[] = [
  { id: 'skill-cpp', label: 'C++', group: 'skills', colorHex: '#1D4ED8' },
  { id: 'skill-c', label: 'C', group: 'skills', colorHex: '#0F766E' },
  { id: 'skill-dld', label: 'Digital Logic Design', group: 'skills', colorHex: '#065F46' },
  { id: 'skill-sql', label: 'SQL', group: 'skills', colorHex: '#1E3A8A' },
  { id: 'skill-python', label: 'Python', group: 'skills', colorHex: '#155E75' },
];

export const INTEREST_TOPICS: AquariumTopic[] = [
  { id: 'interest-cyber', label: 'Cyber Security', group: 'interests', colorHex: '#4C1D95' },
  { id: 'interest-ai', label: 'AI', group: 'interests', colorHex: '#831843' },
  { id: 'interest-ml', label: 'ML', group: 'interests', colorHex: '#92400E' },
  { id: 'interest-rag', label: 'RAG Models', group: 'interests', colorHex: '#312E81' },
  { id: 'interest-langchain', label: 'LangChain', group: 'interests', colorHex: '#134E4A' },
];

