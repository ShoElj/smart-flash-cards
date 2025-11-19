import { AuthProvider, useAuth } from './AuthContext.jsx'; // Import from new file
import { Auth } from '@supabase/auth-ui-react';
import { ThemeSupa } from '@supabase/auth-ui-shared';
import Dashboard from './Dashboard.jsx';
import { supabase } from '../supabase/functions/generate-flashcards/client.js' // Import client for the Auth UI

// This component handles routing based on authentication state
const AppContent = () => {
  const { session, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-900 text-white flex items-center justify-center">
        <div className="text-xl animate-pulse">Checking authentication...</div>
      </div>
    );
  }

  if (!session) {
    // If no user is logged in, show the login component
    return (
      <div className="min-h-screen bg-gray-900 flex items-center justify-center p-4">
        <div className="w-full max-w-md">
          <Auth
            supabaseClient={supabase} // Pass the client here
            appearance={{ theme: ThemeSupa }}
            theme="dark"
            providers={['google']}
          />
        </div>
      </div>
    );
  }

  // If logged in, show the dashboard
  return <Dashboard />;
};

// Main App function is the parent that provides context
function App() {
  return (
    // We wrap the entire application in the AuthProvider
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}

export default App;