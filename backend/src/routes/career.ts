import { Router } from 'express'
import { z } from 'zod'
import { requireAuth } from '../middleware/auth.js'
import { generateRoadmap } from '../services/openrouter.js'

const router = Router()
router.use(requireAuth)

const roadmapSchema = z.object({
  goal: z.string().min(2),
  currentLevel: z.string().min(2),
  timeline: z.string().min(2),
  hoursPerWeek: z.number().int().min(1).max(80),
})

router.post('/roadmap/generate', async (req, res) => {
  const input = roadmapSchema.parse(req.body)
  const result = await generateRoadmap(input)
  res.json(result)
})

export { router as careerRouter }
