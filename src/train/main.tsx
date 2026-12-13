import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/eb-garamond/400.css';
import '@fontsource/eb-garamond/400-italic.css';
import '@fontsource/eb-garamond/600.css';
import '@fontsource/playfair-display/700.css';
import '@fontsource/playfair-display/700-italic.css';
import '@fontsource/playfair-display/900.css';
import '@fontsource/unifrakturmaguntia/400.css';
import '../styles.css';
import './train.css';
import TrainApp from './TrainApp';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <TrainApp />
  </StrictMode>,
);
