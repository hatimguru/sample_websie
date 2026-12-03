'use client';
import { useState, type FormEvent } from 'react';
import { STAFF_ROLES, type Role, type UserDto } from '@masar/shared';
import { formatDateTime } from '@/i18n';
import { api, errorMessage, fieldMessages } from '@/lib/api';
import { PageHeading } from './console-shell';
import { useI18n } from './i18n';
import { useSession } from './session';
import { Button, Field, Input, Notice, Select } from './ui';

export function TeamView({ initial }: { initial: UserDto[] }) {
  const { locale, t } = useI18n();
  const { user: me, can } = useSession();
  const manage = can('users.manage');
  const [users, setUsers] = useState(initial);
  const [inviting, setInviting] = useState(false);
  const [message, setMessage] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const [pending, setPending] = useState<string | null>(null);

  // Only an owner may hand out the owner role, so others are not offered it.
  const assignable = STAFF_ROLES.filter((role) => role !== 'owner' || me.role === 'owner');

  async function change(target: UserDto, patch: { role?: Role; status?: 'active' | 'disabled' }) {
    if (patch.status === 'disabled' && !window.confirm(t.team.confirmDisable(target.name))) return;
    setPending(target.id);
    setMessage(null);
    try {
      const updated = await api<UserDto>('PATCH', `/v1/users/${target.id}`, patch);
      setUsers((list) => list.map((u) => (u.id === updated.id ? updated : u)));
    } catch (e) {
      setMessage({ tone: 'error', text: errorMessage(e, t) });
    }
    setPending(null);
  }

  async function resend(target: UserDto) {
    setPending(target.id);
    setMessage(null);
    try {
      await api('POST', `/v1/users/${target.id}/resend-invite`);
      setMessage({ tone: 'success', text: t.team.resent });
    } catch (e) {
      setMessage({ tone: 'error', text: errorMessage(e, t) });
    }
    setPending(null);
  }

  const statusStyle = { active: 'bg-signal-tint text-signal-deep', invited: 'bg-hivis-tint text-ink', disabled: 'bg-paper text-ink-soft' };

  return (
    <>
      <PageHeading
        title={t.team.title}
        lead={t.team.lead}
        action={manage && !inviting && <Button onClick={() => setInviting(true)}>{t.team.invite}</Button>}
      />
      {message && (
        <div className="mb-4">
          <Notice tone={message.tone}>{message.text}</Notice>
        </div>
      )}
      {inviting && (
        <InviteForm
          roles={assignable}
          onCancel={() => setInviting(false)}
          onInvited={(created) => {
            setUsers((list) => [...list, created]);
            setInviting(false);
            setMessage({ tone: 'success', text: t.team.invited(created.name) });
          }}
        />
      )}
      <div className="overflow-x-auto rounded-md border border-line bg-surface">
        <table className="w-full text-start">
          <thead className="border-b border-line bg-paper text-sm text-ink-soft">
            <tr>
              <th className="px-4 py-2 text-start font-medium">{t.team.columns.person}</th>
              <th className="px-4 py-2 text-start font-medium">{t.team.columns.role}</th>
              <th className="px-4 py-2 text-start font-medium">{t.team.columns.status}</th>
              <th className="px-4 py-2 text-start font-medium">{t.team.columns.lastLogin}</th>
              {manage && <th className="px-4 py-2 text-start font-medium">{t.team.columns.actions}</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {users.map((u) => {
              const self = u.id === me.id;
              // Mirrors the server's rule: owners are managed only by owners, and nobody edits their own access.
              const editable = manage && !self && (u.role !== 'owner' || me.role === 'owner');
              return (
                <tr key={u.id}>
                  <td className="px-4 py-3">
                    <div className="font-medium">
                      {u.name}
                      {self && <span className="ms-2 text-sm font-normal text-ink-soft">({t.team.you})</span>}
                    </div>
                    <div dir="ltr" className="tabular text-start text-sm text-ink-soft">
                      {u.email ?? u.mobile}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    {editable ? (
                      <Select
                        aria-label={`${t.fields.role}: ${u.name}`}
                        value={u.role}
                        disabled={pending === u.id}
                        onChange={(e) => change(u, { role: e.target.value as Role })}
                        className="min-w-40 py-1"
                      >
                        {(assignable.includes(u.role) ? assignable : [u.role, ...assignable]).map((role) => (
                          <option key={role} value={role}>
                            {t.roles[role]}
                          </option>
                        ))}
                      </Select>
                    ) : (
                      t.roles[u.role]
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`inline-block rounded-full px-2.5 py-0.5 text-sm font-medium ${statusStyle[u.status]}`}>{t.team.status[u.status]}</span>
                  </td>
                  <td className="tabular whitespace-nowrap px-4 py-3 text-ink-soft">{u.lastLoginAt ? formatDateTime(u.lastLoginAt, locale) : t.team.never}</td>
                  {manage && (
                    <td className="px-4 py-3">
                      {editable && u.status === 'invited' && (
                        <Button variant="quiet" className="px-3 py-1" disabled={pending === u.id} onClick={() => resend(u)}>
                          {t.team.resend}
                        </Button>
                      )}
                      {editable && u.status === 'active' && (
                        <Button variant="danger" className="px-3 py-1" disabled={pending === u.id} onClick={() => change(u, { status: 'disabled' })}>
                          {t.team.disable}
                        </Button>
                      )}
                      {editable && u.status === 'disabled' && (
                        <Button variant="quiet" className="px-3 py-1" disabled={pending === u.id} onClick={() => change(u, { status: 'active' })}>
                          {t.team.enable}
                        </Button>
                      )}
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}

function InviteForm({ roles, onCancel, onInvited }: { roles: readonly Role[]; onCancel: () => void; onInvited: (user: UserDto) => void }) {
  const { locale, t } = useI18n();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>;
    setBusy(true);
    setError(null);
    setFields({});
    try {
      const created = await api<UserDto>('POST', '/v1/users', {
        name: data.name,
        role: data.role,
        locale,
        email: data.email || undefined,
        mobile: data.mobile || undefined,
      });
      onInvited(created);
    } catch (e) {
      setError(errorMessage(e, t));
      setFields(fieldMessages(e, t));
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="mb-6 space-y-4 rounded-md border border-line bg-surface p-4">
      <h2 className="text-lg font-semibold">{t.team.invite}</h2>
      {error && <Notice tone="error">{error}</Notice>}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t.fields.name} error={fields.name}>
          {(p) => <Input {...p} name="name" required autoFocus />}
        </Field>
        <Field label={t.fields.role}>
          {(p) => (
            <Select {...p} name="role" defaultValue="dispatcher">
              {roles.map((role) => (
                <option key={role} value={role}>
                  {t.roles[role]}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label={t.fields.email} error={fields.email}>
          {(p) => <Input {...p} name="email" type="email" dir="ltr" />}
        </Field>
        <Field label={t.fields.mobile} error={fields.mobile}>
          {(p) => <Input {...p} name="mobile" type="tel" dir="ltr" />}
        </Field>
      </div>
      <p className="text-sm text-ink-soft">{t.team.emailOrMobile}</p>
      <div className="flex gap-2">
        <Button type="submit" busy={busy}>
          {t.team.inviteSubmit}
        </Button>
        <Button type="button" variant="quiet" onClick={onCancel}>
          {t.common.cancel}
        </Button>
      </div>
    </form>
  );
}
