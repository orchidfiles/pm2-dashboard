#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { Command, InvalidArgumentError } from 'commander';
import express from 'express';

import { createApp } from '../dist/api/app.js';

class RuntimeConfig {
	static resolveConfig() {
		const config = {
			port: 3000,
			host: '127.0.0.1',
		};

		if (process.env.PORT) {
			config.port = this.parsePort(process.env.PORT);
		}

		if (process.env.HOST) {
			config.host = this.parseHost(process.env.HOST);
		}

		if (process.env.PUBLIC_URL) {
			config.publicUrl = this.parsePublicUrl(process.env.PUBLIC_URL);
		}

		return config;
	}

	static parsePublicUrl(value) {
		let url;

		try {
			url = new URL(value.trim());
		} catch {
			throw new InvalidArgumentError('Public URL must be an absolute URL, e.g. https://example.com/pm2/.');
		}

		if (url.protocol !== 'http:' && url.protocol !== 'https:') {
			throw new InvalidArgumentError('Public URL must use http or https.');
		}

		if (!url.pathname.endsWith('/')) {
			url.pathname = `${url.pathname}/`;
		}

		url.search = '';
		url.hash = '';

		return url.toString();
	}

	static parseHost(value) {
		if (!value || value.trim() === '') {
			throw new InvalidArgumentError('Host must not be empty.');
		}

		return value.trim();
	}

	static parsePort(value) {
		const portValue = Number(value);

		if (!Number.isInteger(portValue) || portValue < 1 || portValue > 65535) {
			throw new InvalidArgumentError('Port must be an integer between 1 and 65535.');
		}

		return portValue;
	}
}

const currentDir = dirname(fileURLToPath(import.meta.url));
const config = RuntimeConfig.resolveConfig();

const program = new Command();
program.name('pm2-dashboard');
program.description('Self-hosted web dashboard for PM2');
program.option('--port <port>', 'Port to listen on', RuntimeConfig.parsePort, config.port);
program.option('--host <host>', 'Host interface to bind', RuntimeConfig.parseHost, config.host);
program.option('--db <path>', 'Path to SQLite database file');
program.option(
	'--public-url <url>',
	'Public URL behind a reverse proxy, e.g. https://example.com/pm2/',
	RuntimeConfig.parsePublicUrl,
	config.publicUrl
);
program.parse();

const options = program.opts();

process.env.API_PORT = String(options.port);
process.env.APP_HOST = options.host;
process.env.NODE_ENV = 'production';

if (options.db) {
	process.env.DB_PATH = options.db;
}

const { app, configService, appSettings } = await createApp();

const webDistPath = join(currentDir, '../dist/web');
const port = configService.config.API_PORT;
const host = configService.config.APP_HOST;
const displayHost = host === '0.0.0.0' || host === '127.0.0.1' ? 'localhost' : host;
const baseUrl = options.publicUrl ?? `http://${displayHost}:${port}/`;
const basePath = new URL(baseUrl).pathname;

// The reverse proxy strips the sub-path, so the app always serves from `/`.
// Only `<base href>` in index.html carries the public sub-path for assets and API calls.
const indexHtml = readFileSync(join(webDistPath, 'index.html'), 'utf8').replace(
	'<base href="/" />',
	`<base href="${basePath}" />`
);

app.use(express.static(webDistPath, { index: false }));
app.use((req, res, next) => {
	if (req.path.startsWith('/api')) {
		next();
		return;
	}

	res.type('html').send(indexHtml);
});

await app.listen(port, host);

console.log(`pm2-dashboard listening on http://${host}:${port}`);

if (!appSettings.isSetupCompleted()) {
	const setupToken = appSettings.getSetupToken();
	const setupUrl = new URL(`setup?token=${setupToken}`, baseUrl);

	console.log(`Setup URL: ${setupUrl}`);

	if (!options.publicUrl) {
		console.log('Behind a reverse proxy, open the same path on your domain or restart with --public-url.');
	}
}
