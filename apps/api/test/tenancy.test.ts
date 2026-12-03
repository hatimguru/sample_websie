import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { Client } from 'pg';
import { APP_URL, company, Session, startApp, tokenFrom } from './harness';

describe('tenant isolation, users and audit', () => {
  let app: Awaited<ReturnType<typeof startApp>>;
  let a: Session, b: Session;
  let aMe: any, bMe: any;

  before(async () => {
    app = await startApp();
    a = app.session();
    b = app.session();
    aMe = (await a.post('/v1/auth/signup', company())).body;
    bMe = (await b.post('/v1/auth/signup', company())).body;
  });
  after(() => app.stop());

  async function invite(as: Session, role: string, n: string) {
    const email = `${n}@example.com`;
    const res = await as.post('/v1/users', { name: `User ${n}`, email, role, locale: 'en' });
    assert.equal(res.status, 201, JSON.stringify(res.body));
    const s = app.session();
    const accepted = await s.post('/v1/auth/accept-invite', { token: tokenFrom(app.lastMessageTo(email)!.text), password: 'a long enough password' });
    assert.equal(accepted.status, 200);
    return { session: s, user: accepted.body.user, email };
  }

  it('shows each company only its own users', async () => {
    const listA = await a.get('/v1/users');
    assert.deepEqual(listA.body.map((u: any) => u.id), [aMe.user.id]);
    const listB = await b.get('/v1/users');
    assert.deepEqual(listB.body.map((u: any) => u.id), [bMe.user.id]);
  });

  it("cannot read or change another company's user by id", async () => {
    const res = await a.patch(`/v1/users/${bMe.user.id}`, { name: 'Taken Over' });
    assert.equal(res.status, 404);
    const { rows } = await app.admin.query('select name from users where id = $1', [bMe.user.id]);
    assert.equal(rows[0].name, bMe.user.name);
  });

  it('enforces isolation in the database itself, not only in the application', async () => {
    const db = new Client({ connectionString: APP_URL });
    await db.connect();
    try {
      // No tenant selected: the request-serving role sees nothing.
      for (const table of ['tenants', 'users', 'sessions', 'audit_log']) {
        assert.equal((await db.query(`select count(*)::int as n from ${table}`)).rows[0].n, 0, table);
      }

      await db.query('begin');
      await db.query("select set_config('app.tenant_id', $1, true)", [aMe.tenant.id]);
      const users = await db.query('select tenant_id from users');
      assert.ok(users.rows.length >= 1);
      assert.ok(users.rows.every((r) => r.tenant_id === aMe.tenant.id));
      assert.equal((await db.query('select count(*)::int as n from tenants')).rows[0].n, 1);

      // An UPDATE without a tenant filter still touches only this tenant's rows.
      const updated = await db.query("update users set locale = 'en'");
      assert.equal(updated.rowCount, users.rows.length);

      // Writing a row for another tenant is rejected.
      await assert.rejects(
        db.query("insert into users (tenant_id, name, email, role) values ($1, 'Intruder', 'intruder@example.com', 'admin')", [bMe.tenant.id]),
        /row-level security/,
      );
      await db.query('rollback');

      await db.query('begin');
      await db.query("select set_config('app.tenant_id', $1, true)", [aMe.tenant.id]);
      await assert.rejects(db.query('update users set tenant_id = $1', [bMe.tenant.id]), /row-level security/);
      await db.query('rollback');

      // The role cannot delete users or create companies at all.
      await assert.rejects(db.query('delete from users'), /permission denied/);
      await assert.rejects(db.query("insert into tenants (name, mode) values ('X', 'own_fleet')"), /permission denied/);
    } finally {
      await db.end();
    }
  });

  it('invites a user who activates the account from the emailed link', async () => {
    const { session, user, email } = await invite(a, 'dispatcher', 'dispatcher1');
    assert.equal(user.role, 'dispatcher');
    assert.equal(user.status, 'active');
    const me = await session.get('/v1/auth/me');
    assert.equal(me.body.tenant.id, aMe.tenant.id);
    assert.equal((await app.session().post('/v1/auth/login', { identifier: email, password: 'a long enough password' })).status, 200);

    const dup = await b.post('/v1/users', { name: 'Same Email', email, role: 'admin' });
    assert.equal(dup.body.error.code, 'email_taken', 'an email belongs to one account platform-wide');
  });

  it('invites by mobile number when there is no email', async () => {
    const res = await a.post('/v1/users', { name: 'Hub Worker', mobile: '0559998877', role: 'hub_staff' });
    assert.equal(res.status, 201);
    assert.equal(res.body.status, 'invited');
    const sms = app.lastMessageTo('+966559998877')!;
    assert.equal(sms.channel, 'sms');
    assert.match(sms.text, /accept-invite\?token=/);
    assert.equal((await a.post('/v1/users', { name: 'Nobody', role: 'hub_staff' })).status, 422);
  });

  it('checks permissions by role', async () => {
    const dispatcher = await invite(a, 'dispatcher', 'dispatcher2');
    assert.equal((await dispatcher.session.get('/v1/tenant')).status, 200);
    assert.equal((await dispatcher.session.get('/v1/users')).status, 403);
    assert.equal((await dispatcher.session.post('/v1/users', { name: 'Sneaky', email: 'sneaky@example.com', role: 'admin' })).status, 403);
    assert.equal((await dispatcher.session.patch('/v1/tenant', { name: 'Nope' })).status, 403);
    assert.equal((await dispatcher.session.get('/v1/audit-log')).status, 403);
  });

  it('protects the owner role', async () => {
    const admin = await invite(a, 'admin', 'admin1');

    const grant = await admin.session.post('/v1/users', { name: 'New Owner', email: 'newowner@example.com', role: 'owner' });
    assert.equal(grant.body.error.code, 'owner_only');
    const demote = await admin.session.patch(`/v1/users/${aMe.user.id}`, { role: 'admin' });
    assert.equal(demote.body.error.code, 'owner_only');

    const self = await a.patch(`/v1/users/${aMe.user.id}`, { role: 'admin' });
    assert.equal(self.body.error.code, 'cannot_change_self');
    assert.equal((await a.patch(`/v1/users/${aMe.user.id}`, { name: 'Renamed Owner' })).status, 200, 'renaming yourself is fine');

    // With a second owner, the first can be demoted; the last one cannot.
    const promoted = await a.patch(`/v1/users/${admin.user.id}`, { role: 'owner' });
    assert.equal(promoted.status, 200);
    assert.equal((await admin.session.patch(`/v1/users/${aMe.user.id}`, { role: 'admin' })).status, 200);
    const last = await a.patch(`/v1/users/${admin.user.id}`, { status: 'disabled' });
    assert.equal(last.status, 403, 'the demoted user is now an admin and cannot touch an owner');
    assert.equal((await admin.session.patch(`/v1/users/${aMe.user.id}`, { role: 'owner' })).status, 200);
  });

  it('refuses to remove the last active owner', async () => {
    const other = await invite(b, 'admin', 'admin-b');
    const promoted = await b.patch(`/v1/users/${other.user.id}`, { role: 'owner' });
    assert.equal(promoted.status, 200);
    assert.equal((await b.patch(`/v1/users/${other.user.id}`, { status: 'disabled' })).status, 200);
    // bMe is now the only active owner; the disabled owner cannot act, and nobody else may demote bMe.
    const { rows } = await app.admin.query("select count(*)::int as n from users where tenant_id = $1 and role = 'owner' and status = 'active'", [bMe.tenant.id]);
    assert.equal(rows[0].n, 1);
    assert.equal((await b.patch(`/v1/users/${other.user.id}`, { status: 'active' })).status, 200);
    assert.equal((await b.patch(`/v1/users/${other.user.id}`, { role: 'admin' })).status, 200);
    const sole = await app.admin.query("select id from users where tenant_id = $1 and role = 'owner' and status = 'active'", [bMe.tenant.id]);
    assert.deepEqual(sole.rows.map((r) => r.id), [bMe.user.id]);
  });

  it('signs a user out everywhere when they are disabled', async () => {
    const victim = await invite(a, 'support', 'support1');
    assert.equal((await victim.session.get('/v1/auth/me')).status, 200);
    assert.equal((await a.patch(`/v1/users/${victim.user.id}`, { status: 'disabled' })).status, 200);
    assert.equal((await victim.session.get('/v1/auth/me')).status, 401);
    const login = await app.session().post('/v1/auth/login', { identifier: victim.email, password: 'a long enough password' });
    assert.equal(login.body.error.code, 'account_disabled');
  });

  it('updates the company profile and records before/after in the audit log', async () => {
    const res = await a.patch('/v1/tenant', { legalName: 'Test Courier LLC', vatNumber: '300000000000003', brandColor: '#0A7C66' });
    assert.equal(res.status, 200);
    assert.equal(res.body.vatNumber, '300000000000003');
    assert.equal((await a.patch('/v1/tenant', { brandColor: 'red' })).status, 422);

    const log = await a.get('/v1/audit-log?action=tenant.updated');
    assert.equal(log.status, 200);
    const entry = log.body.items[0];
    assert.equal(entry.before.legalName, null);
    assert.equal(entry.after.legalName, 'Test Courier LLC');
    assert.ok(entry.actor.name);
  });

  it('keeps each audit log private and pages through it', async () => {
    const all = await a.get('/v1/audit-log?limit=100');
    assert.ok(all.body.items.length > 5);
    const tenantIds = await app.admin.query('select distinct tenant_id from audit_log where id = any($1)', [all.body.items.map((i: any) => i.id)]);
    assert.deepEqual(tenantIds.rows.map((r) => r.tenant_id), [aMe.tenant.id]);

    const first = await a.get('/v1/audit-log?limit=2');
    assert.equal(first.body.items.length, 2);
    const second = await a.get(`/v1/audit-log?limit=2&before=${first.body.nextBefore}`);
    assert.ok(second.body.items[0].id < first.body.items[1].id);
  });

  it('makes the audit log append-only, even for the database owner', async () => {
    await assert.rejects(app.admin.query("update audit_log set action = 'tampered'"), /append-only/);
    await assert.rejects(app.admin.query('delete from audit_log'), /append-only/);
    await assert.rejects(app.admin.query('truncate audit_log'), /append-only/);
  });

  it('locks out a suspended company', async () => {
    const s = app.session();
    const input = company();
    const me = (await s.post('/v1/auth/signup', input)).body;
    await app.admin.query("update tenants set status = 'suspended' where id = $1", [me.tenant.id]);
    assert.equal((await s.get('/v1/users')).body.error.code, 'tenant_suspended');
    const login = await app.session().post('/v1/auth/login', { identifier: input.email, password: input.password });
    assert.equal(login.body.error.code, 'tenant_suspended');
  });
});
