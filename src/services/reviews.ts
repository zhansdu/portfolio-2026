export interface Review {
  id: string
  name: string
  rating: number
  comment: string
  createdAt: string
}

export interface ReviewInput {
  name: string
  rating: number
  comment: string
}

/**
 * The only thing the UI knows about. When the backend lands,
 * write an HttpReviewService implementing this and swap the export below.
 */
export interface ReviewService {
  list(): Promise<Review[]>
  submit(input: ReviewInput): Promise<Review>
}

export function normalizeReview(input: ReviewInput): ReviewInput {
  const rating = Math.round(Number(input.rating))
  if (!Number.isFinite(rating) || rating < 1 || rating > 10) throw new Error('Rating must be 1–10')
  return {
    rating,
    name: input.name.trim().slice(0, 40) || 'Anonymous samurai',
    comment: input.comment.trim().slice(0, 500)
  }
}

const KEY = 'zz.reviews.v1'

class LocalStorageReviewService implements ReviewService {
  private read(): Review[] {
    try {
      const raw = localStorage.getItem(KEY)
      const parsed = raw ? JSON.parse(raw) : []
      return Array.isArray(parsed) ? parsed : []
    } catch {
      return []
    }
  }

  async list(): Promise<Review[]> {
    return this.read().sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  }

  async submit(input: ReviewInput): Promise<Review> {
    const clean = normalizeReview(input)
    const review: Review = {
      ...clean,
      id: typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : String(Date.now()),
      createdAt: new Date().toISOString()
    }
    const all = this.read()
    all.push(review)
    localStorage.setItem(KEY, JSON.stringify(all))
    return review
  }
}

export const reviewService: ReviewService = new LocalStorageReviewService()
