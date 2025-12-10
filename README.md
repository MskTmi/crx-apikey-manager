# API Key 管理扩展

这是一个用于自动识别、管理和监控 API Key 的浏览器扩展程序，支持 **Chrome 和 Microsoft Edge**  
专门针对具有有效期的 AI 平台 API Key 进行设计，可以自动扫描页面中的 API Key，将其发送到指定服务器，并监控过期时间。

## 功能特点

* 自动扫描网页中的 API Key（默认以 sk- 开头）
* 自动识别 API Key 过期时间
* 支持将 API Key 发送到自定义服务器
* 过期前提醒功能
* 可配置的目标地址、Headers 和 Body
* 支持多个目标配置
* 支持按网站独立配置

## 快速开始

### 方法一：使用预构建的扩展包（推荐）

1. 在 [Releases](https://github.com/MskTmi/crx-apikey-manager/releases) 中下载最新版本
2. 解压 `crx-apikey-manager-x.x.x.zip` 文件到一个文件夹中
3. 打开 Chrome 或 Edge 浏览器，访问：

   * Chrome：`chrome://extensions/`
   * Edge：`edge://extensions/`
4. 在页面右上角启用"开发者模式"
5. 点击"加载已解压的扩展程序"按钮，选择解压后的文件夹

### 方法二：从源代码构建

1. 安装依赖：

```bash
npm install
```

2. 启动开发服务器：

```bash
npm run dev
```

> 在 Chrome 或 Edge 浏览器中打开对应的扩展管理页面，启用"开发者模式"，然后加载 `dist` 目录中的解压扩展程序。

3. 构建生产版本：

```bash
npm run build
```

> 构建完成后，可以在 `release` 目录中找到 `crx-apikey-manager-x.x.x.zip` 文件。

## 使用说明

### 启用插件

1. 点击浏览器工具栏中的扩展图标打开弹窗
2. 切换"启用插件"开关，插件将在当前网站激活并开始工作
3. 启用插件后，扩展会自动扫描页面中的 API Key 和过期时间，并保存到浏览器本地存储中

### 配置目标服务器

1. 在弹窗中可以配置目标服务器地址
2. 可以设置 Headers 和 Body（JSON 格式）
3. 支持添加多个目标配置


### 占位符替换说明

在目标服务器配置中，你可以在 **URL、Headers 或 Body** 中使用标准模板占位符：
- 当前识别到的 API Key
  
  ```text
   {{apiKey}}
  ```
  > **注意大小写**

扩展在实际发送请求前，会自动将该占位符替换为当前识别到的 API Key

示例：

```text
https://example.com/report?key={{apiKey}}
```

发送时会被自动转换为：

```text
https://example.com/report?key=sk-xxxxxxxx
```

此模板变量机制可用于：

* 动态拼接 URL 请求参数
* 在 Header 中传递 API Key
* 在 JSON Body 中作为字段值使用

---

### 过期提醒

扩展会定期检查 API Key 的过期时间，如果发现即将过期（24小时内），会显示通知提醒用户。

## 安全注意事项

1. API Key 仅存储在浏览器本地存储中
2. 所有网络请求都在本地发起
3. 建议配置可信的目标服务器地址

## 其他

* 本项目使用 [CRXJS](https://crxjs.dev) 开发
* 同时兼容 Chrome 与基于 Chromium 内核的 Edge 浏览器
