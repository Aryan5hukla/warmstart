/**
 * Small hand-built dictionaries used by the rule-based extractor and the matcher.
 * Deterministic on purpose: no API keys, no model downloads, and every extracted
 * fact can be traced back to a span of the CV.
 */

/** canonical skill -> aliases (lowercase, matched on word boundaries) */
export const SKILLS: Record<string, string[]> = {
  JavaScript: ["javascript", "js", "es6"],
  TypeScript: ["typescript", "ts"],
  Python: ["python"],
  Java: ["java"],
  Go: ["golang", "go lang"],
  Rust: ["rust"],
  "C++": ["c\\+\\+", "cpp"],
  C: ["c"],
  Kotlin: ["kotlin"],
  Swift: ["swift"],
  Haskell: ["haskell"],
  PHP: ["php"],
  Ruby: ["ruby"],
  "Ruby on Rails": ["rails", "ruby on rails"],
  SQL: ["sql"],
  React: ["react", "react.js", "reactjs"],
  "React Native": ["react native"],
  "Next.js": ["next.js", "nextjs"],
  Vue: ["vue", "vue.js", "vuejs"],
  Angular: ["angular"],
  "Node.js": ["node", "node.js", "nodejs"],
  "Express.js": ["express", "express.js", "expressjs"],
  Django: ["django"],
  Flask: ["flask"],
  FastAPI: ["fastapi"],
  Spring: ["spring", "spring boot"],
  "Tailwind CSS": ["tailwind", "tailwind css", "tailwindcss"],
  HTML: ["html", "html5"],
  CSS: ["css", "css3"],
  Flutter: ["flutter"],
  Android: ["android"],
  iOS: ["ios"],
  MongoDB: ["mongodb", "mongo", "mongoose"],
  Postgres: ["postgres", "postgresql"],
  MySQL: ["mysql"],
  Redis: ["redis"],
  Kafka: ["kafka"],
  ClickHouse: ["clickhouse"],
  GraphQL: ["graphql"],
  APIs: ["rest api", "rest apis", "restful", "api integrations", "apis"],
  Docker: ["docker"],
  Kubernetes: ["kubernetes", "k8s"],
  AWS: ["aws", "amazon web services"],
  GCP: ["gcp", "google cloud"],
  Azure: ["azure"],
  Vercel: ["vercel"],
  Git: ["git", "github"],
  "Machine learning": ["machine learning", "ml", "scikit-learn", "sklearn"],
  "Deep learning": ["deep learning"],
  PyTorch: ["pytorch"],
  TensorFlow: ["tensorflow"],
  LLMs: ["llm", "llms", "large language model", "llama", "gpt", "generative ai", "genai"],
  RAG: ["rag", "retrieval augmented", "retrieval-augmented"],
  LangChain: ["langchain"],
  LangGraph: ["langgraph"],
  "AI agents": ["ai agent", "ai agents", "agentic", "autonomous agent"],
  "Vector databases": ["chromadb", "pinecone", "weaviate", "qdrant", "vector database", "vector db"],
  Speech: ["speech", "voice", "text-to-speech", "speech-to-text", "tts", "asr"],
  "Prompt engineering": ["prompt engineering"],
  n8n: ["n8n"],
  Embedded: ["embedded", "firmware", "microcontroller"],
  "Data structures & algorithms": ["data structures", "algorithms", "dsa"],
  Figma: ["figma"],
  "UI/UX": ["ui/ux", "ux", "user experience", "responsive design", "accessible"],
  Electron: ["electron"],
  Selenium: ["selenium"],
  OpenTelemetry: ["opentelemetry"],
};

/**
 * Related skills: a startup stack item that the user doesn't list verbatim but is
 * adjacent to something they do (counts for half weight in matching).
 */
export const RELATED: Record<string, string[]> = {
  "Next.js": ["React"],
  React: ["Next.js", "React Native"],
  "React Native": ["React"],
  TypeScript: ["JavaScript"],
  JavaScript: ["TypeScript"],
  LangChain: ["LangGraph", "LLMs"],
  LangGraph: ["LangChain", "LLMs"],
  RAG: ["LLMs"],
  "AI agents": ["LLMs", "LangGraph"],
  LLMs: ["RAG", "AI agents"],
  Postgres: ["MySQL", "SQL"],
  MySQL: ["Postgres", "SQL"],
  "Express.js": ["Node.js"],
};

