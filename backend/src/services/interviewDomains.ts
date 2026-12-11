export type ConceptCheck = {
  label: string
  terms: string[]
}

export type DomainQuestion = {
  id: string
  type: 'technical' | 'behavioral' | 'system-design' | 'project' | 'follow-up'
  question: string
  evaluationFocus: string
  idealSignals: string[]
  expectedConcepts: ConceptCheck[]
  idealAnswerSummary: string
}

export const INTERVIEW_DOMAINS: Array<{
  id: string
  topic: string
  defaultTitle: string
  description: string
  contextPlaceholder: string
}> = [
  {
    id: 'cyber-security',
    topic: 'Cyber Security',
    defaultTitle: 'Cyber Security Interview',
    description: 'OWASP Top 10, network security, cryptography, TLS, IAM, incident response, and threat modeling.',
    contextPlaceholder: 'SOC workflows, OWASP Top 10, network defense, TLS/PKI, authentication hardening, incident response.',
  },
  {
    id: 'ai-engineering',
    topic: 'AI Engineering',
    defaultTitle: 'AI Engineering Interview',
    description: 'LLMs, RAG pipelines, embeddings, prompt safety, vector databases, evaluation, and inference latency.',
    contextPlaceholder: 'LLM orchestration, RAG retrieval, prompt injection defense, vector search, evaluation metrics.',
  },
  {
    id: 'python-developer',
    topic: 'Python Developer',
    defaultTitle: 'Python Developer Interview',
    description: 'Python internals, GIL, async/await, memory management, FastAPI/Django, testing, and data structures.',
    contextPlaceholder: 'AsyncIO, FastAPI/Django, OOP, decorators, generators, SQLAlchemy, unit testing.',
  },
  {
    id: 'java-developer',
    topic: 'Java Developer',
    defaultTitle: 'Java Developer Interview',
    description: 'JVM internals, garbage collection, multithreading, Spring Boot, REST APIs, and SQL optimization.',
    contextPlaceholder: 'JVM memory model, concurrency, Spring Boot, JPA/Hibernate, microservices, REST APIs.',
  },
  {
    id: 'full-stack-developer',
    topic: 'Full Stack Developer',
    defaultTitle: 'Full Stack Developer Interview',
    description: 'React, TypeScript, Node/Express, PostgreSQL, authentication, caching, and production deployment.',
    contextPlaceholder: 'React TypeScript, REST APIs, PostgreSQL indexing, JWT sessions, error handling, deployment.',
  },
  {
    id: 'data-science',
    topic: 'Data Science',
    defaultTitle: 'Data Science Interview',
    description: 'Statistics, A/B testing, feature engineering, exploratory analysis, SQL analytics, and model validation.',
    contextPlaceholder: 'Hypothesis testing, A/B experimentation, regression, feature selection, data cleaning.',
  },
  {
    id: 'machine-learning',
    topic: 'Machine Learning',
    defaultTitle: 'Machine Learning Interview',
    description: 'Supervised/unsupervised learning, bias-variance tradeoff, regularization, gradient boosting, and MLOps.',
    contextPlaceholder: 'Gradient descent, overfitting prevention, cross-validation, XGBoost, neural networks, model drift.',
  },
]

