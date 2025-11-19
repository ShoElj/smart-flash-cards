import { useState } from 'react'
import { supabase } from '../supabase/functions/generate-flashcards/client.js' // Import client for the Auth UI
import { useAuth } from '../src/AuthContext'
import * as pdfjsLib from 'pdfjs-dist'
import pdfjsWorker from 'pdfjs-dist/build/pdf.worker.mjs?url'

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorker

export default function AIGenerator({ deckId, onCardsAdded }) {
  const { user } = useAuth()
  const [file, setFile] = useState(null)
  const [status, setStatus] = useState('idle') 
  const [message, setMessage] = useState(
    'Upload a PDF of your course notes or outline.'
  )

  const handleFileChange = (e) => {
    if (e.target.files) {
      setFile(e.target.files[0])
      setMessage(e.target.files[0].name)
      setStatus('idle')
    }
  }

  const handleGenerate = async () => {
    if (!file || !user) {
      setMessage('Please select a PDF file first.')
      setStatus('error')
      return
    }
    
    if (file.type !== 'application/pdf') {
      setMessage('Only PDF files are supported right now.')
      setStatus('error')
      return
    }

    setStatus('loading')
    setMessage('Reading PDF file...')

    try {
      // 1. Read Text from PDF
      const fileBuffer = await file.arrayBuffer()
      const pdf = await pdfjsLib.getDocument({ data: fileBuffer }).promise
      let textContent = ''

      for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i)
        const text = await page.getTextContent()
        // This is the corrected syntax
        textContent += text.items.map((s) => s.str).join(' ') + '\n'
      }

      if (textContent.trim().length === 0) {
        throw new Error('Could not read any text from this PDF.')
      }

      setMessage('Text extracted. Sending to AI for generation...')

      // 2. Get the user's session token to securely call the function
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) throw new Error('User not authenticated.')

      // 3. Invoke the Edge Function
      const { data, error } = await supabase.functions.invoke(
        'generate-flashcards', // This must match the function name we deployed
        {
          body: JSON.stringify({
            deck_id: deckId,
            text_content: textContent,
          }),
          headers: {
            'Content-Type': 'application/json',
            // Pass the auth token so the function knows who the user is
            Authorization: `Bearer ${session.access_token}`,
          },
        }
      )

      if (error) {
        throw new Error(`Function failed: ${error.message}`)
      }
      
      if (data.error) {
         throw new Error(`AI generation failed: ${data.error}`)
      }

      // 4. Success!
      setStatus('success')
      setMessage(data.message ? data.message : 'Cards created successfully!')
      onCardsAdded(data.cards || []) // Send the new cards back to DeckView
      setFile(null)

    } catch (err) {
      console.error('Generation process failed:', err)
      setStatus('error')
      setMessage(err.message)
    }
  }

  return (
    <div className="bg-gray-800 p-6 rounded-xl shadow-2xl mb-8 border border-gray-700">
      <h2 className="text-xl font-semibold mb-4 text-purple-300">
        AI Card Generator (Beta)
      </h2>

      {/* File Input */}
      <div className="mb-4">
        <label
          htmlFor="file-upload"
          className="w-full cursor-pointer bg-gray-700 text-white placeholder-gray-400 p-3 rounded-lg border-2 border-dashed border-gray-600 flex items-center justify-center hover:bg-gray-600"
        >
          <svg
            className="w-6 h-6 mr-2"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="2"
              d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12"
            ></path>
          </svg>
          {file ? file.name : 'Click to select a PDF'}
        </label>
        <input
          id="file-upload"
          type="file"
          accept="application/pdf"
          onChange={handleFileChange}
          className="hidden"
        />
      </div>

      {/* Generate Button */}
      <button
        onClick={handleGenerate}
        disabled={status === 'loading' || !file}
        className="w-full bg-purple-600 hover:bg-purple-700 text-white font-bold py-3 px-6 rounded-lg shadow-md transition-all disabled:bg-gray-500 disabled:cursor-not-allowed"
      >
        {status === 'loading' ? 'Generating...' : 'Generate Cards from PDF'}
      </button>

      {/* Status Message */}
      {status !== 'idle' && (
        <p
          className={`mt-4 text-sm text-center ${
            status === 'error' ? 'text-red-400' : 'text-gray-300'
          }`}
        >
          {message}
        </p>
      )}
    </div>
  )
}