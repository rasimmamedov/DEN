'use client';

import { useState, useEffect, useCallback } from 'react';
import { useAuth, canManageTeam } from '@/lib/auth';
import { useToast } from '@/components/ClientLayout';
import {
  Users,
  Plus,
  Copy,
  Trash2,
  Clock,
  CheckCircle2,
  ArrowLeft,
  Mail,
  Link as LinkIcon,
  Send,
} from 'lucide-react';
import Link from 'next/link';

interface Invitation {
  id: number;
  token: string;
  email: string;
  role: string;
  expires_at: string;
  used_at: string | null;
  used_by: number | null;
  used_by_name: string | null;
  created_by_name: string;
  created_at: string;
}

interface TeamMember {
  id: number;
  name: string;
  email: string;
  role: string;
  permissions: { can_edit_recipes?: boolean } | null;
  created_at: string;
}

const ROLE_LABELS: Record<string, string> = {
  owner: 'Владелец',
  chef: 'Шеф-повар',
  cook: 'Повар',
};

const ROLE_COLORS: Record<string, string> = {
  owner: 'bg-purple-100 text-purple-700',
  chef: 'bg-amber-100 text-amber-700',
  cook: 'bg-blue-100 text-blue-700',
};

export default function TeamPage() {
  const { user } = useAuth();
  const { addToast } = useToast();
  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [team, setTeam] = useState<TeamMember[]>([]);
  const [loading, setLoading] = useState(true);

  // Invite form
  const [showInviteForm, setShowInviteForm] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState('cook');
  const [sending, setSending] = useState(false);
  const [generatedLink, setGeneratedLink] = useState('');

  const fetchData = useCallback(async () => {
    try {
      const [invRes, teamRes] = await Promise.all([
        fetch('/api/team/invite', { credentials: 'include' }),
        fetch('/api/team', { credentials: 'include' }),
      ]);
      if (invRes.ok) setInvitations(await invRes.json());
      if (teamRes.ok) setTeam(await teamRes.json());
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const createInvitation = async () => {
    if (!inviteEmail || !inviteEmail.includes('@')) {
      addToast('Укажите корректный email', 'error');
      return;
    }
    setSending(true);
    setGeneratedLink('');
    try {
      const res = await fetch('/api/team/invite', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ email: inviteEmail, role: inviteRole }),
      });
      if (res.ok) {
        const data = await res.json();
        const link = `${window.location.origin}/join/${data.token}`;
        setGeneratedLink(link);
        addToast('Приглашение создано', 'success');
        fetchData();
      } else {
        const err = await res.json();
        addToast(err.error || 'Ошибка', 'error');
      }
    } catch {
      addToast('Ошибка сети', 'error');
    } finally {
      setSending(false);
    }
  };

  const copyLink = (token: string) => {
    const link = `${window.location.origin}/join/${token}`;
    navigator.clipboard.writeText(link);
    addToast('Ссылка скопирована', 'info');
  };

  const copyGeneratedLink = () => {
    navigator.clipboard.writeText(generatedLink);
    addToast('Ссылка скопирована', 'info');
  };

  const deleteInvitation = async (id: number) => {
    try {
      await fetch(`/api/team/invite?id=${id}`, { method: 'DELETE', credentials: 'include' });
      fetchData();
      addToast('Приглашение отменено', 'success');
    } catch {
      addToast('Ошибка при удалении', 'error');
    }
  };

  const togglePermission = async (memberId: number, member: TeamMember) => {
    const current = member.permissions?.can_edit_recipes || false;
    const newPerms = { ...member.permissions, can_edit_recipes: !current };
    try {
      const res = await fetch('/api/team', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ targetId: memberId, permissions: newPerms }),
      });
      if (res.ok) {
        addToast(!current ? 'Редактирование рецептов разрешено' : 'Редактирование рецептов запрещено', 'success');
        fetchData();
      }
    } catch {
      addToast('Ошибка', 'error');
    }
  };

  const changeRole = async (memberId: number, newRole: string) => {
    try {
      const res = await fetch('/api/team', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ targetId: memberId, role: newRole }),
      });
      if (res.ok) {
        addToast('Роль изменена', 'success');
        fetchData();
      } else {
        const err = await res.json();
        addToast(err.error || 'Ошибка', 'error');
      }
    } catch {
      addToast('Ошибка', 'error');
    }
  };

  const removeMember = async (memberId: number, name: string) => {
    if (!confirm(`Удалить сотрудника ${name}?`)) return;
    try {
      const res = await fetch(`/api/team?id=${memberId}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      if (res.ok) {
        addToast('Сотрудник удалён', 'success');
        fetchData();
      }
    } catch {
      addToast('Ошибка', 'error');
    }
  };

  if (!user || !canManageTeam(user)) {
    return (
      <div className="p-8 text-center text-gray-500">
        <p>Нет доступа. Только владелец и шеф-повар могут управлять командой.</p>
      </div>
    );
  }

  const isOwner = user.role === 'owner';
  const activeInvites = invitations.filter(i => !i.used_at && new Date(i.expires_at) > new Date());
  const usedInvites = invitations.filter(i => i.used_at);

  return (
    <div className="max-w-4xl mx-auto">
      <div className="mb-8">
        <Link href="/admin" className="inline-flex items-center gap-1 text-sm text-gray-400 hover:text-gray-600 mb-4">
          <ArrowLeft className="w-4 h-4" /> Назад
        </Link>
        <h1 className="text-3xl font-bold text-gray-900 mb-2">Управление командой</h1>
        <p className="text-gray-500">
          {user.kitchen_name && <span className="font-medium text-gray-700">{user.kitchen_name}</span>}
          {user.kitchen_name && ' · '}
          Сотрудники и приглашения
        </p>
      </div>

      {/* Invite Employee */}
      <section className="mb-8">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Send className="w-5 h-5 text-gray-400" />
            <h2 className="text-lg font-semibold text-gray-900">Пригласить сотрудника</h2>
          </div>
          {!showInviteForm && (
            <button
              onClick={() => { setShowInviteForm(true); setGeneratedLink(''); setInviteEmail(''); }}
              className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-xl text-sm font-medium hover:bg-blue-700 transition-colors"
            >
              <Plus className="w-4 h-4" /> Новое приглашение
            </button>
          )}
        </div>

        {showInviteForm && (
          <div className="bg-white rounded-xl border border-gray-200 p-5 mb-4">
            <h3 className="text-sm font-semibold text-gray-900 mb-4">Новое приглашение</h3>
            <div className="flex flex-col sm:flex-row gap-4 mb-4">
              <div className="flex-1">
                <label className="block text-xs font-medium text-gray-500 mb-1">Email сотрудника</label>
                <input
                  type="email"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div className="w-40">
                <label className="block text-xs font-medium text-gray-500 mb-1">Роль</label>
                <select
                  value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="cook">Повар</option>
                  <option value="chef">Шеф-повар</option>
                </select>
              </div>
              <div className="flex items-end gap-2">
                <button
                  onClick={createInvitation}
                  disabled={sending}
                  className="px-5 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 disabled:bg-blue-300 transition-colors"
                >
                  {sending ? 'Создание...' : 'Создать ссылку'}
                </button>
                <button
                  onClick={() => { setShowInviteForm(false); setGeneratedLink(''); }}
                  className="px-4 py-2 text-gray-500 hover:text-gray-700 text-sm"
                >
                  Отмена
                </button>
              </div>
            </div>

            {generatedLink && (
              <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                <p className="text-sm text-green-800 font-medium mb-2">
                  <CheckCircle2 className="w-4 h-4 inline mr-1" />
                  Ссылка-приглашение создана!
                </p>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={generatedLink}
                    className="flex-1 px-3 py-2 bg-white border border-green-300 rounded-lg text-sm text-gray-700 font-mono"
                  />
                  <button
                    onClick={copyGeneratedLink}
                    className="px-4 py-2 bg-green-600 text-white rounded-lg text-sm font-medium hover:bg-green-700 transition-colors flex items-center gap-1"
                  >
                    <Copy className="w-4 h-4" /> Копировать
                  </button>
                </div>
                <p className="text-xs text-green-600 mt-2">
                  Отправьте эту ссылку сотруднику. Срок действия — 7 дней.
                </p>
              </div>
            )}
          </div>
        )}

        {/* Pending invitations */}
        {activeInvites.length > 0 && (
          <div className="mb-4">
            <p className="text-xs font-medium text-gray-400 uppercase mb-2">Ожидают регистрации ({activeInvites.length})</p>
            <div className="space-y-2">
              {activeInvites.map((invite) => (
                <div key={invite.id} className="bg-white rounded-xl border border-gray-200 p-4 flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <Mail className="w-4 h-4 text-gray-400" />
                    <div>
                      <div className="text-sm font-medium text-gray-900">{invite.email}</div>
                      <div className="flex items-center gap-2 mt-0.5">
                        <span className={`inline-flex px-2 py-0.5 rounded-md text-xs font-medium ${ROLE_COLORS[invite.role] || 'bg-gray-100'}`}>
                          {ROLE_LABELS[invite.role] || invite.role}
                        </span>
                        <span className="text-xs text-gray-400">от {invite.created_by_name}</span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="flex items-center gap-1 text-xs text-gray-400 mr-2">
                      <Clock className="w-3.5 h-3.5" />
                      до {new Date(invite.expires_at).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' })}
                    </div>
                    <button
                      onClick={() => copyLink(invite.token)}
                      className="p-1.5 text-gray-400 hover:text-blue-500 hover:bg-blue-50 rounded-lg transition-colors"
                      title="Копировать ссылку"
                    >
                      <LinkIcon className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => deleteInvitation(invite.id)}
                      className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                      title="Отменить приглашение"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Used invitations */}
        {usedInvites.length > 0 && (
          <div>
            <p className="text-xs font-medium text-gray-400 uppercase mb-2">Принятые ({usedInvites.length})</p>
            <div className="space-y-2">
              {usedInvites.map((invite) => (
                <div key={invite.id} className="bg-gray-50 rounded-xl border border-gray-100 p-4 flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <CheckCircle2 className="w-4 h-4 text-green-500" />
                    <div>
                      <div className="text-sm text-gray-500">{invite.email}</div>
                      <span className={`inline-flex px-2 py-0.5 rounded-md text-xs font-medium ${ROLE_COLORS[invite.role] || 'bg-gray-100'}`}>
                        {ROLE_LABELS[invite.role] || invite.role}
                      </span>
                    </div>
                  </div>
                  <div className="text-xs text-green-600">
                    {invite.used_by_name} зарегистрирован
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Team Members */}
      <section className="mb-8">
        <div className="flex items-center gap-2 mb-4">
          <Users className="w-5 h-5 text-gray-400" />
          <h2 className="text-lg font-semibold text-gray-900">Сотрудники ({team.length})</h2>
        </div>
        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
          {loading ? (
            <div className="p-6 text-center text-gray-400">Загрузка...</div>
          ) : team.length === 0 ? (
            <div className="p-6 text-center text-gray-400">Нет сотрудников</div>
          ) : (
            <table className="w-full">
              <thead>
                <tr className="border-b border-gray-100">
                  <th className="text-left px-5 py-3 text-xs font-medium text-gray-400 uppercase">Имя</th>
                  <th className="text-left px-5 py-3 text-xs font-medium text-gray-400 uppercase">Email</th>
                  <th className="text-left px-5 py-3 text-xs font-medium text-gray-400 uppercase">Роль</th>
                  <th className="text-left px-5 py-3 text-xs font-medium text-gray-400 uppercase">Права</th>
                  {isOwner && (
                    <th className="text-left px-5 py-3 text-xs font-medium text-gray-400 uppercase">Действия</th>
                  )}
                </tr>
              </thead>
              <tbody>
                {team.map((member) => (
                  <tr key={member.id} className="border-b border-gray-50 last:border-0">
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 bg-blue-100 rounded-lg flex items-center justify-center text-blue-600 font-bold text-sm">
                          {member.name.charAt(0).toUpperCase()}
                        </div>
                        <span className="text-sm font-medium text-gray-900">{member.name}</span>
                      </div>
                    </td>
                    <td className="px-5 py-3 text-sm text-gray-500">{member.email}</td>
                    <td className="px-5 py-3">
                      {member.role === 'owner' ? (
                        <span className={`inline-flex px-2.5 py-1 rounded-md text-xs font-medium ${ROLE_COLORS.owner}`}>
                          Владелец
                        </span>
                      ) : isOwner ? (
                        <select
                          value={member.role}
                          onChange={(e) => changeRole(member.id, e.target.value)}
                          className="px-2 py-1 border border-gray-200 rounded-lg text-xs font-medium bg-white text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
                        >
                          <option value="cook">Повар</option>
                          <option value="chef">Шеф-повар</option>
                        </select>
                      ) : (
                        <span className={`inline-flex px-2.5 py-1 rounded-md text-xs font-medium ${ROLE_COLORS[member.role] || 'bg-gray-100'}`}>
                          {ROLE_LABELS[member.role] || member.role}
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-3">
                      {member.role === 'cook' && isOwner && (
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={!!member.permissions?.can_edit_recipes}
                            onChange={() => togglePermission(member.id, member)}
                            className="w-4 h-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                          />
                          <span className="text-xs text-gray-600">Ред. рецептов</span>
                        </label>
                      )}
                      {member.role === 'cook' && !isOwner && (
                        <span className="text-xs text-gray-400">
                          {member.permissions?.can_edit_recipes ? 'Ред. рецептов' : 'Только просмотр'}
                        </span>
                      )}
                      {member.role === 'owner' && (
                        <span className="text-xs text-gray-400">Полный доступ</span>
                      )}
                      {member.role === 'chef' && (
                        <span className="text-xs text-gray-400">Рецепты + склад</span>
                      )}
                    </td>
                    {isOwner && (
                      <td className="px-5 py-3">
                        {member.role !== 'owner' && (
                          <button
                            onClick={() => removeMember(member.id, member.name)}
                            className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                            title="Удалить сотрудника"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>
    </div>
  );
}
