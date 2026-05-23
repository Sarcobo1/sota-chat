export interface Env {
  KV: KVNamespace;
  HF_TOKEN: string;
  SUPABASE_URL: string;
  SUPABASE_SERVICE_KEY: string;
  B2_KEY_ID: string;
  B2_APP_KEY: string;
  B2_BUCKET: string;
  B2_API_URL: string;
  CDN_BASE_URL?: string;
  API_BASE_URL?: string;
  ENVIRONMENT: 'production' | 'staging' | 'development';
}

export interface Model {
  id: string;
  modelId: string;
  name: string;
  author: string;
  description: string;
  downloads: number;
  likes: number;
  tags: string[];
  pipeline_tag: string;
  modelId_url: string;
  lastModified: string;
  gated?: boolean;
  private?: boolean;
}

export interface NewsArticle {
  id: string;
  title: string;
  description: string;
  url: string;
  image_url?: string;
  source: string;
  published_at: string;
  content?: string;
}

export interface CachedData<T> {
  data: T;
  cached_at: number;
  ttl: number;
}

export interface Counter {
  post_id?: string;
  model_id?: string;
  news_id?: string;
  likes: number;
  comments: number;
  reposts: number;
  user_liked: boolean;
}

export interface FeedPost {
  id: string;
  user_id: string;
  content: string;
  media_url?: string;
  created_at: string;
  likes_count: number;
  comments_count: number;
  reposts_count: number;
  is_user_liked: boolean;
}
