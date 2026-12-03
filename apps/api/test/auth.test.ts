import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { codeFrom, company, startApp, tokenFrom, WEB_ORIGIN } from './harness';

describe('sign-up, login and recovery', () => {
  let app: Awaited<ReturnType<typeof startApp>>;
  before(async () => void (app = await startApp()));
  after(() => app.stop());

  it('creates a company on trial with its owner signed in', async () => {
    const s = app.session();
    const input = company({ mobile: '٠٥٠ ١٢٣ ٤٥٦٧' });
    const res = await s.post('/v1/auth/signup', input);
    assert.equal(res.status, 201);
    assert.equal(res.body.user.role, 'owner');
    assert.equal(res.body.user.mobile, '+966501234567', 'mobile is normalised, including Arabic digits');
    assert.equal(res.body.tenant.status, 'trial');
    assert.equal(res.body.tenant.currency, 'SAR');
    assert.ok(res.body.permissions.includes('subscription.manage'));
    assert.equal(JSON.stringify(res.body).includes('password'), false, 'no password material in responses');

    const me = await s.get('/v1/auth/me');
    assert.equal(me.status, 200);
    assert.equal(me.body.user.email, input.email);
  });

  it('rejects invalid input with per-field errors', async () => {
    const res = await app.session().post('/v1/auth/signup', company({ email: 'nope', mobile: '123', password: 'short' }));
    assert.equal(res.status, 422);
    assert.equal(res.body.error.code, 'validation_failed');
    assert.deepEqual(res.body.error.fields, { email: 'email', mobile: 'too_short', password: 'too_short' });
    const empty = await app.session().post('/v1/auth/signup', { mode: 'delivery_company' });
    assert.equal(empty.body.error.fields.companyName, 'required');

    const badMobile = await app.session().post('/v1/auth/signup', company({ mobile: '0612345678' }));
    assert.equal(badMobile.body.error.fields.mobile, 'invalid_mobile');
  });

  it('refuses an email or mobile that is already registered and leaves nothing behind', async () => {
    const first = company();
    await app.session().post('/v1/auth/signup', first);
    const dupEmail = await app.session().post('/v1/auth/signup', company({ email: first.email.toUpperCase() }));
    assert.equal(dupEmail.status, 409);
    assert.equal(dupEmail.body.error.code, 'email_taken');
    const dupMobile = await app.session().post('/v1/auth/signup', company({ mobile: first.mobile }));
    assert.equal(dupMobile.body.error.code, 'mobile_taken');

    const { rows } = await app.admin.query("select count(*)::int as n from tenants t where not exists (select from users u where u.tenant_id = t.id)");
    assert.equal(rows[0].n, 0, 'failed sign-ups do not leave orphan companies');
  });

  it('verifies the mobile number with the code sent by SMS', async () => {
    const s = app.session();
    const input = company();
    const signup = await s.post('/v1/auth/signup', input);
    assert.equal(signup.body.user.mobileVerified, false);
    const sms = app.lastMessageTo(signup.body.user.mobile)!;
    assert.equal(sms.channel, 'sms');
    const code = codeFrom(sms.text);

    const wrong = await s.post('/v1/auth/verify-mobile', { code: code === '000000' ? '000001' : '000000' });
    assert.equal(wrong.status, 400);
    assert.equal(wrong.body.error.code, 'invalid_code');

    const ok = await s.post('/v1/auth/verify-mobile', { code });
    assert.equal(ok.status, 200);
    assert.equal(ok.body.user.mobileVerified, true);
  });

  it('locks a code after five wrong attempts', async () => {
    const s = app.session();
    const signup = await s.post('/v1/auth/signup', company());
    const code = codeFrom(app.lastMessageTo(signup.body.user.mobile)!.text);
    const wrong = code === '111111' ? '222222' : '111111';
    for (let i = 0; i < 5; i++) assert.equal((await s.post('/v1/auth/verify-mobile', { code: wrong })).body.error.code, 'invalid_code');
    const locked = await s.post('/v1/auth/verify-mobile', { code });
    assert.equal(locked.body.error.code, 'too_many_attempts');

    assert.equal((await s.post('/v1/auth/resend-code')).status, 204);
    const fresh = codeFrom(app.lastMessageTo(signup.body.user.mobile)!.text);
    assert.equal((await s.post('/v1/auth/verify-mobile', { code: fresh })).status, 200);
  });

  it('logs in by email or by mobile, and logout ends the session', async () => {
    const input = company();
    await app.session().post('/v1/auth/signup', input);

    const byEmail = app.session();
    assert.equal((await byEmail.post('/v1/auth/login', { identifier: input.email, password: input.password })).status, 200);
    const byMobile = app.session();
    const res = await byMobile.post('/v1/auth/login', { identifier: input.mobile, password: input.password });
    assert.equal(res.status, 200);
    assert.equal(res.body.token, undefined, 'cookie logins do not expose the token to scripts');
    assert.match(byMobile.cookie!, /^masar_session=/);

    assert.equal((await byEmail.post('/v1/auth/logout')).status, 204);
    assert.equal((await byEmail.get('/v1/auth/me')).status, 401);
    assert.equal((await byMobile.get('/v1/auth/me')).status, 200, 'other sessions are unaffected');
  });

  it('gives the same answer for a wrong password and an unknown account', async () => {
    const input = company();
    await app.session().post('/v1/auth/signup', input);
    const wrong = await app.session().post('/v1/auth/login', { identifier: input.email, password: 'not the password' });
    const unknown = await app.session().post('/v1/auth/login', { identifier: 'nobody@example.com', password: 'whatever it is' });
    assert.equal(wrong.status, 401);
    assert.deepEqual(wrong.body, unknown.body);
  });

  it('issues a bearer token for mobile apps', async () => {
    const input = company();
    await app.session().post('/v1/auth/signup', input);
    const s = app.session();
    const res = await s.post('/v1/auth/login', { identifier: input.email, password: input.password, transport: 'token' });
    assert.equal(s.cookie, null);
    assert.ok(res.body.token.length > 30);
    const me = await s.request('GET', '/v1/auth/me', undefined, { authorization: `Bearer ${res.body.token}` });
    assert.equal(me.status, 200);
  });

  it('requires a session for everything except public routes', async () => {
    const s = app.session();
    for (const path of ['/v1/auth/me', '/v1/tenant', '/v1/users', '/v1/audit-log']) {
      assert.equal((await s.get(path)).status, 401, path);
    }
    assert.equal((await s.get('/health')).status, 200);
    const forged = await s.request('GET', '/v1/auth/me', undefined, { authorization: 'Bearer not-a-real-token' });
    assert.equal(forged.status, 401);
  });

  it('blocks cookie-authenticated writes from other websites', async () => {
    const s = app.session();
    await s.post('/v1/auth/signup', company());
    const evil = await s.request('PATCH', '/v1/tenant', { name: 'Hacked Co' }, { origin: 'https://evil.example' });
    assert.equal(evil.status, 403);
    const own = await s.request('PATCH', '/v1/tenant', { name: 'Renamed Co' }, { origin: WEB_ORIGIN });
    assert.equal(own.status, 200);
    assert.equal(own.body.name, 'Renamed Co');
  });

  it('resets a forgotten password and signs out existing sessions', async () => {
    const input = company();
    const old = app.session();
    await old.post('/v1/auth/signup', input);

    assert.equal((await app.session().post('/v1/auth/forgot-password', { identifier: 'ghost@example.com' })).status, 204);
    assert.equal(app.lastMessageTo('ghost@example.com'), undefined, 'nothing is sent for unknown accounts');

    assert.equal((await app.session().post('/v1/auth/forgot-password', { identifier: input.email })).status, 204);
    const token = tokenFrom(app.lastMessageTo(input.email)!.text);

    const s = app.session();
    const reset = await s.post('/v1/auth/reset-password', { token, password: 'a brand new passphrase' });
    assert.equal(reset.status, 200);
    assert.equal((await s.get('/v1/auth/me')).status, 200);
    assert.equal((await old.get('/v1/auth/me')).status, 401, 'old sessions are revoked');

    const reuse = await app.session().post('/v1/auth/reset-password', { token, password: 'another new passphrase' });
    assert.equal(reuse.body.error.code, 'invalid_token', 'a link works once');
    assert.equal((await app.session().post('/v1/auth/login', { identifier: input.email, password: input.password })).status, 401);
    assert.equal((await app.session().post('/v1/auth/login', { identifier: input.email, password: 'a brand new passphrase' })).status, 200);
  });

  it('rate-limits repeated login attempts on one account', async () => {
    const input = company();
    await app.session().post('/v1/auth/signup', input);
    let last = 0;
    for (let i = 0; i < 11; i++) {
      last = (await app.session().post('/v1/auth/login', { identifier: input.email, password: 'wrong password' })).status;
    }
    assert.equal(last, 429);
  });
});
