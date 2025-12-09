// background service worker 主进程
// 负责定时任务、API 请求、通知等

console.log('[CRXJS] Background service worker loaded')

// 存储已打开的选项页面标签ID，用于避免重复打开
let optionsPageTabId = null;

// 设置Side Panel行为，允许通过点击工具栏图标打开
// 注意：此API可能在某些Chrome版本中不可用
if (chrome.sidePanel && chrome.sidePanel.setPanelBehavior) {
  chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch((error) => {
    console.log('[CRXJS] SidePanel behavior setting failed:', error);
  });
} else {
  console.log('[CRXJS] SidePanel API not available');
}

/**
 * 监听标签页更新事件
 * 用于检查当前访问网站的API Key是否即将过期
 * @param {number} tabId - 标签页ID
 * @param {object} changeInfo - 变更信息
 * @param {object} tab - 标签页对象
 */
chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  // 只在标签页完成加载时检查
  if (changeInfo.status === 'complete' && tab.url) {
    try {
      const url = new URL(tab.url);
      // 使用完整URL（不包括hash部分）作为存储键值
      const baseUrl = url.origin + url.pathname + url.search;
      
      // 检查该网站是否有保存的配置
      chrome.storage.local.get([baseUrl], (result) => {
        const config = result[baseUrl];
        // 检查配置是否存在且已启用
        if (config && config.enabled) {
          const currentTime = new Date().getTime();
          const oneDay = 24 * 60 * 60 * 1000; // 一天的毫秒数
          
          // 检查主API Key
          if (config.apiKey && config.expiresAt) {
            const expirationTime = new Date(config.expiresAt).getTime();
            
            // 如果过期时间在一天内但还没过期，则显示通知
            if (expirationTime > currentTime && expirationTime - currentTime <= oneDay) {
              // 创建通知
              chrome.notifications.create({
                type: 'basic',
                iconUrl: 'src/assets/crx.svg',
                title: 'API Key 即将过期',
                message: `网站 ${baseUrl} 的 API Key 将在24小时内过期，请及时更新。`,
                buttons: [{title: '打开配置页面'}],
                requireInteraction: true // 使通知保持可见直到用户交互
              }, (notificationId) => {
                // 保存通知ID和对应URL的映射关系
                if (chrome.runtime.lastError) {
                  console.error('[CRXJS] Failed to create notification:', chrome.runtime.lastError.message);
                } else {
                  sessionStorage.setItem(notificationId, baseUrl);
                }
              });
            }
          }
          
          // 检查targets中的API Keys
          if (config.targets && Array.isArray(config.targets)) {
            config.targets.forEach((target, index) => {
              if (target.apiKey && target.expiresAt) {
                const expirationTime = new Date(target.expiresAt).getTime();
                
                // 如果过期时间在一天内但还没过期，则显示通知
                if (expirationTime > currentTime && expirationTime - currentTime <= oneDay) {
                  // 创建通知
                  chrome.notifications.create({
                    type: 'basic',
                    iconUrl: 'src/assets/crx.svg',
                    title: 'API Key 即将过期',
                    message: `网站 ${baseUrl} 的目标 #${index + 1} API Key 将在24小时内过期，请及时更新。`,
                    buttons: [{title: '打开配置页面'}],
                    requireInteraction: true // 使通知保持可见直到用户交互
                  }, (notificationId) => {
                    // 保存通知ID和对应URL的映射关系
                    if (chrome.runtime.lastError) {
                      console.error('[CRXJS] Failed to create notification:', chrome.runtime.lastError.message);
                    } else {
                      sessionStorage.setItem(notificationId, baseUrl);
                    }
                  });
                }
              }
            });
          }
        }
      });
    } catch (e) {
      // 忽略无效URL
      console.log('[CRXJS] Invalid URL:', tab.url);
    }
  }
});

/**
 * 监听通知按钮点击事件
 * @param {string} notificationId - 通知ID
 * @param {number} buttonIndex - 按钮索引
 */
chrome.notifications.onButtonClicked.addListener((notificationId, buttonIndex) => {
  if (buttonIndex === 0) { // 第一个按钮（打开配置页面）
    // 获取与通知ID关联的URL
    const url = sessionStorage.getItem(notificationId);
    if (url) {
      // 打开选项页面并传递URL参数
      chrome.runtime.openOptionsPage(() => {
        if (chrome.runtime.lastError) {
          console.error('[CRXJS] Failed to open options page:', chrome.runtime.lastError.message);
        } else {
          // 由于无法直接导航到带参数的选项页面，我们使用消息传递方式
          chrome.runtime.sendMessage({
            type: 'OPEN_CONFIG_FOR_URL',
            url: url
          }, () => {
            if (chrome.runtime.lastError) {
              console.error('[CRXJS] Failed to send message to options page:', chrome.runtime.lastError.message);
            }
          });
        }
      });
    }
  }
  
  // 清除通知
  chrome.notifications.clear(notificationId);
});

