import { useState } from 'react';
import { Email, ReplySuggestion } from '../types/email';
import { suggestReply } from '../api/emailApi';

interface EmailDetailsProps {
  email: Email | null;
  onReply: (id: string) => void;
}

const EmailDetails = ({ email, onReply }: EmailDetailsProps) => {
  const [suggestions, setSuggestions] = useState<ReplySuggestion[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSuggestReply = async () => {
    if (!email) return;
    
    setIsLoading(true);
    setError(null);
    setSuggestions([]);

    try {
      console.log('🚀 Requesting reply suggestions for email:', email.id);
      const response = await suggestReply(email.id || '', email.body, email.subject);
      
      if (response.success && response.data) {
        console.log('✅ Received suggestions:', response.data);
        setSuggestions(response.data);
      } else {
        setError('Failed to generate reply suggestions');
      }
    } catch (err) {
      console.error('❌ Error getting suggestions:', err);
      setError('Failed to generate reply suggestions. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  if (!email) return <div className="p-6 text-gray-500">Select an email to view</div>;

  return (
    <div className="p-6 bg-white shadow-lg rounded-lg h-[80vh] overflow-y-auto">
      <h2 className="text-2xl font-semibold text-gray-900 mb-4">{email.subject}</h2>
      <div className="space-y-2 text-gray-600">
        <p><strong>From:</strong> {email.from}</p>
        <p><strong>To:</strong> {email.to}</p>
        <p><strong>Date:</strong> {email.date instanceof Date ? email.date.toLocaleString() : new Date(email.date).toLocaleString()}</p>
        <p><strong>Folder:</strong> {email.folder}</p>
        <p><strong>Account:</strong> {email.accountId}</p>
      </div>
      <hr className="my-4 border-gray-200" />
      <div
        className="text-gray-800 prose max-w-none mb-6"
        dangerouslySetInnerHTML={{ __html: email.body || "" }}
      />
      {(email.label || email.category) && (
        <span className="inline-block bg-blue-100 text-blue-800 text-sm font-medium px-3 py-1 rounded-full">
          {email.label || email.category}
        </span>
      )}
      
      {/* Reply Suggestions Section */}
      <div className="mt-6">
        <button
          onClick={handleSuggestReply}
          disabled={isLoading}
          className="bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 transition-colors duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isLoading ? '🤖 Generating...' : '💡 Suggest Reply'}
        </button>

        {error && (
          <div className="mt-4 p-3 bg-red-100 border border-red-400 text-red-700 rounded">
            {error}
          </div>
        )}

        {suggestions.length > 0 && (
          <div className="mt-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">AI Reply Suggestions</h3>
            <div className="space-y-4">
              {suggestions.map((suggestion, index) => (
                <div key={index} className="border border-gray-200 rounded-lg p-4 bg-gray-50">
                  <div className="flex justify-between items-start mb-2">
                    <span className="text-sm text-gray-600">
                      Suggestion {index + 1}
                    </span>
                    <span className="text-sm text-gray-500">
                      Confidence: {Math.round(suggestion.confidence * 100)}%
                    </span>
                  </div>
                  <p className="text-gray-800 mb-3">{suggestion.text}</p>
                  <button
                    onClick={() => {
                      // Copy to clipboard
                      navigator.clipboard.writeText(suggestion.text);
                      // You could also implement a "Use this reply" feature here
                    }}
                    className="text-blue-600 hover:text-blue-800 text-sm font-medium"
                  >
                    📋 Copy to Clipboard
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default EmailDetails;
