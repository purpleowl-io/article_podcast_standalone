const isDebug = () => {
  try {
    return localStorage.getItem('debug') === 'true';
  } catch {
    return false;
  }
};

const logger = {
  log: (...args) => { if (isDebug()) console.log(...args); },
  warn: (...args) => { if (isDebug()) console.warn(...args); },
  error: (...args) => { console.error(...args); },
};

export default logger;