/**
 * 监听内容脚本发来的消息
 * @param {object} message - 消息对象
 * @param {object} sender - 发送者信息
 * @param {function} sendResponse - 响应函数
 */
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  console.log('[CRXJS] Received message:', message)

  if (message.type === 'SEND_API_KEYS') {
    // 发送多个 API Key 请求
    const promises = message.apiKeys.map(async (apiKeyData) => {
      try {
        // 替换URL、headers和body中的变量
        const replacedUrl = apiKeyData.url.replace(/\{\{apiKey\}\}/g, apiKeyData.apiKey);
        
        const replacedHeaders = apiKeyData.headers ? 
          apiKeyData.headers.replace(/\{\{apiKey\}\}/g, apiKeyData.apiKey) : 
          apiKeyData.headers;
        
        const replacedBody = apiKeyData.body ? 
          apiKeyData.body.replace(/\{\{apiKey\}\}/g, apiKeyData.apiKey) : 
          apiKeyData.body;

        // 发送 API Key 到指定地址
        const response = await fetch(replacedUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(replacedHeaders ? JSON.parse(replacedHeaders) : {})
          },
          body: JSON.stringify({
            apiKey: apiKeyData.apiKey,
            url: replacedUrl,
            ...(replacedBody ? JSON.parse(replacedBody) : {})
          })
        });

        return {
          url: replacedUrl,
          ok: response.ok,
          status: response.status
        };
      } catch (error) {
        console.error(`[CRXJS] Failed to send API key to ${apiKeyData.url}:`, error);
        return {
          url: apiKeyData.url,
          ok: false,
          error: error.message
        };
      }
    });

    // 等待所有请求完成
    Promise.all(promises)
      .then(results => {
        sendResponse({ ok: true, results });
      })
      .catch(error => {
        console.error('[CRXJS] Failed to send API keys:', error);
        sendResponse({ ok: false, error: error.message });
      });

    // 异步响应需要返回 true
    return true;
  }
  
  if (message.type === 'SEND_API_KEY') {
    // 获取当前页面的配置
    chrome.storage.local.get([message.url], async (result) => {
      const config = result[message.url] || {}
      
      try {
        // 发送 API Key 到指定地址
        const response = await fetch(config.targetUrl || 'http://localhost:3000/api/key', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(config.headers ? JSON.parse(config.headers) : {})
          },
          body: JSON.stringify({
            apiKey: message.apiKey,
            url: message.url,
            ...(config.body ? JSON.parse(config.body) : {})
          })
        })

        if (response.ok) {
          sendResponse({ ok: true, status: response.status })
        } else {
          sendResponse({ ok: false, status: response.status, error: 'HTTP Error' })
        }
      } catch (error) {
        console.error('[CRXJS] Failed to send API key:', error)
        sendResponse({ ok: false, error: error.message })
      }
    })
    
    // 异步响应需要返回 true
    return true
  }
  
  // 处理页面加载完成后的消息
  if (message.type === 'PAGE_LOADED') {
    console.log('[CRXJS] Page loaded with API key data:', message);
    
    // 检查当前网站是否已启用插件
    chrome.storage.local.get([message.url], (result) => {
      const config = result[message.url] || {};
      
      // 只有在启用插件的情况下才保存API Key数据
      if (config.enabled && message.apiKey) {
        const updatedConfig = {
          ...config,
          apiKey: message.apiKey,
          expiresAt: message.expireTime || '',
          updatedAt: new Date().toISOString()
        };
        
        chrome.storage.local.set({ [message.url]: updatedConfig }, () => {
          console.log('[CRXJS] Auto-saved API key and expiration time for', message.url);
          
          // 通知所有相关的popup页面更新数据
          chrome.tabs.query({}, (tabs) => {
            tabs.forEach(tab => {
              // 检查tab的URL是否与当前保存的URL匹配
              try {
                const tabUrl = new URL(tab.url);
                // 使用完整URL（不包括hash部分）
                const tabBaseUrl = tabUrl.origin + tabUrl.pathname + tabUrl.search;
                
                if (tabBaseUrl === message.url) {
                  // 发送消息通知popup更新数据
                  chrome.tabs.sendMessage(tab.id, {
                    type: 'UPDATE_POPUP_DATA',
                    data: {
                      apiKey: message.apiKey,
                      expireTime: message.expireTime
                    }
                  }, () => {
                    // 忽略错误，因为不是所有标签页都有content script
                    if (chrome.runtime.lastError) {
                      // 忽略错误，这是正常的
                      console.log('[CRXJS] Ignoring sendMessage error:', chrome.runtime.lastError.message);
                    }
                  });
                }
              } catch (e) {
                // 忽略无效URL
              }
            });
          });
        });
      } else if (config.enabled) {
        // 即使没有找到API Key，但插件已启用，也更新时间戳
        const updatedConfig = {
          ...config,
          updatedAt: new Date().toISOString()
        };
        
        chrome.storage.local.set({ [message.url]: updatedConfig }, () => {
          console.log('[CRXJS] Updated timestamp for', message.url);
        });
      }
      
      // 发送响应
      sendResponse({ ok: true });
    });
    
    // 异步响应需要返回 true
    return true;
  }
  
})

