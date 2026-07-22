export type Role = 'student' | 'creator' | 'admin'
export type CourseStatus = 'draft' | 'published' | 'archived'
export type EnrollmentStatus = 'active' | 'expired' | 'refunded'
export type PaystackStatus = 'pending' | 'success' | 'failed'

export interface Profile {
  id: string
  full_name: string | null
  avatar_url: string | null
  role: Role
  created_at: string
  updated_at: string
}

export interface Course {
  id: string
  creator_id: string
  community_id: string | null
  title: string
  slug: string
  description: string
  thumbnail_url: string | null
  price_ngn: number
  unlock_level: number
  sort_order: number
  status: CourseStatus
  category: string | null
  created_at: string | Date
  updated_at: string | Date
}

export interface Module {
  id: string
  course_id: string
  title: string
  sort_order: number
  created_at: string | Date
}

export interface Lesson {
  id: string
  module_id: string
  title: string
  description: string | null
  video_storage_path: string | null
  duration_seconds: number | null
  sort_order: number
  is_preview: boolean
  created_at: string | Date
  updated_at: string | Date
}

export interface Resource {
  id: string
  lesson_id: string
  title: string
  file_storage_path: string
  file_type: string
  created_at: string
}

export interface Enrollment {
  id: string
  user_id: string
  course_id: string
  payment_id: string | null
  status: EnrollmentStatus
  enrolled_at: string
  expires_at: string | null
}

export interface Payment {
  id: string
  user_id: string
  course_id: string
  amount_kobo: number
  currency: string
  paystack_reference: string
  paystack_status: PaystackStatus
  channel: string | null
  paid_at: string | null
  created_at: string
}

export interface LessonProgress {
  id: string
  user_id: string
  lesson_id: string
  progress_seconds: number
  completed: boolean
  updated_at: string
}

// Joined / extended types
export type CourseWithCreator = Course & { creator: Profile }
export type ModuleWithLessons = Module & { lessons: Lesson[] }
export type CourseWithModules = Course & { modules: ModuleWithLessons[] }
export type EnrollmentWithCourse = Enrollment & { course: Course }
export type PaymentWithCourse = Payment & { course: Course }
export type CourseWithEnrollmentStatus = Course & { isEnrolled: boolean }
export type LessonWithProgress = Lesson & { progress: LessonProgress | null }
