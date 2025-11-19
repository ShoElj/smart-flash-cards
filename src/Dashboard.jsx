import { useState, useEffect } from 'react'
import { supabase } from '../supabase/functions/generate-flashcards/client.js' // Import client for the Auth UI
import { useAuth } from './AuthContext.jsx'
import DeckView from './DeckView.jsx'; // Import the new component
import StudyView from './StudyView.jsx'; // Import the study component

export default function Dashboard() { 
  const { user, signOut } = useAuth();
  const [decks, setDecks] = useState([])
  const [newDeckName, setNewDeckName] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  // --- This is our new "view manager" ---
  const [view, setView] = useState('list');
  const [selectedDeck, setSelectedDeck] = useState(null);

  // --- Fetches the user's decks from Supabase ---
  async function fetchDecks() {
    if (!user) return; 

    try {
      setLoading(true)
      const { data, error } = await supabase
        .from('decks')
        .select('*')
        .eq('user_id', user.id) 
        .order('created_at', { ascending: false })

      if (error) throw error
      if (data) setDecks(data)
    } catch (error) {
      console.error("Error fetching decks:", error.message)
      setError("Failed to fetch decks. Did you run the RLS policies in Supabase?");
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    // Only fetch decks when we're on the main list view
    if (view === 'list') {
      fetchDecks()
    }
  }, [user, view]) // Re-run when the user or view changes

  // --- Handles creating a new deck and saving it to Supabase ---
  async function handleCreateDeck(e) {
    e.preventDefault()
    const trimmedName = newDeckName.trim()
    if (trimmedName.length === 0 || !user) return

    try {
      const { data, error } = await supabase
        .from('decks')
        .insert({ name: trimmedName, user_id: user.id })
        .select()

      if (error) throw error;
      if (data && data.length > 0) {
         setDecks([data[0], ...decks]) 
      }
      setNewDeckName('')

    } catch (error) {
      console.error("Error creating deck:", error.message)
      setError("Failed to create deck. Check RLS policies.");
    }
  }
  
  // --- Navigation Functions ---
  
  function handleDeckClick(deck) {
    setSelectedDeck(deck);
    setView('deck');
  }

  function handleStudyClick(deck) {
    setSelectedDeck(deck);
    setView('study');
  }

  function handleBackToDeckList() {
    setSelectedDeck(null);
    setView('list');
    setError(null); // Clear errors when going back
  }
  
  function handleBackToDeckView() {
    setView('deck'); // Go back to the deck view from study
    setError(null);
  }
  
  // --- UI RENDER ---

  // Show a loading screen while fetching decks
  if (loading && view === 'list') {
    return (
      <div className="min-h-screen bg-gray-900 text-white flex items-center justify-center">
        <div className="text-xl animate-pulse">Loading Dashboard...</div>
      </div>
    )
  }
  
  // --- This is the new "Router" ---
  
  // Show the StudyView component
  if (view === 'study') {
    return (
      <div className="min-h-screen bg-gray-900 text-white">
        <StudyView 
          deck={selectedDeck}
          onBackClick={handleBackToDeckView} // Go back to deck view
        />
      </div>
    )
  }
  
  // Show the DeckView component
  if (view === 'deck') {
    return (
      <div className="min-h-screen bg-gray-900 text-white">
        <DeckView 
          deck={selectedDeck} 
          onBackClick={handleBackToDeckList} // Go back to main list
          onStudyClick={() => handleStudyClick(selectedDeck)} // Go to study view
        />
      </div>
    )
  }

  // By default, show the main dashboard (list of all decks)
  return (
    <div className="min-h-screen bg-gray-900 text-white p-4 md:p-8">
      <div className="container mx-auto max-w-4xl">
        
        {/* Header */}
        <div className="flex flex-col md:flex-row justify-between items-center gap-4 mb-8 border-b border-gray-700 pb-4">
          <h1 className="text-3xl font-extrabold tracking-tight text-blue-400">
            Smart-Cards Dashboard
          </h1>
          <button 
            onClick={signOut}
            className="w-full md:w-auto bg-red-600 hover:bg-red-700 text-white font-bold py-2 px-4 rounded-lg shadow-md transition duration-200"
          >
            Sign Out ({user?.email})
          </button>
        </div>

        {/* Error Message Area */}
        {error && (
          <div className="bg-red-800 border border-red-600 text-white p-4 rounded-lg mb-6">
            <h3 className="font-bold">Database Error</h3>
            <p>{error}</p>
          </div>
        )}

        {/* Create Deck Form */}
        <div className="bg-gray-800 p-6 rounded-xl shadow-2xl mb-8 border border-gray-700">
          <h2 className="text-xl font-semibold mb-4 text-blue-300">Create a New Deck</h2>
          <form onSubmit={handleCreateDeck} className="flex flex-col md:flex-row gap-4">
            <input
              type="text"
              placeholder="e.g. Organic Chemistry, Spanish Verbs"
              value={newDeckName}
              onChange={(e) => setNewDeckName(e.target.value)}
              className="flex-grow bg-gray-700 text-white placeholder-gray-400 p-3 rounded-lg border border-gray-600 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <button 
              type="submit"
              className="bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 px-6 rounded-lg shadow-md transition duration-200"
            >
              Create Deck
            </button>
          </form>
        </div>

        {/* Decks List */}
        <div>
          <h2 className="text-2xl font-semibold mb-4 text-gray-300">Your Study Decks</h2>
          {decks.length === 0 && !error ? (
            <div className="bg-gray-800 p-6 rounded-xl text-center border border-gray-700">
                <p className="text-gray-400">No decks found. Start by creating one above!</p>
            </div>
          ) : (
            <ul className="space-y-3">
              {decks.map((deck) => (
                <li 
                  key={deck.id} 
                  onClick={() => handleDeckClick(deck)} // Updated
                  className="bg-gray-800 p-4 rounded-xl shadow-lg flex justify-between items-center cursor-pointer border border-gray-700 hover:bg-gray-700 transition duration-200"
                >
                  <span className="font-medium text-lg">{deck.name}</span>
                  <span className="text-xs text-gray-400">
                    Created: {new Date(deck.created_at).toLocaleDateString()}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  )
}