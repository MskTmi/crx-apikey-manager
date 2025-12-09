import Logo from '@/assets/crx.svg'
import { useState } from 'react'

function App() {
  const [show, setShow] = useState(false)
  const toggle = () => setShow(!show)

  return (
    <div className="fixed bottom-4 right-4 z-50">
      {show && (
        <div className={`bg-base-100 rounded-lg shadow-xl p-4 mb-2 w-80 transition-all duration-300 ${show ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'}`} data-theme="light">
          <div className="flex justify-between items-center mb-2">
            <h2 className="font-bold text-lg">API Key Manager</h2>
            <button 
              className="btn btn-sm btn-circle btn-ghost"
              onClick={() => setShow(false)}
            >
              ✕
            </button>
          </div>
          <p className="text-sm mb-3">这是页面内嵌的 API Key 管理工具</p>
          <div className="flex space-x-2">
            <button className="btn btn-primary btn-sm flex-1">管理密钥</button>
            <button className="btn btn-secondary btn-sm">设置</button>
          </div>
        </div>
      )}
      
      <button 
        className="btn btn-circle btn-primary shadow-lg"
        onClick={toggle}
      >
        <img src={Logo} alt="CRXJS logo" className="h-6 w-6" />
      </button>
    </div>
  )
}

export default App