import { defineManifest } from '@crxjs/vite-plugin'
import pkg from './package.json'

export default defineManifest({
  manifest_version: 3,
  name: "__MSG_appName__",
  version: pkg.version,
  description: "__MSG_appDescription__",
  default_locale: "zh_CN",

  icons: {
    16: "public/logo.png",
    48: "public/logo.png",
    128: "public/logo.png",
  },

  action: {
    default_icon: "public/logo.png",
    default_popup: "src/popup/index.html",
  },

  // 🔥 页面注入扫描 key
  content_scripts: [
    {
      js: ["src/content/main.jsx"],
      matches: ["https://*/*", "http://*/*"],
      run_at: "document_idle",
    },
  ],

  // 🔥 service worker 后台任务
  background: {
    service_worker: "src/background/main.js",
    type: "module",
  },

  permissions: [
    "storage",
    "alarms",
    "notifications",
    "activeTab",
  ],

  // 🔥 允许访问各种 AI 服务 web 应用
  host_permissions: [
    "https://*/*",
    "http://*/*",
  ],

  // popup + options 页面
  options_page: "src/options/index.html",

  // 🔐 外部请求能力 (必要)
  // 你可能使用 ddns 或公网 API
  externally_connectable: {
    matches: ["*://*/*"],
  },
})