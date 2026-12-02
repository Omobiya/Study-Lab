export type CurriculumCourse = {
  id: string;
  title: string;
  code: string;
  color: string;
  level: number;
  semester: number;
  prerequisite: string | null;
  ltp: string;
  units: number;
  status: "C" | "E";
  sortOrder: number;
};

type CourseDefinition = Omit<CurriculumCourse, "id" | "color" | "sortOrder">;

const courseDefinitions: CourseDefinition[] = [
  { level: 100, semester: 1, code: "BIO 101", title: "General Biology I", prerequisite: null, ltp: "2-0-0", units: 2, status: "C" },
  { level: 100, semester: 1, code: "BIO 107", title: "General Biology Practical I", prerequisite: null, ltp: "0-0-3", units: 1, status: "C" },
  { level: 100, semester: 2, code: "BIO 102", title: "General Biology II", prerequisite: null, ltp: "2-0-0", units: 2, status: "C" },
  { level: 100, semester: 2, code: "BIO 108", title: "General Biology Practical II", prerequisite: null, ltp: "0-0-3", units: 1, status: "C" },
  { level: 100, semester: 2, code: "FUOMCB 102", title: "Introductory Microbiology", prerequisite: null, ltp: "2-0-3", units: 2, status: "C" },
  { level: 200, semester: 1, code: "FUOMCB 201", title: "Introductory Genetics and Cell Physiology", prerequisite: "BIO 101", ltp: "2-0-3", units: 2, status: "C" },
  { level: 200, semester: 1, code: "MCB 221", title: "General Microbiology", prerequisite: null, ltp: "2-0-3", units: 2, status: "C" },
  { level: 200, semester: 1, code: "FUOBIO 203", title: "Introductory Ecology", prerequisite: null, ltp: "2-0-3", units: 2, status: "C" },
  { level: 200, semester: 1, code: "FUOZOO 211", title: "Invertebrate Zoology", prerequisite: null, ltp: "2-0-3", units: 2, status: "C" },
  { level: 200, semester: 2, code: "FUOBIO 202", title: "Biological Techniques", prerequisite: "BIO 102", ltp: "1-0-3", units: 2, status: "C" },
  { level: 200, semester: 2, code: "MCB 202", title: "Basic Techniques in Microbiology", prerequisite: null, ltp: "1-0-3", units: 2, status: "C" },
  { level: 200, semester: 2, code: "FUOMCB 204", title: "Introduction to Food Science", prerequisite: null, ltp: "1-0-3", units: 2, status: "C" },
  { level: 200, semester: 2, code: "FUOMCB 206", title: "Microbial Ecology", prerequisite: null, ltp: "2-0-3", units: 2, status: "C" },
  { level: 200, semester: 2, code: "FUOMCB 208", title: "Bioinformatics", prerequisite: null, ltp: "2-0-0", units: 2, status: "C" },
  { level: 200, semester: 2, code: "FUOMCB 214", title: "Medicinal Plants", prerequisite: null, ltp: "2-0-3", units: 2, status: "C" },
  { level: 300, semester: 1, code: "MCB 301", title: "Bacteria Diversity", prerequisite: "MCB 221", ltp: "2-0-3", units: 3, status: "C" },
  { level: 300, semester: 1, code: "FUOMCB 303", title: "Biodeterioration", prerequisite: null, ltp: "2-0-3", units: 2, status: "C" },
  { level: 300, semester: 1, code: "FUOMCB 305", title: "Soil Microbiology", prerequisite: null, ltp: "2-0-3", units: 3, status: "C" },
  { level: 300, semester: 1, code: "MCB 307", title: "Immunology and Immunochemistry", prerequisite: null, ltp: "2-0-3", units: 3, status: "C" },
  { level: 300, semester: 1, code: "MCB 309", title: "Food Microbiology", prerequisite: "BCH 201", ltp: "2-0-3", units: 2, status: "C" },
  { level: 300, semester: 1, code: "MCB 311", title: "Fungi of Medical, Food and Industrial Importance", prerequisite: null, ltp: "2-0-3", units: 2, status: "C" },
  { level: 300, semester: 1, code: "MCB 351", title: "Entrepreneurship and Microbiology", prerequisite: null, ltp: "2-0-0", units: 1, status: "C" },
  {
    level: 300,
    semester: 2,
    code: "MCB 398",
    title: "SIWES",
    prerequisite: "Fewer than 12 units of courses still outstanding (CSO) in the second semester",
    ltp: "0-0-3",
    units: 12,
    status: "C",
  },
  { level: 400, semester: 1, code: "MCB 401", title: "Industrial Microbiology", prerequisite: null, ltp: "2-0-3", units: 3, status: "C" },
  { level: 400, semester: 1, code: "MCB 403", title: "Pathogenic Microbiology", prerequisite: null, ltp: "2-0-3", units: 3, status: "C" },
  { level: 400, semester: 1, code: "FUOMCB 407", title: "Pharmaceutical Microbiology", prerequisite: "MCB 307", ltp: "2-0-3", units: 3, status: "C" },
  { level: 400, semester: 1, code: "MCB 409", title: "Virology and Tissue Culture", prerequisite: null, ltp: "2-0-3", units: 2, status: "C" },
  { level: 400, semester: 1, code: "MCB 411", title: "Microbial Physiology and Metabolism", prerequisite: "BCH 201", ltp: "2-0-3", units: 3, status: "C" },
  { level: 400, semester: 1, code: "FUOBTG 413", title: "Introduction to Biotechnology", prerequisite: null, ltp: "2-0-3", units: 2, status: "E" },
  { level: 400, semester: 1, code: "MCB 497", title: "Seminar", prerequisite: null, ltp: "0-0-3", units: 1, status: "C" },
  { level: 400, semester: 2, code: "FUOMCB 402", title: "Analytical Methods in Microbiology", prerequisite: "MCB 221 & MCB 202", ltp: "2-0-3", units: 2, status: "C" },
  { level: 400, semester: 2, code: "MCB 406", title: "Petroleum Microbiology", prerequisite: null, ltp: "2-0-3", units: 2, status: "C" },
  { level: 400, semester: 2, code: "MCB 408", title: "Environmental Microbiology", prerequisite: null, ltp: "2-0-3", units: 3, status: "C" },
  { level: 400, semester: 2, code: "MCB 410", title: "Research Project", prerequisite: null, ltp: "0-0-3", units: 6, status: "C" },
  { level: 400, semester: 2, code: "MCB 404", title: "Microbial Genetics and Molecular Biology", prerequisite: "FUOMCB 201", ltp: "2-0-3", units: 3, status: "C" },
  { level: 400, semester: 2, code: "MCB 414", title: "Principles of Epidemiology and Public Health Management", prerequisite: null, ltp: "2-0-3", units: 2, status: "C" },
  { level: 400, semester: 2, code: "ENT 402", title: "Entrepreneurial Practical and Finishing School II", prerequisite: null, ltp: "0-0-3", units: 1, status: "C" },
];

const colorsByLevel: Record<number, string> = {
  100: "#f5a65b",
  200: "#7b8ecf",
  300: "#76bba9",
  400: "#d58fa2",
};

export const CURRICULUM_COURSES: CurriculumCourse[] = courseDefinitions.map((course, index) => ({
  ...course,
  id: `curriculum-${course.code.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
  color: colorsByLevel[course.level],
  sortOrder: index + 1,
}));