const DOMAIN_QUESTIONS: Record<string, DomainQuestion[]> = {
  'Cyber Security': [
    {
      id: 'cs-1',
      type: 'technical',
      question: 'Explain how SQL Injection works and what specific defenses prevent it in production web applications.',
      evaluationFocus: 'Input sanitization misconceptions vs parameterized queries and least-privilege DB roles',
      idealSignals: ['Parameterized queries / prepared statements', 'Least privilege database account', 'Input validation & WAF'],
      expectedConcepts: [
        { label: 'Untrusted input alters SQL query structure', terms: ['untrusted', 'malicious', 'inject', 'query', 'syntax', 'concatenate', 'string'] },
        { label: 'Parameterized queries / prepared statements', terms: ['parameterized', 'prepared statement', 'bind', 'placeholder', 'orm'] },
        { label: 'Input validation & allow-listing', terms: ['validation', 'validate', 'allowlist', 'whitelist', 'sanitize', 'schema'] },
        { label: 'Principle of least privilege on DB permissions', terms: ['least privilege', 'permission', 'role', 'read-only', 'privilege'] },
      ],
      idealAnswerSummary: 'SQL injection occurs when untrusted user input is concatenated directly into SQL commands, allowing attackers to alter query logic. The primary defense is parameterized queries / prepared statements, backed by strict input validation, ORMs used safely, and least-privilege DB accounts.',
    },
    {
      id: 'cs-2',
      type: 'technical',
      question: 'Walk through the TLS handshake and explain why asymmetric encryption and symmetric encryption are both used.',
      evaluationFocus: 'Authentication via certificates, key exchange, and performance tradeoff of symmetric session keys',
      idealSignals: ['Server certificate & CA verification', 'Asymmetric key exchange (ECDHE/RSA)', 'Symmetric session cipher (AES-GCM)'],
      expectedConcepts: [
        { label: 'ClientHello / ServerHello cipher & version negotiation', terms: ['hello', 'negotiate', 'cipher', 'version', 'tls'] },
        { label: 'X.509 certificate verification against trusted CA', terms: ['certificate', 'ca', 'authority', 'verify', 'identity', 'public key'] },
        { label: 'Asymmetric key exchange (ECDHE / Diffie-Hellman) for session key', terms: ['asymmetric', 'diffie', 'ecdhe', 'key exchange', 'handshake', 'forward secrecy'] },
        { label: 'Symmetric encryption (AES / ChaCha20) for fast bulk data transfer', terms: ['symmetric', 'aes', 'session key', 'fast', 'performance', 'bulk'] },
      ],
      idealAnswerSummary: 'During TLS, client and server negotiate parameters, the server proves identity with a CA-signed certificate, they establish a shared secret via asymmetric key exchange (e.g., ECDHE), and then switch to fast symmetric encryption (AES-GCM/ChaCha20) for payload traffic.',
    },
    {
      id: 'cs-3',
      type: 'system-design',
      question: 'What is the difference between XSS and CSRF, and how do you defend against each?',
      evaluationFocus: 'Script execution vs forged cross-origin requests; CSP/escaping vs CSRF tokens & SameSite cookies',
      idealSignals: ['XSS executes malicious JS in victim browser', 'CSRF abuses ambient cookie credentials', 'Output encoding & CSP vs SameSite & anti-CSRF tokens'],
      expectedConcepts: [
        { label: 'XSS injects/executes malicious JavaScript in the browser', terms: ['xss', 'cross-site scripting', 'script', 'javascript', 'dom', 'stored', 'reflected'] },
        { label: 'CSRF forces an authenticated browser to send unintended requests', terms: ['csrf', 'cross-site request forgery', 'forged', 'unintended', 'cookie', 'authenticated'] },
        { label: 'XSS defenses: contextual output encoding, sanitization, CSP, HttpOnly cookies', terms: ['escape', 'encoding', 'csp', 'content security policy', 'httponly', 'sanitize'] },
        { label: 'CSRF defenses: anti-CSRF tokens and SameSite cookies', terms: ['csrf token', 'samesite', 'origin', 'double submit', 'header'] },
      ],
      idealAnswerSummary: 'XSS runs attacker JavaScript inside the victim origin and is prevented with contextual escaping, sanitization, Content Security Policy, and HttpOnly cookies. CSRF tricks a logged-in user browser into making unauthorized state-changing requests and is prevented with SameSite cookies and CSRF tokens.',
    },
    {
      id: 'cs-4',
      type: 'technical',
      question: 'Explain the CIA triad and Zero Trust architecture with a concrete enterprise example.',
      evaluationFocus: 'Confidentiality, Integrity, Availability plus explicit verification, microsegmentation, and least privilege',
      idealSignals: ['Confidentiality, Integrity, Availability', 'Never trust, always verify', 'Microsegmentation & continuous IAM verification'],
      expectedConcepts: [
        { label: 'Confidentiality (prevent unauthorized disclosure / encryption)', terms: ['confidentiality', 'encrypt', 'privacy', 'access control', 'unauthorized'] },
        { label: 'Integrity (prevent tampering / hashing / signatures)', terms: ['integrity', 'tamper', 'hash', 'checksum', 'signature', 'alter'] },
        { label: 'Availability (uptime, redundancy, DDoS resilience)', terms: ['availability', 'uptime', 'ddos', 'redundancy', 'backup', 'resilience'] },
        { label: 'Zero Trust (verify explicitly, least privilege, assume breach)', terms: ['zero trust', 'never trust', 'always verify', 'least privilege', 'microsegmentation', 'mfa'] },
      ],
      idealAnswerSummary: 'The CIA triad covers Confidentiality (encryption/access control), Integrity (hashes/MACs), and Availability (redundancy/DDoS protection). Zero Trust assumes no implicit network trust, enforcing explicit MFA/device verification, least-privilege access, and microsegmentation on every request.',
    },
    {
      id: 'cs-5',
      type: 'project',
      question: 'Suppose you detect suspicious brute-force logins and unusual outbound traffic from a production server. Walk through your incident response steps.',
      evaluationFocus: 'PICERL lifecycle: preparation, identification, containment, eradication, recovery, lessons learned',
      idealSignals: ['Identification & log triage', 'Containment (isolate host, revoke credentials)', 'Eradication, recovery, and post-incident review'],
      expectedConcepts: [
        { label: 'Identification & triage via SIEM / auth / network logs', terms: ['identify', 'triage', 'siem', 'logs', 'alert', 'investigate', 'scope'] },
        { label: 'Containment (isolate affected host, block C2 IP, revoke tokens/keys)', terms: ['contain', 'isolate', 'quarantine', 'block', 'revoke', 'rotate', 'disable'] },
        { label: 'Eradication (remove persistence, patch vulnerability, scan)', terms: ['eradicate', 'persistence', 'malware', 'patch', 'root cause', 'clean'] },
        { label: 'Recovery & lessons learned (restore from clean state, postmortem)', terms: ['recover', 'restore', 'monitor', 'postmortem', 'lessons', 'backup'] },
      ],
      idealAnswerSummary: 'Follow NIST incident response: triage logs to confirm scope, contain by isolating the host and rotating/revoking compromised keys, eradicate malware or vulnerability root cause, recover cleanly with enhanced monitoring, and run a blameless postmortem.',
    },
  ],
  'AI Engineering': [
    {
      id: 'ai-1',
      type: 'technical',
      question: 'Explain how Retrieval-Augmented Generation (RAG) works end to end and how you prevent hallucinations.',
      evaluationFocus: 'Chunking, embeddings, vector + hybrid retrieval, reranking, grounded prompting, and citations',
      idealSignals: ['Document chunking & embeddings', 'Vector / hybrid search & reranking', 'Strict grounding instructions & citation evaluation'],
      expectedConcepts: [
        { label: 'Document ingestion, chunking, and embedding generation', terms: ['chunk', 'embedding', 'vector', 'ingest', 'split'] },
        { label: 'Vector similarity / hybrid search retrieval (BM25 + dense)', terms: ['vector database', 'similarity', 'hybrid', 'bm25', 'retrieve', 'top-k', 'rerank'] },
        { label: 'Injecting retrieved context into prompt with grounding rules', terms: ['context', 'prompt', 'ground', 'cite', 'citation', 'abstain'] },
        { label: 'Preventing hallucinations & measuring faithfulness (RAGAS/evals)', terms: ['hallucination', 'faithfulness', 'eval', 'evaluation', 'verify'] },
      ],
      idealAnswerSummary: 'RAG chunks documents, embeds them into a vector store, retrieves relevant chunks (often via hybrid search + reranking) at query time, and grounds the LLM response in retrieved context with citation constraints and faithfulness evaluation.',
    },
    {
      id: 'ai-2',
      type: 'system-design',
      question: 'How do you protect an LLM application against prompt injection and sensitive data leakage?',
      evaluationFocus: 'Input/output guardrails, privilege separation, tool-call authorization, and PII filtering',
      idealSignals: ['Treat retrieved/user text as untrusted data', 'Least-privilege tool execution & approval gates', 'Output validation & PII redaction'],
      expectedConcepts: [
        { label: 'Direct vs indirect prompt injection distinction', terms: ['prompt injection', 'indirect', 'untrusted', 'override', 'jailbreak'] },
        { label: 'Least-privilege tool calling & human/policy confirmation', terms: ['least privilege', 'tool', 'permission', 'sandbox', 'allowlist', 'authorization'] },
        { label: 'Input/output guardrails & PII redaction', terms: ['guardrail', 'filter', 'redact', 'pii', 'moderation', 'validation'] },
        { label: 'Strict separation between system instructions and untrusted data', terms: ['delimit', 'separation', 'system prompt', 'structured', 'schema'] },
      ],
      idealAnswerSummary: 'Defend against prompt injection by isolating system instructions from untrusted user/RAG data, enforcing least-privilege tool authorization without trusting model output blindly, validating schemas, and applying PII/secret redaction guardrails.',
    },
    {
      id: 'ai-3',
      type: 'technical',
      question: 'When would you choose Prompt Engineering, RAG, or Fine-Tuning for a production AI system?',
      evaluationFocus: 'Knowledge recency vs behavioral style/formatting vs cost and maintenance tradeoffs',
      idealSignals: ['Prompting first for baseline & behavior', 'RAG for dynamic/private factual knowledge', 'Fine-tuning for consistent style, domain format, or distilled smaller models'],
      expectedConcepts: [
        { label: 'Prompt engineering as fastest baseline for task logic', terms: ['prompt engineering', 'few-shot', 'baseline', 'fast', 'iteration'] },
        { label: 'RAG for up-to-date, proprietary, or verifiable facts', terms: ['rag', 'dynamic', 'fresh', 'up-to-date', 'private', 'knowledge', 'citation'] },
        { label: 'Fine-tuning for specialized tone, structure, or latency/cost distillation', terms: ['fine-tun', 'weights', 'format', 'style', 'distill', 'domain'] },
        { label: 'Cost, latency, and evaluation tradeoffs', terms: ['cost', 'latency', 'tradeoff', 'dataset', 'eval'] },
      ],
      idealAnswerSummary: 'Start with prompt engineering and evals; use RAG when the model needs fresh, private, or citable knowledge; use fine-tuning when you need consistent output format, specialized behavior, or smaller-model latency/cost optimization.',
    },
    {
      id: 'ai-4',
      type: 'technical',
      question: 'How do you evaluate an AI system in production where outputs are open-ended text?',
      evaluationFocus: 'Golden datasets, LLM-as-a-judge, deterministic assertions, latency/cost telemetry',
      idealSignals: ['Curated golden test sets & edge cases', 'Automated metrics + calibrated LLM-as-a-judge', 'Online monitoring of latency, tokens, and human feedback'],
      expectedConcepts: [
        { label: 'Curated offline evaluation dataset / golden examples', terms: ['dataset', 'golden', 'benchmark', 'test set', 'ground truth'] },
        { label: 'Deterministic checks (JSON schema, code tests, exact match)', terms: ['deterministic', 'schema', 'regex', 'unit test', 'assertion'] },
        { label: 'LLM-as-a-judge with rubric & human calibration', terms: ['judge', 'rubric', 'human', 'calibration', 'pairwise'] },
        { label: 'Production observability (latency, token cost, drift, feedback)', terms: ['latency', 'cost', 'token', 'monitor', 'feedback', 'trace'] },
      ],
      idealAnswerSummary: 'Combine offline golden datasets, deterministic assertions (schema/tool checks), human-calibrated LLM-as-a-judge rubrics, and online observability tracking latency, token cost, and user satisfaction.',
    },
    {
      id: 'ai-5',
      type: 'project',
      question: 'Explain how you would reduce LLM inference latency and cost for a high-traffic customer support assistant.',
      evaluationFocus: 'Streaming, semantic caching, model routing, prompt compression, batching',
      idealSignals: ['Token streaming (TTFT)', 'Prompt & semantic caching', 'Tiered model routing (small vs frontier)'],
      expectedConcepts: [
        { label: 'Streaming tokens to reduce perceived Time-to-First-Token', terms: ['stream', 'ttft', 'first token', 'sse'] },
        { label: 'Semantic caching or prompt prefix caching', terms: ['cache', 'caching', 'prefix', 'semantic', 'redis'] },
        { label: 'Model routing / cascading to smaller faster models', terms: ['routing', 'smaller model', 'tier', 'cascade', 'mini', 'quantiz'] },
        { label: 'Context trimming & concise structured outputs', terms: ['token', 'compress', 'trim', 'max_tokens', 'short'] },
      ],
      idealAnswerSummary: 'Enable SSE streaming for low perceived latency, use prompt prefix and semantic caching, route simple queries to smaller/quantized models, and minimize input/output token counts.',
    },
  ],
  'Python Developer': [
    {
      id: 'py-1',
      type: 'technical',
      question: 'Explain Python’s Global Interpreter Lock (GIL) and how you handle CPU-bound vs I/O-bound concurrency.',
      evaluationFocus: 'Thread safety in CPython memory management, asyncio/threads for I/O, multiprocessing for CPU',
      idealSignals: ['GIL allows one thread executing Python bytecode at a time', 'threading/asyncio for I/O-bound tasks', 'multiprocessing or C extensions for CPU-bound parallelism'],
      expectedConcepts: [
        { label: 'GIL ensures only one thread executes Python bytecode at once', terms: ['gil', 'global interpreter lock', 'bytecode', 'one thread', 'cpython', 'reference count'] },
        { label: 'Threading / asyncio releases GIL during I/O waits', terms: ['i/o', 'asyncio', 'async', 'threading', 'network', 'wait'] },
        { label: 'Multiprocessing / ProcessPoolExecutor for CPU-bound work', terms: ['multiprocessing', 'process', 'cpu', 'parallel', 'core'] },
      ],
      idealAnswerSummary: 'The GIL in CPython ensures only one thread executes Python bytecode at a time to protect memory management. Use asyncio or threads for I/O-bound tasks (since I/O releases the GIL) and multiprocessing or C extensions for CPU-bound parallelism.',
    },
    {
      id: 'py-2',
      type: 'technical',
      question: 'What is the difference between a list comprehension and a generator expression, and when does `yield` matter?',
      evaluationFocus: 'Eager vs lazy evaluation, O(n) vs O(1) memory footprint, streaming pipelines',
      idealSignals: ['List builds full collection in memory', 'Generator yields lazily one item at a time', 'Useful for large files/streams'],
      expectedConcepts: [
        { label: 'List comprehension evaluates eagerly and stores all items in memory', terms: ['eager', 'memory', 'all', 'list', 'ram'] },
        { label: 'Generator / yield evaluates lazily on demand', terms: ['lazy', 'on demand', 'yield', 'next', 'iterator', 'generator'] },
        { label: 'Memory efficiency for large datasets or infinite streams', terms: ['large', 'stream', 'file', 'o(1)', 'pipeline'] },
      ],
      idealAnswerSummary: 'List comprehensions allocate the full list in memory immediately, whereas generators and `yield` compute values lazily one at a time, keeping memory constant for large files or streams.',
    },
    {
      id: 'py-3',
      type: 'technical',
      question: 'Explain Python decorators and mutable default argument pitfalls, including how to avoid both bugs.',
      evaluationFocus: 'Higher-order functions, functools.wraps, and function-definition-time evaluation of defaults',
      idealSignals: ['Decorators wrap functions to extend behavior', 'Use functools.wraps to preserve metadata', 'Default arguments evaluate once at def time; use None'],
      expectedConcepts: [
        { label: 'Decorator wraps a callable and returns a modified callable', terms: ['decorator', 'wrapper', 'callable', 'function', '@'] },
        { label: 'functools.wraps preserves __name__ and docstring', terms: ['wraps', 'functools', 'metadata', '__name__'] },
        { label: 'Mutable defaults (e.g. def f(x=[])) share state across calls', terms: ['mutable', 'default', 'definition time', 'shared', 'list', 'dict'] },
        { label: 'Use None sentinel and initialize inside function body', terms: ['none', 'is none', 'inside'] },
      ],
      idealAnswerSummary: 'Decorators wrap functions using closures and should use `functools.wraps` to preserve metadata. Mutable default arguments (like `x=[]`) are created once at function definition time and shared across calls—use `x=None` instead.',
    },
    {
      id: 'py-4',
      type: 'system-design',
      question: 'How would you structure a high-throughput FastAPI backend with database connections, validation, and background tasks?',
      evaluationFocus: 'Pydantic schemas, async DB pooling, dependency injection, Redis/Celery workers',
      idealSignals: ['Pydantic request/response validation', 'Async SQLAlchemy/asyncpg connection pool', 'Queue heavy jobs to Celery/RQ workers'],
      expectedConcepts: [
        { label: 'Pydantic validation & dependency injection', terms: ['pydantic', 'depends', 'schema', 'validation'] },
        { label: 'Async database engine & connection pooling', terms: ['async', 'pool', 'sqlalchemy', 'asyncpg', 'session'] },
        { label: 'Offloading heavy tasks to Celery/Redis queue', terms: ['celery', 'redis', 'queue', 'worker', 'background'] },
        { label: 'Structured logging, error handling, and health checks', terms: ['logging', 'exception', 'middleware', 'health'] },
      ],
      idealAnswerSummary: 'Use Pydantic for strict validation, FastAPI `Depends` for clean DB session/auth injection with an async connection pool, and offload long-running work to Redis/Celery workers.',
    },
    {
      id: 'py-5',
      type: 'project',
      question: 'How do you write reliable unit and integration tests in Python using pytest, fixtures, and mocking?',
      evaluationFocus: 'Fixture scoping, parametrize, dependency/HTTP mocking, avoiding brittle tests',
      idealSignals: ['pytest fixtures & setup/teardown', 'monkeypatch / unittest.mock for external APIs', 'parametrize and real test DB integration'],
      expectedConcepts: [
        { label: 'pytest fixtures for reusable setup/teardown', terms: ['fixture', 'setup', 'teardown', 'yield', 'scope'] },
        { label: 'Mocking external dependencies (mock, patch, monkeypatch)', terms: ['mock', 'patch', 'monkeypatch', 'stub', 'external'] },
        { label: '@pytest.mark.parametrize for edge cases', terms: ['parametrize', 'edge', 'case', 'assert'] },
        { label: 'Separating fast unit tests from DB/API integration tests', terms: ['unit', 'integration', 'database', 'isolation'] },
      ],
      idealAnswerSummary: 'Use pytest fixtures with `yield` for clean setup/teardown, `@pytest.mark.parametrize` for broad edge-case coverage, `monkeypatch`/`unittest.mock` for external services, and isolated test databases for integration checks.',
    },
  ],
  'Java Developer': [
    {
      id: 'java-1',
      type: 'technical',
      question: 'Explain JVM memory areas (Heap, Stack, Metaspace) and how modern garbage collection works.',
      evaluationFocus: 'Thread-local stack frames vs shared heap generations, GC roots, mark-and-sweep / G1GC',
      idealSignals: ['Stack stores local primitives & references per thread', 'Heap stores objects across Young/Old generations', 'G1/ZGC trace from GC roots'],
      expectedConcepts: [
        { label: 'Stack per thread (frames, local variables, method calls)', terms: ['stack', 'thread', 'frame', 'local', 'method'] },
        { label: 'Heap shared memory for objects (Eden, Survivor, Old Gen)', terms: ['heap', 'object', 'young', 'old', 'eden', 'generation'] },
        { label: 'Metaspace for class metadata', terms: ['metaspace', 'class', 'metadata'] },
        { label: 'Garbage collection tracing from GC roots (G1GC / ZGC)', terms: ['gc', 'garbage', 'root', 'mark', 'sweep', 'g1', 'zgc'] },
      ],
      idealAnswerSummary: 'Each thread has a Stack for method frames and local variables, while objects live on the shared Heap (Young/Old generations) and class metadata lives in Metaspace. Collectors like G1GC trace reachable objects from GC roots and reclaim unreachable memory.',
    },
    {
      id: 'java-2',
      type: 'technical',
      question: 'What is the difference between `HashMap` and `ConcurrentHashMap`, and how do `equals()` and `hashCode()` interact?',
      evaluationFocus: 'Bucket hashing, hashCode/equals contract, CAS & bin-level locking in ConcurrentHashMap',
      idealSignals: ['Equal objects must have equal hashCodes', 'HashMap is not thread-safe', 'ConcurrentHashMap uses CAS and fine-grained bin locks'],
      expectedConcepts: [
        { label: 'equals() and hashCode() contract (equal objects share hashCode)', terms: ['equals', 'hashcode', 'contract', 'bucket', 'collision'] },
        { label: 'HashMap is unsynchronized and unsafe under concurrent writes', terms: ['not thread-safe', 'race', 'corrupt', 'concurrentmodification', 'hashmap'] },
        { label: 'ConcurrentHashMap uses CAS + node/bucket locking and forbids null keys/values', terms: ['concurrenthashmap', 'cas', 'lock', 'bucket', 'synchronized', 'null'] },
      ],
      idealAnswerSummary: 'Two objects that are `equals()` must return the same `hashCode()` so HashMap finds the right bucket. `HashMap` is not thread-safe, while `ConcurrentHashMap` uses CAS and per-bucket locking (no global lock) and disallows null keys/values.',
    },
    {
      id: 'java-3',
      type: 'technical',
      question: 'Explain Java concurrency tools: `synchronized`, `volatile`, `CompletableFuture`, and Virtual Threads.',
      evaluationFocus: 'Visibility vs atomicity, non-blocking composition, lightweight Loom virtual threads for I/O',
      idealSignals: ['volatile guarantees visibility, not atomicity', 'synchronized guarantees mutual exclusion & happens-before', 'Virtual threads scale blocking I/O cheaply'],
      expectedConcepts: [
        { label: 'volatile ensures memory visibility across threads, not compound atomicity', terms: ['volatile', 'visibility', 'cache', 'atomic', 'race'] },
        { label: 'synchronized / ReentrantLock provide mutual exclusion', terms: ['synchronized', 'lock', 'mutex', 'mutual exclusion', 'monitor'] },
        { label: 'CompletableFuture for async pipelines / ExecutorService', terms: ['completablefuture', 'executor', 'thread pool', 'async'] },
        { label: 'Virtual threads (Project Loom) for scalable I/O', terms: ['virtual thread', 'loom', 'lightweight', 'carrier'] },
      ],
      idealAnswerSummary: '`volatile` ensures cross-thread visibility without atomicity, while `synchronized`/locks enforce mutual exclusion. `CompletableFuture` composes async stages and Java 21 Virtual Threads run millions of lightweight I/O tasks over carrier OS threads.',
    },
    {
      id: 'java-4',
      type: 'system-design',
      question: 'In Spring Boot and JPA/Hibernate, what causes the N+1 query problem and how do you fix it?',
      evaluationFocus: 'Lazy loading triggering per-row SELECTs; JOIN FETCH, EntityGraph, batching, DTO projections',
      idealSignals: ['1 query for parent + N queries for lazy children', 'JOIN FETCH or @EntityGraph', 'Batch fetching or DTO queries'],
      expectedConcepts: [
        { label: 'N+1 occurs when fetching N parent rows triggers N extra lazy child queries', terms: ['n+1', 'lazy', 'select', 'loop', 'child', 'extra queries'] },
        { label: 'Fix with JOIN FETCH or @EntityGraph', terms: ['join fetch', 'entitygraph', 'eager', 'fetch'] },
        { label: 'Pagination caveats / @BatchSize / DTO projections', terms: ['batch', 'dto', 'projection', 'pagination'] },
      ],
      idealAnswerSummary: 'N+1 happens when a query loads N parent entities and lazy collection access triggers N separate child SELECTs. Fix it using `JOIN FETCH`, `@EntityGraph`, `@BatchSize`, or direct DTO projections.',
    },
    {
      id: 'java-5',
      type: 'project',
      question: 'How do you handle exceptions, validation, and transactions cleanly in a Spring Boot REST service?',
      evaluationFocus: '@RestControllerAdvice, Bean Validation (@Valid), @Transactional boundaries & rollback rules',
      idealSignals: ['Global @RestControllerAdvice handler', 'Jakarta @Valid DTO validation', '@Transactional at service layer'],
      expectedConcepts: [
        { label: '@RestControllerAdvice / @ExceptionHandler for consistent error responses', terms: ['controlleradvice', 'exceptionhandler', 'global', 'problem', 'status'] },
        { label: '@Valid / Jakarta validation on request DTOs', terms: ['valid', 'validation', 'dto', 'notnull', 'notblank'] },
        { label: '@Transactional on service methods with rollback behavior', terms: ['transactional', 'rollback', 'service', 'commit', 'acid'] },
      ],
      idealAnswerSummary: 'Validate incoming DTOs with `@Valid`, centralize error responses using `@RestControllerAdvice`, and place `@Transactional` on the service layer (noting checked exceptions need explicit `rollbackFor` if required).',
    },
  ],
  'Full Stack Developer': [
    {
      id: 'fs-1',
      type: 'technical',
      question: 'Explain how browser rendering, React state updates, and reconciliation affect frontend performance, and how you optimize slow pages.',
      evaluationFocus: 'Virtual DOM diffing, re-render causes, memoization vs state colocation, code splitting',
      idealSignals: ['State colocation & avoiding unnecessary top-level re-renders', 'Code splitting / lazy loading', 'Debouncing, virtualization, proper keys'],
      expectedConcepts: [
        { label: 'React re-renders subtree on state/context/parent updates', terms: ['re-render', 'state', 'props', 'context', 'reconciliation', 'virtual dom'] },
        { label: 'Optimization via state colocation, memo/useMemo/useCallback carefully', terms: ['memo', 'usememo', 'usecallback', 'colocat', 'key'] },
        { label: 'Bundle splitting (React.lazy), virtualization, debouncing', terms: ['lazy', 'split', 'virtualiz', 'debounce', 'bundle', 'network'] },
      ],
      idealAnswerSummary: 'Minimize re-renders by colocating state and splitting hot contexts, use stable `key`s, apply `React.lazy` for code splitting, virtualize large lists, and profile with React DevTools before micro-memoizing.',
    },
    {
      id: 'fs-2',
      type: 'system-design',
      question: 'Design a secure authentication and session management flow across a React frontend and Node/Express + PostgreSQL backend.',
      evaluationFocus: 'Password hashing (bcrypt/Argon2), HTTP-only cookies vs JWT tradeoffs, CSRF, refresh rotation, rate limiting',
      idealSignals: ['bcrypt/Argon2 password hashing', 'Short-lived access token + HTTP-only refresh cookie or CSRF defense', 'Rate limiting & account lockout'],
      expectedConcepts: [
        { label: 'Hash passwords with bcrypt or Argon2id (never plaintext)', terms: ['bcrypt', 'argon2', 'hash', 'salt'] },
        { label: 'Token/session storage (HttpOnly cookie vs localStorage XSS risk)', terms: ['httponly', 'cookie', 'jwt', 'xss', 'csrf', 'token'] },
        { label: 'Rate limiting, expiration, and refresh token rotation', terms: ['rate limit', 'expir', 'refresh', 'rotate', 'revoke'] },
      ],
      idealAnswerSummary: 'Hash passwords with bcrypt/Argon2id, issue short-lived tokens backed by HttpOnly Secure cookies (with SameSite/CSRF protection) or rotated refresh tokens, validate inputs strictly, and rate-limit auth endpoints.',
    },
    {
      id: 'fs-3',
      type: 'technical',
      question: 'How do PostgreSQL indexes work, and how do you diagnose and speed up a slow SQL query in production?',
      evaluationFocus: 'B-Tree indexing, EXPLAIN ANALYZE, sequential vs index scans, composite index column order, write overhead',
      idealSignals: ['EXPLAIN ANALYZE inspection', 'B-Tree index on filter/join/sort columns', 'Index write tradeoff & N+1 elimination'],
      expectedConcepts: [
        { label: 'Use EXPLAIN ANALYZE to spot Seq Scans and high-cost joins', terms: ['explain', 'analyze', 'seq scan', 'index scan', 'plan', 'cost'] },
        { label: 'B-Tree / composite indexes matching WHERE and ORDER BY', terms: ['b-tree', 'index', 'composite', 'where', 'join', 'order by'] },
        { label: 'Tradeoffs: slower writes, storage, pagination/selectivity', terms: ['write', 'insert', 'update', 'overhead', 'selectivity', 'pagination'] },
      ],
      idealAnswerSummary: 'Run `EXPLAIN ANALYZE` to find sequential scans and costly sorts, add targeted B-Tree or composite indexes matching query selectivity, select only needed columns, and balance read speed against write overhead.',
    },
    {
      id: 'fs-4',
      type: 'technical',
      question: 'Explain CORS, why preflight OPTIONS requests happen, and how you configure CORS safely in Express.',
      evaluationFocus: 'Same-Origin Policy, browser preflight triggers, explicit origin allowlist vs wildcard credentials bug',
      idealSignals: ['Same-Origin Policy browser enforcement', 'Preflight OPTIONS triggered by custom headers/methods', 'Explicit origin allowlist instead of wildcard with credentials'],
      expectedConcepts: [
        { label: 'Same-Origin Policy (scheme, host, port) enforced by browser', terms: ['same-origin', 'origin', 'protocol', 'domain', 'port', 'browser'] },
        { label: 'Preflight OPTIONS request for non-simple headers/methods (e.g. Authorization, JSON)', terms: ['preflight', 'options', 'header', 'authorization', 'content-type'] },
        { label: 'Explicit allowlist of origins and careful credentials config', terms: ['allowlist', 'whitelist', 'access-control-allow-origin', 'credentials', 'wildcard'] },
      ],
      idealAnswerSummary: 'CORS relaxes the browser Same-Origin Policy via response headers. Non-simple requests (like `Authorization` or JSON `POST`) trigger an `OPTIONS` preflight. Always configure an explicit origin allowlist rather than `*` when credentials are enabled.',
    },
    {
      id: 'fs-5',
      type: 'project',
      question: 'Walk through how you debug a production bug where an API works locally but fails intermittently for users.',
      evaluationFocus: 'Logs, correlation IDs, env/DNS/TLS differences, connection pooling, race conditions, timeouts',
      idealSignals: ['Structured logs & request IDs', 'Check env vars, CORS, DB pool limits, timeouts', 'Reproduce, add regression test, monitor'],
      expectedConcepts: [
        { label: 'Inspect logs, error traces, and status codes with correlation IDs', terms: ['log', 'trace', 'error', 'status', 'metrics', 'reproduce'] },
        { label: 'Check environment differences (env vars, CORS, DB pool exhaustion, timeouts)', terms: ['env', 'timeout', 'pool', 'connection', 'cors', 'dns', 'rate limit'] },
        { label: 'Verify fix with regression tests and alerting', terms: ['test', 'regression', 'monitor', 'alert'] },
      ],
      idealAnswerSummary: 'Correlate server logs and browser network errors, compare environment variables, DB connection pool exhaustion, CORS/network timeouts, reproduce with minimal state, deploy the fix, and add automated regression tests.',
    },
  ],
  'Data Science': [
    {
      id: 'ds-1',
      type: 'technical',
      question: 'Explain the steps to design, run, and analyze a rigorous A/B test, including common pitfalls.',
      evaluationFocus: 'Hypothesis, sample size/power, randomization unit, p-value/confidence interval, peeking & novelty effects',
      idealSignals: ['Clear primary metric & null hypothesis', 'Power analysis for sample size before launch', 'Avoid peeking, SRM, and multiple-testing inflation'],
      expectedConcepts: [
        { label: 'Define hypothesis, primary metric, and guardrails', terms: ['hypothesis', 'metric', 'guardrail', 'null', 'control', 'treatment'] },
        { label: 'Power analysis & sample size calculation before starting', terms: ['power', 'sample size', 'mde', 'alpha', 'significance'] },
        { label: 'Avoid peeking, Sample Ratio Mismatch (SRM), and network/novelty bias', terms: ['peek', 'srm', 'novelty', 'randomiz', 'multiple testing', 'p-value', 'confidence interval'] },
      ],
      idealAnswerSummary: 'Define null/alternative hypotheses and guardrail metrics, run power analysis for sample size, randomize cleanly without SRM, wait until target sample size (avoiding peeking), and evaluate statistical and practical significance.',
    },
    {
      id: 'ds-2',
      type: 'technical',
      question: 'How do you handle severely imbalanced datasets (such as 1% fraud) and which evaluation metrics should you use instead of accuracy?',
      evaluationFocus: 'Accuracy paradox, Precision-Recall AUC, F1, cost-sensitive weights, threshold tuning, leakage-free resampling',
      idealSignals: ['Accuracy is misleading on 99/1 split', 'Use PR-AUC, Precision, Recall, F1, ROC-AUC', 'Resample only training folds / class weights / threshold tuning'],
      expectedConcepts: [
        { label: 'Explain why raw accuracy fails (predicting all negative = 99%)', terms: ['accuracy', 'misleading', 'majority', 'imbalanced'] },
        { label: 'Appropriate metrics: Precision, Recall, F1, PR-AUC', terms: ['precision', 'recall', 'f1', 'pr-auc', 'roc', 'auc'] },
        { label: 'Class weights, decision threshold tuning, SMOTE inside CV only', terms: ['class weight', 'threshold', 'smote', 'oversampl', 'undersampl', 'leakage'] },
      ],
      idealAnswerSummary: 'Never rely on accuracy for imbalanced data; use Precision, Recall, F1, and PR-AUC. Apply class weights, tune the probability threshold to business cost, and only apply SMOTE/resampling inside training folds to prevent data leakage.',
    },
    {
      id: 'ds-3',
      type: 'technical',
      question: 'What is data leakage in modeling pipelines, and how do you guarantee zero leakage during preprocessing and validation?',
      evaluationFocus: 'Train/test split before scaling/imputation/target encoding; time-based splits; sklearn Pipeline',
      idealSignals: ['Fit scalers/imputers only on training fold', 'Use sklearn Pipeline / ColumnTransformer', 'Time-series split for temporal data'],
      expectedConcepts: [
        { label: 'Leakage happens when test/future info enters training features', terms: ['leakage', 'future', 'test', 'target', 'contaminat'] },
        { label: 'Fit scalers, imputers, and encoders strictly on train folds', terms: ['train', 'fold', 'fit', 'transform', 'scaler', 'imputer'] },
        { label: 'Use Pipelines and time-based splits when temporal order exists', terms: ['pipeline', 'cross-validation', 'time', 'temporal', 'split'] },
      ],
      idealAnswerSummary: 'Data leakage occurs when information from outside the training set or future target leaks into features. Prevent it by splitting first (using time-aware splits for temporal data) and wrapping preprocessing inside `Pipeline` so `.fit()` only sees training folds.',
    },
    {
      id: 'ds-4',
      type: 'technical',
      question: 'Explain the difference between L1 (Lasso) and L2 (Ridge) regularization mathematically and practically.',
      evaluationFocus: 'Absolute vs squared penalty, sparsity/feature selection vs shrinking correlated features',
      idealSignals: ['L1 adds |w| penalty and produces sparse zeros', 'L2 adds w^2 penalty and shrinks weights smoothly', 'Regularization reduces variance / overfitting'],
      expectedConcepts: [
        { label: 'L1 (Lasso) adds sum of |w| producing sparse feature selection', terms: ['l1', 'lasso', 'sparse', 'zero', 'feature selection', 'absolute'] },
        { label: 'L2 (Ridge) adds sum of w^2 shrinking coefficients smoothly', terms: ['l2', 'ridge', 'square', 'shrink', 'correlated', 'collinear'] },
        { label: 'Controls overfitting / reduces variance', terms: ['overfit', 'variance', 'penalty', 'lambda'] },
      ],
      idealAnswerSummary: 'L1 (Lasso) penalizes the sum of absolute weights, driving irrelevant coefficients to exact zero for automatic feature selection. L2 (Ridge) penalizes squared weights, shrinking correlated features smoothly toward zero to reduce variance.',
    },
    {
      id: 'ds-5',
      type: 'project',
      question: 'Describe how you translate an ambiguous business problem (like reducing customer churn) into a data science solution.',
      evaluationFocus: 'Problem framing, cohort definition, baseline model, feature engineering, actionability & uplift measurement',
      idealSignals: ['Define churn window & target clearly', 'Build simple interpretable baseline first', 'Align predictions with retention intervention & A/B test uplift'],
      expectedConcepts: [
        { label: 'Define concrete target label & prediction horizon', terms: ['churn', 'window', 'horizon', 'label', 'define', 'cohort'] },
        { label: 'Exploratory analysis, baselines, and domain features', terms: ['eda', 'baseline', 'feature', 'sql', 'recency', 'frequency'] },
        { label: 'Actionability, uplift testing, and monitoring impact', terms: ['action', 'intervention', 'a/b', 'uplift', 'business', 'roi'] },
      ],
      idealAnswerSummary: 'Clarify exact churn definition and lead-time window, inspect historical cohorts, build a simple interpretable baseline before complex models, partner with stakeholders on retention actions, and validate business ROI via controlled experiments.',
    },
  ],
  'Machine Learning': [
    {
      id: 'ml-1',
      type: 'technical',
      question: 'Explain the bias-variance tradeoff and how you diagnose whether a model is underfitting or overfitting.',
      evaluationFocus: 'Training vs validation error curves, high bias vs high variance remedies',
      idealSignals: ['High bias = high train & val error (underfitting)', 'High variance = low train, high val error (overfitting)', 'Fixes: capacity/features vs regularization/more data'],
      expectedConcepts: [
        { label: 'Bias is error from overly simple assumptions (underfitting)', terms: ['bias', 'underfit', 'simple', 'capacity', 'train error'] },
        { label: 'Variance is sensitivity to training noise (overfitting)', terms: ['variance', 'overfit', 'noise', 'generaliz', 'validation error'] },
        { label: 'Diagnose via train vs validation learning curves & apply targeted fixes', terms: ['learning curve', 'regularization', 'more data', 'dropout', 'cross-validation'] },
      ],
      idealAnswerSummary: 'Bias reflects underfitting (high training and validation error), solved by richer features or higher model capacity. Variance reflects overfitting (low training error, high validation error), solved by more data, regularization, or simpler ensembles.',
    },
    {
      id: 'ml-2',
      type: 'technical',
      question: 'Compare Random Forest (Bagging) and Gradient Boosted Trees (XGBoost/LightGBM). When does each shine?',
      evaluationFocus: 'Parallel independent trees reducing variance vs sequential residual-fitting reducing bias',
      idealSignals: ['Random Forest trains trees independently in parallel (reduces variance)', 'Boosting trains sequentially on residuals (reduces bias)', 'Boosting sensitive to hyperparams/overfitting if unregularized'],
      expectedConcepts: [
        { label: 'Bagging / Random Forest builds independent parallel trees to reduce variance', terms: ['bagging', 'random forest', 'parallel', 'bootstrap', 'variance', 'independent'] },
        { label: 'Gradient Boosting builds trees sequentially to correct residuals/errors', terms: ['boosting', 'sequential', 'residual', 'gradient', 'xgboost', 'lightgbm', 'bias'] },
        { label: 'Tuning & robustness tradeoffs (noise sensitivity, learning rate, depth)', terms: ['learning rate', 'overfit', 'noise', 'hyperparameter', 'tabular'] },
      ],
      idealAnswerSummary: 'Random Forest uses bagging—many deep trees trained in parallel on bootstrap samples to cut variance and stay robust to noise. Gradient Boosting fits shallow trees sequentially on prior errors/residuals to lower bias, often achieving top tabular accuracy with careful regularization.',
    },
    {
      id: 'ml-3',
      type: 'technical',
      question: 'Explain how Self-Attention works in Transformers and why positional encodings are required.',
      evaluationFocus: 'Q/K/V scaled dot-product attention, parallel sequence processing, lack of recurrence requiring positional info',
      idealSignals: ['Query, Key, Value projections and softmax(QK^T / sqrt(d))V', 'Captures long-range dependencies in parallel', 'Positional encoding supplies token order'],
      expectedConcepts: [
        { label: 'Query, Key, Value dot-product similarity and softmax weights', terms: ['query', 'key', 'value', 'dot product', 'softmax', 'scale', 'attention'] },
        { label: 'Parallel processing & long-range context vs RNN bottleneck', terms: ['parallel', 'long-range', 'context', 'rnn', 'token'] },
        { label: 'Positional encoding (sinusoidal / RoPE) needed because attention is permutation-invariant', terms: ['positional', 'order', 'sequence', 'rope', 'sinusoidal', 'permutation'] },
      ],
      idealAnswerSummary: 'Self-attention projects tokens to Q, K, V vectors, computes scaled dot-product weights `softmax(QK^T/sqrt(d_k))V`, and aggregates context across all tokens in parallel. Because attention has no inherent order, positional encodings (or RoPE) inject sequence order.',
    },
    {
      id: 'ml-4',
      type: 'system-design',
      question: 'How do you monitor a deployed ML model for data drift and concept drift, and decide when to retrain?',
      evaluationFocus: 'Feature distribution monitoring (PSI/KS), delayed ground truth labels, shadow deploys, automated triggers',
      idealSignals: ['Feature distribution shift (PSI / KL / KS test)', 'Concept drift changes P(y|X)', 'Shadow evaluation & safe rollback'],
      expectedConcepts: [
        { label: 'Data/covariate drift vs concept drift (input shift vs relationship shift)', terms: ['data drift', 'covariate', 'concept drift', 'distribution', 'p(y|x)'] },
        { label: 'Statistical tests (PSI, KS, Wasserstein) & proxy metrics', terms: ['psi', 'ks', 'kl', 'prediction', 'latency', 'ground truth'] },
        { label: 'Retraining pipeline, validation gates, and canary/shadow rollout', terms: ['retrain', 'canary', 'shadow', 'rollback', 'gate'] },
      ],
      idealAnswerSummary: 'Track input feature drift using PSI/KS tests and prediction distribution shifts alongside delayed ground-truth accuracy for concept drift. When thresholds breach, trigger automated retraining, validate against holdouts, and deploy via shadow/canary rollout.',
    },
    {
      id: 'ml-5',
      type: 'project',
      question: 'Explain Batch Normalization vs Layer Normalization and Vanishing Gradients in deep neural networks.',
      evaluationFocus: 'Residual connections, ReLU/GELU, normalization across batch vs feature dimensions',
      idealSignals: ['Residual skip connections preserve gradient flow', 'BatchNorm normalizes across batch (sensitive to small batch size)', 'LayerNorm normalizes per sample (preferred in Transformers)'],
      expectedConcepts: [
        { label: 'Vanishing gradients caused by repeated small derivatives in deep chains', terms: ['vanishing', 'gradient', 'sigmoid', 'chain rule', 'relu', 'residual', 'skip'] },
        { label: 'BatchNorm normalizes across mini-batch (needs running stats at inference)', terms: ['batch norm', 'batchnorm', 'mini-batch', 'batch size', 'running'] },
        { label: 'LayerNorm normalizes across features per token/sample (great for Transformers/RNNs)', terms: ['layer norm', 'layernorm', 'feature', 'sample', 'transformer'] },
      ],
      idealAnswerSummary: 'Vanishing gradients occur when deep backprop multiplies small derivatives; residual connections and ReLU/GELU mitigate this. BatchNorm normalizes across the mini-batch (best for CNNs with decent batch sizes), while LayerNorm normalizes across features per sample independently of batch size (standard in Transformers).',
    },
  ],
}

