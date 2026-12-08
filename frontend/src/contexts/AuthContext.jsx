import { createContext, useContext, useState } from 'react';

const AuthContext = createContext(null);

// Modo demonstrativo: não existe autenticação nem comunicação com servidor.
const DEMO_USER = {
  id: 1,
  name: 'Usuário Demonstrativo',
  username: 'demo',
  email: 'demo@datacaixa.com.br',
  role: 'supervisor',
  color_hex: '#0B304B',
  phone: '',
  is_active: 1,
};

export function AuthProvider({ children }) {
  const [user, setUser] = useState(DEMO_USER);
  const [loading] = useState(false);

  async function login() {
    setUser(DEMO_USER);
    return DEMO_USER;
  }

  function updateUser(nextUser) {
    setUser({ ...DEMO_USER, ...nextUser });
  }

  function logout() {
    // Em demonstração, sair apenas retorna ao usuário de demonstração.
    setUser(DEMO_USER);
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, updateUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
