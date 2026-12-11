import { aiEngineeringQuestions } from './aiEngineering.js'
import { cyberSecurityQuestions } from './cyberSecurity.js'
import { dataScienceQuestions } from './dataScience.js'
import { fullStackDevelopmentQuestions } from './fullStackDevelopment.js'
import { javaProgrammingQuestions } from './javaProgramming.js'
import { machineLearningQuestions } from './machineLearning.js'
import { pythonProgrammingQuestions } from './pythonProgramming.js'
import type { QuestionBankDomain } from './types.js'

export const QUESTION_BANK_DOMAINS: QuestionBankDomain[] = [
  {
    slug: 'ai-engineering',
    name: 'AI Engineering',
    description: '100 unique MCQs across AI, ML, Deep Learning, Neural Networks, NLP, Computer Vision, Generative AI, Python, and Data Science.',
    topicsCovered: [
      'Artificial Intelligence',
      'Machine Learning',
      'Deep Learning',
      'Neural Networks',
      'NLP',
      'Computer Vision',
      'Generative AI',
      'Python',
      'Data Science',
    ],
    questions: aiEngineeringQuestions,
  },
  {
    slug: 'cyber-security',
    name: 'Cyber Security',
    description: '100 unique MCQs across Web Security, Cryptography, Network Security, IAM, Cloud DevSecOps, and Incident Response.',
    topicsCovered: ['Web Security', 'Cryptography', 'Network Security', 'IAM & Auth', 'Cloud & DevSecOps', 'Incident Response & SOC'],
    questions: cyberSecurityQuestions,
  },
  {
    slug: 'python-programming',
    name: 'Python Programming',
    description: '100 unique MCQs covering Python internals, GIL, async/await, OOP, generators, testing, typing, and FastAPI/Django.',
    topicsCovered: ['Core Syntax & Types', 'Functions & Closures', 'OOP & Data Model', 'Iterators & Generators', 'Concurrency & Async', 'Stdlib & Tooling'],
    questions: pythonProgrammingQuestions,
  },
  {
    slug: 'java-programming',
    name: 'Java Programming',
    description: '100 unique MCQs covering JVM memory, GC, Collections, Streams, Concurrency, Virtual Threads, and Spring Boot/JPA.',
    topicsCovered: ['Core Java & JVM', 'OOP & Design', 'Collections & Streams', 'Concurrency & Multithreading', 'Spring Boot & Backend', 'Modern Java Features'],
    questions: javaProgrammingQuestions,
  },
  {
    slug: 'data-science',
    name: 'Data Science',
    description: '100 unique MCQs covering statistics, A/B experimentation, SQL analytics, data cleaning, modeling, and causal analysis.',
    topicsCovered: ['Statistics & Probability', 'Experimentation & A/B Testing', 'Data Cleaning & Wrangling', 'SQL & Data Engineering', 'Modeling & Validation'],
    questions: dataScienceQuestions,
  },
  {
    slug: 'full-stack-development',
    name: 'Full Stack Development',
    description: '100 unique MCQs covering HTML/CSS, JavaScript/TypeScript, React, Node/Express, PostgreSQL, Auth, Caching, and DevOps.',
    topicsCovered: ['HTML, CSS & Web', 'JavaScript & TypeScript', 'React & State Management', 'Node.js & Express APIs', 'Databases & PostgreSQL', 'Architecture & DevOps'],
    questions: fullStackDevelopmentQuestions,
  },
  {
    slug: 'machine-learning',
    name: 'Machine Learning',
    description: '100 unique MCQs covering supervised learning, ensembles, optimization, deep architectures, RL, and MLOps scaling.',
    topicsCovered: ['Supervised Learning', 'Ensembles & Trees', 'Optimization & Regularization', 'Deep Learning & Architectures', 'Unsupervised, Generative & RL', 'MLOps, Scaling & Deployment'],
    questions: machineLearningQuestions,
  },
]

export function getDomainBank(slug: string): QuestionBankDomain | undefined {
  return QUESTION_BANK_DOMAINS.find((d) => d.slug === slug)
}

export * from './types.js'
