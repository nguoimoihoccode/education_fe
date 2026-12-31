import { Navigate } from 'react-router-dom';
import { useAuthStore } from '@/store/auth.store';
import { rolesFromAccessToken } from '@/utils/jwtRoles';

interface ProtectedRouteProps {
  children: React.ReactNode;
  roles?: string[];
}

export const ProtectedRoute = ({ children, roles }: ProtectedRouteProps) => {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const accessToken = useAuthStore((state) => state.accessToken);
  const storedRoles = useAuthStore((state) => state.user?.roles);
  // Older auth responses omit user.roles; the access token still carries them.
  const userRoles = storedRoles?.length ? storedRoles : rolesFromAccessToken(accessToken);

  if (!isAuthenticated || !accessToken) {
    return <Navigate to="/login" replace />;
  }

  if (roles?.length && !roles.some((role) => userRoles.includes(role))) {
    return <Navigate to="/unauthorized" replace />;
  }

  return <>{children}</>;
};
