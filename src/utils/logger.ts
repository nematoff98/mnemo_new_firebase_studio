import morgan from 'morgan';

// Use the 'dev' format for concise, color-coded logs during development
// :method :url :status :response-time ms - :res[content-length]
const logger = morgan('dev');

export default logger;
