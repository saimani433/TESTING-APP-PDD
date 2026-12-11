export type McqOptionKey = 'A' | 'B' | 'C' | 'D'

export type McqQuestion = {
  id: number
  topic: string
  question: string
  options: Record<McqOptionKey, string>
  correctOption: McqOptionKey
  explanation: string
}

export type QuestionBankDomain = {
  slug: string
  name: string
  description: string
  topicsCovered: string[]
  questions: McqQuestion[]
}
