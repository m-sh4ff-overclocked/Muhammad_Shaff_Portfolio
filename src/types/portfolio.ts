export interface ProjectBenchmarkPoint {
  label: string;
  disorder: number;
  size: number;
  selectedAlgo: string;
  hybridMs: number;
  baselineMs: number;
}

export interface ProjectEntry {
  id: string;
  title: string;
  kind: string;
  paragraphs: string[];
  stack: string[];
  repoUrl?: string;
  liveUrl?: string;
  role: string;
  focus: string;
  whyBuilt: string;
  architectureNotes: string[];
  benchmarks?: ProjectBenchmarkPoint[];
}

export interface CertificateEntry {
  id: string;
  orderRank: number;
  title: string;
  issuer: string;
  category: string;
  credentialCode: string;
  verifyUrl: string;
  imageSrc?: string;
  accentHex: string;
  takeaway: string;
}

export interface AquariumTopic {
  id: string;
  label: string;
  group: 'skills' | 'interests';
  colorHex: string;
}