/** Canonical institution -> regex-ish aliases (lowercase). */
export const INSTITUTIONS: Record<string, string[]> = {
  "IIT Bombay": ["iit bombay", "iit-b", "iitb", "indian institute of technology bombay", "indian institute of technology, bombay"],
  "IIT Delhi": ["iit delhi", "iitd", "iit-d", "indian institute of technology delhi", "indian institute of technology, delhi"],
  "IIT Madras": ["iit madras", "iitm", "iit-m", "indian institute of technology madras", "indian institute of technology, madras"],
  "IIT Kanpur": ["iit kanpur", "iitk", "iit-k", "indian institute of technology kanpur", "indian institute of technology, kanpur"],
  "IIT Kharagpur": ["iit kharagpur", "iit kgp", "iitkgp", "indian institute of technology kharagpur", "indian institute of technology, kharagpur"],
  "IIT Roorkee": ["iit roorkee", "iitr", "indian institute of technology roorkee", "indian institute of technology, roorkee"],
  "IIT Guwahati": ["iit guwahati", "iitg", "indian institute of technology guwahati"],
  "IIT Hyderabad": ["iit hyderabad", "iith", "indian institute of technology hyderabad"],
  "IIT (BHU) Varanasi": ["iit bhu", "iit (bhu)", "iit varanasi"],
  "BITS Pilani": ["bits pilani", "birla institute of technology and science", "bits goa", "bits hyderabad"],
  "IIIT Hyderabad": ["iiit hyderabad", "iiit-h", "iiith", "international institute of information technology, hyderabad", "international institute of information technology hyderabad"],
  "IIIT Delhi": ["iiit delhi", "iiit-d", "iiitd", "indraprastha institute of information technology"],
  "IIIT Bangalore": ["iiit bangalore", "iiit-b", "iiitb"],
  "NIT Trichy": ["nit trichy", "nit tiruchirappalli", "national institute of technology, tiruchirappalli"],
  "NIT Surathkal": ["nit surathkal", "nitk"],
  "NIT Warangal": ["nit warangal"],
  "DTU": ["delhi technological university", "dtu", "delhi college of engineering", "dce"],
  "NSUT": ["netaji subhas", "nsut", "nsit"],
  "IIM Ahmedabad": ["iim ahmedabad", "iima", "indian institute of management ahmedabad"],
  "IIM Bangalore": ["iim bangalore", "iimb", "indian institute of management bangalore"],
  "IIM Calcutta": ["iim calcutta", "iimc", "indian institute of management calcutta"],
  "ISB": ["indian school of business", "isb hyderabad"],
  "SRCC": ["shri ram college of commerce", "srcc"],
  "AIIMS Delhi": ["aiims", "all india institute of medical sciences"],
  "HBTI Kanpur": ["hbti", "harcourt butler"],
  "Stanford University": ["stanford"],
  "Carnegie Mellon University": ["carnegie mellon", "cmu"],
  "ETH Zurich": ["eth zurich", "eth zürich"],
  "Princeton University": ["princeton"],
  "Nanyang Technological University": ["nanyang technological", "ntu singapore"],
  "Wilson College, Mumbai": ["wilson college"],
  "VIT Vellore": ["vit vellore", "vellore institute of technology"],
  "Manipal Institute of Technology": ["manipal institute of technology", "mit manipal"],
  "G.L. Bajaj Institute of Technology and Management": ["g.l. bajaj", "gl bajaj", "g l bajaj", "glbitm"],
};

/** Prestige families: a weak but real "network" signal (e.g. both IIT alumni). */
export const INSTITUTION_FAMILY: Record<string, string> = {
  "IIT Bombay": "IIT", "IIT Delhi": "IIT", "IIT Madras": "IIT", "IIT Kanpur": "IIT",
  "IIT Kharagpur": "IIT", "IIT Roorkee": "IIT", "IIT Guwahati": "IIT", "IIT Hyderabad": "IIT",
  "IIT (BHU) Varanasi": "IIT", "IIIT Hyderabad": "IIIT", "IIIT Delhi": "IIIT", "IIIT Bangalore": "IIIT",
  "NIT Trichy": "NIT", "NIT Surathkal": "NIT", "NIT Warangal": "NIT",
};

