import { Navigate, Route, Routes } from 'react-router-dom'
import { AnalyseProvider } from './analyse-context'
import { AnalyseChoosePage } from './choose-page'
import { CameraPage, DemoPage, TextPage, UploadPage } from './input-pages'
import { ConfirmPage } from './confirm-page'
import { ProgressPage } from './progress-page'
import { ResultPage } from './result-page'

export default function AnalyseFeature() {
  return (
    <AnalyseProvider>
      <Routes>
        <Route index element={<AnalyseChoosePage />} />
        <Route path="choose" element={<AnalyseChoosePage />} />
        <Route path="camera" element={<CameraPage />} />
        <Route path="upload" element={<UploadPage />} />
        <Route path="text" element={<TextPage />} />
        <Route path="demo" element={<DemoPage />} />
        <Route path="confirm" element={<ConfirmPage />} />
        <Route path="progress" element={<ProgressPage />} />
        <Route path="result" element={<ResultPage />} />
        <Route path="*" element={<Navigate to="/analyse" replace />} />
      </Routes>
    </AnalyseProvider>
  )
}