export function normalizeTopic(topicInput?: string, fallbackTitle?: string): string {
  const raw = `${topicInput || ''} ${fallbackTitle || ''}`.toLowerCase()
  if (raw.includes('cyber') || raw.includes('security')) return 'Cyber Security'
  if (raw.includes('ai engineering') || raw.includes('ai engineer') || raw.includes('llm') || raw.includes('generative')) return 'AI Engineering'
  if (raw.includes('python')) return 'Python Developer'
  if (raw.includes('java ') || raw === 'java' || raw.includes('java developer')) return 'Java Developer'
  if (raw.includes('data science') || raw.includes('data scientist')) return 'Data Science'
  if (raw.includes('machine learning') || raw.includes('ml ')) return 'Machine Learning'
  if (raw.includes('full stack') || raw.includes('fullstack') || raw.includes('web')) return 'Full Stack Developer'
  return topicInput?.trim() || 'Full Stack Developer'
}

export function getDomainQuestions(topic: string): DomainQuestion[] {
  const canonical = normalizeTopic(topic)
  return DOMAIN_QUESTIONS[canonical] || DOMAIN_QUESTIONS['Full Stack Developer']
}

export function findMatchingDomainQuestion(topic: string, questionText: string): DomainQuestion | undefined {
  const pool = [...getDomainQuestions(topic), ...Object.values(DOMAIN_QUESTIONS).flat()]
  const qLower = questionText.trim().toLowerCase()
  return (
    pool.find((q) => q.question.trim().toLowerCase() === qLower) ||
    pool.find((q) => qLower.includes(q.question.slice(0, 35).toLowerCase()))
  )
}
