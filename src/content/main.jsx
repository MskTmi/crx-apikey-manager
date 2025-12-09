import { useEffect } from 'react'

console.log('[CRXJS] Content script injected!')

// -----------------------
// 辅助函数: 扫描页面 APIKey
// -----------------------

/**
 * 扫描页面中的API Key
 * 匹配以 sk- 开头的密钥，长度至少为10个字符以避免误报
 * @returns {string|null} 找到的API Key或null
 */
const scanApiKey = () => {
  // 匹配 sk- 开头的 key，长度 >= 10 (避免误报)
  const regex = /sk-[A-Za-z0-9-_]{10,}/g

  const text = document.body.innerText
  const matches = text.match(regex)

  if (matches && matches.length > 0) {
    console.log('[CRXJS] Found API key:', matches[0])
    return matches[0]
  }
  return null
}

/**
 * 处理匹配结果，如果只有日期没有时间，则添加默认时间 '00:00'
 * @param {Array} matches - 匹配结果数组
 * @returns {Array} 处理后的匹配结果
 */
const processMatches = (matches) => {
  return matches.map(match => {
    // 检查是否只有日期部分
    if (match[0] && !match[0].includes(':') && !match[0].toLowerCase().includes('t')) {
      // 检查是否符合日期格式
      const dateOnlyRegex = /^(\d{4}[-/]\d{1,2}[-/]\d{1,2}|\d{1,2}[-/]\d{1,2}[-/]\d{4})$/;
      if (dateOnlyRegex.test(match[0])) {
        return [match[0] + ' 00:00', ...match.slice(1)];
      }
    }
    return match;
  });
};

/**
 * 尝试扫描过期时间，在API Key附近查找
 * @param {string} apiKey - API Key
 * @returns {string|null} 找到的过期时间或null
 */
const scanExpireTime = (apiKey) => {
  // 查找可能包含过期时间的文本，支持ISO格式和各种常见日期时间格式
  const timeRegex = /(\d{4}[-/]\d{1,2}[-/]\d{1,2})(?:[T\s](\d{1,2}:\d{2}(?::\d{2})?(?:\s*(?:AM|PM|am|pm))?)?)?|(\d{1,2}[-/]\d{1,2}[-/]\d{4})(?:\s+(\d{1,2}:\d{2}(?::\d{2})?(?:\s*(?:AM|PM|am|pm))?)?)?|(\d{1,2}:\d{2}(?::\d{2})?(?:\s*(?:AM|PM|am|pm))?)/gi;
  
  // 获取页面所有文本内容
  const text = document.body.innerText;
  let matches = [...text.matchAll(timeRegex)];
  
  // 处理匹配结果，如果只有日期没有时间，则添加默认时间 ' 00:00'
  matches = processMatches(matches);

  if (matches && matches.length > 0) {
    // 如果找到了API Key，则在其附近查找过期时间
    if (apiKey) {
      // 查找API Key在文本中的位置
      const apiKeyIndex = text.indexOf(apiKey);
      
      if (apiKeyIndex !== -1) {
        // 计算API Key之后200字符和之前200字符的范围
        const startSearch = Math.max(0, apiKeyIndex - 200);
        const endSearch = Math.min(text.length, apiKeyIndex + apiKey.length + 200);
        const nearbyText = text.substring(startSearch, endSearch);
        
        // 在附近文本中查找时间
        const nearbyMatches = [...nearbyText.matchAll(timeRegex)];
        // 处理匹配结果，如果只有日期没有时间，则添加默认时间 ' 00:00'
        const processedNearbyMatches = processMatches(nearbyMatches);
        
        if (processedNearbyMatches.length > 0) {
          // 优先查找API Key后面的元素
          const afterText = text.substring(apiKeyIndex + apiKey.length, endSearch);
          const afterMatches = [...afterText.matchAll(timeRegex)];
          // 处理匹配结果，如果只有日期没有时间，则添加默认时间 ' 00:00'
          const processedAfterMatches = processMatches(afterMatches);
          
          if (processedAfterMatches.length > 0) {
            console.log('[CRXJS] Found expiration time after API Key:', processedAfterMatches[0][0]);
            return processedAfterMatches[0][0];
          }
          
          // 如果后面没有找到，再查找API Key前面的元素
          const beforeText = text.substring(startSearch, apiKeyIndex);
          const beforeMatches = [...beforeText.matchAll(timeRegex)];
          // 处理匹配结果，如果只有日期没有时间，则添加默认时间 ' 00:00'
          const processedBeforeMatches = processMatches(beforeMatches);
          
          if (processedBeforeMatches.length > 0) {
            console.log('[CRXJS] Found expiration time before API Key:', processedBeforeMatches[0][0]);
            return processedBeforeMatches[0][0];
          }
        }
      }
    }
    
    // 如果没有找到附近的日期，返回第一个匹配的日期
    console.log('[CRXJS] Found potential expiration time (general search):', matches[0][0]);
    return matches[0][0];
  }
  return null;
}

