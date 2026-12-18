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

/** Equivalencias de color Estilo Washi -> Clásico CNA (usado por el diseño Fusión CNA - Washi). */
export const FUSION_COLORS: Record<string, string> = {
  '#B91C1C': '#0284C7', // rojo acento -> celeste institucional
  '#991B1B': '#0369A1', // rojo hover -> celeste oscuro
  '#1C1917': '#0F2942', // tinta -> azul marino
  '#FAF7F2': '#F7FBFE', // papel -> fondo CNA
  '#E5DEC9': '#BAE6FD', // líneas -> celeste claro
  '#D6CEBF': '#CBD5E1', // bordes de campos
  '#57534E': '#475569', // texto secundario
  '#78716C': '#0369A1', // etiquetas / fechas
  '#44403C': '#1E3A5F',
  '#292524': '#163654',
  '#FCA5A5': '#7DD3FC',
  '#F87171': '#38BDF8',
  '#A8A29E': '#94A3B8',
  '#EFEAE0': '#E0F2FE',
  '#F0EBE0': '#E0F2FE',
};

export function LoginPage({
  onSuccess,
  variant = 'default',
}: {
  onSuccess?: () => void;
  variant?: 'default' | 'editorial' | 'fusion';
} = {}) {
  const { login, register } = useAuth();
  const navigate = useNavigate();
  // 'fusion' usa el mismo formato editorial (Estilo Washi) con la paleta del Clásico CNA
  const isEditorial = variant === 'editorial' || variant === 'fusion';
  const tone = (cls: string) =>
    variant === 'fusion' ? cls.replace(/#[0-9A-F]{6}/g, (hex) => FUSION_COLORS[hex] ?? hex) : cls;

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const finishAuth = () => {
    if (onSuccess) {
      onSuccess();
    } else {
      navigate('/');
    }
  };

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
      finishAuth();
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
      finishAuth();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al iniciar sesión');
    } finally {
      setLoading(false);
    }
  };

  const labelCls = isEditorial
    ? tone('mb-1 block text-[11px] font-bold uppercase tracking-wider text-[#57534E]')
    : 'mb-1 block text-sm font-medium text-slate-700';

  const inputCls = isEditorial
    ? tone('w-full border border-[#D6CEBF] bg-[#FAF7F2]/60 px-3 py-2 text-sm focus:border-[#B91C1C] focus:bg-white focus:outline-none')
    : 'w-full rounded-lg border border-slate-300 px-3 py-2 text-sm';

  return (
    <div className="mx-auto mt-6 grid max-w-4xl grid-cols-1 gap-6 lg:grid-cols-5">
      <div
        className={
          isEditorial
            ? tone('border border-[#E5DEC9] bg-white p-6 lg:col-span-3')
            : 'rounded-2xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-3'
        }
      >
        <div
          className={`mb-5 flex gap-2 border-b pb-3 ${
            isEditorial ? tone('border-[#E5DEC9]') : 'border-slate-100'
          }`}
        >
          <button
            type="button"
            onClick={() => setMode('login')}
            className={
              isEditorial
                ? tone(`px-4 py-1.5 text-xs font-semibold uppercase tracking-widest transition ${
                    mode === 'login' ? 'bg-[#B91C1C] text-white' : 'text-[#57534E] hover:bg-[#FAF7F2]'
                  }`)
                : `rounded-lg px-4 py-1.5 text-sm font-semibold ${
                    mode === 'login' ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-100'
                  }`
            }
          >
            Iniciar sesión
          </button>
          <button
            type="button"
            onClick={() => setMode('register')}
            className={
              isEditorial
                ? tone(`px-4 py-1.5 text-xs font-semibold uppercase tracking-widest transition ${
                    mode === 'register' ? 'bg-[#B91C1C] text-white' : 'text-[#57534E] hover:bg-[#FAF7F2]'
                  }`)
                : `rounded-lg px-4 py-1.5 text-sm font-semibold ${
                    mode === 'register' ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-100'
                  }`
            }
          >
            Crear cuenta
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'register' && (
            <>
              <div>
                <label className={labelCls}>Nombre completo</label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Teléfono</label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className={inputCls}
                />
              </div>
            </>
          )}

          <div>
            <label className={labelCls}>Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="usuario@asociacion.org"
              className={inputCls}
            />
          </div>

          <div>
            <label className={labelCls}>Contraseña</label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={inputCls}
            />
          </div>

          {error && (
            <div
              className={
                isEditorial
                  ? 'border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800'
                  : 'rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700'
              }
            >
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className={
              isEditorial
                ? tone('w-full bg-[#B91C1C] py-2.5 text-xs font-semibold uppercase tracking-widest text-white transition hover:bg-[#991B1B] disabled:opacity-50')
                : 'w-full rounded-lg bg-indigo-600 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50'
            }
          >
            {loading ? 'Ingresando...' : mode === 'login' ? 'Ingresar con JWT' : 'Registrarme'}
          </button>
        </form>
      </div>

      {/* Demo Accounts helper */}
      <div
        className={
          isEditorial
            ? tone('border border-[#1C1917] bg-[#1C1917] p-6 text-[#FAF7F2] lg:col-span-2')
            : 'rounded-2xl border border-slate-200 bg-slate-900 p-6 text-white lg:col-span-2'
        }
      >
        <div className="mb-3 flex items-center gap-2">
          <KeyRound className={`h-5 w-5 ${isEditorial ? tone('text-[#F87171]') : 'text-indigo-400'}`} />
          <h2 className={isEditorial ? "font-['Newsreader',serif] text-lg font-medium" : 'text-base font-semibold'}>
            Cuentas de Demo (JWT)
          </h2>
        </div>
        <p className={`mb-4 text-xs ${isEditorial ? tone('text-[#D6CEBF]') : 'text-slate-300'}`}>
          Contraseña común:{' '}
          <code
            className={
              isEditorial
                ? tone('bg-[#292524] px-1.5 py-0.5 text-[#FCA5A5]')
                : 'rounded bg-slate-800 px-1.5 py-0.5 text-indigo-300'
            }
          >
            demo1234
          </code>
          . Hacé clic en una cuenta para iniciar sesión real con su token JWT:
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
                className={
                  isEditorial
                    ? tone('flex w-full items-start gap-3 border border-[#44403C] bg-[#292524] p-3 text-left transition hover:border-[#B91C1C]')
                    : 'flex w-full items-start gap-3 rounded-xl border border-slate-700 bg-slate-800/80 p-3 text-left transition hover:border-indigo-400 hover:bg-slate-800'
                }
              >
                <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${isEditorial ? tone('text-[#F87171]') : 'text-indigo-400'}`} />
                <div>
                  <div className="text-sm font-semibold text-white">{acc.label}</div>
                  <div className={`text-[11px] ${isEditorial ? tone('text-[#FCA5A5]') : 'text-indigo-300'}`}>{acc.email}</div>
                  <div className={`text-xs ${isEditorial ? tone('text-[#A8A29E]') : 'text-slate-400'}`}>{acc.desc}</div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
