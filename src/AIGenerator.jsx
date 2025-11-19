import { useState } from 'react';
import { supabase } from '../src/supabase/client';
import { useAuth } from '../src/AuthContext';
// We must import the pdfjs library
import * as pdfjsLib from 'pdfjs-dist/build/pdf';

// This is required by the pdf.js library
pdfjsLib.GlobalWorkerOptions.workerSrc = `//cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.mjs`;

export default function AIGenerator({ deck, onCardsAdded }) {
  const { user } = useAuth();
  const [file, setFile] = useState(null);
  const [status, setStatus] = useState('idle'); // 'idle', 'loading', 'success', 'error'
  const [message, setMessage] = useState('');

  const handleFileChange = (e) => {
    if (e.target.files) {
      setFile(e.target.files[0]);
      setStatus('idle');
      setMessage('');
    }
  };

  // 1. This function reads the text from the PDF
  const parsePdfText = async (file) => {
    const reader = new FileReader();
    
    return new Promise((resolve, reject) => {
      reader.onload = async (event) => {
        try {
          const typedArray = new Uint8Array(event.target.result);
          const loadingTask = pdfjsLib.getDocument(typedArray);
          const pdf = await loadingTask.promise;
          let fullText = '';
          
          for (let i = 1; i <= pdf.numPages; i++) {
            const page = await pdf.getPage(i);
            const textContent = await page.getTextContent();
            const pageText = textContent.items.map(item => item.str).join(' ');
            fullText += pageText + '\n';
          }
          resolve(fullText);
        } catch (error) {
          reject(error);
        }
      };
      
      reader.onerror = (error) => reject(error);
      reader.readAsArrayBuffer(file);
    });
  };

  // 2. This function calls our Supabase Edge Function
  const handleGenerateCards = async () => {
    if (!file) {
      setMessage('Please select a PDF file first.');
      setStatus('error');
      return;
    }
    if (!user) {
      setMessage('You must be logged in.');
      setStatus('error');
      return;
    }

    try {
      setStatus('loading');
      setMessage('Reading PDF file...');
      
      // Step 1: Parse text from the PDF
      const text_content = await parsePdfText(file);
      
      if (text_content.trim().length === 0) {
        throw new Error("Could not read any text from the PDF.");
      }

      setMessage('Connecting to AI... This may take up to 30 seconds.');

      // Step 2: Call the 'generate-flashcards' Edge Function
      const { data, error } = await supabase.functions.invoke('generate-flashcards', {
        body: {
          deck_id: deck.id,
          text_content: text_content,
        },
      });

      if (error) {
        throw new Error(`Function error: ${error.message}`);
      }

      // Step 3: Handle the response
      setStatus('success');
      setMessage(data.message);
      onCardsAdded(data.cards); // Send the new cards back to DeckView
      setFile(null); // Clear the file input

    } catch (error) {
      console.error('Error generating cards:', error.message);
      setStatus('error');
      setMessage(`Error: ${error.message}`);
    }
  };

  // --- UI RENDER ---
  return (
    <div className="bg-gray-800 p-6 rounded-xl shadow-2xl mb-8 border border-blue-500">
      <h2 className="text-xl font-semibold mb-4 text-blue-300">
        ✨ AI Card Generator (Beta)
      </h2>
      <p className="text-sm text-gray-400 mb-4">
        Upload a PDF (like a course outline or lecture notes) and let AI create the flashcards for you.
      </p>

      <div className="flex flex-col md:flex-row gap-4">
        <input
          type="file"
          accept="application/pdf"
          onChange={handleFileChange}
          className="flex-grow file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-semibold file:bg-blue-600 file:text-white hover:file:bg-blue-700 text-gray-400 p-2 border border-gray-600 rounded-lg"
        />
        <button
          onClick={handleGenerateCards}
          disabled={!file || status === 'loading'}
          className="bg-green-600 hover:bg-green-700 text-white font-bold py-3 px-6 rounded-lg shadow-md transition-all disabled:opacity-50"
        >
          {status === 'loading' ? 'Generating...' : 'Generate Cards'}
        </button>
      </div>

      {/* Status Message Area */}
      {message && (
        <div className="mt-4 p-3 rounded-lg text-center font-medium
          {status === 'loading' ? 'bg-blue-900 text-blue-300 animate-pulse' : ''}
          {status === 'success' ? 'bg-green-900 text-green-300' : ''}
          {status === 'error' ? 'bg-red-900 text-red-300' : ''}"
        >
          {message}
        </div>
      )}
    </div>
  );
}