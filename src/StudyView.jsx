import { useState, useEffect } from 'react';
import { supabase } from '../supabase/functions/generate-flashcards/client.js' // Import client for the Auth UI
import { calculateSM2 } from './sm2.js';

export default function StudyView({ deck, onBackClick }) {
  const [cards, setCards] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [currentCardIndex, setCurrentCardIndex] = useState(0);
  const [isAnswerShown, setIsAnswerShown] = useState(false);
  
  const [repeatAgainQueue, setRepeatAgainQueue] = useState([]);

  async function fetchDueCards() {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('cards')
        .select('*')
        .eq('deck_id', deck.id)
        .lte('next_review_date', new Date().toISOString()) 
        .order('next_review_date', { ascending: true }); 

      if (error) throw error;
      setCards(data);
    } catch (error) {
      console.error('Error fetching due cards:', error.message);
      setError('Failed to fetch cards to study.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchDueCards();
  }, [deck]);

  async function handleGrade(quality) {
    const card = cards[currentCardIndex];
    
    const { 
      newRepetition, 
      newEasinessFactor, 
      newInterval, 
      isRepeatAgain 
    } = calculateSM2(
      quality, 
      card.repetition, 
      card.easinessFactor, 
      card.interval
    );

    try {
      const { error } = await supabase.rpc('update_sm2_card', {
        card_id_input: card.id,
        new_repetition: newRepetition,
        new_easiness_factor: newEasinessFactor,
        new_interval: newInterval
      });
      if (error) throw error;

    } catch (error) {
      console.error('Error updating card:', error.message);
      setError('Failed to save card progress. Please try again.');
      return; 
    }
    
    if (isRepeatAgain) {
      setRepeatAgainQueue(prev => [...prev, card]);
    }

    goToNextCard();
  }
  
  function goToNextCard() {
    setIsAnswerShown(false);
    
    if (currentCardIndex + 1 < cards.length) {
      setCurrentCardIndex(currentCardIndex + 1);
    } else {
      if (repeatAgainQueue.length > 0) {
        const nextCard = repeatAgainQueue[0];
        setCards([...cards, nextCard]); 
        setRepeatAgainQueue(repeatAgainQueue.slice(1)); 
        setCurrentCardIndex(currentCardIndex + 1); 
      } else {
        setCurrentCardIndex(null); 
      }
    }
  }

  if (loading) {
    return (
      <div className="p-8 text-center text-white animate-pulse">
        Loading cards to study...
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-8 text-center text-red-400">
        <h3 className="text-xl font-bold mb-4">An Error Occurred</h3>
        <p>{error}</p>
        <p className="text-sm mt-2 text-gray-300">Did you run the SQL command to create the `update_sm2_card` function?</p>
         <button
          onClick={onBackClick}
          className="mt-6 bg-blue-600 hover:bg-blue-700 text-white font-bold py-2 px-6 rounded-lg transition-all"
        >
          Back to Deck
        </button>
      </div>
    );
  }
  
  if (cards.length === 0) {
    return (
      <div className="p-8 text-center text-gray-400">
        <h2 className="text-2xl font-bold mb-4">All done for now!</h2>
        <p>You have no cards due for review in this deck.</p>
        <button
          onClick={onBackClick}
          className="mt-6 bg-blue-600 hover:bg-blue-700 text-white font-bold py-2 px-6 rounded-lg transition-all"
        >
          Back to Deck
        </button>
      </div>
    );
  }
  
  if (currentCardIndex === null) {
     return (
      <div className="p-8 text-center text-gray-400">
        <h2 className="text-2xl font-bold text-green-400 mb-4">Great job!</h2>
        <p>You've completed this study session.</p>
        <button
          onClick={onBackClick}
          className="mt-6 bg-blue-600 hover:bg-blue-700 text-white font-bold py-2 px-6 rounded-lg transition-all"
        >
          Back to Deck
        </button>
      </div>
    );
  }

  const card = cards[currentCardIndex];
  const cardsLeft = (cards.length - currentCardIndex) + repeatAgainQueue.length;

  return (
    <div className="p-4 md:p-8">
      <div className="flex justify-between items-center mb-4">
        <button
          onClick={onBackClick}
          className="bg-gray-700 hover:bg-gray-600 text-white font-bold py-2 px-4 rounded-lg shadow-md"
        >
          &larr; Stop Studying
        </button>
        <div className="text-blue-300 font-semibold">
          {cardsLeft} card{cardsLeft !== 1 ? 's' : ''} left
        </div>
      </div>

      <div className="bg-gray-800 border border-gray-700 rounded-xl shadow-2xl min-h-[300px] p-6 flex flex-col justify-between">
        <div className="text-gray-300 text-sm font-medium">FRONT</div>
        <div className="text-center text-2xl md:text-3xl text-white my-8 min-h-[50px]">
          {card.front}
        </div>
        
        {isAnswerShown ? (
          <>
            <hr className="my-4 border-gray-600" />
            <div className="text-gray-300 text-sm font-medium">BACK</div>
            <div className="text-center text-2xl md:text-3xl text-green-400 my-8 min-h-[50px]">
              {card.back}
            </div>
            
            {/* --- STYLING FIX: Replaced Grid with Flexbox --- */}
            <div className="flex flex-col md:flex-row gap-3 mt-4">
              <button onClick={() => handleGrade(0)} className="flex-1 bg-red-600 hover:bg-red-700 text-white font-bold p-3 rounded-lg transition-all">Again (0)</button>
              <button onClick={() => handleGrade(2)} className="flex-1 bg-yellow-600 hover:bg-yellow-700 text-white font-bold p-3 rounded-lg transition-all">Hard (2)</button>
              <button onClick={() => handleGrade(4)} className="flex-1 bg-blue-600 hover:bg-blue-700 text-white font-bold p-3 rounded-lg transition-all">Good (4)</button>
              <button onClick={() => handleGrade(5)} className="flex-1 bg-green-600 hover:bg-green-700 text-white font-bold p-3 rounded-lg transition-all">Easy (5)</button>
            </div>
          </>
        ) : (
          <button
            onClick={() => setIsAnswerShown(true)}
            className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 px-6 rounded-lg shadow-md transition-all mt-8"
          >
            Show Answer
          </button>
        )}
      </div>
    </div>
  );
}