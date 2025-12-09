import React, { useState, useEffect } from 'react';

/**
 * 格式化日期时间为 datetime-local 输入框所需的格式 (yyyy-MM-ddTHH:mm)
 * @param {string} dateTimeString - 日期时间字符串
 * @returns {string} 格式化后的日期时间字符串
 */
const formatDateTimeForInput = (dateTimeString) => {
  try {
    // 处理只有日期的情况
    let expireTimeValue = dateTimeString;
    if (!expireTimeValue.includes(':')) {
      // 检查是否是日期格式（YYYY-MM-DD 或 MM/DD/YYYY 等）
      const dateOnlyRegex = /^(\d{4}[-/]\d{1,2}[-/]\d{1,2}|\d{1,2}[-/]\d{1,2}[-/]\d{4})$/;
      if (dateOnlyRegex.test(expireTimeValue)) {
        expireTimeValue += ' 00:00';
      }
    }

    // 将日期时间字符串转换为Date对象
    const date = new Date(expireTimeValue);
    if (!isNaN(date.getTime())) {
      // 使用 padStart 来确保月份和日期始终是两位数
      const year = date.getFullYear();
      // 注意：getMonth() 返回值从0开始，所以需要+1
      const month = String(date.getMonth() + 1).padStart(2, '0');
      const day = String(date.getDate()).padStart(2, '0');
      const hours = String(date.getHours()).padStart(2, '0');
      const minutes = String(date.getMinutes()).padStart(2, '0');

      // 构造符合 datetime-local 格式要求的字符串 (yyyy-MM-ddTHH:mm)
      return `${year}-${month}-${day}T${hours}:${minutes}`;
    } else {
      // 如果无法解析为有效日期，则直接返回原始值
      return expireTimeValue.trim();
    }
  } catch (e) {
    console.error('日期解析错误:', e);
    // 出错时直接使用原始值
    return dateTimeString ? dateTimeString.trim() : '';
  }
};

/**
 * API Key 管理器主组件
 */
