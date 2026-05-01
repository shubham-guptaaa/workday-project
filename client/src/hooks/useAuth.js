import { useAuth as useAuthContext } from '../context/AuthContext.jsx';

// Re-export for convenience — components can import from one place
export const useAuth = useAuthContext;
