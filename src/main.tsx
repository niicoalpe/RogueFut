import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import {ErrorBoundary} from './components/ErrorBoundary';
import {PwaUpdateBanner} from './components/PwaUpdateBanner';
import {I18nProvider} from './i18n';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <I18nProvider>
      <App />
      <PwaUpdateBanner />
    </I18nProvider>
  </ErrorBoundary>
);
