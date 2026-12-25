import { SUPABASE_KEY, SUPABASE_URL } from '../config.js'
import { createDemoStore } from './demoStore.js'
import { createSupabaseStore } from './supabaseStore.js'

// 沒有填連線設定時，使用示範資料
export const store = SUPABASE_URL && SUPABASE_KEY ? createSupabaseStore() : createDemoStore()
