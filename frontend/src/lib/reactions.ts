import { Angry, Frown, Heart, Laugh, Smile, ThumbsUp } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { ReactionType } from '../generated/types'

/** The six reaction types, shared by posts, comments, watch and stories. */
export const REACTION_OPTIONS: { type: ReactionType; icon: LucideIcon }[] = [
  { type: 'LIKE', icon: ThumbsUp },
  { type: 'LOVE', icon: Heart },
  { type: 'HAHA', icon: Laugh },
  { type: 'WOW', icon: Smile },
  { type: 'SAD', icon: Frown },
  { type: 'ANGRY', icon: Angry },
]
