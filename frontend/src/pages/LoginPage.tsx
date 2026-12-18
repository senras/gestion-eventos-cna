import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { KeyRound, ShieldCheck, User as UserIcon } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const DEMO_ACCOUNTS = [
  {
    label: 'Participante',
    email: 'participante@asociacion.org',
    desc: 'Se inscribe a eventos, sube comprobantes y ve su QR',
    icon: UserIcon,
  },
  {
    label: 'Administrador',
    email: 'admin@asociacion.org',
    desc: 'Gestiona eventos, formularios, comprobantes, Excel y Check-in',
    icon: ShieldCheck,
  },
];

export function LoginPage() {
  const { login, register } = useAuth();
  const navigate = useNavigate();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      if (mode === 'login') {
        await login(email, password);
      } else {
        await register(email, password, fullName, phone);
      }
      navigate('/');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error de autenticación');
    } finally {
      setLoading(false);
    }
  };

  const quickLogin = async (demoEmail: string) => {
    setMode('login');
    setEmail(demoEmail);
    setPassword('demo1234');
    setError(null);
    setLoading(true);
    try {
      await login(demoEmail, 'demo1234');
      navigate('/');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al iniciar sesión');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto mt-6 grid max-w-4xl grid-cols-1 gap-6 lg:grid-cols-5">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-3">
        <div className="mb-5 flex gap-2 border-b border-slate-100 pb-3">
          <button
            type="button"
            onClick={() => setMode('login')}
            className={`rounded-lg px-4 py-1.5 text-sm font-semibold ${
              mode === 'login' ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            Iniciar sesión
          </button>
          <button
            type="button"
            onClick={() => setMode('register')}
            className={`rounded-lg px-4 py-1.5 text-sm font-semibold ${
              mode === 'register' ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            Crear cuenta
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'register' && (
            <>
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">Nombre completo</label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">Teléfono</label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </>
          )}

          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="usuario@asociacion.org"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">Contraseña</label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-indigo-600 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            {loading ? 'Ingresando...' : mode === 'login' ? 'Ingresar con JWT' : 'Registrarme'}
          </button>
        </form>
      </div>

      {/* Demo Accounts helper */}
      <div className="rounded-2xl border border-slate-200 bg-slate-900 p-6 text-white lg:col-span-2">
        <div className="mb-3 flex items-center gap-2">
          <KeyRound className="h-5 w-5 text-indigo-400" />
          <h2 className="text-base font-semibold">Cuentas de Demo (JWT)</h2>
        </div>
        <p className="mb-4 text-xs text-slate-300">
          Contraseña común: <code className="rounded bg-slate-800 px-1.5 py-0.5 text-indigo-300">demo1234</code>.
          Hacé clic en una cuenta para iniciar sesión real con su token JWT:
        </p>

        <div className="space-y-2.5">
          {DEMO_ACCOUNTS.map((acc) => {
            const Icon = acc.icon;
            return (
              <button
                key={acc.email}
                type="button"
                disabled={loading}
                onClick={() => quickLogin(acc.email)}
                className="flex w-full items-start gap-3 rounded-xl border border-slate-700 bg-slate-800/80 p-3 text-left transition hover:border-indigo-400 hover:bg-slate-800"
              >
                <Icon className="mt-0.5 h-5 w-5 shrink-0 text-indigo-400" />
                <div>
                  <div className="text-sm font-semibold text-white">{acc.label}</div>
                  <div className="text-[11px] text-indigo-300">{acc.email}</div>
                  <div className="text-xs text-slate-400">{acc.desc}</div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