/**
 * 获取当前页面URL的基础部分
 * @returns {string} 基础URL（不含hash）
 */
const getBaseUrl = () => {
  const url = new URL(window.location.href)
  // 返回完整URL（不包括hash部分）
  return url.origin + url.pathname + url.search
}

/**
 * 扫描并发送到 background 的逻辑
 * 用于将扫描到的API Key和过期时间发送到background script保存
 */
function scanAndSend() {
  // 检查当前网站是否已启用插件
  chrome.storage.local.get([getBaseUrl()], (result) => {
    const config = result[getBaseUrl()] || {};
    if (!config.enabled) return;

    // 扫描页面中的API Key和过期时间
    const key = scanApiKey();
    const expireTime = scanExpireTime(key);

    console.log('[CRXJS] Scan results:', {
      apiKey: key ? 'Found' : 'Not found',
      expireTime: expireTime || 'Not found'
    });

    // 发送到background script更新存储
    chrome.runtime.sendMessage({
      type: 'PAGE_LOADED',
      url: getBaseUrl(),
      apiKey: key,
      expireTime: expireTime
    }, (response) => {
      console.log('[CRXJS] PAGE_LOADED message sent, response:', response);
    });
  });
}

/**
 * 监听来自popup的消息
 * @param {object} message - 消息对象
 * @param {object} sender - 发送者信息
 * @param {function} sendResponse - 响应函数
 */
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'SCAN_PAGE') {
    // 检查当前网站是否已启用插件
    chrome.storage.local.get([getBaseUrl()], (result) => {
      const config = result[getBaseUrl()] || {};
      if (config.enabled) {
        // 扫描页面中的API Key和过期时间
        const key = scanApiKey();
        const expireTime = scanExpireTime(key);
        
        // 发送扫描结果回popup
        sendResponse({
          apiKey: key,
          expireTime: expireTime
        });
        
        // 触发一次完整的扫描并存储
        scanAndSend();
      } else {
        // 插件未启用，不进行扫描
        sendResponse({
          apiKey: null,
          expireTime: null
        });
      }
    });
    
    return true; // 保持消息通道开放以支持异步响应
  }
  
  // 对于未处理的消息类型，返回false表示我们不会发送响应
  return false;
});

/**
 * 监听storage变化，当启用状态改变时做出相应处理
 * @param {object} changes - 变更对象
 * @param {string} areaName - 存储区域名称
 */
chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName === 'local') {
    const baseUrl = getBaseUrl();
    if (changes[baseUrl] && changes[baseUrl].newValue) {
      const newConfig = changes[baseUrl].newValue;
      const oldConfig = changes[baseUrl].oldValue || {};
      
      // 检查启用状态是否发生了变化
      if (newConfig.enabled !== oldConfig.enabled) {
        if (newConfig.enabled) {
          // 插件刚被启用，执行扫描
          scanAndSend();
        }
      }
    }
  }
});