const ApiKeyManager = () => {
  const [apiKey, setApiKey] = useState('');
  const [expireTime, setExpireTime] = useState('');
  const [targetUrls, setTargetUrls] = useState([{
    targetUrl: 'https://api.example.com/update',
    headers: '{"Authorization": "Bearer YOUR_TOKEN"}',
    body: '{"key": "value"}'
  }]);
  const [isEnabled, setIsEnabled] = useState(false);
  const [showApiKey, setShowApiKey] = useState(false); // 控制API Key明文显示
  const [isSending, setIsSending] = useState(false); // 控制发送按钮状态
  const [currentTab, setCurrentTab] = useState(null); // 存储当前标签页信息
  const [isLoading, setIsLoading] = useState(true); // 添加加载状态
  const [sendResult, setSendResult] = useState(null); // 存储发送结果状态

  // 获取当前标签页URL并加载已保存的配置
  useEffect(() => {
    // 检查URL参数
    const urlParams = new URLSearchParams(window.location.search);
    const urlFromParam = urlParams.get('url');

    if (urlFromParam) {
      try {
        // 验证URL参数是否有效
        new URL(urlFromParam);
        
        // 从参数中获取URL
        // 从存储中获取已保存的配置
        chrome.storage.local.get([urlFromParam], (result) => {
          if (result[urlFromParam]) {
            const config = result[urlFromParam];
            setApiKey(config.apiKey || '');
            // 处理日期格式，确保正确显示在datetime-local输入框中
            if (config.expiresAt) {
              // 使用封装好的函数处理日期时间格式
              setExpireTime(formatDateTimeForInput(config.expiresAt));
            } else {
              setExpireTime('');
            }

            // 处理目标地址、headers和body配置
            if (config.targets && Array.isArray(config.targets) && config.targets.length > 0) {
              setTargetUrls(config.targets);
            } else if (config.targetUrl) {
              // 兼容旧格式
              setTargetUrls([{
                targetUrl: config.targetUrl,
                headers: config.headers || '{"Authorization": "Bearer YOUR_TOKEN"}',
                body: config.body || '{"key": "value"}'
              }]);
            }

            setIsEnabled(config.enabled || false);

            // 检查API Key是否即将过期
            // checkApiKeyExpirationNotification(config, urlFromParam);
          }
          // URL参数模式下也需要结束加载状态
          setIsLoading(false);
        });
      } catch (e) {
        console.error('无效的URL参数:', urlFromParam, e);
        // URL参数无效时也需要结束加载状态
        setIsLoading(false);
      }
    } else {
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        if (tabs[0]) {
          setCurrentTab(tabs[0]);

          // 从存储中获取已保存的配置
          try {
            const currentUrl = new URL(tabs[0].url);
            const baseUrl = currentUrl.origin + currentUrl.pathname + currentUrl.search;
            chrome.storage.local.get([baseUrl], (result) => {
              if (result[baseUrl]) {
                const config = result[baseUrl];
                setApiKey(config.apiKey || '');
                // 处理日期格式，确保正确显示在datetime-local输入框中
                if (config.expiresAt) {
                  // 使用封装好的函数处理日期时间格式
                  setExpireTime(formatDateTimeForInput(config.expiresAt));
                } else {
                  setExpireTime('');
                }

                // 处理目标地址、headers和body配置
                if (config.targets && Array.isArray(config.targets) && config.targets.length > 0) {
                  setTargetUrls(config.targets);
                } else if (config.targetUrl) {
                  // 兼容旧格式
                  setTargetUrls([{
                    targetUrl: config.targetUrl,
                    headers: config.headers || '{"Authorization": "Bearer YOUR_TOKEN"}',
                    body: config.body || '{"key": "value"}'
                  }]);
                }

                setIsEnabled(config.enabled || false);

                // 注意：移除了在这里直接触发扫描的代码
                // 扫描逻辑已经移到专用的useEffect中，仅在启用且没有保存数据时触发


              } else {
                // 如果没有找到保存的配置
                setIsEnabled(false);
              }

              // 设置加载完成
              setIsLoading(false);
            });
          } catch (e) {
            console.error('无法解析当前标签页URL:', e);
            setIsLoading(false);
          }
        } else {
          // 没有活动标签页时结束加载
          setIsLoading(false);
        }
      });
    }
  }, []);


  /**
   * 保存配置方法
   * @param {object} configData - 配置数据（可选）
   */
  const saveConfig = (configData = null) => {
    // 如果提供了特定的配置数据，使用它；否则使用当前状态
    const config = configData || {
      apiKey,
      expiresAt: expireTime ? new Date(expireTime).toISOString() : '', // 保存标准ISO格式
      targets: targetUrls,
      enabled: isEnabled,
      updatedAt: new Date().toISOString()
    };

    // 检查是否通过URL参数打开（从配置管理页面编辑）
    const urlParams = new URLSearchParams(window.location.search);
    const urlFromParam = urlParams.get('url');

    if (urlFromParam) {
      try {
        // 验证URL参数是否有效
        new URL(urlFromParam);
        // 使用URL参数中的URL保存配置
        chrome.storage.local.set({ [urlFromParam]: config }, () => {
          console.log('配置已保存');
        });
      } catch (e) {
        console.error('无效的URL参数，无法保存配置:', urlFromParam, e);
      }
    } else if (currentTab) {
      // 使用当前标签页的URL保存配置
      try {
        const currentUrl = new URL(currentTab.url);
        const baseUrl = currentUrl.origin + currentUrl.pathname + currentUrl.search;

        chrome.storage.local.set({ [baseUrl]: config }, () => {
          console.log('配置已保存');
        });
      } catch (e) {
        console.error('无法解析当前标签页URL，无法保存配置:', e);
      }
    }
  };

  // 当启用开关打开时，如果没有已保存的数据则读取页面中的API Key和过期时间
  useEffect(() => {
    if (isEnabled && currentTab) {
      // 检查是否已经有保存的数据
      try {
        const currentUrl = new URL(currentTab.url);
        const baseUrl = currentUrl.origin + currentUrl.pathname + currentUrl.search;

        chrome.storage.local.get([baseUrl], (result) => {
          const savedConfig = result[baseUrl];

          // 如果没有保存的数据或者保存的数据不完整，则触发扫描
          if (!savedConfig || !savedConfig.apiKey) {
            // 开始加载
            setIsLoading(true);
            // 发送消息到content script，要求重新扫描页面
            chrome.tabs.sendMessage(currentTab.id, {
              type: 'SCAN_PAGE'
              }, (response) => {
              if (chrome.runtime.lastError) {
                console.log('无法连接到content script:', chrome.runtime.lastError.message);
                setIsLoading(false); // 出错时也停止加载
                return;
              }

              if (response) {
                // 更新UI显示扫描到的数据
                if (response.apiKey) {
                  setApiKey(response.apiKey);
                }
                if (response.expireTime) {
                  // 使用封装好的函数处理日期时间格式
                  setExpireTime(formatDateTimeForInput(response.expireTime));
                }
                // 扫描完成，停止加载
                setIsLoading(false);
              }
            });
          } else {
            // 如果已有数据，则停止加载状态
            setIsLoading(false);
          }
        });
      } catch (e) {
        console.error('无法解析当前标签页URL:', e);
        // URL无效时也需要结束加载状态
        setIsLoading(false);
      }
    } else {
      // 如果未启用或没有当前标签页，则停止加载
      // 但需要检查是否是URL参数模式（从options页面编辑）
      const urlParams = new URLSearchParams(window.location.search);
      const urlFromParam = urlParams.get('url');
      
      if (!urlFromParam) {
        // 只有在非URL参数模式下才设置加载状态为false
        setIsLoading(false);
      }
    }
  }, [isEnabled, currentTab]);

  // 监听存储变化，当数据更新时立即更新UI
  useEffect(() => {
    const handleStorageChange = (changes, areaName) => {
      if (areaName === 'local' && currentTab) {
        try {
          const urlParams = new URLSearchParams(window.location.search);
          const urlFromParam = urlParams.get('url');

          let configUrl;
          if (urlFromParam) {
            // 验证URL参数是否有效
            new URL(urlFromParam);
            configUrl = urlFromParam;
          } else {
            const currentUrl = new URL(currentTab.url);
            configUrl = currentUrl.origin + currentUrl.pathname + currentUrl.search;
          }

          if (changes[configUrl]) {
            const newValue = changes[configUrl].newValue;
            if (newValue) {
              // 更新UI显示存储中的最新数据
              if (newValue.apiKey !== undefined) {
                setApiKey(newValue.apiKey || '');
              }

              if (newValue.expiresAt !== undefined) {
                // 使用封装好的函数处理日期时间格式
                setExpireTime(formatDateTimeForInput(newValue.expiresAt || ''));
              }

              if (newValue.targets !== undefined) {
                setTargetUrls(newValue.targets || []);
              }

              if (newValue.enabled !== undefined) {
                setIsEnabled(newValue.enabled);
              }
            }
          }
        } catch (e) {
          console.error('处理存储变化时出错:', e);
        }
      }
    };

    // 添加存储变化监听器
    chrome.storage.onChanged.addListener(handleStorageChange);

    // 清理函数，组件卸载时移除监听器
    return () => {
      chrome.storage.onChanged.removeListener(handleStorageChange);
    };
  }, [currentTab]);

  // 手动重新扫描页面
  const handleRescan = () => {
    // 只有在启用状态下才允许重新扫描
    if (isEnabled && currentTab) {
      // 开始加载
      setIsLoading(true);
      chrome.tabs.sendMessage(currentTab.id, {
        type: 'SCAN_PAGE'
      }, (response) => {
        if (chrome.runtime.lastError) {
          console.log('无法连接到content script:', chrome.runtime.lastError.message);
          setIsLoading(false); // 出错时也停止加载
          return;
        }

        if (response) {
          // 更新UI显示扫描到的数据
          if (response.apiKey) {
            setApiKey(response.apiKey);
          }
          if (response.expireTime) {
            // 使用封装好的函数处理日期时间格式
            setExpireTime(formatDateTimeForInput(response.expireTime));
          }
          // 扫描完成，停止加载
          setIsLoading(false);
        }
      });
    }
  };

  // 添加新的目标配置
  const addTargetConfig = () => {
    const newTargets = [...targetUrls, {
      targetUrl: 'https://api.example.com/update',
      headers: '{"Authorization": "Bearer YOUR_TOKEN"}',
      body: '{"key": "value"}'
    }];
    setTargetUrls(newTargets);

    // 添加配置后立即保存（仅在启用时）
    if (isEnabled) {
      saveConfig({
        apiKey,
        expiresAt: expireTime ? new Date(expireTime).toISOString() : '',
        targets: newTargets,
        enabled: isEnabled,
        updatedAt: new Date().toISOString()
      });
    }
  };

  // 删除目标配置
  const removeTargetConfig = (index) => {
    if (targetUrls.length <= 1) return; // 至少保留一个配置
    const newTargets = [...targetUrls];
    newTargets.splice(index, 1);
    setTargetUrls(newTargets);

    // 删除配置后立即保存（仅在启用时）
    if (isEnabled) {
      saveConfig({
        apiKey,
        expiresAt: expireTime ? new Date(expireTime).toISOString() : '',
        targets: newTargets,
        enabled: isEnabled,
        updatedAt: new Date().toISOString()
      });
    }
  };

  // 更新目标配置
  const updateTargetConfig = (index, field, value) => {
    const newTargets = [...targetUrls];
    newTargets[index][field] = value;
    setTargetUrls(newTargets);

    // 更新配置后立即保存（仅在启用时）
    if (isEnabled) {
      saveConfig({
        apiKey,
        expiresAt: expireTime ? new Date(expireTime).toISOString() : '',
        targets: newTargets,
        enabled: isEnabled,
        updatedAt: new Date().toISOString()
      });
    }
  };

  // 发送API Key请求
  const handleSendRequest = async () => {
    setIsSending(true);
    setSendResult(null); // 清除之前的结果

    try {
      // 发送消息到background script处理请求
      chrome.runtime.sendMessage(
        {
          type: 'SEND_API_KEYS',
          apiKeys: targetUrls.map(target => ({
            apiKey: apiKey,
            url: target.targetUrl,
            headers: target.headers,
            body: target.body
          }))
        },
        (response) => {
          setIsSending(false);
          console.log('[Popup] API Keys发送结果:', response);

          if (response?.results) {
            // 处理多个请求的结果
            const total = response.results.length;
            const successes = response.results.filter(result => result.ok).length;
            const failures = total - successes;
            
            if (failures === 0) {
              // 全部成功
              setSendResult({ 
                type: 'success', 
                message: `成功发送 ${total} 个API Key请求` 
              });
            } else if (successes === 0) {
              // 全部失败
              setSendResult({ 
                type: 'error', 
                message: `发送失败: ${failures} 个API Key请求失败` 
              });
            } else {
              // 部分成功
              setSendResult({ 
                type: 'warning', 
                message: `部分发送成功: ${successes}/${total} 个API Key请求成功，${failures} 个失败` 
              });
            }
          } else if (response?.ok) {
            // 兼容单个请求的结果
            console.log('[Popup] API Keys发送成功', response);
            setSendResult({ 
              type: 'success', 
              message: 'API Key请求发送成功!' 
            });
          } else {
            // 单个请求失败
            console.error('[Popup] API Keys发送失败', response);
            setSendResult({ 
              type: 'error', 
              message: 'API Key请求发送失败: ' + (response?.error || '未知错误') 
            });
          }
          
          // 3秒后自动隐藏提示
          setTimeout(() => {
            setSendResult(null);
          }, 3000);
        }
      );
    } catch (error) {
      console.error('[Popup] 发送请求时发生错误:', error);
      setIsSending(false);
      setSendResult({ 
        type: 'error', 
        message: '发送请求时发生错误: ' + error.message 
      });
      
      // 3秒后自动隐藏提示
      setTimeout(() => {
        setSendResult(null);
      }, 3000);
    }
  };

  /**
   * 处理启用开关变化时的保存
   * @param {boolean} enabled - 启用状态
   */
  const handleEnableChange = (enabled) => {
    setIsEnabled(enabled);

    // 构建要保存的配置对象
    const config = {
      apiKey,
      expiresAt: expireTime ? new Date(expireTime).toISOString() : '',
      targets: targetUrls,
      enabled: enabled,
      updatedAt: new Date().toISOString()
    };

    // 获取用于存储的键名
    const urlParams = new URLSearchParams(window.location.search);
    const urlFromParam = urlParams.get('url');
    let storageKey;

    if (urlFromParam) {
      try {
        // 验证URL参数是否有效
        new URL(urlFromParam);
        storageKey = urlFromParam;
      } catch (e) {
        console.error('无效的URL参数:', urlFromParam, e);
      }
    } else if (currentTab) {
      try {
        const currentUrl = new URL(currentTab.url);
        storageKey = currentUrl.origin + currentUrl.pathname + currentUrl.search;
      } catch (e) {
        console.error('无法解析当前标签页URL:', e);
      }
    }

    // 如果获得了有效的键名，则保存配置
    if (storageKey) {
      chrome.storage.local.set({ [storageKey]: config }, () => {
        console.log('配置已保存');
      });
    }

    // 如果启用了插件，则尝试扫描页面
    if (enabled) {
      setIsLoading(true);

      const executeScan = (tab) => {
        chrome.tabs.sendMessage(tab.id, { type: 'SCAN_PAGE' }, (response) => {
          if (chrome.runtime.lastError) {
            console.log('无法连接到 content script:', chrome.runtime.lastError.message);
            setIsLoading(false);
            return;
          }
          if (response) {
            if (response.apiKey) setApiKey(response.apiKey);
            if (response.expireTime) {
              setExpireTime(formatDateTimeForInput(response.expireTime));
            }
          }
          setIsLoading(false);
        });
      };

      if (currentTab) {
        executeScan(currentTab);
      } else {
        chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
          if (tabs[0]) {
            setCurrentTab(tabs[0]);
            executeScan(tabs[0]);
          } else {
            setIsLoading(false);
          }
        });
      }
    } else {
      // 如果禁用，则停止加载
      // 但需要检查是否是URL参数模式（从options页面编辑）
      const urlParams = new URLSearchParams(window.location.search);
      const urlFromParam = urlParams.get('url');
      
      if (!urlFromParam) {
        // 只有在非URL参数模式下才设置加载状态为false
        setIsLoading(false);
      }
    }
  };

  // 打开配置中心
  const handleOpenOptions = () => {
    chrome.runtime.openOptionsPage();
  };

  return (
    <div className="min-h-screen bg-base-200 p-4" data-theme="dark">
      {/* 发送结果提示框 */}
      {sendResult && (
        <div className="toast toast-top toast-center z-50">
          <div role="alert" className={`alert ${sendResult.type === 'success' ? 'alert-success' : sendResult.type === 'warning' ? 'alert-warning' : 'alert-error'}`}>
            <svg xmlns="http://www.w3.org/2000/svg" className="stroke-current shrink-0 h-6 w-6" fill="none" viewBox="0 0 24 24">
              {sendResult.type === 'success' ? (
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              ) : sendResult.type === 'warning' ? (
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              ) : (
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z" />
              )}
            </svg>
            <span>{sendResult.message}</span>
          </div>
        </div>
      )}

      <div className="w-md mx-auto bg-base-100 rounded-2xl shadow-xl overflow-hidden">
        {/* 加载指示器 */}
        {isLoading && (
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50">
            <div className="bg-base-100 rounded-xl p-6 flex items-center space-x-4 shadow-2xl animate-fade-in">
              <span className="loading loading-spinner loading-lg text-primary"></span>
              <span className="text-lg font-medium text-base-content">正在加载...</span>
            </div>
          </div>
        )}
        {/* 标题区域 */}
        <div className="bg-primary p-4 text-primary-content">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div>
                <h1 className="text-xl font-bold">API Key 管理器</h1>
                <p className="text-xs opacity-80">安全地管理和使用您的 API 密钥</p>
              </div>
            </div>
            <div className="flex space-x-2">
              <button
                className={`btn btn-sm btn-ghost btn-square ${!isEnabled ? 'btn-disabled' : ''}`}
                onClick={handleRescan}
                title="重新扫描页面"
                disabled={!isEnabled}
              >
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M4 2a1 1 0 011 1v2.101a7.002 7.002 0 0111.601 2.566 1 1 0 11-1.885.666A5.002 5.002 0 005.999 7H9a1 1 0 110 2H4a1 1 0 01-1-1V3a1 1 0 011-1zm.008 9.057a1 1 0 011.276.61A5.002 5.002 0 0014.001 13H11a1 1 0 110-2h5a1 1 0 011 1v5a1 1 0 11-2 0v-2.101a7.002 7.002 0 01-11.601-2.566 1 1 0 01.61-1.276z" clipRule="evenodd" />
                </svg>
              </button>
              <button
                className="btn btn-sm btn-ghost btn-square"
                onClick={handleOpenOptions}
                title="配置中心"
              >
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M11.49 3.17c-.38-1.56-2.6-1.56-2.98 0a1.532 1.532 0 01-2.286.948c-1.372-.836-2.942.734-2.106 2.106.54.886.061 2.042-.947 2.287-1.561.379-1.561 2.6 0 2.978a1.532 1.532 0 01.947 2.287c-.836 1.372.734 2.942 2.106 2.106a1.532 1.532 0 012.287.947c.379 1.561 2.6 1.561 2.978 0a1.533 1.533 0 012.287-.947c1.372.836 2.942-.734 2.106-2.106a1.533 1.533 0 01.947-2.287c1.561-.379 1.561-2.6 0-2.978a1.532 1.532 0 01-.947-2.287c.836-1.372-.734-2.942-2.106-2.106a1.532 1.532 0 01-2.287-.947zM10 13a3 3 0 100-6 3 3 0 000 6z" clipRule="evenodd" />
                </svg>
              </button>
            </div>
          </div>
        </div>

        <div className="p-4 space-y-4">
          {/* 启用插件开关 */}
          <div className="card bg-base-200 rounded-box p-4">
            <div className="flex justify-between items-center">
              <div>
                <h3 className="font-bold">启用插件</h3>
                <p className="text-xs opacity-70">在当前网站激活 API Key 管理</p>
              </div>
              <input
                type="checkbox"
                className="toggle toggle-primary"
                checked={isEnabled}
                onChange={(e) => handleEnableChange(e.target.checked)}
              />
            </div>
          </div>

          {/* API Key 输入 */}
          <div className="form-control">
            <label className="label">
              <span className="label-text font-medium">API Key</span>
            </label>
            <div className="flex items-center space-x-2">
              <input
                type={showApiKey ? "text" : "password"} // 根据showApiKey状态切换明文/密文显示
                value={apiKey}
                onChange={(e) => {
                  const newValue = e.target.value;
                  setApiKey(newValue);
                  // API Key更改后立即保存（仅在启用时）
                  if (isEnabled) {
                    saveConfig({
                      apiKey: newValue,
                      expiresAt: expireTime ? new Date(expireTime).toISOString() : '',
                      targets: targetUrls,
                      enabled: isEnabled,
                      updatedAt: new Date().toISOString()
                    });
                  }
                }}
                className="input input-bordered bg-base-200 w-full"
                placeholder="sk-..."
                disabled={!isEnabled}
              />
              <button
                type="button"
                className="btn btn-square btn-outline"
                onClick={() => setShowApiKey(!showApiKey)} // 切换明文显示状态
                disabled={!isEnabled}
              >
                {showApiKey ? (
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                    <path d="M10 12a2 2 0 100-4 2 2 0 000 4z" />
                    <path fillRule="evenodd" d="M.458 10C1.732 5.943 5.522 3 10 3s8.268 2.943 9.542 7c-1.274 4.057-5.064 7-9.542 7S1.732 14.057.458 10zM14 10a4 4 0 11-8 0 4 4 0 018 0z" clipRule="evenodd" />
                  </svg>
                ) : (
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                    <path fillRule="evenodd" d="M3.707 2.293a1 1 0 00-1.414 1.414l14 14a1 1 0 001.414-1.414l-1.473-1.473A10.014 10.014 0 0019.542 10C18.268 5.943 14.478 3 10 3a9.958 9.958 0 00-4.512 1.074l-1.78-1.781zm4.261 4.26l1.514 1.515a2.003 2.003 0 012.45 2.45l1.514 1.514a4 4 0 00-5.478-5.478z" clipRule="evenodd" />
                    <path d="M12.454 16.697L9.75 13.992a4 4 0 01-3.742-3.741L2.335 6.578A9.98 9.98 0 00.458 10c1.274 4.057 5.065 7 9.542 7 .847 0 1.669-.105 2.454-.303z" />
                  </svg>
                )}
              </button>
            </div>
          </div>

          {/* 过期时间 */}
          <div className="form-control">
            <label className="label">
              <span className="label-text font-medium">过期时间</span>
            </label>
            <div className="flex items-center space-x-2">
              <input
                type="datetime-local"
                value={expireTime}
                onChange={(e) => {
                  const newValue = e.target.value;
                  setExpireTime(newValue);
                  // 过期时间更改后立即保存（仅在启用时）
                  if (isEnabled) {
                    saveConfig({
                      apiKey,
                      expiresAt: newValue ? new Date(newValue).toISOString() : '',
                      targets: targetUrls,
                      enabled: isEnabled,
                      updatedAt: new Date().toISOString()
                    });
                  }
                }}
                className="input input-bordered bg-base-200 flex-1"
                disabled={!isEnabled}
              />
              {/* 移除重置按钮，根据要求 */}
            </div>
          </div>

          {/* 分割线 */}
          <div className="divider my-2"></div>

          {/* 动态目标配置 */}
          {targetUrls.map((target, index) => (
            <div key={index} className="space-y-4 p-4 bg-base-200 rounded-box">
              <div className="flex justify-between items-center">
                <h3 className="font-bold">目标配置 {index + 1}</h3>
                {targetUrls.length > 1 && (
                  <button
                    className="btn btn-sm btn-circle btn-outline"
                    onClick={() => removeTargetConfig(index)}
                    disabled={!isEnabled}
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                )}
              </div>

              {/* 目标地址 */}
              <div className="form-control">
                <label className="label">
                  <span className="label-text font-medium">目标地址</span>
                </label>
                <input
                  type="url"
                  value={target.targetUrl}
                  onChange={(e) => updateTargetConfig(index, 'targetUrl', e.target.value)}
                  className="input input-bordered bg-base-100 w-full"
                  placeholder="https://api.example.com/update"
                  disabled={!isEnabled}
                />
              </div>

              {/* Headers */}
              <div className="form-control">
                <label className="label">
                  <span className="label-text font-medium">Headers (JSON格式)</span>
                </label>
                <textarea
                  value={target.headers}
                  onChange={(e) => updateTargetConfig(index, 'headers', e.target.value)}
                  className="textarea w-full textarea-bordered bg-base-100 h-28 font-mono text-sm"
                  placeholder='{"Authorization": "Bearer YOUR_TOKEN"}'
                  disabled={!isEnabled}
                ></textarea>
              </div>

              {/* Body */}
              <div className="form-control">
                <label className="label">
                  <span className="label-text font-medium">Body (JSON格式)</span>
                </label>
                <textarea
                  value={target.body}
                  onChange={(e) => updateTargetConfig(index, 'body', e.target.value)}
                  className="textarea w-full textarea-bordered bg-base-100 h-42 font-mono text-sm"
                  placeholder='{"key": "value"}'
                  disabled={!isEnabled}
                ></textarea>
              </div>
            </div>
          ))}

          {/* 添加配置按钮 */}
          <div className="flex justify-center">
            <button
              className="btn btn-secondary btn-sm"
              onClick={addTargetConfig}
              disabled={!isEnabled}
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-1" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
              </svg>
              添加目标配置
            </button>
          </div>

          {/* 发送请求按钮 */}
          <div className="pt-2">
            <button
              className={`btn btn-primary w-full ${isSending ? 'loading' : ''}`}
              onClick={handleSendRequest}
              disabled={!apiKey || isSending || !isEnabled}
            >
              {isSending ? '发送中...' : `发送请求 (${targetUrls.length} 个目标)`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ApiKeyManager;