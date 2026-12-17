import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import './types/express.d'; // load the Request augmentation
import { env } from './env';
import { apiRouter } from './routes';
import { notFoundHandler } from './middleware/not-found';
import { errorHandler } from './middleware/error-handler';

// App factory kept separate from server.ts so tests can exercise the app with
// supertest without binding a port.
export function createApp() {
  const app = express();

  app.use(helmet());
  app.use(cors({ origin: env.CORS_ORIGIN, credentials: true }));
  app.use(express.json());
  if (env.NODE_ENV !== 'test') {
    app.use(morgan(env.NODE_ENV === 'production' ? 'combined' : 'dev'));
  }

  app.use('/api', apiRouter);

  // 404 for unmatched routes, then the central error handler LAST.
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
