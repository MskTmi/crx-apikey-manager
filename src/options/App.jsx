import { useEffect, useState } from 'react'

/**
 * 选项页面主组件
 * 用于管理和查看所有网站的API Key配置
 */
export default function App() {
  const [configs, setConfigs] = useState([])
  const [editingUrl, setEditingUrl] = useState('')

  // 获取所有保存的配置并监听消息
  useEffect(() => {
    refreshConfigs();
    
    // 监听从通知发来的消息
    const handleMessage = (message, sender, sendResponse) => {
      if (message.type === 'OPEN_CONFIG_FOR_URL') {
        setEditingUrl(message.url);
      }
    };
    
    chrome.runtime.onMessage.addListener(handleMessage);
    
    // 清理监听器
    return () => {
      chrome.runtime.onMessage.removeListener(handleMessage);
    };
  }, [])

  /**
   * 刷新配置列表
   */
  const refreshConfigs = () => {
    chrome.storage.local.get(null, (items) => {
      const configList = Object.entries(items)
        .filter(([key]) => key.startsWith('http')) // 只显示网址相关的配置
        .map(([url, config]) => ({
          url,
          ...config
        }))
      setConfigs(configList)
    })
  }

  /**
   * 删除指定URL的配置
   * @param {string} url - 要删除的配置URL
   */
  const handleDelete = (url) => {
    chrome.storage.local.remove(url, () => {
      refreshConfigs()
    })
  }
  
  /**
   * 检查API Key是否即将过期（24小时内）
   * @param {string} expiresAt - 过期时间
   * @returns {boolean} 是否即将过期
   */
  const isApiKeyExpiringSoon = (expiresAt) => {
    if (!expiresAt) return false;
    
    const expirationTime = new Date(expiresAt).getTime();
    const currentTime = new Date().getTime();
    const oneDay = 24 * 60 * 60 * 1000; // 一天的毫秒数
    
    // 如果过期时间在一天内但还没过期，则返回true
    return expirationTime > currentTime && expirationTime - currentTime <= oneDay;
  };
  
  /**
   * 在新标签页中打开配置对应的网页
   * @param {string} url - 要打开的网址
   */
  const openConfigWebsite = (url) => {
    chrome.tabs.create({ url });
  };

  return (
    <div className="min-h-screen bg-base-200 p-6" data-theme="light">
      <div className="max-w-4xl mx-auto">
        <div className="bg-base-100 rounded-2xl shadow-xl overflow-hidden">
          <div className="bg-primary p-6">
            <h1 className="text-2xl font-bold text-primary-content">API Key 配置管理</h1>
            <p className="text-primary-content/80">管理系统中的所有 API Key 配置</p>
          </div>
          
          <div className="p-6">
            {configs.length === 0 ? (
              <div className="text-center py-12">
                <div className="bg-base-200 rounded-full p-4 w-16 h-16 mx-auto flex items-center justify-center">
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8 text-base-content" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                  </svg>
                </div>
                <h3 className="mt-4 font-medium text-lg">暂无配置数据</h3>
                <p className="text-base-content/70 mt-1">您还没有添加任何 API Key 配置</p>
              </div>
            ) : (
              <div className="space-y-4">
                {configs.map((config, index) => (
                  <div key={index} className="card bg-base-200 rounded-box shadow">
                    <div className="card-body p-4">
                      <div className="flex justify-between items-start">
                        <div className="flex-1 min-w-0">
                          <h2 className="card-title text-sm truncate">
                            <a 
                              href={config.url} 
                              target="_blank" 
                              rel="noopener noreferrer"
                              className="link link-hover"
                            >
                              {config.url || '未知网站'}
                            </a>
                            {/* 如果API Key即将过期，显示警告图标 */}
                            {isApiKeyExpiringSoon(config.expiresAt) && (
                              <span className="ml-2 tooltip" data-tip="API Key即将过期">
                                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-warning" viewBox="0 0 20 20" fill="currentColor">
                                  <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                                </svg>
                              </span>
                            )}
                          </h2>
                          {config.apiKey && (
                            <p className="text-xs mt-1 truncate">
                              API Key: <span className="font-mono">{config.apiKey.substring(0, 15)}...</span>
                            </p>
                          )}
                          {config.expiresAt && (
                            <p className="text-xs text-base-content/70 mt-1">
                              过期时间: {new Date(config.expiresAt).toLocaleString()}
                            </p>
                          )}
                          <p className="text-xs text-base-content/50 mt-1">
                            更新时间: {config.updatedAt ? new Date(config.updatedAt).toLocaleString() : '未知'}
                          </p>
                        </div>
                        <div className="flex space-x-2">
                          {/* 添加打开网页按钮 */}
                          <button 
                            className="btn btn-sm btn-info"
                            onClick={() => openConfigWebsite(config.url)}
                            title="打开网站"
                          >
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                            </svg>
                          </button>
                          <button 
                            className="btn btn-sm btn-secondary"
                            onClick={() => {
                              // 编辑配置，传递URL参数
                              chrome.tabs.create({
                                url: chrome.runtime.getURL(`src/popup/index.html?url=${encodeURIComponent(config.url)}`)
                              })
                            }}
                          >
                            编辑
                          </button>
                          <button 
                            className="btn btn-sm btn-error btn-outline"
                            onClick={() => handleDelete(config.url)}
                          >
                            删除
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
            
            <div className="mt-8 flex justify-between">
              <button className="btn btn-primary" onClick={refreshConfigs}>
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                </svg>
                刷新
              </button>
              <div className="text-sm text-base-content/70">
                共 {configs.length} 个配置
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}