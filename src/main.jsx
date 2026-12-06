import React from 'react';
import { createRoot } from 'react-dom/client';
import { ThemeProvider } from './state/theme.jsx';
import { ToastProvider } from './state/toast.jsx';
import { LangProvider } from './lib/i18n.jsx';
import App from './App.jsx';
import './styles/tokens.css';
import './styles/base.css';
import './styles/ui.css';
import './styles/layout.css';
import './styles/screens.css';
import './styles/print.css';

createRoot(document.getElementById('root')).render(
  <LangProvider><ThemeProvider><ToastProvider><App /></ToastProvider></ThemeProvider></LangProvider>
);
