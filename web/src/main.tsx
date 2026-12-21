import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import './index.css'
import Layout from './components/Layout'
import Data from './pages/Data'
import NotFound from './pages/NotFound'
import Predict from './pages/Predict'
import ResultsPage from './pages/Results'
import Train from './pages/Train'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Data />} />
          <Route path="entrainer" element={<Train />} />
          <Route path="resultats" element={<ResultsPage />} />
          <Route path="predire" element={<Predict />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </BrowserRouter>
  </StrictMode>,
)