/** Companies we recognise in CVs (in addition to every startup in the database). */
export const KNOWN_COMPANIES = [
  "Google", "Microsoft", "Amazon", "Meta", "Facebook", "Apple", "Netflix", "Uber", "Flipkart", "Swiggy",
  "Zomato", "Paytm", "PhonePe", "Ola", "Myntra", "Infosys", "TCS", "Wipro", "Accenture", "Deloitte",
  "Goldman Sachs", "JPMorgan", "Morgan Stanley", "American Express", "Adobe", "Salesforce", "Oracle",
  "IBM", "Intel", "Qualcomm", "Samsung", "Yahoo", "Rubrik", "InMobi", "Dunzo", "Freshworks", "Atlassian",
  "Walmart", "PwC", "EY", "KPMG", "McKinsey", "BCG", "Bain", "ISRO", "DRDO", "Schlumberger", "Sony",
  "Cognizant", "HCL", "Tech Mahindra", "Capgemini", "Nvidia", "OpenAI", "Anthropic", "GoDaddy",
];

/** Product names a user might mention having *built with*, mapped to the startup id. */
export const PRODUCT_ALIASES: Record<string, string[]> = {
  sarvam: ["sarvam", "sarvam ai", "bulbul", "saarika"],
  postman: ["postman"],
  razorpay: ["razorpay"],
  hasura: ["hasura"],
  browserstack: ["browserstack"],
  lambdatest: ["lambdatest", "kaneai"],
  zerodha: ["zerodha", "kite connect", "kiteconnect"],
  composio: ["composio"],
  appsmith: ["appsmith"],
  tooljet: ["tooljet"],
  plane: ["plane.so"],
  signoz: ["signoz"],
  frappe: ["frappe", "erpnext"],
  juspay: ["juspay", "hyperswitch"],
  zoho: ["zoho"],
  krutrim: ["krutrim"],
  emergent: ["emergent.sh"],
  smallest: ["smallest.ai"],
  gnani: ["gnani"],
  simplismart: ["simplismart"],
  atlan: ["atlan"],
};

/** Interest keywords -> sector tags used in the database. */
export const INTEREST_KEYWORDS: Record<string, string[]> = {
  AI: ["ai", "artificial intelligence", "llm", "genai", "generative", "machine learning", "langgraph", "rag"],
  "AI agents": ["agent", "agentic", "langgraph", "autonomous", "n8n", "workflow automation"],
  "Voice AI": ["voice", "speech", "audio", "sarvam"],
  "Developer tools": ["developer", "devtools", "api", "sdk", "cli", "postman", "github"],
  "Open source": ["open source", "open-source", "github.com"],
  Fintech: ["fintech", "payments", "finance", "banking", "trading", "upi", "amex", "american express"],
  Edtech: ["edtech", "education", "learning", "students", "teaching"],
  "E-commerce": ["e-commerce", "ecommerce", "commerce", "retail"],
  SaaS: ["saas", "b2b"],
  Consumer: ["consumer", "b2c"],
  Healthtech: ["health", "healthcare", "medical", "fitness"],
  Spacetech: ["space", "satellite", "rocket"],
  EV: ["electric vehicle", "ev"],
  Data: ["data engineering", "analytics", "data pipeline"],
  "Indic languages": ["indic", "multilingual", "hindi", "vernacular"],
  "HR tech": ["hiring", "recruiting", "hr tech", "careers"],
  Sustainability: ["sustainability", "climate", "green"],
};

export const CITIES = [
  "Bengaluru", "Bangalore", "Mumbai", "Delhi", "New Delhi", "Gurugram", "Gurgaon", "Noida", "Greater Noida",
  "Hyderabad", "Chennai", "Pune", "Kolkata", "Ahmedabad", "Jaipur", "Kochi", "Chandigarh", "Indore",
  "Lucknow", "Remote",
];

export const CITY_CANON: Record<string, string> = {
  bangalore: "Bengaluru", gurgaon: "Gurugram", "new delhi": "Delhi", "greater noida": "Noida",
};

/** Cities that are close enough to count as "near you". */
export const CITY_CLUSTERS: string[][] = [
  ["Delhi", "Gurugram", "Noida"],
  ["Mumbai", "Pune"],
];

export function canonCity(c: string): string {
  const k = c.trim().toLowerCase();
  if (CITY_CANON[k]) return CITY_CANON[k];
  const hit = CITIES.find((x) => x.toLowerCase() === k);
  return hit ?? c.trim();
}
