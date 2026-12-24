import { createRoot } from 'react-dom/client'
import '@fontsource/poppins/latin-400.css'
import '@fontsource/poppins/latin-500.css'
import '@fontsource/poppins/latin-600.css'
import '@fontsource/poppins/latin-700.css'
import './app.css'
import { StoreProvider } from './store.jsx'
import App from './App.jsx'
import { Demo } from './Demo.jsx'

// Jendela rekaman dicari OBS lewat judulnya, jadi judulnya dibuat tetap.
if (location.search === '?rekam' && !location.hash.startsWith('#/naskah')) Object.defineProperty(document, 'title', { get: () => 'LARAS UMKM', set() {} })

createRoot(document.getElementById('root')).render(<StoreProvider><App /><Demo /></StoreProvider>)
