import React, { useState } from 'react';
import credentialsStorage from '../utils/credentialsStorage';

export const CredentialsModal = ({ onCredentialsSubmitted }) => {
  const [keyName, setKeyName] = useState('');
  const [keyId, setKeyId] = useState('');
  const [privateKey, setPrivateKey] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      // Validate inputs
      if (!keyName.trim() || !keyId.trim() || !privateKey.trim()) {
        setError('All fields are required');
        setLoading(false);
        return;
      }

      if (!privateKey.includes('BEGIN EC PRIVATE KEY')) {
        setError('Invalid private key format. Must be an EC private key.');
        setLoading(false);
        return;
      }

      const credentials = {
        keyName: keyName.trim(),
        keyId: keyId.trim(),
        privateKey: privateKey.trim(),
      };

      // Validate credentials format
      if (!credentialsStorage.validateCredentials(credentials)) {
        setError('Invalid credentials format');
        setLoading(false);
        return;
      }

      // Save credentials
      const saved = credentialsStorage.saveCredentials(credentials);
      if (!saved) {
        setError('Failed to save credentials');
        setLoading(false);
        return;
      }

      // Notify parent component
      onCredentialsSubmitted(credentials);
    } catch (err) {
      setError(err.message || 'An error occurred');
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-xl p-8 max-w-md w-full mx-4">
        <h2 className="text-2xl font-bold mb-6 text-gray-800">Coinbase API Credentials</h2>
        
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Key Name (Organization ID)
            </label>
            <input
              type="text"
              value={keyName}
              onChange={(e) => setKeyName(e.target.value)}
              placeholder="organizations/xxx/apiKeys/xxx"
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              disabled={loading}
            />
            <p className="text-xs text-gray-500 mt-1">
              Found in Coinbase API settings
            </p>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Key ID
            </label>
            <input
              type="text"
              value={keyId}
              onChange={(e) => setKeyId(e.target.value)}
              placeholder="Your API Key ID"
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              disabled={loading}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Private Key
            </label>
            <textarea
              value={privateKey}
              onChange={(e) => setPrivateKey(e.target.value)}
              placeholder="-----BEGIN EC PRIVATE KEY-----&#10;...&#10;-----END EC PRIVATE KEY-----"
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono text-xs h-32"
              disabled={loading}
            />
          </div>

          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 px-3 py-2 rounded-md text-sm">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 text-white font-medium py-2 px-4 rounded-md transition"
          >
            {loading ? 'Saving...' : 'Save Credentials'}
          </button>
        </form>

        <p className="text-xs text-gray-500 mt-4 text-center">
          Your credentials are stored locally in your browser and never sent to external servers.
        </p>
      </div>
    </div>
  );
};

export default CredentialsModal;

