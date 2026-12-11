import { AuthProvider, useAuth } from "./auth";
import LoginPage from "./pages/LoginPage";
import Shell from "./components/Shell";

function Gate() {
  const { user } = useAuth();
  return user ? <Shell /> : <LoginPage />;
}

export default function App() {
  return (
    <AuthProvider>
      <Gate />
    </AuthProvider>
  );
}
