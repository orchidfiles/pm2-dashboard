import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { type NestExpressApplication } from '@nestjs/platform-express';
import session from 'express-session';

import { AllExceptionsFilter } from 'common/filters/all-exception.filter';
import { CustomSerializerInterceptor } from 'common/interceptors/custom-serializer.interceptor';
import { NullFieldsInterceptor } from 'common/interceptors/null-fields.interceptor';
import { AppConfigService } from 'core/app-config/app-config.service';
import { SqliteSessionStore } from 'src/database';

export class AppBootstrap {
	/**
	 * `secure: 'auto'` marks the cookie Secure only when the request arrived over HTTPS.
	 * `trust proxy` is limited to loopback so `X-Forwarded-Proto` is honored only from a reverse proxy
	 * on the same host (nginx, Caddy); remote clients cannot spoof it.
	 */
	static configureSession(
		app: NestExpressApplication,
		configService: AppConfigService,
		store: SqliteSessionStore,
		secret: string
	) {
		app.set('trust proxy', 'loopback');

		app.use(
			session({
				secret,
				store,
				resave: false,
				saveUninitialized: false,
				cookie: {
					httpOnly: true,
					secure: 'auto',
					maxAge: configService.sessionMaxAgeMs
				}
			})
		);
	}

	static configureApp(app: INestApplication, configService: AppConfigService) {
		const reflector = app.get(Reflector);

		app.setGlobalPrefix('api');
		app.useGlobalFilters(new AllExceptionsFilter(configService));
		app.useGlobalInterceptors(new CustomSerializerInterceptor(reflector));
		app.useGlobalInterceptors(new NullFieldsInterceptor());
		app.useGlobalPipes(
			new ValidationPipe({
				whitelist: true,
				forbidNonWhitelisted: true,
				transform: true
			})
		);
	}
}
