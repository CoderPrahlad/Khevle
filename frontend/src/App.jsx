
import {
  lazy,
  Suspense,
  useEffect,
  useRef,
  useState
} from 'react';

import {
  Routes,
  Route,
  Navigate
} from 'react-router-dom';

import axios from 'axios';

import AppLayout from './layouts/AppLayout.jsx';
import {
  LogoSpinner
} from './components/TabTransition.jsx';

import Home from './pages/Home.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import useAuthStore from './store/authStore.js';

const Activity = lazy(() => import('./pages/Activity.jsx'));
const Promotion = lazy(() => import('./pages/Promotion.jsx'));
const Wallet = lazy(() => import('./pages/Wallet.jsx'));
const Account = lazy(() => import('./pages/Account.jsx'));
const Game = lazy(() => import('./pages/Game.jsx'));
const Login = lazy(() => import('./pages/Login.jsx'));
const Register = lazy(() => import('./pages/Register.jsx'));
const ForgotPassword = lazy(() =>
  import('./pages/ForgotPassword.jsx')
);

// Capture the code before any router navigation.
// This also supports React StrictMode development behavior.
function getSSOCode() {
  const hash = window.location.hash || '';

  const match = /^#sso=([a-f0-9]{64})$/i.exec(hash);

  return match ? match[1] : null;
}

function WebsiteAutoLogin({ children }) {
  const initialCode = useRef(getSSOCode());

  const started = useRef(false);

  const [checking, setChecking] = useState(
    Boolean(initialCode.current)
  );

  const [error, setError] = useState('');

  useEffect(() => {
    const code = initialCode.current;

    if (!code || started.current) {
      return;
    }

    started.current = true;

    // Remove the one-time code from the URL immediately.
    window.history.replaceState(
      window.history.state,
      '',
      window.location.pathname + window.location.search
    );

    async function exchangeCode() {
      try {
        // Use a clean Axios request so an existing user's
        // token or refresh interceptor cannot interfere.
        const exchangeResponse = await axios.post(
          '/api/auth/admin-website-exchange',
          { code },
          {
            timeout: 15000,
            headers: {
              'Content-Type': 'application/json'
            }
          }
        );

        const {
          accessToken,
          refreshToken,
          userId
        } = exchangeResponse.data || {};

        if (
          !accessToken ||
          !refreshToken ||
          userId == null
        ) {
          throw new Error(
            'Invalid auto-login response from server.'
          );
        }

        // Fetch the linked website user's profile.
        const meResponse = await axios.get(
          '/api/auth/me',
          {
            timeout: 15000,
            headers: {
              Authorization: `Bearer ${accessToken}`
            }
          }
        );

        const user =
          meResponse.data?.user ||
          meResponse.data;

        if (
          !user ||
          typeof user !== 'object' ||
          Array.isArray(user)
        ) {
          throw new Error(
            'Website user profile not found.'
          );
        }

        // Confirm that the profile belongs to the
        // account authorized by the SSO exchange.
        if (
          user.id == null ||
          String(user.id) !== String(userId)
        ) {
          throw new Error(
            'Linked website user ID mismatch.'
          );
        }

        // Save the linked website user's session.
        useAuthStore.getState().setAuth(
          user,
          accessToken,
          refreshToken
        );

        setError('');
        setChecking(false);

        // Open website home with the new session.
        window.location.replace('/');
      } catch (err) {
        console.error(
          'Website auto-login failed:',
          err?.response?.status || err?.message
        );

        const message =
          err?.response?.data?.error ||
          err?.response?.data?.message ||
          err?.message ||
          'Automatic login failed.';

        setError(message);
        setChecking(false);
      }
    }

    exchangeCode();

    // Do not cancel this one-time exchange in the
    // StrictMode development cleanup.
  }, []);

  if (checking) {
    return (
      <div
        style={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: '#0e1830',
          color: '#ffffff',
          padding: 20,
          boxSizing: 'border-box'
        }}
      >
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 20,
            textAlign: 'center'
          }}
        >
          <LogoSpinner />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div
        style={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: '#0e1830',
          color: '#ffffff',
          padding: 20,
          boxSizing: 'border-box'
        }}
      >
        <div
          style={{
            width: '100%',
            maxWidth: 420,
            padding: 25,
            background: '#172441',
            border: '1px solid #304365',
            borderRadius: 16,
            textAlign: 'center'
          }}
        >
          <div
            style={{
              fontSize: 38,
              marginBottom: 12
            }}
          >
            ⚠️
          </div>

          <h2
            style={{
              fontSize: 21,
              margin: '0 0 12px'
            }}
          >
            Automatic Login Failed
          </h2>

          <p
            role="alert"
            style={{
              color: '#ff8497',
              fontSize: 13,
              lineHeight: 1.7,
              overflowWrap: 'anywhere'
            }}
          >
            {error}
          </p>

          <p
            style={{
              color: '#9badcd',
              fontSize: 12,
              lineHeight: 1.6
            }}
          >
            Please return to the Admin Panel and
            click Go to Website again.
          </p>

          <button
            type="button"
            onClick={() => {
              window.location.replace('/login');
            }}
            style={{
              background:
                'linear-gradient(115deg,#385ddb,#7042ce)',
              color: '#ffffff',
              border: 0,
              borderRadius: 10,
              padding: '12px 22px',
              cursor: 'pointer',
              fontWeight: 700,
              marginTop: 12
            }}
          >
            Go to Login
          </button>
        </div>
      </div>
    );
  }

  return children;
}

export default function App() {
  return (
    <WebsiteAutoLogin>
      <Suspense fallback={<LogoSpinner />}>

        <Routes>
          {/* Main layout */}
          <Route element={<AppLayout />}>
            <Route path="/" element={<Home />} />

            <Route
              path="/activity"
              element={
                <ProtectedRoute>
                  <Activity />
                </ProtectedRoute>
              }
            />

            <Route
              path="/promotion"
              element={
                <ProtectedRoute>
                  <Promotion />
                </ProtectedRoute>
              }
            />

            <Route
              path="/wallet"
              element={
                <ProtectedRoute>
                  <Wallet />
                </ProtectedRoute>
              }
            />

            <Route
              path="/account"
              element={
                <ProtectedRoute>
                  <Account />
                </ProtectedRoute>
              }
            />

            <Route
              path="/game/:id"
              element={<Game />}
            />
          </Route>

          {/* Public pages */}
          <Route element={<AppLayout hideNav />}>
            <Route
              path="/login"
              element={<Login />}
            />

            <Route
              path="/register"
              element={<Register />}
            />

            <Route
              path="/forgot-password"
              element={<ForgotPassword />}
            />
          </Route>

          {/* Fallback */}
          <Route
            path="*"
            element={
              <Navigate to="/" replace />
            }
          />
        </Routes>
      </Suspense>
    </WebsiteAutoLogin>
  );
}
