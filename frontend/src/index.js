import React from 'react';
import ReactDOM from 'react-dom/client';
import { Provider } from 'react-redux';
import { BrowserRouter as Router } from 'react-router-dom';
import App from './App';
import store from './store';
import './index.css';
import * as serviceWorkerRegistration from './serviceWorkerRegistration';

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(
  <React.StrictMode>
    <Provider store={store}>
      <Router>
        <App />
      </Router>
    </Provider>
  </React.StrictMode>
);

// Registers the service worker that precaches the app shell and caches
// product images/catalogue data, so a returning visitor's products page
// can paint instantly from cache instead of waiting on a cold backend, and
// that makes this site installable (Add to Home Screen) like Flipkart
// Lite/SHEIN's mobile web apps.
serviceWorkerRegistration.register();
