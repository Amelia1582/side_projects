import {
  BookOpen, Bot, Box, Calendar, Camera, ChartColumn, Code, Coffee, Cpu, Database, FlaskConical, Folder,
  Gauge, Globe, Image, Layers, Lightbulb, Link, ListTodo, Map, MessageSquare, Microscope, Music,
  NotebookPen, Rocket, Shield, ShoppingCart, Star, Terminal, Workflow, Wrench,
} from 'lucide-react'

// 內建圖示。想增加：到 lucide.dev 找名稱，加進上面的 import 和下面的清單。
export const ICONS = {
  Box, Link, NotebookPen, ChartColumn, Gauge, Code, Terminal, Database, Cpu, Bot, Workflow, Layers,
  Microscope, FlaskConical, Wrench, Rocket, Lightbulb, ListTodo, Calendar, Folder, BookOpen, Globe, Map,
  Image, Camera, Music, MessageSquare, ShoppingCart, Coffee, Star, Shield,
}

export const COLORS = ['#4b3fd1', '#b3261e', '#0b6e4f', '#0a6fb0', '#9a3b8f', '#a85b00', '#2b1c44']

// 上傳的圖片縮成 128px 小圖，直接存進資料庫，不需要另外的圖片空間
export async function imageToIcon(file) {
  const bitmap = await createImageBitmap(file)
  const size = 128
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const scale = Math.min(size / bitmap.width, size / bitmap.height)
  const [w, h] = [bitmap.width * scale, bitmap.height * scale]
  canvas.getContext('2d').drawImage(bitmap, (size - w) / 2, (size - h) / 2, w, h)
  const icon = canvas.toDataURL('image/png')
  if (icon.length > 60000) throw new Error('圖片太複雜，請換一張比較簡單的圖示。')
  return icon
}
