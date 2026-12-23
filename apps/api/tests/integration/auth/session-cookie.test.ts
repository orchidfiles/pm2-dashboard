import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';

import { routes } from '@pm2-dashboard/shared';
import { AuthService } from 'modules/auth/auth.service';
import { users } from 'src/database/schema';

import { getApp, getDb } from '../vitest.setup';

const credentials = { username: 'admin', password: 'password123' };

describe('Session cookie behind reverse proxy', () => {
	beforeEach(async () => {
		getDb().delete(users).run();

		await getApp().get(AuthService).createUser(credentials.username, credentials.password);
	});

	it('sets a Secure cookie when a loopback proxy reports HTTPS', async () => {
		const res = await request(getApp().getHttpServer())
			.post(routes.auth.login)
			.set('X-Forwarded-Proto', 'https')
			.send(credentials);

		const cookies = res.get('Set-Cookie') ?? [];

		expect(res.status).toBe(200);
		expect(cookies).toHaveLength(1);
		expect(cookies[0]).toMatch(/;\s*Secure/i);
	});

	it('sets a non-Secure cookie over plain HTTP', async () => {
		const res = await request(getApp().getHttpServer()).post(routes.auth.login).send(credentials);

		const cookies = res.get('Set-Cookie') ?? [];

		expect(res.status).toBe(200);
		expect(cookies).toHaveLength(1);
		expect(cookies[0]).not.toMatch(/;\s*Secure/i);
	});

	it('keeps the session across requests behind an HTTPS proxy', async () => {
		const server = getApp().getHttpServer();

		const loginRes = await request(server).post(routes.auth.login).set('X-Forwarded-Proto', 'https').send(credentials);

		const [sessionCookie] = loginRes.get('Set-Cookie') ?? [];

		const meRes = await request(server)
			.get(routes.auth.me)
			.set('X-Forwarded-Proto', 'https')
			.set('Cookie', sessionCookie.split(';')[0]);

		expect(meRes.status).toBe(200);
		expect(meRes.body).toMatchObject({ username: credentials.username });
	});
});
