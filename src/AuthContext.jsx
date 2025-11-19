import { createContext, useContext, useState, useEffect } from 'react';
import { supabase } from './supabase/client.js'; // Use the .js extension

// 1. Create the Context object
const AuthContext = createContext({
  session: null,
  user: null,
  loading: true,
  signOut: () => { },
});

// 2. Create the Provider component (manages state)
export const AuthProvider = ({ children }) => {
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Check initial session
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setLoading(false);
    });

    // Set up subscription to listen for auth state changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        setSession(session);
        setLoading(false);
      }
    );

    return () => subscription.unsubscribe(); // Cleanup subscription on unmount
  }, []);

  const signOut = async () => {
    await supabase.auth.signOut();
    setSession(null);
  };

  const value = {
    session,
    user: session?.user ?? null,
    loading,
    signOut,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

// 3. Create a Custom Hook for easy access
export const useAuth = () => {
  return useContext(AuthContext);
};