/**
 * 创建定时任务检查 API Key 过期情况
 * 每小时检查一次
 */
chrome.alarms.create('check-expiration', {
  periodInMinutes: 60 // 每小时检查一次
})

/**
 * 监听定时任务
 * @param {object} alarm - 定时任务对象
 */
chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === 'check-expiration') {
    checkApiKeyExpiration()
  }
})

/**
 * 检查 API Key 是否即将过期
 */
async function checkApiKeyExpiration() {
  console.log('[CRXJS] Checking API key expiration')
  
  let hasExpiringKeys = false;
  
  // 从存储中获取所有保存的 API Keys
  chrome.storage.local.get(null, (items) => {
    // 遍历检查每个 key 的过期时间
    for (const [url, config] of Object.entries(items)) {
      // 检查主API Key
      if (config.apiKey && config.expiresAt) {
        if (checkAndNotifyExpiration(url, config.apiKey, config.expiresAt)) {
          hasExpiringKeys = true;
        }
      }
      
      // 检查targets中的API Keys（如果有）
      if (config.targets && Array.isArray(config.targets)) {
        config.targets.forEach((target, index) => {
          if (target.apiKey && target.expiresAt) {
            if (checkAndNotifyExpiration(`${url} (目标 #${index + 1})`, target.apiKey, target.expiresAt)) {
              hasExpiringKeys = true;
            }
          }
        });
      }
    }
    
    // 如果有即将过期的API Key且还没有打开过配置页面，则打开配置管理页面
    if (hasExpiringKeys && !optionsPageTabId) {
      chrome.runtime.openOptionsPage(() => {
        if (chrome.runtime.lastError) {
          console.error('[CRXJS] Failed to open options page:', chrome.runtime.lastError.message);
        }
      });
    }
  });
}

/**
 * 检查单个API Key是否即将过期并发送通知
 * @param {string} url - URL
 * @param {string} apiKey - API Key
 * @param {string} expiresAt - 过期时间
 * @returns {boolean} 是否即将过期
 */
function checkAndNotifyExpiration(url, apiKey, expiresAt) {
  const expirationTime = new Date(expiresAt).getTime();
  const currentTime = new Date().getTime();
  const oneDay = 24 * 60 * 60 * 1000; // 一天的毫秒数
  
  // 如果过期时间在一天内但还没过期，则发送通知
  if (expirationTime > currentTime && expirationTime - currentTime <= oneDay) {
    chrome.notifications.create({
      type: 'basic',
      iconUrl: 'src/assets/crx.svg',
      title: 'API Key 即将过期',
      message: `网站 ${url} 的 API Key 将在24小时内过期，请及时更新。`
    }, (notificationId) => {
      if (chrome.runtime.lastError) {
        console.error('[CRXJS] Failed to create notification:', chrome.runtime.lastError.message);
      }
    });
    return true;
  }
  
  // 如果已经过期，则发送通知
  if (expirationTime < currentTime) {
    chrome.notifications.create({
      type: 'basic',
      iconUrl: 'src/assets/crx.svg',
      title: 'API Key 已过期',
      message: `网站 ${url} 的 API Key 已过期，请及时更新。`
    }, (notificationId) => {
      if (chrome.runtime.lastError) {
        console.error('[CRXJS] Failed to create notification:', chrome.runtime.lastError.message);
      }
    });
    return true;
  }
  
  return false;
}

/**
 * 监听标签页创建事件，捕获选项页面的标签ID
 * @param {object} tab - 标签页对象
 */
chrome.tabs.onCreated.addListener((tab) => {
  if (tab.url && tab.url.includes(chrome.runtime.id) && tab.url.includes('options')) {
    optionsPageTabId = tab.id;
  }
});

/**
 * 监听标签页关闭事件，如果关闭的是选项页面则重置标记
 * @param {number} tabId - 标签页ID
 */
chrome.tabs.onRemoved.addListener((tabId) => {
  if (tabId === optionsPageTabId) {
    optionsPageTabId = null;
  }
});