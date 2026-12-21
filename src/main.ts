import './style.css';
import { mountWarRoomApp } from './ui/warRoomApp';
import { logger } from './utils/logger';

window.addEventListener('error', (event) => {
  logger.error('runtime', 'window_error', {
    message: event.message,
    filename: event.filename,
    lineno: event.lineno,
  });
});

window.addEventListener('unhandledrejection', (event) => {
  logger.error('runtime', 'unhandled_rejection', {
    reason: String(event.reason),
  });
});

const root = document.getElementById('app');
if (!root) {
  throw new Error('Missing #app root container');
}

void mountWarRoomApp(root);
