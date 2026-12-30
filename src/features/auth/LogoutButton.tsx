'use client';

export function LogoutButton() {
  async function logout() {
    await fetch('/api/auth/session', { method: 'DELETE' });
    location.assign('/admin/login');
  }
  return <button type="button" onClick={logout} className="min-h-11 rounded-lg border border-line px-4">লগআউট</button>;
}
