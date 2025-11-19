import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path' // Make sure this line is here

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      // This is the ESSENTIAL fix for the "Invalid hook call" error
      'react': path.resolve('./node_modules/react'),
      'react-dom': path.resolve('./node_modules/react-dom'),
      'scheduler': path.resolve('./node_modules/scheduler'),
      
      // The '@' alias was causing an error, so it has been removed.
      // We will use relative paths instead.
    },
  },
})