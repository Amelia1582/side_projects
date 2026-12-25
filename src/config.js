// 網站連線設定。到 Supabase 後台 > Project Settings > API Keys 複製這兩個值。
//
// 這兩個值本來就設計成可以公開（瀏覽器一定看得到），真正的保護是資料庫的權限規則。
// 絕對不要把 secret key / service_role key 放進來，它會跳過所有權限。
//
// 兩個都留空時，網站會進入「示範模式」：資料只存在自己的瀏覽器。
export const SUPABASE_URL = 'https://muziwzfpbxqqslsdmhar.supabase.co'
export const SUPABASE_KEY = 'sb_publishable_tMaxLQIBfLyGE0Cze2pd-g_x4B2YM6c'
