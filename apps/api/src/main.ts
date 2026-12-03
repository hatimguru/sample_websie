import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';
import { AppModule } from './app.module';
import { Config, loadConfig } from './config';

export async function createApp(config: Config, options: { logger?: false } = {}) {
  const app = await NestFactory.create<NestExpressApplication>(AppModule.forRoot(config), options);
  app.disable('x-powered-by');
  // One reverse proxy (the web app or a load balancer) sits in front of the API.
  app.set('trust proxy', 1);
  app.use(cookieParser());
  app.enableShutdownHooks();
  return app;
}

if (require.main === module) {
  const config = loadConfig();
  createApp(config)
    .then((app) => app.listen(config.API_PORT))
    .then(() => console.log(`API listening on :${config.API_PORT}`));
}
